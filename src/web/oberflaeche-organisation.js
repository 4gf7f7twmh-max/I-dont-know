// Oberfläche: Papierkorb, unverlinkte Ziele (Platzhalter) und Import per Ziehen und Ablegen.
// Wird ohne Imports in oberflaeche.html eingesetzt; alles läuft über ui.api.

export function organisationEinrichten(ui, { oeffneNotiz, notizenLaden }) {
  const { h, api, qs, melde, fehler, zeitText } = ui;
  const leiste = document.querySelector('#notiz-favoriten');
  const knoepfe = h('div', { class: 'zeile' },
    h('button', { class: 'klein', onclick: () => papierkorb().catch(fehler) }, 'Papierkorb'),
    h('button', { class: 'klein', onclick: () => platzhalter().catch(fehler) }, 'Offene Links'),
    h('button', { class: 'klein', onclick: () => importDialog() }, 'Importieren'));
  leiste.before(knoepfe);

  function dialog(titel, ...inhalt) {
    const d = h('dialog', {}, h('div', { class: 'zeile' }, h('strong', { class: 'wachsen' }, titel), h('button', { class: 'klein', onclick: () => d.close() }, 'Schließen')), ...inhalt);
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.showModal();
    return d;
  }

  async function papierkorb() {
    const liste = await api('/api/papierkorb');
    const d = dialog('Papierkorb (.trash)', liste.length
      ? h('ul', { class: 'liste' }, liste.map((p) => h('li', {}, h('span', { class: 'wachsen' }, p.pfad), h('span', { class: 'klein leise' }, zeitText(p.geaendert)),
        h('button', { class: 'klein', onclick: async () => { const n = await api('/api/papierkorb/wiederherstellen', { methode: 'POST', koerper: { pfad: p.pfad } }).catch(fehler); if (n) { d.close(); await notizenLaden(); oeffneNotiz(n.id); melde('Wiederhergestellt'); } } }, 'Wiederherstellen'))))
      : h('p', { class: 'leise' }, 'Der Papierkorb ist leer.'));
    return d;
  }

  async function platzhalter() {
    const liste = await api('/api/platzhalter');
    dialog('Links ohne Ziel', liste.length
      ? h('ul', { class: 'liste' }, liste.map((p) => h('li', { onclick: () => { document.querySelector('dialog[open]')?.close(); oeffneNotiz(p.name); } }, h('span', { class: 'wachsen' }, p.name), h('span', { class: 'marke' }, `${p.verweise}×`))))
      : h('p', { class: 'leise' }, 'Alle Links haben ein Ziel.'));
  }

  async function importiere(datei) {
    const name = datei.name || 'datei';
    if (/\.json$/i.test(name)) {
      const daten = JSON.parse(await datei.text());
      const r = await api('/api/import/chat', { methode: 'POST', koerper: { daten, projekt: ui.zustand.projekt || undefined } });
      melde(`${name}: ${r.format}, ${r.neu} neu, ${r.aktualisiert} aktualisiert, ${r.unveraendert} unverändert`);
      return;
    }
    const r = await api(`/api/import/dokument${qs({ name, projekt: ui.zustand.projekt })}`, { methode: 'POST', roh: await datei.arrayBuffer(), typ: datei.type || 'application/octet-stream' });
    melde(`${name} als Notiz „${r.titel}“ importiert`);
    await notizenLaden();
    return r;
  }

  function importDialog() {
    const datei = h('input', { type: 'file', multiple: true, accept: '.json,.pdf,.md,.txt,.html,.htm' });
    const url = h('input', { placeholder: 'https://… (Webseite als Quelle)', style: 'width:100%' });
    const d = dialog('Importieren',
      h('p', { class: 'klein leise' }, 'Chat-Exporte (ChatGPT, Claude, Gemini) als JSON werden Kontext-Einträge. PDF, Markdown, Text und Webseiten werden Notizen im Ordner „Quellen“. Dateien lassen sich auch einfach ins Fenster ziehen.'),
      datei, url,
      h('div', { class: 'zeile', style: 'margin-top:8px' }, h('span', { class: 'wachsen' }), h('button', { class: 'primaer', onclick: async () => {
        try {
          for (const f of datei.files) await importiere(f);
          if (url.value.trim()) { const r = await api('/api/import/dokument', { methode: 'POST', koerper: { url: url.value.trim(), projekt: ui.zustand.projekt || undefined } }); melde(`Webseite als „${r.titel}“ importiert`); await notizenLaden(); }
          d.close();
        } catch (e) { fehler(e); }
      } }, 'Importieren')));
  }

  // Ziehen und Ablegen: Bilder in den Editor (eigener Handler), alles andere als Import.
  addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
  addEventListener('drop', async (e) => {
    const dateien = [...(e.dataTransfer?.files || [])];
    if (!dateien.length) return;
    e.preventDefault();
    const imEditor = e.target.closest?.('#notiz-editor');
    for (const f of dateien) {
      try {
        if (imEditor && /^(image|audio|video)\//.test(f.type)) {
          const r = await api(`/api/anhang${qs({ name: f.name })}`, { methode: 'POST', roh: await f.arrayBuffer(), typ: f.type });
          ui.zustand.editorEinfuegen?.(`${r.link}\n`);
        } else await importiere(f);
      } catch (err) { fehler(err); }
    }
  });
}
