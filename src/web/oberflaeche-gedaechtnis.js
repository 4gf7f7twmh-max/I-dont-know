// Oberfläche ⌘7 Gedächtnis: Einträge durchsuchen, Relevanz und Zeitverlauf, Fakten ersetzen,
// Verdichtung, Wissens-Vorschläge, Sicherungen und Export. Ohne Imports eingesetzt.

export async function gedaechtnisAnsicht(ui, erstmals, { netzTafelOeffnen }) {
  const { h, api, qs, melde, fehler, zeitText, bestaetigen, zeigeMarkdown, zustand } = ui;
  const wurzel = document.querySelector('#gedaechtnis-inhalt');
  if (erstmals) {
    wurzel.replaceChildren(
      h('div', { class: 'zeile' },
        h('input', { id: 'gd-suche', type: 'search', placeholder: 'Gedächtnis durchsuchen (Netzsuche) …', class: 'wachsen' }),
        h('select', { id: 'gd-art' }, ['', 'fakt', 'kontext', 'recherche', 'ergebnis', 'aufgabe', 'notiz'].map((a) => h('option', { value: a }, a || 'Alle Arten'))),
        h('button', { class: 'primaer', id: 'gd-los' }, 'Suchen'),
        h('button', { id: 'gd-neu' }, '＋ Eintrag')),
      h('div', { class: 'zeile', style: 'align-items:flex-start;margin-top:12px' },
        h('div', { class: 'wachsen spalte', id: 'gd-liste', style: 'max-width:520px' }),
        h('div', { class: 'wachsen spalte', id: 'gd-detail' })),
      h('h2', {}, 'Verdichtung'), h('div', { id: 'gd-verdichtung', class: 'spalte' }),
      h('h2', {}, 'Wissens-Vorschläge'), h('div', { id: 'gd-vorschlaege', class: 'spalte' }),
      h('h2', {}, 'Sicherungen'), h('div', { id: 'gd-sicherung', class: 'spalte' }));
    const suchen = () => liste().catch(fehler);
    wurzel.querySelector('#gd-los').addEventListener('click', suchen);
    wurzel.querySelector('#gd-suche').addEventListener('keydown', (e) => { if (e.key === 'Enter') suchen(); });
    wurzel.querySelector('#gd-art').addEventListener('change', suchen);
    wurzel.querySelector('#gd-neu').addEventListener('click', () => neuerEintrag().catch(fehler));
  }
  await Promise.all([liste(), verdichtung(), vorschlaege(), sicherungen()]);

  async function liste() {
    const q = wurzel.querySelector('#gd-suche').value.trim();
    const art = wurzel.querySelector('#gd-art').value;
    const daten = q ? await api(`/api/suche${qs({ q, projekt: zustand.projekt, art, modus: 'netz' })}`)
      : await api(`/api/eintraege${qs({ projekt: zustand.projekt, art, limit: 60 })}`);
    const eintraege = Array.isArray(daten) ? daten : daten.treffer || daten.eintraege || [];
    wurzel.querySelector('#gd-liste').replaceChildren(eintraege.length
      ? h('ul', { class: 'liste' }, eintraege.map((e) => h('li', { onclick: () => detail(e.id).catch(fehler) }, h('span', { class: 'marke' }, e.art), h('span', { class: 'wachsen' }, e.titel), h('span', { class: 'klein leise' }, zeitText(e.geaendert_am)))))
      : h('p', { class: 'leise' }, q ? 'Keine Treffer.' : 'Noch keine Einträge.'));
  }

  async function detail(id) {
    const [e, rel, zeit] = await Promise.all([api(`/api/eintrag/${encodeURIComponent(id)}`), api(`/api/relevanz/${encodeURIComponent(id)}`), api(`/api/zeitverlauf/${encodeURIComponent(id)}`).catch(() => null)]);
    const md = h('div', { class: 'md' });
    zeigeMarkdown(md, e.inhalt || '');
    const stufe = h('select', {}, ['angeheftet', 'hoch', 'normal', 'niedrig', 'archiv'].map((s) => h('option', { value: s, selected: s === rel.stufe }, s)));
    stufe.addEventListener('change', async () => { await api(`/api/relevanz/${encodeURIComponent(id)}`, { methode: 'POST', koerper: { stufe: stufe.value } }).catch(fehler); detail(id); });
    const ereignisse = zeit?.ereignisse || [];
    wurzel.querySelector('#gd-detail').replaceChildren(h('div', { class: 'karte spalte' },
      h('div', { class: 'klein leise' }, `${e.art} · ${e.projekt} · ${e.quelle} · ${e.vertraulich} · Rev ${e.rev}`),
      h('h3', { style: 'margin:0' }, e.titel), md,
      h('div', { class: 'zeile klein' }, 'Relevanz', h('strong', {}, rel.relevanz.toFixed(2)), stufe,
        h('span', { class: 'leise' }, `${rel.abrufe} Abrufe · ${Math.round(rel.alterTage)} Tage · ${rel.zeitStatus}`)),
      ereignisse.length ? h('details', {}, h('summary', { class: 'klein leise' }, 'Zeitverlauf'), h('ul', { class: 'liste klein' }, ereignisse.map((x) => h('li', {}, h('span', { class: 'leise' }, zeitText(x.zeit)), x.art, x.titel ? ` · ${x.titel}` : '')))) : null,
      h('div', { class: 'zeile' },
        h('button', { class: 'klein', onclick: () => netzTafelOeffnen(id) }, 'Im Netz zeigen'),
        e.art === 'fakt' ? h('button', { class: 'klein', onclick: () => faktErsetzen(e).catch(fehler) }, 'Fakt ersetzen') : null,
        e.art !== 'notiz' ? h('button', { class: 'klein', onclick: () => bearbeiten(e).catch(fehler) }, 'Bearbeiten') : null,
        h('button', { class: 'klein gefahr', onclick: async () => { if (await bestaetigen(`„${e.titel}“ löschen? Der Eintrag bleibt in der Historie.`)) { await api(`/api/eintrag/${encodeURIComponent(id)}`, { methode: 'DELETE' }); wurzel.querySelector('#gd-detail').replaceChildren(); liste(); } } }, 'Löschen'))));
  }

  function formular(titel, felder, ok) {
    const d = h('dialog', {}, h('form', { method: 'dialog', class: 'spalte', style: 'min-width:480px' }, h('strong', {}, titel), ...felder.map((f) => f.el),
      h('div', { class: 'zeile' }, h('span', { class: 'wachsen' }), h('button', { value: '' }, 'Abbrechen'), h('button', { class: 'primaer', value: 'ok' }, 'Speichern'))));
    document.body.append(d);
    d.addEventListener('close', async () => { if (d.returnValue === 'ok') await Promise.resolve(ok(Object.fromEntries(felder.map((f) => [f.name, f.el.value])))).catch(fehler); d.remove(); });
    d.showModal();
  }
  const feld = (name, wert = '', mehrzeilig = false, extra = {}) => ({ name, el: mehrzeilig ? h('textarea', { rows: 8, placeholder: name, ...extra }, wert) : h('input', { placeholder: name, value: wert, ...extra }) });

  async function neuerEintrag() {
    formular('Neuer Eintrag', [feld('titel'), feld('inhalt', '', true), { name: 'art', el: h('select', {}, ['fakt', 'kontext', 'recherche', 'ergebnis', 'aufgabe'].map((a) => h('option', { value: a }, a))) }],
      async (w) => { const e = await api('/api/eintrag', { methode: 'POST', koerper: { ...w, projekt: zustand.projekt || undefined } }); melde('Gespeichert'); liste(); detail(e.id); });
  }
  async function bearbeiten(e) {
    formular('Eintrag bearbeiten', [feld('titel', e.titel), feld('inhalt', e.inhalt, true)],
      async (w) => { await api(`/api/eintrag/${encodeURIComponent(e.id)}`, { methode: 'PUT', koerper: { ...w, basis_rev: e.rev } }); detail(e.id); liste(); });
  }
  async function faktErsetzen(e) {
    formular(`Fakt „${e.titel}“ ersetzen`, [feld('inhalt', e.inhalt, true), feld('ab', new Date().toISOString().slice(0, 10), false, { type: 'date' })],
      async (w) => { const r = await api('/api/fakt-ersetzen', { methode: 'POST', koerper: { id: e.id, inhalt: w.inhalt, ab: w.ab } }); melde('Alter Fakt beendet, neuer angelegt'); detail(r.neu?.id || r.id || e.id); liste(); });
  }

  async function verdichtung() {
    const box = wurzel.querySelector('#gd-verdichtung');
    box.replaceChildren(h('div', { class: 'zeile' }, h('button', { class: 'klein', onclick: async () => {
      box.lastChild?.remove?.();
      const v = await api(`/api/verdichtung${qs({ projekt: zustand.projekt })}`).catch(fehler);
      if (!v) return;
      box.append(v.length ? h('div', { class: 'spalte' }, v.map((x) => h('div', { class: 'karte spalte' },
        h('div', { class: 'klein leise' }, `${x.quellen.length} ${x.art}-Einträge · ${x.verfahren}`), h('strong', {}, x.titel), h('div', { class: 'klein' }, String(x.inhalt).slice(0, 600)),
        h('div', {}, h('button', { class: 'klein', onclick: async () => { await api('/api/verdichtung', { methode: 'POST', koerper: { quellen: x.quellen, titel: x.titel, inhalt: x.inhalt } }); melde('Verdichtet, Quellen bleiben erhalten'); verdichtung(); } }, 'Verdichten')))))
        : h('p', { class: 'leise klein' }, 'Nichts zu verdichten.'));
    } }, 'Vorschläge berechnen'), h('span', { class: 'klein leise' }, 'Ähnliche alte Einträge zu einem zusammenfassen. Rücknahme jederzeit möglich.')));
  }

  async function vorschlaege() {
    const v = await api('/api/wissen/vorschlaege').catch(() => []);
    wurzel.querySelector('#gd-vorschlaege').replaceChildren(v.length ? h('div', { class: 'spalte' }, v.map((x) => h('div', { class: 'karte zeile' },
      h('div', { class: 'wachsen' }, h('strong', {}, x.daten?.titel || x.id), h('div', { class: 'klein leise' }, x.grund || x.daten?.grund || '')),
      h('button', { class: 'klein', onclick: async () => { await api(`/api/wissen/vorschlaege/${x.id}`, { methode: 'POST', koerper: { annehmen: true } }); vorschlaege(); } }, 'Annehmen'),
      h('button', { class: 'klein', onclick: async () => { await api(`/api/wissen/vorschlaege/${x.id}`, { methode: 'POST', koerper: { annehmen: false } }); vorschlaege(); } }, 'Ablehnen'))))
      : h('p', { class: 'leise klein' }, 'Keine offenen Vorschläge.'));
  }

  async function sicherungen() {
    const s = await api('/api/sicherungen');
    const groesse = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);
    wurzel.querySelector('#gd-sicherung').replaceChildren(
      s.vorgemerkt ? h('div', { class: 'karte', style: 'border-color:var(--warn)' }, `Beim nächsten Start wird wiederhergestellt: ${s.vorgemerkt.name || s.vorgemerkt.id || s.vorgemerkt.art}. `, h('button', { class: 'klein', onclick: async () => { await api('/api/wiederherstellen', { methode: 'DELETE' }); sicherungen(); } }, 'Aufheben')) : null,
      h('div', { class: 'zeile' },
        h('button', { class: 'klein', onclick: async () => { const r = await api('/api/sicherung', { methode: 'POST' }); melde(`Sicherung ${r.name || r.pfad}`); sicherungen(); } }, 'Datenbank sichern'),
        h('button', { class: 'klein', onclick: async () => { await api('/api/sicherung/voll', { methode: 'POST' }); melde('Vollsicherung erstellt'); sicherungen(); } }, 'Vollsicherung (mit Vault)'),
        h('a', { href: '#', class: 'klein', onclick: async (ev) => { ev.preventDefault(); const r = await fetch('/api/export', { headers: { 'x-myzel-schluessel': SCHLUESSEL } }); const b = await r.blob(); const a = h('a', { href: URL.createObjectURL(b), download: `myzel-export-${new Date().toISOString().slice(0, 10)}.json` }); a.click(); } }, 'Export (JSON)')),
      h('table', { class: 'tabelle klein' }, h('tbody', {},
        ...s.voll.map((v) => h('tr', {}, h('td', {}, 'voll'), h('td', {}, v.id), h('td', {}, zeitText(v.zeit)), h('td', {}, h('button', { class: 'klein', onclick: async () => { if (await bestaetigen(`Vollsicherung ${v.id} beim nächsten Start wiederherstellen? Der jetzige Stand wird vorher beiseitegelegt.`)) { await api('/api/wiederherstellen', { methode: 'POST', koerper: { voll: v.id } }); sicherungen(); } } }, 'Vormerken')))),
        ...s.einzeln.map((v) => h('tr', {}, h('td', {}, v.verschluesselt ? 'db (verschlüsselt)' : 'db'), h('td', {}, v.name), h('td', {}, `${zeitText(v.zeit)} · ${groesse(v.groesse)}`), h('td', {}, h('button', { class: 'klein', onclick: async () => { if (await bestaetigen(`${v.name} beim nächsten Start wiederherstellen?`)) { await api('/api/wiederherstellen', { methode: 'POST', koerper: { name: v.name } }); sicherungen(); } } }, 'Vormerken')))))));
  }
}
