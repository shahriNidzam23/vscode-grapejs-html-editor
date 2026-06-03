import * as vscode from 'vscode';
import { html as beautifyHtml } from 'js-beautify';
import type { FromWebviewMessage, ToWebviewMessage } from '../shared/messages';

/** Pretty-print a full HTML document (also indents embedded <style> CSS). */
function formatHtml(source: string): string {
	try {
		return beautifyHtml(source, {
			indent_size: 2,
			indent_with_tabs: false,
			wrap_line_length: 0,
			preserve_newlines: true,
			max_preserve_newlines: 1,
			end_with_newline: true,
			indent_inner_html: true,
		});
	} catch {
		// If formatting ever fails, fall back to the raw markup.
		return source;
	}
}

/**
 * A custom text editor that renders an HTML document inside the GrapesJS
 * visual editor. The underlying file stays a normal text document, so edits
 * are undoable and the file can also be opened in the default text editor.
 */
export class GrapesEditorProvider implements vscode.CustomTextEditorProvider {
	public static readonly viewType = 'adair-kit.grapesEditor';

	public static register(context: vscode.ExtensionContext): vscode.Disposable {
		const provider = new GrapesEditorProvider(context);
		return vscode.window.registerCustomEditorProvider(
			GrapesEditorProvider.viewType,
			provider,
			{
				webviewOptions: { retainContextWhenHidden: true },
				supportsMultipleEditorsPerDocument: false,
			},
		);
	}

	constructor(private readonly context: vscode.ExtensionContext) {}

	public async resolveCustomTextEditor(
		document: vscode.TextDocument,
		webviewPanel: vscode.WebviewPanel,
		_token: vscode.CancellationToken,
	): Promise<void> {
		const webview = webviewPanel.webview;
		webview.options = {
			enableScripts: true,
			localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'dist')],
		};
		webview.html = this.getHtml(webview);

		// Tracks the text we last wrote, so external-change echoes are ignored.
		let lastWrittenText = '';

		const post = (message: ToWebviewMessage) => webview.postMessage(message);

		// Push the current document into the webview.
		const updateWebview = () => post({ type: 'load', html: document.getText() });

		// Re-render the webview when the document changes outside of our own edits.
		const changeSub = vscode.workspace.onDidChangeTextDocument((e) => {
			if (e.document.uri.toString() !== document.uri.toString()) {
				return;
			}
			if (document.getText() === lastWrittenText) {
				return; // Our own edit looping back — skip.
			}
			updateWebview();
		});

		// Handle messages coming from the GrapesJS webview.
		const messageSub = webview.onDidReceiveMessage(async (message: FromWebviewMessage) => {
			switch (message.type) {
				case 'ready':
					updateWebview();
					return;
				case 'change': {
					// Reflect the edit in the document (marks it dirty). We do NOT
					// save here — the user saves manually (Ctrl+S).
					if (message.html === document.getText()) {
						return;
					}
					lastWrittenText = message.html;
					await this.writeDocument(document, message.html);
					return;
				}
			}
		});

		// On manual save, prettify the document as part of the save.
		const willSaveSub = vscode.workspace.onWillSaveTextDocument((e) => {
			if (e.document.uri.toString() !== document.uri.toString()) {
				return;
			}
			const current = e.document.getText();
			const pretty = formatHtml(current);
			if (pretty === current) {
				return;
			}
			// Mark as ours so the formatting edit doesn't bounce back to the webview.
			lastWrittenText = pretty;
			const fullRange = new vscode.Range(
				e.document.positionAt(0),
				e.document.positionAt(current.length),
			);
			e.waitUntil(Promise.resolve([vscode.TextEdit.replace(fullRange, pretty)]));
		});

		webviewPanel.onDidDispose(() => {
			changeSub.dispose();
			messageSub.dispose();
			willSaveSub.dispose();
		});
	}

	/** Replace the entire document with new text via an undoable workspace edit. */
	private async writeDocument(document: vscode.TextDocument, text: string): Promise<boolean> {
		const edit = new vscode.WorkspaceEdit();
		const fullRange = new vscode.Range(
			document.positionAt(0),
			document.positionAt(document.getText().length),
		);
		edit.replace(document.uri, fullRange, text);
		return vscode.workspace.applyEdit(edit);
	}

	private getHtml(webview: vscode.Webview): string {
		const dist = (file: string) =>
			webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'dist', file));
		const scriptUri = dist('webview.js');
		const styleUri = dist('webview.css');
		const nonce = getNonce();

		// GrapesJS injects inline styles and renders the canvas in an iframe, so
		// the CSP must allow inline styles and frame/script execution.
		const csp = [
			`default-src 'none'`,
			`img-src ${webview.cspSource} https: data: blob:`,
			`font-src ${webview.cspSource} data:`,
			`style-src ${webview.cspSource} 'unsafe-inline'`,
			`script-src 'nonce-${nonce}'`,
			`frame-src 'self'`,
			`child-src 'self'`,
			`connect-src ${webview.cspSource}`,
		].join('; ');

		return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta http-equiv="Content-Security-Policy" content="${csp}">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<link href="${styleUri}" rel="stylesheet">
	<title>GrapesJS Editor</title>
</head>
<body>
	<div id="root">
		<div id="gjs"></div>
	</div>
	<div id="managers" style="display:none"></div>
	<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
	}
}

function getNonce(): string {
	const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	let text = '';
	for (let i = 0; i < 32; i++) {
		text += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return text;
}
