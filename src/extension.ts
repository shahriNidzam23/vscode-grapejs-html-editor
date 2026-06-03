import * as vscode from 'vscode';
import { GrapesEditorProvider } from './editor/htmlEditorProvider';

export function activate(context: vscode.ExtensionContext) {
	// Register the GrapesJS-backed custom editor for HTML files.
	context.subscriptions.push(GrapesEditorProvider.register(context));

	// Command: reopen the active (or picked) HTML file in the GrapesJS editor.
	context.subscriptions.push(
		vscode.commands.registerCommand('adair-kit.openGrapesEditor', async (uri?: vscode.Uri) => {
			const target = uri ?? vscode.window.activeTextEditor?.document.uri;
			if (!target) {
				vscode.window.showErrorMessage('Open an HTML file first, or right-click one in the Explorer.');
				return;
			}
			await vscode.commands.executeCommand(
				'vscode.openWith',
				target,
				GrapesEditorProvider.viewType,
			);
		}),
	);

	// Command: create a new untitled HTML file scaffold and open it in GrapesJS.
	context.subscriptions.push(
		vscode.commands.registerCommand('adair-kit.newGrapesDocument', async () => {
			const doc = await vscode.workspace.openTextDocument({
				language: 'html',
				content: STARTER_HTML,
			});
			await vscode.commands.executeCommand('vscode.openWith', doc.uri, GrapesEditorProvider.viewType);
		}),
	);
}

export function deactivate() {}

const STARTER_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body { font-family: sans-serif; margin: 0; }
</style>
</head>
<body>
<section style="padding:60px 20px;text-align:center">
  <h1>Hello from GrapesJS</h1>
  <p>Drag blocks from the left panel to start building.</p>
</section>
</body>
</html>
`;
