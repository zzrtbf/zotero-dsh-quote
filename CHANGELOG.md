# Changelog

## 2.0.1 / DSH plugin 1.0.1 — 2026-12-17

- Removed the automatic Zotero-to-browser switch after “引用到 DSH”.
- Removed the automatic “create a conversation in zotero-paper-chat when none is current” fallback.
- The DSH plugin now only handles paste in the already-current main conversation; otherwise normal paste is left untouched.
- README screenshots were cropped to the function-only areas (no browser chrome, workspace or conversation list).

## 2.0.0 / DSH plugin 1.0.0 — 2026-12-17

- Replaced the Zotero sidebar with the clipboard quote flow.
- Added the DSH Web client plugin: intercepts the clipboard quote and calls native `inputActions.insertQuote`.
- Quote carries: paper title, authors/year, page label, selected text, Zotero item URI and absolute PDF path.
- Zotero extension 2.0.0 removed the toolbar button, sidebar and all DSH API credentials/state.

## 1.0.6 and earlier

- Earlier versions included a Zotero sidebar with DSH chat, workspace/model selectors and KaTeX rendering. That code is not part of this repository.
