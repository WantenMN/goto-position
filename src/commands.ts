import { MarkdownView } from 'obsidian';

export function goToTop(view: MarkdownView): void {
	const { editor } = view;
	const pos = { line: 0, ch: 0 };
	editor.setCursor(pos);
	editor.scrollIntoView({ from: pos, to: pos }, true);
}

export function goToBottom(view: MarkdownView): void {
	const { editor } = view;
	const line = editor.lastLine();
	const pos = { line, ch: editor.getLine(line).length };
	editor.setCursor(pos);
	editor.scrollIntoView({ from: pos, to: pos }, true);
}