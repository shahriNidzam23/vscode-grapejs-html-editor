// Message protocol shared between the extension (Node) and the webview (browser).
// Keeping these in one place keeps both sides of the bridge in sync.

/** Messages sent from the extension host to the webview. */
export type ToWebviewMessage =
	/** Initial content, or an external change to the document, to render in GrapesJS. */
	| { type: 'load'; html: string };

/** Messages sent from the webview back to the extension host. */
export type FromWebviewMessage =
	/** The webview has finished booting and is ready to receive a `load`. */
	| { type: 'ready' }
	/** The user edited the design; carries the serialized full HTML document. */
	| { type: 'change'; html: string };
