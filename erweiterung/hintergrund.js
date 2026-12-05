// Hintergrund (Service Worker): spricht mit dem lokalen Myzel-Dienst. Adresse und Schlüssel stehen in den Optionen;
// den Schlüssel kopiert die Myzel-App über „Browser-Erweiterung einrichten“ in die Zwischenablage.
const STANDARD = { adresse: 'http://127.0.0.1:4747', schluessel: '' };

async function einstellungen() {
  const e = await chrome.storage.local.get(['adresse', 'schluessel']);
  return { ...STANDARD, ...Object.fromEntries(Object.entries(e).filter(([, v]) => v)) };
}

async function anMyzel(pfad, koerper) {
  const { adresse, schluessel } = await einstellungen();
  if (!schluessel) throw new Error('Schlüssel fehlt: in den Optionen der Erweiterung eintragen');
  const antwort = await fetch(`${adresse.replace(/\/$/, '')}${pfad}`, {
    method: koerper ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', 'x-myzel-schluessel': schluessel },
    body: koerper ? JSON.stringify(koerper) : undefined,
  });
  const daten = await antwort.json().catch(() => ({}));
  if (!antwort.ok) throw new Error(daten.fehler || `Myzel antwortet mit ${antwort.status}`);
  return daten;
}

function zeigen(tabId, text, farbe) {
  if (tabId == null) return;
  chrome.action.setBadgeBackgroundColor({ tabId, color: farbe });
  chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }), 4000);
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'myzel-markierung', title: 'Markierung in Myzel speichern', contexts: ['selection'] });
  einstellungen().then((e) => { if (!e.schluessel) chrome.runtime.openOptionsPage(); });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'myzel-markierung') return;
  try {
    await anMyzel('/api/erweiterung/markierung', { text: info.selectionText, titel: tab?.title, url: info.pageUrl });
    zeigen(tab?.id, '✓', '#2e7d32');
  } catch (e) { console.warn('Myzel:', e.message); zeigen(tab?.id, '!', '#c62828'); }
});

chrome.runtime.onMessage.addListener((nachricht, absender) => {
  if (nachricht?.art !== 'gespraech') return;
  anMyzel('/api/erweiterung/gespraech', nachricht.daten)
    .then((r) => { if (r.neu || r.aktualisiert || nachricht.erzwingen) zeigen(absender.tab?.id, '✓', '#2e7d32'); })
    .catch((e) => { console.warn('Myzel:', e.message); zeigen(absender.tab?.id, '!', '#c62828'); });
});

// Klick auf das Symbol: Gespräch sofort speichern; auf anderen Seiten die Optionen öffnen.
chrome.action.onClicked.addListener(async (tab) => {
  const { schluessel } = await einstellungen();
  if (!schluessel) return chrome.runtime.openOptionsPage();
  try {
    const r = await chrome.tabs.sendMessage(tab.id, { art: 'jetzt' });
    if (!r?.ok) zeigen(tab.id, '?', '#ef6c00');
  } catch { chrome.runtime.openOptionsPage(); }
});
