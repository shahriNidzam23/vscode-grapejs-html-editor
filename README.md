# GrapeJS HTML Editor

A visual HTML editor for VS Code, powered by the [GrapesJS](https://grapesjs.com/) open-source web builder framework. Edit any `.html` / `.htm` file on a full-screen visual canvas while the file stays a plain, version-controllable HTML document.

## Features

- **Visual editing** — open an HTML file on a clean, full-width GrapesJS canvas and edit elements directly on the page (select, move, edit text, delete).
- **Opt-in** — your HTML files keep opening in VS Code's text editor by default; launch the visual editor only when you want it.
- **Manual save + auto-format** — edits mark the document dirty; pressing **Ctrl+S** saves *and* prettifies the HTML (and embedded CSS) in one pass.
- **Plain HTML** — the file stays regular HTML, so it works with version control and the normal text editor at any time.

## Usage

The visual editor is an *optional* custom editor, so it never hijacks your default HTML editor — you open it per file:

- **From an open HTML file:** click the **Open in GrapesJS Editor** button in the editor title bar, or run it from the Command Palette.
- **From the Explorer:** right-click an `.html` file → **Open in GrapesJS Editor**.
- **Reopen With:** right-click a file/tab → *Reopen Editor With…* → **GrapesJS Editor**.
- **New document:** run **GrapeJS: New GrapesJS HTML Document** from the Command Palette.

Edit on the canvas, then press **Ctrl+S** (with the visual editor focused) to save the formatted HTML to disk.

## How it works

- The extension host (Node) registers a `CustomTextEditorProvider` and bridges the document to a webview.
- The webview bundle (`dist/webview.js` + `dist/webview.css`) hosts GrapesJS in the browser context.
- Edits flow back into the underlying text document (undoable). On save, the document is pretty-printed with [`js-beautify`](https://github.com/beautifier/js-beautify) via VS Code's `onWillSaveTextDocument` hook.

> **Note:** GrapesJS parses and re-serializes markup, so content it doesn't model (inline `<script>`, exotic attributes, custom formatting) may be normalized on save. Keep complex scripted pages in the text editor.

## Develop

```bash
pnpm install
pnpm run compile      # type-check + lint + bundle (extension + webview)
pnpm run watch        # rebuild on change
```

To run it: press `F5` to launch the Extension Development Host, then open an HTML file and run **Open in GrapesJS Editor**. (If `F5` doesn't work, launch directly from a terminal: `code --extensionDevelopmentPath=. -n .`)

## Credits

Built on [GrapesJS](https://grapesjs.com/), an open-source, multi-purpose web builder framework. Formatting by [js-beautify](https://github.com/beautifier/js-beautify).

## Release Notes

### 0.0.1

Initial release: opt-in GrapesJS-backed visual HTML editor with a full-width canvas, document sync, and prettify-on-save.
