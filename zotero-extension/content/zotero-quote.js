var ZoteroDSHQuote = (function () {
  'use strict';

  const QUOTE_TAG = 'ZOTERO_DSH_QUOTE_V1';
  const QUOTE_COMMENT_PREFIX = '<!--' + QUOTE_TAG + ':';
  const QUOTE_COMMENT_SUFFIX = '-->';
  const LOG_NAME = 'zotero-dsh-chat.log';
  const STYLE_ID = 'zotero-dsh-quote-style';
  const BUTTON_CLASS = 'dsh-quote-button';
  const ICON_QUOTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 11H6.8A2.8 2.8 0 0 1 4 8.2V7h4v4Z"/><path d="M10 11c0 3-1.3 5-3.6 6.2"/><path d="M20 11h-3.2A2.8 2.8 0 0 1 14 8.2V7h4v4Z"/><path d="M20 11c0 3-1.3 5-3.6 6.2"/></svg>';

  let info = { id: '', version: '', rootURI: '' };
  let started = false;
  let readerHandlers = [];
  let logLines = [];
  let logFile = '';
  let logTimer = null;

  function zlog() {
    const args = Array.prototype.slice.call(arguments);
    const text = args.map(function (value) {
      if (value instanceof Error) return value.name + ': ' + value.message + (value.stack ? '\n' + value.stack : '');
      if (typeof value === 'object') {
        try { return JSON.stringify(value); }
        catch (_) { return String(value); }
      }
      return String(value);
    }).join(' ');
    try { Zotero.debug('[Zotero DSH Quote] ' + text); } catch (_) {}
    logLines.push('[' + new Date().toISOString() + '] ' + text);
    if (logLines.length > 200) logLines.shift();
    if (!logFile) return;
    if (logTimer) clearTimeout(logTimer);
    logTimer = setTimeout(function () {
      logTimer = null;
      try { Zotero.File.putContentsAsync(logFile, logLines.join('\n') + '\n').catch(function () {}); }
      catch (_) {}
    }, 120);
  }

  function initLog() {
    try {
      logFile = (Zotero.DataDirectory && Zotero.DataDirectory.dir
        ? Zotero.DataDirectory.dir
        : Services.dirsvc.get('Home', Components.interfaces.nsIFile).path) + '/' + LOG_NAME;
    }
    catch (_) { logFile = ''; }
  }

  function cleanText(value) {
    return String(value || '').replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n').trim();
  }

  function authorText(item) {
    try {
      const creators = item.getCreators() || [];
      const preferred = creators.filter(function (c) { return c && c.creatorType === 'author'; });
      const chosen = preferred.length ? preferred : creators;
      const names = chosen.slice(0, 3).map(function (c) {
        if (!c) return '';
        if (c.name) return String(c.name).trim();
        return [c.firstName, c.lastName].filter(Boolean).join(' ').trim();
      }).filter(Boolean);
      if (!names.length) return '';
      return names.join(', ') + (chosen.length > 3 ? ' 等' : '');
    }
    catch (_) { return ''; }
  }

  function yearOf(item) {
    try {
      const date = String(item.getField('date') || '');
      const match = date.match(/\b(?:19|20)\d{2}\b/);
      return match ? match[0] : '';
    }
    catch (_) { return ''; }
  }

  function quoteTextFrom(payload) {
    const page = payload.pageLabel ? '第 ' + payload.pageLabel + ' 页' : '';
    let head = 'Zotero 引用';
    if (payload.title) head += '｜《' + payload.title + '》';
    if (page) head += ' · ' + page;
    const lines = [head];
    const byline = [payload.authors, payload.year].filter(Boolean).join(' · ');
    if (byline) lines.push(byline);
    if (payload.path) lines.push('PDF: ' + payload.path);
    if (payload.itemUri) lines.push('Zotero 条目: ' + payload.itemUri);
    lines.push('', '原文：', payload.text);
    return lines.join('\n');
  }

  async function buildQuotePayload(annotation, reader) {
    const text = cleanText(annotation && annotation.text);
    if (!text) throw new Error('选中的文字为空。');
    const attachment = Zotero.Items.get(reader.itemID);
    if (!attachment) throw new Error('找不到这篇 PDF 的 Zotero 条目。');
    const item = attachment.parentItem || attachment;

    let path = '';
    try {
      const resolved = await attachment.getFilePathAsync();
      if (typeof resolved === 'string') path = resolved;
    }
    catch (error) { zlog('getFilePathAsync failed', error); }

    let pageLabel = String(annotation.pageLabel || '').trim();
    const pageIndex = annotation.position && Number.isInteger(annotation.position.pageIndex)
      ? annotation.position.pageIndex
      : null;
    if (!pageLabel && Number.isInteger(pageIndex)) pageLabel = String(pageIndex + 1);

    const title = String(item.getField('title') || attachment.getField('title') || '').trim();
    const authors = authorText(item);
    let itemUri = '';
    try {
      if (item.key) itemUri = 'zotero://select/library/items/' + item.key;
    }
    catch (_) {}

    const payload = {
      v: 1,
      text: text,
      title: title,
      authors: authors,
      year: yearOf(item),
      pageLabel: pageLabel,
      pageIndex: pageIndex,
      path: path,
      itemKey: String(item.key || ''),
      attachmentKey: String(attachment.key || ''),
      itemUri: itemUri,
      attachmentUri: attachment.key && Number.isInteger(pageIndex)
        ? 'zotero://open-pdf/library/items/' + attachment.key + '?page=' + (pageIndex + 1)
        : '',
    };
    payload.quoteText = quoteTextFrom(payload);
    return payload;
  }

  function clipboardTextFrom(payload) {
    const quoted = String(payload.quoteText || quoteTextFrom(payload))
      .split('\n').map(function (line) { return '> ' + line; }).join('\n');
    const comment = QUOTE_COMMENT_PREFIX + encodeURIComponent(JSON.stringify(payload)) + QUOTE_COMMENT_SUFFIX;
    return quoted + '\n' + comment;
  }

  function clearReaderSelection(reader, win) {
    const visit = function (w, depth) {
      try { const selection = w.getSelection(); if (selection) selection.removeAllRanges(); } catch (_) {}
      if (depth <= 0) return;
      try { for (let i = 0; i < w.frames.length; i++) visit(w.frames[i], depth - 1); } catch (_) {}
    };
    try { visit(win, 5); } catch (_) {}
    try {
      const internal = reader && reader._internalReader;
      for (const view of [internal && internal._primaryView, internal && internal._secondaryView]) {
        const options = view && view._options;
        if (options && typeof options.onSetSelectionPopup === 'function') options.onSetSelectionPopup(null);
      }
    }
    catch (error) { zlog('clearReaderSelection failed', error); }
  }

  function injectStyle(doc) {
    try {
      if (doc.getElementById(STYLE_ID)) return;
      const style = doc.createElement('style');
      style.id = STYLE_ID;
      style.textContent = [
        '.dsh-quote-button {',
        '  width: 100% !important; height: 25px !important;',
        '  display: flex !important; align-items: center; justify-content: center; gap: 4px;',
        '  border-radius: 5px !important;',
        '  background: var(--accent-blue, #2563eb) !important;',
        '  color: #fff !important;',
        '  font-size: 11.5px !important; line-height: 1 !important;',
        '  text-align: center; cursor: pointer !important;',
        '}',
        '.dsh-quote-button:hover { filter: brightness(1.06); }',
        '.dsh-quote-button:disabled { opacity: .65; cursor: default !important; }',
        '.dsh-quote-button svg { width: 13px; height: 13px; flex: 0 0 auto; }',
      ].join('\n');
      (doc.head || doc.documentElement).appendChild(style);
    }
    catch (error) { zlog('injectStyle failed', error); }
  }

  function showNotice(headline, description) {
    try {
      const pw = new Zotero.ProgressWindow();
      pw.changeHeadline(headline);
      pw.addDescription(description);
      pw.show();
      pw.startCloseTimer(4000);
    }
    catch (error) { zlog('showNotice failed', error); }
  }

  async function quoteFromButton(annotation, reader, button) {
    if (button && button.dataset.busy === '1') return;
    if (button) {
      button.dataset.busy = '1';
      button.disabled = true;
      button.textContent = '正在复制…';
    }
    try {
      const payload = await buildQuotePayload(annotation, reader);
      const text = clipboardTextFrom(payload);
      Zotero.Utilities.Internal.copyTextToClipboard(text);
      zlog('copied quote', { title: payload.title, page: payload.pageLabel, path: payload.path, textLength: payload.text.length });
      clearReaderSelection(reader, reader._iframeWindow && reader._iframeWindow);
      showNotice('已复制 Zotero 引用', '请手动切到 DSH，选好对话后在输入框按 ⌘V（Windows/Linux 按 Ctrl+V）。');
      if (button && button.isConnected) {
        button.disabled = false;
        button.dataset.busy = '0';
        button.innerHTML = ICON_QUOTE + '<span>引用到 DSH</span>';
      }
    }
    catch (error) {
      zlog('quoteFromButton failed', error);
      showNotice('Zotero 引用失败', String(error && error.message || error));
      if (button && button.isConnected) {
        button.disabled = false;
        button.dataset.busy = '0';
        button.innerHTML = ICON_QUOTE + '<span>引用到 DSH</span>';
      }
    }
  }

  function onRenderTextSelectionPopup(event) {
    try {
      const annotation = event.params && event.params.annotation;
      const text = cleanText(annotation && annotation.text);
      if (!text) return;
      const doc = event.doc;
      injectStyle(doc);
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = BUTTON_CLASS;
      button.title = '把选中的原文复制为 Zotero 引用';
      button.innerHTML = ICON_QUOTE + '<span>引用到 DSH</span>';
      button.addEventListener('click', function (clickEvent) {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        void quoteFromButton(annotation, event.reader, button);
      });
      event.append(button);
    }
    catch (error) { zlog('onRenderTextSelectionPopup failed', error); }
  }

  async function startup(pluginInfo) {
    if (started) return;
    started = true;
    info = pluginInfo || info;
    initLog();
    zlog('startup', info.version);
    readerHandlers = [['renderTextSelectionPopup', onRenderTextSelectionPopup]];
    for (const [type, handler] of readerHandlers) {
      Zotero.Reader.registerEventListener(type, handler, info.id);
    }
  }

  function shutdown() {
    started = false;
    if (logTimer) { clearTimeout(logTimer); logTimer = null; }
    for (const [type, handler] of readerHandlers) {
      try { Zotero.Reader.unregisterEventListener(type, handler); } catch (_) {}
    }
    readerHandlers = [];
    try {
      for (const reader of Zotero.Reader._readers || []) {
        try {
          const d = reader._iframeWindow && reader._iframeWindow.document;
          if (!d) continue;
          const style = d.getElementById(STYLE_ID); if (style) style.remove();
          for (const node of d.querySelectorAll('.dsh-quote-button')) node.remove();
        }
        catch (_) {}
      }
    }
    catch (_) {}
    info = { id: '', version: '', rootURI: '' };
  }

  return {
    startup: startup,
    shutdown: shutdown,
    _api: { buildQuotePayload: buildQuotePayload, clipboardTextFrom: clipboardTextFrom },
  };
})();
