/* Erweiterungen 23: Kontaktpflege. Personennotizen (#kontakt, #person) mit Gesprächsprotokoll, letztem Kontakt,
   Rhythmus und Erinnerung, Verlauf mit Erwähnungen, Ansicht „Personen“, vCard-Export, Suchoperatoren, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const ago = (t) => { const d = Math.round((today0() - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? (d === 0 ? 'heute' : `in ${-d} Tagen`) : d === 1 ? 'gestern' : d < 60 ? `vor ${d} Tagen` : d < 730 ? `vor ${Math.round(d / 30.4)} Monaten` : `vor ${Math.round(d / 365)} Jahren`; };
  const TYPES = ['Telefonat', 'Treffen', 'Nachricht', 'E-Mail', 'Videoanruf', 'Brief'];
  const TYPE_RX = 'Telefonat|Anruf|Treffen|Nachricht|E-Mail|Mail|Videoanruf|Brief';
  const LOG = new RegExp(`^\\s*[-*]\\s+(\\d{4}-\\d\\d-\\d\\d|\\d{1,2}\\.\\d{1,2}\\.\\d{4})\\s*(?:[:–-]\\s*)?(?:(${TYPE_RX})\\b\\s*:?\\s*)?(.*)$`, 'i');
  const RHY = /Kontakt\s+alle\s+(\d+)\s*(Tage?|Wochen?|Monate?)|Rhythmus:\s*(\d+)\s*(Tage?|Wochen?|Monate?)|Kontakt\s+(wöchentlich|monatlich|vierteljährlich|halbjährlich|jährlich)/i;
  const UNIT = { tag: 1, tage: 1, woche: 7, wochen: 7, monat: 30, monate: 30 };
  const WORD = { 'wöchentlich': 7, monatlich: 30, 'vierteljährlich': 91, 'halbjährlich': 182, 'jährlich': 365 };
  const pdate = (s) => { let m = s.match(/^(\d{4})-(\d\d)-(\d\d)$/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime(); m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); return m ? new Date(+m[3], +m[2] - 1, +m[1], 12).getTime() : null; };
  const field = (t, keys) => { const m = t.match(new RegExp(`^(?:${keys}):\\s*(.+)$`, 'mi')); return m ? m[1].trim() : ''; };
  const splitList = (s) => s ? s.split(/\s*,\s*(?=[+\d(]|[^\s@,]+@)/).map(x => x.trim()).filter(Boolean) : [];

  // ---------- Erkennen ----------
  /** Person aus einer Notiz mit #kontakt oder #person (Schlagwort außerhalb von Listenpunkten); sonst null. */
  S.personOf = (e) => {
    if (!e || e.messages) return null; const t = S.current(e);
    const tags = t.split('\n').filter(l => !/^\s*(?:[-*+]|\d+[.)])\s/.test(l)).join('\n').match(/(?:^|\s)#(kontakt|person|personen|kontakte)(?![\wäöüß-])/i); if (!tags) return null;
    const logs = []; t.split('\n').forEach((l, i) => { const m = l.match(LOG); if (!m) return; const d = pdate(m[1]); if (d) logs.push({ t: d, art: m[2] ? (/^anruf$/i.test(m[2]) ? 'Telefonat' : /^mail$/i.test(m[2]) ? 'E-Mail' : TYPES.find(x => x.toLowerCase() === m[2].toLowerCase()) || m[2]) : '', text: m[3].trim(), line: i }); });
    logs.sort((a, b) => b.t - a.t);
    const r = t.match(RHY), every = r ? (r[5] ? WORD[r[5].toLowerCase()] : +(r[1] || r[3]) * UNIT[(r[2] || r[4]).toLowerCase()]) : null;
    const last = logs.length ? logs[0].t : null, due = every ? (last || e.created) + every * 864e5 : null;
    return { id: e.id, name: S.titleOf(e), organisation: field(t, 'Organisation|Firma|Arbeitgeber'), rolle: field(t, 'Rolle|Position|Funktion'), telefon: splitList(field(t, 'Telefon|Tel\\.?|Mobil|Handy')), email: splitList(field(t, 'E-Mail|Mail|Email')), adresse: field(t, 'Adresse|Anschrift'), geburtstag: field(t, 'Geburtstag'), notiz: field(t, 'Notiz'), gespraeche: logs, zuletzt: last, rhythmus: every, faellig: due, ueberfaellig: due != null && due < today0() };
  };
  S.people = () => S.visible().filter(e => !S.AI.hidden(e)).map(S.personOf).filter(Boolean);
  /** Verlauf: Gespräche aus der Personennotiz und Notizen, die mit [[Name]] auf sie verweisen. */
  S.personTimeline = (id) => {
    const e = S.idx.byId.get(id), p = S.personOf(e); if (!p) return [];
    const ment = (S.idx.backlinks.get(id) || []).map(x => S.idx.byId.get(x)).filter(x => x && !S.AI.hidden(x)).map(x => ({ t: x.created, art: 'Erwähnt', text: S.titleOf(x), id: x.id }));
    return [...p.gespraeche.map(g => ({ t: g.t, art: g.art || 'Kontakt', text: g.text })), ...ment].sort((a, b) => b.t - a.t);
  };
  S.dueContacts = (days = 0) => S.people().filter(p => p.faellig != null && p.faellig < today0() + days * 864e5).sort((a, b) => a.faellig - b.faellig);
  S.contactsByMonth = (n = 12) => { const now = new Date(), keys = Array.from({ length: n }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - n + 1 + i, 15); return iso(d).slice(0, 7); }), by = Object.fromEntries(keys.map(k => [k, 0])); S.people().forEach(p => p.gespraeche.forEach(g => { const k = iso(g.t).slice(0, 7); if (k in by) by[k]++; })); return keys.map(k => ({ monat: k, n: by[k] })); };

  // ---------- Schreiben ----------
  /** Hängt „- JJJJ-MM-TT Art: Text“ unter „## Kontakte“ an; legt den Abschnitt an, wenn er fehlt. */
  S.logContact = (id, art, text, at = Date.now()) => {
    const e = S.db.entries.find(x => x.id === id); if (!S.personOf(e)) return null;
    const a = TYPES.find(x => x.toLowerCase() === String(art || '').toLowerCase()) || (art ? String(art) : 'Kontakt');
    const line = `- ${iso(at)} ${a}${text ? ': ' + String(text).trim() : ''}`, lines = S.current(e).split('\n');
    let h = lines.findIndex(l => /^#{2,6}\s+(Kontakte|Gespräche|Verlauf)\s*$/i.test(l));
    if (h < 0) { const tagLine = lines.findIndex((l, i) => i > 0 && /^\s*#(kontakt|person)/i.test(l)); const ins = tagLine > 0 ? tagLine : lines.length; lines.splice(ins, 0, ...(lines[ins - 1] && lines[ins - 1].trim() ? [''] : []), '## Kontakte', line, ''); }
    else { let j = h + 1; while (j < lines.length && LOG.test(lines[j])) j++; lines.splice(h + 1, 0, line); }
    S.mutate('Kontakt eingetragen', () => S.addVersion(e, lines.join('\n').replace(/\n{3,}/g, '\n\n'), 'du', `${a} eingetragen`)); return line;
  };
  /** Rhythmus setzen (Tage) oder mit 0 entfernen. */
  S.setRhythm = (id, days) => {
    const e = S.db.entries.find(x => x.id === id); if (!S.personOf(e)) return false; let t = S.current(e); const n = Math.max(0, Math.round(+days || 0));
    const word = Object.keys(WORD).find(w => WORD[w] === n), line = !n ? '' : word ? `Kontakt ${word}` : `Kontakt alle ${n % 7 === 0 ? n / 7 + (n === 7 ? ' Woche' : ' Wochen') : n + ' Tage'}`;
    const rx = new RegExp(`^.*(?:${RHY.source}).*$\\n?`, 'mi');
    if (rx.test(t)) t = n ? t.replace(new RegExp(`^.*(?:${RHY.source}).*$`, 'mi'), line) : t.replace(rx, '');
    else if (n) { const ls = t.split('\n'); let i = 1; while (i < ls.length && /^[A-ZÄÖÜ][\wäöü .-]{1,20}:\s/.test(ls[i])) i++; ls.splice(i, 0, line); t = ls.join('\n'); }
    S.mutate('Rhythmus', () => S.addVersion(e, t, 'du', n ? line : 'Rhythmus entfernt')); return true;
  };
  S.newPerson = (name, org) => { name = String(name || '').trim(); if (!name) return null; const e = S.makeEntry({ text: `# ${name}\n${org ? `Organisation: ${String(org).trim()}\n` : ''}\n#kontakt`, source: 'notiz' }); S.mutate('Neue Person', d => d.entries.push(e)); return e; };

  // ---------- vCard ----------
  const vesc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const fold = (l) => { const out = []; let s = l; while (new TextEncoder().encode(s).length > 75) { let n = 74; while (new TextEncoder().encode(s.slice(0, n)).length > 74) n--; out.push(s.slice(0, n)); s = ' ' + s.slice(n); } out.push(s); return out.join('\r\n'); };
  const bday = (s) => { if (!s) return ''; let m = s.match(/(\d{4})-(\d\d)-(\d\d)/); if (m) return `${m[1]}-${m[2]}-${m[3]}`; m = s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : ''; };
  S.toVcard = (people = S.people()) => people.map(p => {
    const parts = p.name.split(/\s+/), last = parts.length > 1 ? parts.pop() : parts[0], first = parts.length && p.name.includes(' ') ? parts.join(' ') : '';
    const L = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${vesc(p.name)}`, `N:${vesc(last)};${vesc(first)};;;`];
    if (p.organisation) L.push(`ORG:${vesc(p.organisation)}`); if (p.rolle) L.push(`TITLE:${vesc(p.rolle)}`);
    p.telefon.forEach(x => L.push(`TEL:${vesc(x)}`)); p.email.forEach(x => L.push(`EMAIL:${vesc(x)}`));
    if (p.adresse) L.push(`ADR:;;${vesc(p.adresse)};;;;`); const b = bday(p.geburtstag); if (b) L.push(`BDAY:${b}`); if (p.notiz) L.push(`NOTE:${vesc(p.notiz)}`);
    L.push('END:VCARD'); return L.map(fold).join('\r\n');
  }).join('\r\n') + '\r\n';
  S.actions['p-vcf'] = () => A().download('kontakte.vcf', S.toVcard(), 'text/vcard');

  // ---------- Ansicht Personen ----------
  function viewPersonen() {
    const { esc } = A(), ui = A().ui, all = S.people(), q = (ui.pFilter || '').toLowerCase(), sort = ui.pSort || 'zuletzt';
    let l = all.filter(p => !q || [p.name, p.organisation, p.rolle, p.adresse, ...p.email].join(' ').toLowerCase().includes(q));
    const cmp = { zuletzt: (a, b) => (b.zuletzt || 0) - (a.zuletzt || 0) || a.name.localeCompare(b.name, 'de'), name: (a, b) => a.name.localeCompare(b.name, 'de'), faellig: (a, b) => (a.faellig ?? 9e15) - (b.faellig ?? 9e15) || a.name.localeCompare(b.name, 'de'), organisation: (a, b) => (a.organisation || '~').localeCompare(b.organisation || '~', 'de') || a.name.localeCompare(b.name, 'de') }[sort];
    l.sort(cmp); const due = S.dueContacts();
    $('#peopleMeta').textContent = `${all.length} Personen, ${all.filter(p => p.rhythmus).length} mit Rhythmus, ${due.length} überfällig`;
    $('#pSort').value = sort; $('#pFilter').value = ui.pFilter || '';
    $('#peopleDue').innerHTML = due.length ? `<h2 class="sub">Melde dich mal wieder</h2><div class="pdue">${due.slice(0, 12).map(p => `<div><button class="link" data-id="${p.id}">${esc(p.name)}</button><small class="muted">${p.zuletzt ? 'zuletzt ' + ago(p.zuletzt) : 'noch kein Kontakt eingetragen'}, fällig seit ${Math.max(1, Math.round((today0() - p.faellig) / 864e5))} ${Math.round((today0() - p.faellig) / 864e5) > 1 ? 'Tagen' : 'Tag'}</small><button class="link" data-act="p-quick" data-pid="${p.id}" title="Heute ein Telefonat eintragen">Heute telefoniert</button></div>`).join('')}</div>` : '';
    let lastOrg = null;
    const card = (p) => `<article class="pcard ${p.ueberfaellig ? 'due' : ''}"><button class="link pname" data-id="${p.id}">${esc(p.name)}</button>${p.organisation || p.rolle ? `<span class="porg">${esc([p.rolle, p.organisation].filter(Boolean).join(', '))}</span>` : ''}<span class="plast">${p.zuletzt ? `${p.gespraeche[0].art || 'Kontakt'} ${ago(p.zuletzt)}` : '<span class="muted">kein Kontakt eingetragen</span>'}</span>${p.rhythmus ? `<small class="muted">alle ${p.rhythmus} Tage${p.faellig ? `, ${p.ueberfaellig ? 'überfällig' : 'nächster ' + new Date(p.faellig).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}` : ''}</small>` : ''}<span class="plinks">${p.telefon.slice(0, 1).map(x => `<a href="tel:${esc(x.replace(/[^\d+]/g, ''))}">${esc(x)}</a>`).join('')}${p.email.slice(0, 1).map(x => `<a href="mailto:${esc(x)}">${esc(x)}</a>`).join('')}</span></article>`;
    const html = sort === 'organisation' ? l.map(p => { const o = p.organisation || 'Ohne Organisation', h = o !== lastOrg ? `</div><h3 class="porghead">${esc(o)} <small class="muted">${l.filter(x => (x.organisation || 'Ohne Organisation') === o).length}</small></h3><div class="pgrid">` : ''; lastOrg = o; return h + card(p); }).join('') : l.map(card).join('');
    $('#peopleOut').innerHTML = l.length ? `<div class="pgrid">${html}</div>`.replace('<div class="pgrid"></div>', '') : `<div class="empty">${all.length ? 'Niemand passt zu diesem Filter.' : 'Noch keine Personen. Eine Notiz mit #kontakt oder #person erscheint hier, ebenso importierte Kontakte (.vcf).'}</div>`;
    const cm = S.contactsByMonth(), mx = Math.max(1, ...cm.map(x => x.n));
    $('#peopleStats').innerHTML = cm.some(x => x.n) ? `<h2 class="sub">Eingetragene Kontakte je Monat</h2><div class="fbars">${cm.map(x => `<div title="${new Date(x.monat + '-15').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}: ${x.n}"><i style="height:${Math.round(x.n / mx * 100)}%"></i><small>${new Date(x.monat + '-15').toLocaleDateString('de-DE', { month: 'narrow' })}</small></div>`).join('')}</div>` : '';
  }
  S.actions['p-quick'] = (el, ds, ev) => { ev.preventDefault(); ev.stopPropagation(); S.logContact(ds.pid, 'Telefonat', ''); if (A().ui.view === 'personen') viewPersonen(); };
  S.actions['p-new'] = () => { const e = S.newPerson($('#pNewN').value, $('#pNewO').value); if (!e) { $('#pNewN').focus(); return; } $('#pNewN').value = ''; $('#pNewO').value = ''; viewPersonen(); S.UI.openEntry(e.id); };

  // ---------- Im Eintrag ----------
  function personBox(e, box) {
    const p = S.personOf(e); if (!p) return; const der = box.querySelector('.derived'); if (!der) return; const { esc } = A(), tl = S.personTimeline(e.id);
    const opts = [[0, 'kein Rhythmus'], [7, 'jede Woche'], [14, 'alle 2 Wochen'], [30, 'alle 30 Tage'], [91, 'alle 3 Monate'], [182, 'alle 6 Monate'], [365, 'einmal im Jahr']];
    if (p.rhythmus && !opts.some(o => o[0] === p.rhythmus)) opts.push([p.rhythmus, `alle ${p.rhythmus} Tage`]);
    der.insertAdjacentHTML('beforebegin', `<div class="personbox">
      <div class="prow">${p.telefon.map(x => `<a href="tel:${esc(x.replace(/[^\d+]/g, ''))}">${esc(x)}</a>`).join('')}${p.email.map(x => `<a href="mailto:${esc(x)}">${esc(x)}</a>`).join('')}<span class="muted">${p.zuletzt ? `Zuletzt ${ago(p.zuletzt)}` : 'Noch kein Kontakt eingetragen'}</span>${p.ueberfaellig ? '<b class="pdueb">fällig</b>' : ''}<select id="pRhy" title="Wie oft melden">${opts.map(([v, l]) => `<option value="${v}" ${(p.rhythmus || 0) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="prow"><select id="pType">${TYPES.map(t => `<option>${t}</option>`).join('')}</select><input id="pText" class="field small" placeholder="Worum ging es?" autocomplete="off"><input id="pDate" type="date" value="${iso(Date.now())}"><button data-act="p-log">Eintragen</button></div>
      ${tl.length ? `<details ${tl.length <= 6 ? 'open' : ''}><summary>Verlauf (${tl.length})</summary><ul class="ptl">${tl.slice(0, 40).map(x => `<li><small class="muted">${new Date(x.t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}</small> <b>${esc(x.art)}</b> ${x.id ? `<button class="link" data-id="${x.id}">${esc(x.text)}</button>` : esc(x.text)}</li>`).join('')}</ul></details>` : ''}</div>`);
    $('#pRhy').addEventListener('change', (ev) => S.setRhythm(e.id, +ev.target.value));
    $('#pText').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); S.actions['p-log'](); } });
  }
  S.actions['p-log'] = () => { const id = A().ui.openId; if (!id) return; const d = $('#pDate').value, at = d ? new Date(d + 'T12:00').getTime() : Date.now(); S.logContact(id, $('#pType').value, $('#pText').value, at); };

  // ---------- Termine und Suche ----------
  if (S.upcoming) { const up0 = S.upcoming; S.upcoming = (days = 30) => { const t0 = today0(), t1 = t0 + days * 864e5; return [...up0(days), ...S.people().filter(p => p.faellig != null && p.faellig < t1).map(p => ({ t: Math.max(t0, p.faellig), art: 'Kontakt', text: `${p.name} melden${p.faellig < t0 ? ' (überfällig)' : ''}`, id: p.id }))].sort((a, b) => a.t - b.t); }; }
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)(ist:person|kontakt:fällig|kontakt:faellig|hat:gespräch|hat:gespraech)(?=\s|$)/gi, (m0, pre, neg, op) => {
      const o = op.toLowerCase(), t = o === 'ist:person' ? (e) => !!S.personOf(e) : o.startsWith('kontakt') ? (e) => { const p = S.personOf(e); return !!p && p.ueberfaellig; } : (e) => { const p = S.personOf(e); return !!p && p.gespraeche.length > 0; };
      tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- KI ----------
  const R = S.AI.run, findP = (x) => { const id = S.idx.byId.get(x) ? x : S.idx.byTitle.get(String(x || '').toLowerCase().trim()); if (id) return id; const l = S.people().filter(p => p.name.toLowerCase().includes(String(x || '').toLowerCase().trim())); return l.length === 1 ? l[0].id : null; };
  const pub = (p) => ({ id: p.id, name: p.name, organisation: p.organisation, telefon: p.telefon, email: p.email, zuletzt: p.zuletzt ? iso(p.zuletzt) : null, letzte_art: p.gespraeche[0] ? p.gespraeche[0].art : null, rhythmus_tage: p.rhythmus, faellig: p.faellig ? iso(p.faellig) : null, ueberfaellig: p.ueberfaellig });
  R.personen = (a) => { const l = a.faellig ? S.dueContacts(+a.tage || 0) : S.people().filter(p => !a.suche || [p.name, p.organisation].join(' ').toLowerCase().includes(String(a.suche).toLowerCase())); return { anzahl: l.length, personen: l.slice(0, 80).map(pub) }; };
  R.kontakt_eintragen = (a) => { const id = findP(a.id || a.name); if (!id) return { fehler: 'Person nicht gefunden (Notiz mit #kontakt oder #person)' }; const at = a.datum ? new Date(String(a.datum).slice(0, 10) + 'T12:00').getTime() : Date.now(); if (isNaN(at)) return { fehler: 'Datum als JJJJ-MM-TT' }; const line = S.logContact(id, a.art || 'Kontakt', a.text || '', at); return { ok: true, name: S.titleOf(S.idx.byId.get(id)), zeile: line }; };
  S.AI.localExtra.unshift((t, low) => {
    if (/^(wen sollte ich (mal wieder |wieder )?(anrufen|kontaktieren|treffen|schreiben)|bei wem sollte ich mich melden|wer ist (mal wieder )?dran)\??$/.test(low)) { const d = S.dueContacts(); return d.length ? 'Überfällig: ' + d.slice(0, 8).map(p => `${p.name} (${p.zuletzt ? 'zuletzt ' + ago(p.zuletzt) : 'noch kein Kontakt'})`).join('; ') + '.' : 'Niemand ist überfällig.'; }
    let m = t.match(/^wann (?:habe|hab) ich (?:zuletzt|das letzte mal) mit (.+?) (?:gesprochen|telefoniert|geredet|kontakt gehabt)\??$/i);
    if (m) { const id = findP(m[1]); if (!id) return `Keine Personennotiz für „${m[1]}“ gefunden.`; const p = S.personOf(S.idx.byId.get(id)); return p.zuletzt ? `${p.name}: ${p.gespraeche[0].art || 'Kontakt'} ${ago(p.zuletzt)} (${new Date(p.zuletzt).toLocaleDateString('de-DE')})${p.gespraeche[0].text ? ', ' + p.gespraeche[0].text : ''}.` : `Für ${p.name} ist noch kein Kontakt eingetragen.`; }
    m = t.match(/^(telefonat|treffen|nachricht|e-mail|videoanruf|anruf) mit (.+?)(?::\s*(.+))?$/i);
    if (m) { const id = findP(m[2]); if (!id) return null; const line = S.logContact(id, /^anruf$/i.test(m[1]) ? 'Telefonat' : m[1], m[3] || ''); return `Bei ${S.titleOf(S.idx.byId.get(id))} eingetragen: ${line.replace(/^- /, '')}`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => personBox(e, box));
  S.hooks.ready.push(() => {
    A().VIEWS.personen = viewPersonen;
    $('#pSort').addEventListener('change', (ev) => { A().ui.pSort = ev.target.value; viewPersonen(); });
    $('#pFilter').addEventListener('input', (ev) => { A().ui.pFilter = ev.target.value; viewPersonen(); });
    $('#pNewN').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') S.actions['p-new'](); });
  });
})();
