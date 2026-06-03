// Browser-side entry point. Runs inside the VS Code webview and hosts the
// GrapesJS editor. Communicates with the extension host purely via messages.

import grapesjs, { type Editor } from 'grapesjs';
import 'grapesjs/dist/css/grapes.min.css';
import './style.css';
import type { FromWebviewMessage, ToWebviewMessage } from '../shared/messages';

// Provided by VS Code in the webview runtime.
declare function acquireVsCodeApi(): {
	postMessage(message: FromWebviewMessage): void;
	getState(): unknown;
	setState(state: unknown): void;
};

const vscode = acquireVsCodeApi();

function post(message: FromWebviewMessage): void {
	vscode.postMessage(message);
}

/** Split a full HTML document into the body markup and collected <style> CSS. */
function parseDocument(html: string): { body: string; css: string } {
	const doc = new DOMParser().parseFromString(html || '<body></body>', 'text/html');
	const css = Array.from(doc.querySelectorAll('style'))
		.map((el) => el.textContent ?? '')
		.join('\n')
		.trim();
	return { body: doc.body.innerHTML, css };
}

/** Reassemble a full HTML document from GrapesJS body markup + CSS. */
function buildDocument(body: string, css: string): string {
	return [
		'<!DOCTYPE html>',
		'<html>',
		'<head>',
		'<meta charset="utf-8">',
		'<meta name="viewport" content="width=device-width, initial-scale=1">',
		css ? `<style>\n${css}\n</style>` : '<style></style>',
		'</head>',
		`<body>${body}</body>`,
		'</html>',
		'',
	].join('\n');
}

const editor: Editor = grapesjs.init({
	container: '#gjs',
	height: '100%',
	width: 'auto',
	fromElement: false,
	storageManager: false,
	// No toolbar/panels — just a full-size editing canvas.
	panels: { defaults: [] },
	// Managers still exist (GrapesJS uses them internally) but render into a
	// hidden container so the canvas can use the full width.
	layerManager: { appendTo: '#managers' },
	selectorManager: { appendTo: '#managers' },
	styleManager: { appendTo: '#managers' },
	traitManager: { appendTo: '#managers' },
});

// --- Sync state ---------------------------------------------------------
// Guards against echoing host-originated loads back as changes.
let applyingExternal = false;
// The last full document we sent to the host, to suppress redundant loads.
let lastSent = '';

function emitChange(): void {
	if (applyingExternal) {
		return;
	}
	const html = buildDocument(editor.getHtml(), editor.getCss() ?? '');
	if (html === lastSent) {
		return;
	}
	lastSent = html;
	post({ type: 'change', html });
}

// Debounce GrapesJS' rapid update events into a single change per idle tick.
let debounce: ReturnType<typeof setTimeout> | undefined;
editor.on('update', () => {
	clearTimeout(debounce);
	debounce = setTimeout(emitChange, 250);
});

function load(html: string): void {
	if (html === lastSent) {
		return; // This is our own change coming back; ignore.
	}
	applyingExternal = true;
	const { body, css } = parseDocument(html);
	editor.setComponents(body);
	editor.setStyle(css);
	lastSent = buildDocument(editor.getHtml(), editor.getCss() ?? '');
	applyingExternal = false;
}

window.addEventListener('message', (event: MessageEvent<ToWebviewMessage>) => {
	const message = event.data;
	if (message.type === 'load') {
		load(message.html);
	}
});

// Tell the host we're ready to receive the initial document.
editor.on('load', () => post({ type: 'ready' }));
