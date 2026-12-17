// DSH Web client plugin: turn a Zotero clipboard payload into DSH's native draft quote.
// The composer quote is the same `inputActions.insertQuote(text, summary)` path
// used by DSH's own message-quote feature, so it gets the blue quote mark and
// atomic remove/undo behaviour instead of a second, visual imitation.

window.__ModuleLoader__.load({
  id: '@local/dsh-zotero-quote',
  factory() {
    const QUOTE_MARK = '<!--ZOTERO_DSH_QUOTE_V1:'
    /**
     * Parse the plain-text payload copied by Zotero.  The payload is JSON.
     * Anything without the exact envelope is ordinary clipboard text.
     * @param {string} raw
     */
    function parsePayload(raw) {
      const text = String(raw || '').replace(/\r\n?/g, '\n')
      const at = text.lastIndexOf(QUOTE_MARK)
      if (at < 0) return null
      const end = text.indexOf('-->', at + QUOTE_MARK.length)
      if (end < 0) return null
      try {
        const value = JSON.parse(decodeURIComponent(text.slice(at + QUOTE_MARK.length, end).trim()))
        if (!value || value.v !== 1 || typeof value.text !== 'string' || !value.text.trim()) return null
        return value
      }
      catch {
        return null
      }
    }

    /** QuoteSummary shown in DSH's composer (the full text is what gets sent). */
    function summaryFor(q) {
      const body = String(q.text).trim()
      const detail = []
      if (q.pageLabel) detail.push('第 ' + q.pageLabel + ' 页')
      if (q.path) detail.push(q.path)
      return {
        label: 'Zotero 引用',
        title: q.title || 'Zotero 原文',
        detail: detail.join(' · '),
        body,
      }
    }

    /** The Markdown blockquote text that is both displayed and sent to the model. */
    function quoteTextFor(q) {
      if (typeof q.quoteText === 'string' && q.quoteText.trim()) return q.quoteText
      const heading = [q.title ? '《' + q.title + '》' : '', q.pageLabel ? '第 ' + q.pageLabel + ' 页' : '']
        .filter(Boolean).join(' · ')
      const lines = [heading || 'Zotero 引用']
      const byline = [q.authors, q.year].filter(Boolean).join(' · ')
      if (byline) lines.push(byline)
      if (q.path) lines.push('PDF: ' + q.path)
      if (q.itemUri) lines.push('Zotero 条目: ' + q.itemUri)
      lines.push('', q.text.trim())
      return lines.join('\n')
    }

    function targetInput(event) {
      const target = event.target
      return target && typeof target.closest === 'function'
        ? target.closest('[data-composer-input]')
        : null
    }

    /**
     * Put the quote into the current session.  It never creates, switches, or
     * ignores the user's explicit conversation choice: if there is no current
     * session, this returns false and the normal paste handler handles the text.
     * @param {any} ctx
     * @param {any} q
     */
    function insertIntoCurrent(ctx, q) {
      const snap = ctx.uiSession.adapter.current.getSnapshot()
      const actions = snap.props && snap.props.inputActions
      if (!snap.key || !actions) return false
      try {
        const accepted = actions.insertQuote(quoteTextFor(q), summaryFor(q))
        if (!accepted) console.warn('[dsh-zotero-quote] input not in plain mode; quote was not inserted')
        return accepted
      }
      catch (error) {
        console.warn('[dsh-zotero-quote] insertQuote failed', error)
        return false
      }
    }

    function apply(ctx) {
      const onPaste = (event) => {
        const clipboard = event.clipboardData
        if (!clipboard) return
        const raw = clipboard.getData('text/plain')
        const q = parsePayload(raw)
        if (!q) return
        const input = targetInput(event)
        if (!input) return
        if (typeof event.isTrusted === 'boolean' && !event.isTrusted) return

        // Only the main (current) conversation composer takes a quote.  A composer
        // embedded for another session occurrence keeps normal plain-text paste.
        const currentSnap = ctx.uiSession.adapter.current.getSnapshot()
        const occurrence = input.closest('[data-conversation-session]')
        const occurrenceId = occurrence && occurrence.getAttribute('data-conversation-session')
        if (currentSnap.key && occurrenceId && occurrenceId !== currentSnap.key) return

        if (!insertIntoCurrent(ctx, q)) return
        event.preventDefault()
        event.stopImmediatePropagation()
      }
      document.addEventListener('paste', onPaste, true)
      ctx.effect(() => () => document.removeEventListener('paste', onPaste, true), 'zotero-quote: paste listener')
      console.info('[dsh-zotero-quote] ready')
    }

    return {
      inject: ['uiSession'],
      apply,
    }
  },
})
