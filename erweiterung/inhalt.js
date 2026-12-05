// Läuft auf ChatGPT, Gemini und Claude. Beobachtet die Seite und schickt das Gespräch an den Hintergrund,
// sobald es sich einige Sekunden nicht mehr ändert (also nicht mitten in einer laufenden Antwort).
(function () {
  const RUHE_MS = 4000;
  let zuletzt = '';
  let timer = null;

  function fingerabdruck(g) {
    const letzte = g.nachrichten.at(-1)?.text || '';
    return `${g.id}|${g.nachrichten.length}|${letzte.length}|${letzte.slice(-80)}`;
  }

  function senden(erzwingen = false) {
    const g = globalThis.MyzelPlattformen.lese(document, location);
    if (!g || !g.nachrichten.length) return { ok: false, grund: 'Kein Gespräch auf dieser Seite gefunden' };
    const f = fingerabdruck(g);
    if (!erzwingen && f === zuletzt) return { ok: true, grund: 'unverändert' };
    zuletzt = f;
    chrome.runtime.sendMessage({ art: 'gespraech', daten: g, erzwingen });
    return { ok: true, nachrichten: g.nachrichten.length };
  }

  function planen() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const { automatisch = true } = await chrome.storage.local.get('automatisch');
      if (automatisch) senden();
    }, RUHE_MS);
  }

  new MutationObserver(planen).observe(document.body, { childList: true, subtree: true, characterData: true });
  planen();

  chrome.runtime.onMessage.addListener((nachricht, _absender, antwort) => {
    if (nachricht?.art === 'jetzt') antwort(senden(true));
  });
})();
