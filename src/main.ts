import { App, MarkdownView, Plugin, Workspace } from 'obsidian';
import { goToBottom, goToTop } from './commands';
import { ScrollButton } from './scroll-button';
import {
	DEFAULT_SETTINGS,
	GotoPositionSettings,
	GotoPositionSettingTab,
} from './settings';

interface AppWithLeftRibbon extends App {
	workspace: Workspace & {
		leftRibbon: {
			removeRibbonAction(id: string): void;
		};
	};
}

export default class GotoPositionPlugin extends Plugin {
	settings!: GotoPositionSettings;
	private topButtonEl: HTMLElement | null = null;
	private bottomButtonEl: HTMLElement | null = null;
	private scrollButton = new ScrollButton(this.app);

	async onload() {
		await this.loadSettings();

		this.updateRibbonIcons();
		this.updateScrollButton();
		this.addSettingTab(new GotoPositionSettingTab(this.app, this));

		this.registerEvent(
			this.app.workspace.on('active-leaf-change', () => {
				this.updateScrollButton();
			}),
		);

		this.registerEvent(
			this.app.workspace.on('layout-change', () => {
				this.scrollButton.reposition();
			}),
		);

		this.addCommand({
			id: 'go-to-top',
			name: 'Go to top',
			icon: 'chevrons-up',
			checkCallback: (checking) => {
				const view = this.app.workspace.getActiveViewOfType(MarkdownView);
				if (!view || view.getMode() !== 'source') {
					return false;
				}
				if (!checking) {
					goToTop(view);
				}
				return true;
			},
		});

		this.addCommand({
			id: 'go-to-bottom',
			name: 'Go to bottom',
			icon: 'chevrons-down',
			checkCallback: (checking) => {
				const view = this.app.workspace.getActiveViewOfType(MarkdownView);
				if (!view || view.getMode() !== 'source') {
					return false;
				}
				if (!checking) {
					goToBottom(view);
				}
				return true;
			},
		});
	}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<GotoPositionSettings>,
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	updateRibbonIcons(): void {
		this.removeRibbonButton(this.topButtonEl, 'Go to top');
		this.removeRibbonButton(this.bottomButtonEl, 'Go to bottom');
		this.topButtonEl = null;
		this.bottomButtonEl = null;

		if (this.settings.showTopButton) {
			this.topButtonEl = this.addRibbonIcon('chevrons-up', 'Go to top', () => {
				this.scrollActiveView('top');
			});
		}

		if (this.settings.showBottomButton) {
			this.bottomButtonEl = this.addRibbonIcon('chevrons-down', 'Go to bottom', () => {
				this.scrollActiveView('bottom');
			});
		}
	}

	private removeRibbonButton(el: HTMLElement | null, title: string): void {
		if (!el) {
			return;
		}
		el.remove();
		(this.app as AppWithLeftRibbon).workspace.leftRibbon.removeRibbonAction(
			`${this.manifest.id}:${title}`,
		);
	}

	updateScrollButton(): void {
		if (this.settings.showScrollButton) {
			this.scrollButton.update();
		} else {
			this.scrollButton.dispose();
		}
	}

	onunload() {
		this.scrollButton.dispose();
	}

	private scrollActiveView(direction: 'top' | 'bottom'): void {
		let view = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view) {
			const leaves = this.app.workspace.getLeavesOfType('markdown');
			const first = leaves[0];
			if (first) view = first.view as MarkdownView;
		}
		if (!view) return;
		const scroller =
			view.contentEl.querySelector<HTMLElement>('.cm-scroller') ??
			view.contentEl.querySelector<HTMLElement>('.markdown-preview-view');
		const target = scroller ?? view.contentEl;
		if (view.getMode() === 'source') {
			const hadFocus = view.editor.hasFocus?.() ?? false;
			if (hadFocus) {
				if (direction === 'top') goToTop(view);
				else goToBottom(view);
				return;
			}
		}
		target.scrollTo({
			top: direction === 'top' ? 0 : target.scrollHeight,
			behavior: 'instant' as ScrollBehavior,
		});
	}

	private runOnActiveMarkdownView(fn: (view: MarkdownView) => void): void {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view || view.getMode() !== 'source') {
			return;
		}
		fn(view);
	}
}