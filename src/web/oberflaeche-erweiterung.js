// Oberfläche Erweiterungen: Plugins, Agentenrechte, Zugriffsprotokoll, MCP-Einrichtung. Ohne Imports eingesetzt.

export async function erweiterungAnsicht(ui, erstmals) {
  const { h, api, melde, fehler, zeitText, bestaetigen } = ui;
  const wurzel = document.querySelector('#erweiterung-inhalt');
  if (erstmals) {
    wurzel.replaceChildren(
      h('h2', {}, 'Agenten anbinden (MCP)'), h('div', { id: 'ew-mcp', class: 'spalte' }),
      h('h2', {}, 'Rechte der Agenten'), h('div', { id: 'ew-rechte' }),
      h('h2', {}, 'Zugriffsprotokoll'), h('div', { id: 'ew-protokoll' }),
      h('h2', {}, 'Plugins'), h('div', { id: 'ew-plugins', class: 'spalte' }));
    mcp();
  }
  await Promise.all([rechte(), protokoll(), plugins()]);

  function mcp() {
    const ausgabe = h('pre', { class: 'versteckt' });
    const lauf = async (koerper) => {
      const r = await api('/api/mcp/einrichten', { methode: 'POST', koerper }).catch(fehler);
      if (!r) return;
      ausgabe.classList.remove('versteckt');
      ausgabe.textContent = JSON.stringify(r, null, 2);
    };
    wurzel.querySelector('#ew-mcp').replaceChildren(
      h('p', { class: 'klein leise' }, 'Trägt Myzel als MCP-Server bei Claude Code, Codex und Antigravity ein. Vorher wird jede Datei als .myzel-sicherung kopiert.'),
      h('div', { class: 'zeile' },
        h('button', { class: 'klein', onclick: () => lauf({ probelauf: true }) }, 'Probelauf'),
        h('button', { class: 'klein primaer', onclick: async () => { if (await bestaetigen('MCP-Einträge jetzt in die Konfigurationen der CLIs schreiben?')) lauf({ probelauf: false }); } }, 'Eintragen'),
        h('button', { class: 'klein', onclick: async () => { if (await bestaetigen('Myzel-Einträge wieder entfernen?')) lauf({ probelauf: false, rueckgaengig: true }); } }, 'Entfernen')),
      ausgabe);
  }

  async function rechte() {
    const liste = await api('/api/rechte');
    const stufe = (r) => {
      const s = h('select', {}, ['nein', 'ergaenzen', 'aendern'].map((x) => h('option', { value: x, selected: x === r.schreiben }, x)));
      s.addEventListener('change', () => setzen(r.agent, { schreiben: s.value }));
      return s;
    };
    const haken = (r, feld) => { const c = h('input', { type: 'checkbox', checked: !!r[feld] }); c.addEventListener('change', () => setzen(r.agent, { [feld]: c.checked })); return c; };
    const liste2 = (r, feld) => { const i = h('input', { value: (r[feld] || []).join(', '), placeholder: 'alle', style: 'width:140px' }); i.addEventListener('change', () => setzen(r.agent, { [feld]: i.value.split(',').map((x) => x.trim()).filter(Boolean) })); return i; };
    wurzel.querySelector('#ew-rechte').replaceChildren(h('table', { class: 'tabelle' },
      h('thead', {}, h('tr', {}, ['Agent', 'Lesen', 'Schreiben', 'Löschen', 'Privat', 'Ordner', 'Projekte', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, liste.map((r) => h('tr', {},
        h('td', {}, h('strong', {}, r.agent), r.familie && r.familie !== r.agent ? h('div', { class: 'klein leise' }, r.familie) : null),
        h('td', {}, haken(r, 'lesen')), h('td', {}, stufe(r)), h('td', {}, haken(r, 'loeschen')), h('td', {}, haken(r, 'privat')),
        h('td', {}, liste2(r, 'ordner')), h('td', {}, liste2(r, 'projekte')),
        h('td', {}, r.eigene ? h('button', { class: 'klein', onclick: async () => { await api(`/api/rechte/${encodeURIComponent(r.agent)}`, { methode: 'DELETE' }); rechte(); } }, 'Standard') : null))))));
  }
  async function setzen(agent, aenderung) {
    await api(`/api/rechte/${encodeURIComponent(agent)}`, { methode: 'PUT', koerper: aenderung }).then(() => melde(`Rechte für ${agent} gespeichert`), fehler);
    rechte();
  }

  async function protokoll() {
    const liste = await api('/api/protokoll?limit=200');
    wurzel.querySelector('#ew-protokoll').replaceChildren(liste.length ? h('div', { style: 'max-height:360px;overflow:auto' }, h('table', { class: 'tabelle klein' },
      h('thead', {}, h('tr', {}, ['Zeit', 'Agent', 'Werkzeug', 'Art', 'Ziel', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, liste.map((p) => h('tr', {}, h('td', {}, zeitText(p.zeit)), h('td', {}, p.agent), h('td', {}, p.werkzeug), h('td', {}, p.art || ''), h('td', {}, p.ziel || ''),
        h('td', {}, p.erlaubt ? '' : h('span', { class: 'marke schlecht', title: p.hinweis || '' }, 'verweigert')))))))
      : h('p', { class: 'leise klein' }, 'Noch keine Zugriffe von Agenten.'));
  }

  async function plugins() {
    const liste = await api('/api/plugins');
    wurzel.querySelector('#ew-plugins').replaceChildren(
      h('p', { class: 'klein leise' }, 'Plugins liegen in ~/.myzel/plugins und laufen in einem eigenen Prozess ohne Netz, nur mit Lesezugriff auf ihren Ordner. Installieren: myzel plugins installieren <ordner>.'),
      ...(liste.length ? liste.map((p) => h('div', { class: 'karte spalte' },
        h('div', { class: 'zeile' }, h('strong', { class: 'wachsen' }, `${p.name}${p.version ? ` ${p.version}` : ''}`),
          p.fehler ? h('span', { class: 'marke schlecht' }, p.fehler) : h('label', { class: 'zeile klein' }, (() => { const c = h('input', { type: 'checkbox', checked: p.aktiv }); c.addEventListener('change', async () => { await api(`/api/plugins/${encodeURIComponent(p.name)}/aktiv`, { methode: 'POST', koerper: { aktiv: c.checked } }).catch(fehler); plugins(); }); return c; })(), 'aktiv'),
          h('button', { class: 'klein gefahr', onclick: async () => { if (await bestaetigen(`Plugin ${p.name} entfernen? Es wird nach plugins/.entfernt verschoben.`)) { await api(`/api/plugins/${encodeURIComponent(p.name)}`, { methode: 'DELETE' }); plugins(); } } }, 'Entfernen')),
        p.beschreibung ? h('div', { class: 'klein' }, p.beschreibung) : null,
        (p.werkzeuge || []).length ? h('div', { class: 'klein leise' }, `Werkzeuge: ${p.werkzeuge.map((w) => w.name).join(', ')}${p.rechte?.schreiben ? ' · darf Notizen schreiben' : ''}`) : null))
        : [h('p', { class: 'leise klein' }, 'Keine Plugins installiert.')]));
  }
}
