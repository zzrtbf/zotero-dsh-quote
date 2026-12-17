/**
 * Zotero DSH Quote — bootstrap entry.
 * Only the reader's text-selection popup is used; there is no sidebar.
 */

var ZoteroDSHQuote;

function install(data, reason) {}

async function startup({ id, version, rootURI, resourceURI }, reason) {
  await Zotero.initializationPromise;
  if (!rootURI) rootURI = resourceURI.spec;
  if (!rootURI.endsWith('/')) rootURI += '/';

  Services.scriptloader.loadSubScript(rootURI + 'content/zotero-quote.js');
  Zotero.ZoteroDSHQuote = ZoteroDSHQuote;
  await ZoteroDSHQuote.startup({ id, version, rootURI });
}

async function onMainWindowLoad({ window }, reason) {}
async function onMainWindowUnload({ window }, reason) {}

function shutdown(data, reason) {
  try {
    if (typeof ZoteroDSHQuote !== 'undefined' && ZoteroDSHQuote) {
      ZoteroDSHQuote.shutdown();
    }
  }
  catch (error) {
    try { Zotero.debug('Zotero DSH Quote shutdown error: ' + error); } catch (_) {}
  }
}

function uninstall(data, reason) {}
