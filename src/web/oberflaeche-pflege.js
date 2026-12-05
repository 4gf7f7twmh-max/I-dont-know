// Oberfläche ⌘9 Pflege: Bezüge, Duplikate, Regeln, Läufe mit Rückgängig. Ohne Imports eingesetzt.

export async function pflegeAnsicht(ui, erstmals, { oeffneNotiz }) {
  const { h, api, melde, fehler, zeitText, bestaetigen } = ui;
  const wurzel = document.querySelector('#pflege-inhalt');
  if (erstmals) {
    wurzel.replaceChildren(
      h('p', { class: 'klein leise' }, 'Vorschläge ändern nichts, bis du sie annimmst. Jede Ausführung ist ein Lauf und lässt sich rückgängig machen.'),
      h('h2', {}, 'Bezüge zwischen Notizen'), h('div', { id: 'pf-bezuege', class: 'spalte' }),
      h('h2', {}, 'Mögliche Duplikate'), h('div', { id: 'pf-duplikate', class: 'spalte' }),
      h('h2', {}, 'Regeln'), h('div', { id: 'pf-regeln', class: 'spalte' }),
      h('h2', {}, 'Läufe'), h('div', { id: 'pf-laeufe', class: 'spalte' }));
  }
  await Promise.all([bezuege(), duplikate(), regeln(), laeufe()]);

  const notizLink = (id, titel) => h('a', { href: '#', onclick: (e) => { e.preventDefault(); oeffneNotiz(id); } }, titel);

  async function bezuege(liste) {
    liste = liste || await api('/api/pflege/bezuege');
    wurzel.querySelector('#pf-bezuege').replaceChildren(
      h('div', {}, h('button', { class: 'klein', onclick: async () => { const r = await api('/api/pflege/bezuege', { methode: 'POST', koerper: {} }); melde(`${r.neu} neue Vorschläge`); bezuege(r.offen); } }, 'Vorschläge suchen')),
      liste.length ? h('table', { class: 'tabelle' }, h('tbody', {}, liste.map((p) => h('tr', {},
        h('td', {}, notizLink(p.a_id, p.a_titel), ' ↔ ', notizLink(p.b_id, p.b_titel), h('div', { class: 'klein leise' }, p.grund)),
        h('td', { class: 'klein' }, p.aehnlichkeit.toFixed(2)),
        h('td', {}, h('button', { class: 'klein', onclick: () => entscheiden(p, 'angenommen') }, 'Annehmen'), ' ', h('button', { class: 'klein', onclick: () => entscheiden(p, 'abgelehnt') }, 'Ablehnen'))))))
        : h('p', { class: 'leise klein' }, 'Keine offenen Bezüge.'));
  }
  async function entscheiden(p, entscheidung) {
    await api('/api/pflege/bezug', { methode: 'POST', koerper: { a: p.a_id, b: p.b_id, entscheidung } }).catch(fehler);
    bezuege(); laeufe();
  }

  async function duplikate(liste) {
    liste = liste || await api('/api/pflege/duplikate');
    wurzel.querySelector('#pf-duplikate').replaceChildren(
      h('div', {}, h('button', { class: 'klein', onclick: async () => { const r = await api('/api/pflege/duplikate', { methode: 'POST', koerper: {} }); melde(`${r.neu} neue Paare`); duplikate(r.offen); } }, 'Duplikate suchen')),
      liste.length ? h('table', { class: 'tabelle' }, h('tbody', {}, liste.map((p) => h('tr', {},
        h('td', {}, notizLink(p.a_id, p.a_titel), ' = ', notizLink(p.b_id, p.b_titel)),
        h('td', { class: 'klein' }, p.aehnlichkeit.toFixed(2)),
        h('td', {}, h('button', { class: 'klein', onclick: () => vorschau(p).catch(fehler) }, 'Vorschau'))))))
        : h('p', { class: 'leise klein' }, 'Keine offenen Duplikate.'));
  }
  async function vorschau(p) {
    const v = await api(`/api/pflege/duplikat?a=${encodeURIComponent(p.a_id)}&b=${encodeURIComponent(p.b_id)}`);
    const d = h('dialog', {}, h('div', { class: 'spalte' },
      h('strong', {}, `„${v.bleibt.titel}“ bleibt, „${v.geht.titel}“ geht in den Papierkorb und wird Alias.`),
      h('pre', { style: 'max-height:50vh;white-space:pre-wrap' }, v.text),
      h('div', { class: 'zeile' }, h('span', { class: 'wachsen' }), h('button', { onclick: () => d.close() }, 'Abbrechen'),
        h('button', { class: 'primaer', onclick: async () => { await api('/api/pflege/duplikat', { methode: 'POST', koerper: { a: p.a_id, b: p.b_id } }).catch(fehler); d.close(); melde('Zusammengeführt'); duplikate(); laeufe(); } }, 'Zusammenführen'))));
    document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
  }

  async function regeln() {
    const r = await api('/api/pflege/regeln');
    const ta = h('textarea', { rows: 8, spellcheck: 'false', style: 'font-family:ui-monospace,monospace' }, JSON.stringify(r.regeln, null, 2));
    const plan = h('div', {});
    const zeigePlan = (p) => plan.replaceChildren(p.length ? h('table', { class: 'tabelle klein' }, h('tbody', {}, p.map((s) => h('tr', {}, h('td', {}, s.regel || ''), h('td', {}, s.pfad), h('td', {}, s.aktion), h('td', {}, typeof s.wert === 'object' ? JSON.stringify(s.wert) : String(s.wert)))))) : h('p', { class: 'leise klein' }, 'Probelauf: nichts zu tun.'));
    zeigePlan(r.plan);
    wurzel.querySelector('#pf-regeln').replaceChildren(
      h('p', { class: 'klein leise' }, 'Format: [{"name":"…","wenn":{"ordner":"Eingang","tag":"…","titelEnthaelt":"…","ohneTags":true},"dann":{"tagHinzu":"…","tagEntfernen":"…","verschiebeNach":"…","eigenschaft":{"status":"neu"}}}]'),
      ta,
      h('div', { class: 'zeile' },
        h('button', { class: 'klein', onclick: async () => { let liste; try { liste = JSON.parse(ta.value); } catch (e) { fehler(new Error(`Kein gültiges JSON: ${e.message}`)); return; } const x = await api('/api/pflege/regeln', { methode: 'PUT', koerper: { regeln: liste } }).catch(fehler); if (x) { zeigePlan(x.plan); melde('Regeln gespeichert'); } } }, 'Speichern und Probelauf'),
        h('button', { class: 'klein primaer', onclick: async () => { if (!(await bestaetigen('Geplante Schritte jetzt ausführen?'))) return; const x = await api('/api/pflege/ausfuehren', { methode: 'POST' }).catch(fehler); if (x) { melde(`${x.schritte} Schritte${x.fehler.length ? `, ${x.fehler.length} Fehler` : ''}`); regeln(); laeufe(); } } }, 'Ausführen')),
      plan);
  }

  async function laeufe() {
    const l = await api('/api/pflege/laeufe');
    wurzel.querySelector('#pf-laeufe').replaceChildren(l.length ? h('table', { class: 'tabelle klein' }, h('tbody', {}, l.map((x) => h('tr', {},
      h('td', {}, zeitText(x.erstellt_am)), h('td', {}, x.art), h('td', {}, x.beschreibung), h('td', {}, `${x.schritte.length} Schritte`),
      h('td', {}, h('span', { class: `marke ${x.status === 'ausgefuehrt' ? 'gut' : x.status === 'teilweise' ? 'warn' : ''}` }, x.status)),
      h('td', {}, x.status === 'ausgefuehrt' ? h('button', { class: 'klein', onclick: async () => { if (!(await bestaetigen(`Lauf „${x.beschreibung}“ rückgängig machen?`))) return; const r = await api('/api/pflege/rueckgaengig', { methode: 'POST', koerper: { id: x.id } }).catch(fehler); if (r) { melde(r.status === 'teilweise' ? 'Teilweise rückgängig gemacht' : 'Rückgängig gemacht'); laeufe(); bezuege(); duplikate(); } } }, 'Rückgängig') : null)))))
      : h('p', { class: 'leise klein' }, 'Noch keine Läufe.'));
  }
}
