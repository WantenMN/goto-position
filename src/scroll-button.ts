import { App, MarkdownView, Platform, setIcon } from 'obsidian';
import { goToBottom, goToTop } from './commands';

interface AppWithMobileToolbar extends App {
	mobileToolbar?: {
		isVisible: boolean;
	};
}

const HIDE_DELAY_MS = 1000;
const SUPPRESS_MS = 500;
const TOOLBAR_GAP = 16;

function toPx(value: string): number {
	const parsed = parseFloat(value);
	return Number.isFinite(parsed) ? parsed : 0;
}

export class ScrollButton {
	private buttonEl: HTMLElement | null = null;
	private iconEl: HTMLElement | null = null;
	private hideTimer: number | null = null;
	private scroller: HTMLElement | null = null;
	private lastScrollTop = 0;
	private direction: 'up' | 'down' = 'up';
	private isHovered = false;
	private suppressUntil = 0;
	private mutationObserver: MutationObserver | null = null;
	private targetView: MarkdownView | null = null;

	constructor(private app: App) {}

	update(): void {
		this.detach();
		this.hide();

		window.addEventListener('wheel', this.onWheel, { passive: true });
		window.addEventListener('scroll', this.onScrollGlobal, true);

		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view || view.getMode() !== 'source') {
			return;
		}
		const scroller = view.contentEl.querySelector<HTMLElement>('.cm-scroller');
		if (!scroller) {
			return;
		}
		this.scroller = scroller;
		this.targetView = view;
		this.lastScrollTop = scroller.scrollTop;
		scroller.addEventListener('scroll', this.onScroll, { passive: true });
		scroller.addEventListener('keydown', this.onEditActivity, true);
		scroller.addEventListener('input', this.onEditActivity, true);
	}

	reposition(): void {
		this.updatePosition();
	}

	dispose(): void {
		this.detach();
		this.hide();
		if (this.buttonEl) {
			this.mutationObserver?.disconnect();
			this.mutationObserver = null;
			window.visualViewport?.removeEventListener('resize', this.updatePosition);
			window.removeEventListener('resize', this.updatePosition);
			this.buttonEl.remove();
			this.buttonEl = null;
		}
	}

	private detach(): void {
		if (this.scroller) {
			this.scroller.removeEventListener('scroll', this.onScroll);
			this.scroller.removeEventListener('keydown', this.onEditActivity, true);
			this.scroller.removeEventListener('input', this.onEditActivity, true);
			this.scroller = null;
		}
		window.removeEventListener('wheel', this.onWheel);
		window.removeEventListener('scroll', this.onScrollGlobal, true);
	}

	private findViewForNode(node: Node): MarkdownView | null {
		const leaves = this.app.workspace.getLeavesOfType('markdown');
		for (const leaf of leaves) {
			const view = leaf.view as MarkdownView;
			if (view.containerEl.contains(node)) {
				return view;
			}
		}
		return null;
	}

	private getScrollerForView(view: MarkdownView): HTMLElement | null {
		return view.contentEl.querySelector<HTMLElement>('.cm-scroller');
	}

	private onEditActivity = (): void => {
		this.suppressUntil = Date.now() + SUPPRESS_MS;
	};

	private onScroll = (event: Event): void => {
		if (!event.isTrusted) {
			return;
		}
		const el = this.scroller;
		if (!el) {
			return;
		}
		const current = el.scrollTop;
		if (Date.now() < this.suppressUntil) {
			this.lastScrollTop = current;
			return;
		}

		let direction: 'up' | 'down' | null = null;
		if (current < this.lastScrollTop) {
			direction = 'up';
		} else if (current > this.lastScrollTop) {
			direction = 'down';
		}
		this.lastScrollTop = current;

		if (direction) {
			const view = this.app.workspace.getActiveViewOfType(MarkdownView);
			if (view) this.targetView = view;
			this.show(direction);
		}
	};

	private onScrollGlobal = (event: Event): void => {
		if (!event.isTrusted) return;
		const target = event.target as HTMLElement;
		if (!target.instanceOf(HTMLElement)) return;
		if (target === this.scroller) return;
		const view = this.findViewForNode(target);
		if (!view || view.getMode() !== 'source') return;
		const scroller = this.getScrollerForView(view);
		if (!scroller || scroller !== target) return;
		if (Date.now() < this.suppressUntil) {
			this.lastScrollTop = scroller.scrollTop;
			return;
		}
		const current = scroller.scrollTop;
		let direction: 'up' | 'down' | null = null;
		if (current < this.lastScrollTop) direction = 'up';
		else if (current > this.lastScrollTop) direction = 'down';
		this.lastScrollTop = current;
		if (direction) {
			this.targetView = view;
			this.scroller = scroller;
			this.show(direction);
		}
	};

	private onWheel = (event: WheelEvent): void => {
		if (Date.now() < this.suppressUntil) {
			return;
		}
		if (event.deltaY === 0) {
			return;
		}
		let view: MarkdownView | null = null;
		if (event.target instanceof Node) {
			view = this.findViewForNode(event.target);
		}
		if (!view) {
			view = this.app.workspace.getActiveViewOfType(MarkdownView);
		}
		if (!view || view.getMode() !== 'source') {
			return;
		}
		const direction = event.deltaY < 0 ? 'up' : 'down';
		const scroller = this.getScrollerForView(view);
		if (scroller) {
			if (this.scroller !== scroller) {
				this.scroller = scroller;
			}
			this.lastScrollTop = scroller.scrollTop;
		}
		this.targetView = view;
		this.show(direction);
	};

	private show(direction: 'up' | 'down'): void {
		this.direction = direction;
		if (!this.buttonEl) {
			this.buttonEl = document.body.createDiv({ cls: 'goto-position-fab' });
			this.iconEl = this.buttonEl.createDiv({ cls: 'goto-position-fab-icon' });
			this.buttonEl.addEventListener('pointerdown', (event) => {
				event.preventDefault();
			});
			this.buttonEl.addEventListener('pointerenter', (event) => {
				if (event.pointerType !== 'mouse') {
					return;
				}
				this.isHovered = true;
				if (this.hideTimer !== null) {
					window.clearTimeout(this.hideTimer);
					this.hideTimer = null;
				}
			});
			this.buttonEl.addEventListener('pointerleave', (event) => {
				if (event.pointerType !== 'mouse') {
					return;
				}
				this.isHovered = false;
				if (this.buttonEl?.hasClass('goto-position-fab-visible')) {
					this.startHideTimer();
				}
			});
			this.buttonEl.addEventListener('click', () => {
				const view = this.targetView ?? this.app.workspace.getActiveViewOfType(MarkdownView);
				if (!view || view.getMode() !== 'source') {
					return;
				}
				const hadFocus = view.editor.hasFocus?.() ?? false;
				if (hadFocus) {
					if (this.direction === 'up') {
						goToTop(view);
					} else {
						goToBottom(view);
					}
				} else {
					const scroller = this.getScrollerForView(view);
					if (scroller) {
						if (this.direction === 'up') {
							scroller.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
						} else {
							scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' as ScrollBehavior });
						}
						this.lastScrollTop = scroller.scrollTop;
					}
				}
				this.suppressUntil = Date.now() + SUPPRESS_MS;
				this.show(this.direction === 'up' ? 'down' : 'up');
			});
			this.mutationObserver = new MutationObserver(() => {
				this.updatePosition();
			});
			this.mutationObserver.observe(document.body, {
				attributes: true,
				attributeFilter: ['class'],
			});
			this.mutationObserver.observe(document.documentElement, {
				attributes: true,
				attributeFilter: ['style'],
			});
			window.visualViewport?.addEventListener('resize', this.updatePosition);
			window.addEventListener('resize', this.updatePosition);
		}
		if (this.iconEl) {
			setIcon(this.iconEl, direction === 'up' ? 'chevrons-up' : 'chevrons-down');
		}
		this.updatePosition();
		this.buttonEl.addClass('goto-position-fab-visible');

		if (this.isHovered) {
			if (this.hideTimer !== null) {
				window.clearTimeout(this.hideTimer);
				this.hideTimer = null;
			}
		} else {
			this.startHideTimer();
		}
	}

	private updatePosition = (): void => {
		if (!this.buttonEl) {
			return;
		}
		if (Platform.isMobile) {
			const toolbar = (this.app as AppWithMobileToolbar).mobileToolbar;
			const toolbarVisible = toolbar?.isVisible ?? false;
			const keyboardHeight = toPx(
				getComputedStyle(document.documentElement).getPropertyValue(
					'--keyboard-height',
				),
			);
			const toolbarHeight = toolbarVisible
				? toPx(document.body.getCssPropertyValue('--mobile-toolbar-height'))
				: 0;
			if (keyboardHeight <= 0 && !toolbarVisible) {
				this.buttonEl.setCssProps({ bottom: '' });
				return;
			}
			this.buttonEl.setCssProps({
				bottom: `${keyboardHeight + toolbarHeight + TOOLBAR_GAP}px`,
			});
			return;
		}

		const view = this.targetView ?? this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view) {
			this.buttonEl.setCssProps({ right: '' });
			return;
		}
		const rect = view.containerEl.getBoundingClientRect();
		const win = view.containerEl.ownerDocument.defaultView ?? window;
		const gap = Math.max(0, win.innerWidth - rect.right);
		this.buttonEl.setCssProps({
			right: `${24 + gap}px`,
		});
	};

	private startHideTimer(): void {
		if (this.hideTimer !== null) {
			window.clearTimeout(this.hideTimer);
		}
		this.hideTimer = window.setTimeout(() => this.hide(), HIDE_DELAY_MS);
	}

	private hide(): void {
		if (this.hideTimer !== null) {
			window.clearTimeout(this.hideTimer);
			this.hideTimer = null;
		}
		if (this.buttonEl) {
			this.buttonEl.removeClass('goto-position-fab-visible');
		}
	}
}
