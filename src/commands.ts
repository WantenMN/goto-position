import { MarkdownView } from 'obsidian';

export function getViewScroller(view: MarkdownView): HTMLElement | null {
	const selector = view.getMode() === 'preview' ? '.markdown-preview-view' : '.cm-scroller';
	return view.contentEl.querySelector<HTMLElement>(selector);
}

function lastLine(view: MarkdownView): number {
	const data = view.getViewData();
	let line = 0;
	for (let i = 0; i < data.length; i++) {
		if (data[i] === '\n') {
			line++;
		}
	}
	return line;
}

export function scrollViewTo(view: MarkdownView, edge: 'top' | 'bottom'): HTMLElement | null {
	const scroller = getViewScroller(view);
	if (!scroller) {
		return null;
	}
	const target = edge === 'top' ? 0 : scroller.scrollHeight;

	if (view.getMode() === 'preview') {
		const before = scroller.scrollTop;
		view.previewMode.applyScroll(edge === 'top' ? 0 : lastLine(view));
		const moved = edge === 'top' ? scroller.scrollTop < before : scroller.scrollTop > before;
		if (!moved && scroller.scrollTop !== target) {
			scroller.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior });
		}
		return scroller;
	}

	scroller.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior });
	return scroller;
}

export function goToTop(view: MarkdownView): void {
	if (view.getMode() !== 'source') {
		scrollViewTo(view, 'top');
		return;
	}
	const { editor } = view;
	const pos = { line: 0, ch: 0 };
	editor.setCursor(pos);
	editor.scrollIntoView({ from: pos, to: pos }, true);
}

export function goToBottom(view: MarkdownView): void {
	if (view.getMode() !== 'source') {
		scrollViewTo(view, 'bottom');
		return;
	}
	const { editor } = view;
	const line = editor.lastLine();
	const pos = { line, ch: editor.getLine(line).length };
	editor.setCursor(pos);
	editor.scrollIntoView({ from: pos, to: pos }, true);
}
