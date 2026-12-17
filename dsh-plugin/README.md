# dsh-zotero-quote

A tiny DSH Web client plugin for the companion Zotero extension in [`../zotero-extension/`](../zotero-extension/) (manifest id `zotero-dsh-chat@local`, version 2.0.1).

When Zotero copies a selection with its `引用到 DSH` button, the clipboard contains a readable Markdown quote plus an HTML-comment payload. This plugin listens for the paste in the focused DSH composer, parses that payload, and calls DSH's native

```js
inputActions.insertQuote(quoteText, summary)
```

so the draft shows the normal blue quote mark and quote preview, with the full Zotero excerpt in the hover popover. The quote text includes the paper title, page, authors/year, PDF path, Zotero item URI and original excerpt.

It does not create, switch, or choose conversations. It only intercepts the main current conversation composer; if there is no current session, or the composer belongs to another session occurrence, it leaves the paste untouched for the normal plain-text handler.

Install with DSH Web → Plugins → Add plugin → this directory, or with `plugin_manager install_bundle` targeting this directory. It is a client-only bundle: `client.js` exports the module-loader entry and `index.js` is an empty host half.

No DSH credentials/token are needed. The payload is local-only and includes local file paths by design.
