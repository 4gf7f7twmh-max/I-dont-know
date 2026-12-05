// CLI-Befehle für den Vault: notizen, notiz, tagesnotiz, canvas, abgleichen.
export const befehleWissen = {
  async notizen({ m, opt, aus, json }) {
    const l = m.notizen.liste({ ordner: opt.ordner, projekt: opt.projekt, limit: Number(opt.limit) || 1000 });
    if (opt.json) return json(l), 0;
    for (const n of l) aus(`${n.pfad}${n.tags?.length ? `  #${n.tags.join(' #')}` : ''}`);
    aus(`${l.length} Notiz(en)`);
    return 0;
  },
  async notiz({ m, pos, opt, aus, fehlerAus, json }) {
    if (pos[0] === 'neu') {
      const [, titel, ...rest] = pos;
      if (!titel) { fehlerAus('Titel fehlt: myzel notiz neu "<titel>" ["<text>"]'); return 1; }
      const n = m.notizen.anlegen({ titel, ordner: opt.ordner || '', koerper: rest.join(' '), projekt: opt.projekt });
      aus(`Angelegt: ${n.pfad}`);
      return 0;
    }
    const ref = pos.join(' ');
    const n = ref && m.notizen.lesen(ref);
    if (!n) { fehlerAus(`Notiz „${ref}“ nicht gefunden`); return 1; }
    if (opt.json) return json(n), 0;
    aus(n.text);
    const b = m.notizen.backlinks(n.id);
    if (b.length) aus(`\nRückverweise: ${b.map((x) => x.titel).join(', ')}`);
    return 0;
  },
  async tagesnotiz({ m, pos, aus }) {
    const n = m.organisation.tagesnotiz(pos[0] || new Date());
    aus(`${n.neu ? 'Angelegt' : 'Vorhanden'}: ${n.pfad}`);
    return 0;
  },
  async canvas({ m, aus }) {
    for (const c of m.canvasse.liste()) aus(c.pfad);
    return 0;
  },
  async abgleichen({ m, aus }) {
    const r = m.notizen.abgleichen();
    aus(typeof r === 'object' ? Object.entries(r).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length : v}`).join(', ') : 'Vault abgeglichen');
    return 0;
  },
};
