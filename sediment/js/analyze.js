/* Textanalyse: Schlagwörter, Ähnlichkeit, Ordner, Themen. Läuft komplett lokal. */
(() => {
  'use strict';
  const STOP = new Set(`aber alle allem allen aller alles als also am an ander andere anderem anderen anderer anderes anders auch auf aus bei bin bis bist da damit dann das dass dein deine dem den denn der des dessen dich die dies diese diesem diesen dieser dieses dir doch dort du durch ein eine einem einen einer eines einig einige er es etwas euch euer für gegen gewesen hab habe haben hat hatte hatten hier hin hinter ich ihm ihn ihnen ihr ihre im in indem ins ist jede jedem jeden jeder jedes jene jetzt kann kein keine können könnte machen man manche mehr mein meine mich mir mit muss musste nach nicht nichts noch nun nur ob oder ohne schon sehr sein seine sich sie sind so solche soll sollte sondern sonst über um und uns unser unter viel vom von vor war waren warum was weil weiter welche wenn wer werde werden wie wieder will wir wird wo wollen wurde würde zu zum zur zwar zwischen heute morgen gestern mal ganz gut immer wirklich eigentlich einfach geht gibt dazu bzw usw aufs ans beim gerne bitte danke klar okay genau vielleicht kannst könntest hast habt meinst sagen sag mach www com org net html http https link nachtrag gedanken notizen notiz fragen frage stand todo offen fortsetzung
a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who why will with would you your yes sure thanks please let lets use using like get got make want need also one two new`.split(/\s+/));

  function tokens(text) {
    return (text.toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/```[\s\S]*?```/g, ' ')
      .match(/[a-zäöüß][a-zäöüß0-9-]{2,}/g) || [])
      .map(w => w.replace(/-+$/, ''))
      .filter(w => w.length > 2 && !STOP.has(w));
  }
  const manualTags = (t) => [...new Set((t.match(/(^|\s)#([\wäöüß-]{2,})/gi) || []).map(x => x.trim().slice(1).toLowerCase()))];
  const wikiTargets = (t) => [...t.matchAll(/\[\[([^\]]+)\]\]/g)].map(m => m[1].trim().toLowerCase());
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

  /** Analysetext eines Eintrags; bei Chats ohne Nachrichten, die eine Regel ausschließt. */
  function textOf(e) {
    if (e.messages) {
      const rules = S.db.rules;
      const msgs = e.messages.filter(m => !rules.some(r => r.role && S.ruleMatches(r, e.source, m.role)));
      return (e.title ? e.title + '\n' : '') + msgs.map(m => m.text).join('\n');
    }
    return S.current(e);
  }
  function isActive(e) {
    if (e.excluded || e.trashed) return false;
    return !S.db.rules.some(r => !r.role && r.source === e.source);
  }

  let idx = null;

  function cosine(a, b) {
    let s = 0;
    const [small, big] = a.size < b.size ? [a, b] : [b, a];
    for (const [w, x] of small) { const y = big.get(w); if (y) s += x * y; }
    return s;
  }

  function rebuild() {
    const db = S.db;
    const active = db.entries.filter(isActive);
    const N = active.length;
    const tf = new Map(), df = new Map();
    for (const e of active) {
      const counts = new Map();
      const txt = textOf(e);
      tokens(txt).forEach(w => counts.set(w, (counts.get(w) || 0) + 1));
      tokens(S.titleOf(e)).forEach(w => counts.set(w, (counts.get(w) || 0) + 2));
      tf.set(e.id, counts);
      for (const w of counts.keys()) df.set(w, (df.get(w) || 0) + 1);
    }
    const vec = new Map(), tags = new Map();
    for (const e of active) {
      const v = new Map(); let norm = 0;
      for (const [w, c] of tf.get(e.id)) {
        const x = (1 + Math.log(c)) * Math.log(1 + N / df.get(w));
        v.set(w, x); norm += x * x;
      }
      norm = Math.sqrt(norm) || 1;
      for (const [w, x] of v) v.set(w, x / norm);
      vec.set(e.id, v);
      const man = [...new Set([...manualTags(textOf(e)), ...((db.derived[e.id] || {}).userTags || [])])];
      const auto = [...v.entries()]
        .map(([w, x]) => [w, x * (df.get(w) > 1 && df.get(w) < N * 0.6 ? 1.6 : 1)])
        .sort((a, b) => b[1] - a[1]).map(x => x[0]).filter(w => !man.includes(w)).slice(0, 4);
      tags.set(e.id, { manual: man, auto });
    }

    // Verknüpfungen
    const thr = db.settings.threshold;
    const related = new Map(active.map(e => [e.id, []]));
    for (let i = 0; i < N; i++) {
      const a = active[i], va = vec.get(a.id), ta = tags.get(a.id).manual;
      for (let j = i + 1; j < N; j++) {
        const b = active[j];
        let s = cosine(va, vec.get(b.id));
        if (ta.length && ta.some(t => tags.get(b.id).manual.includes(t))) s += 0.2;
        if (s >= thr) { related.get(a.id).push({ id: b.id, s }); related.get(b.id).push({ id: a.id, s }); }
      }
    }
    const byTitle = new Map(active.map(e => [S.titleOf(e).toLowerCase(), e.id]));
    const backlinks = new Map(active.map(e => [e.id, []]));
    for (const e of active) for (const t of wikiTargets(textOf(e))) {
      const target = byTitle.get(t);
      if (!target || target === e.id) continue;
      backlinks.get(target).push(e.id);
      for (const [x, y] of [[e.id, target], [target, e.id]]) {
        const r = related.get(x).find(q => q.id === y);
        if (r) { r.s += 0.5; r.explicit = true; } else related.get(x).push({ id: y, s: 0.5, explicit: true });
      }
    }
    for (const r of related.values()) r.sort((a, b) => b.s - a.s);

    idx = { active, byId: new Map(db.entries.map(e => [e.id, e])), vec, tags, related, backlinks, byTitle, df, N };

    // Ordner: erstmalig automatisch anlegen, danach neue Einträge automatisch einsortieren
    if (!db.folders.length && N >= 6) formFolders(true);
    autoFile();
    computeCentroids();
    S.save();
    return idx;
  }

  function computeCentroids() {
    const cents = new Map();
    for (const e of idx.active) {
      const f = folderOf(e.id);
      if (f === 'inbox') continue;
      if (!cents.has(f)) cents.set(f, new Map());
      const c = cents.get(f);
      idx.vec.get(e.id).forEach((x, w) => c.set(w, (c.get(w) || 0) + x));
    }
    for (const c of cents.values()) {
      let n = 0; c.forEach(x => n += x * x); n = Math.sqrt(n) || 1;
      c.forEach((x, w) => c.set(w, x / n));
    }
    idx.centroids = cents;
  }

  const folderOf = (id) => {
    const d = S.db.derived[id];
    if (!d || !d.folder) return 'inbox';
    return S.db.folders.some(f => f.id === d.folder) ? d.folder : 'inbox';
  };

  /** Neue Einträge ohne Ordner dem ähnlichsten Ordner zuordnen. */
  function autoFile() {
    const db = S.db;
    if (!db.folders.length) return 0;
    computeCentroids();
    let n = 0;
    for (const e of idx.active) {
      const d = db.derived[e.id];
      if (d && d.folder && db.folders.some(f => f.id === d.folder)) continue;
      if (d && d.inboxByUser) continue;
      let best = null, bs = 0;
      for (const [fid, c] of idx.centroids) { const s = cosine(idx.vec.get(e.id), c); if (s > bs) { bs = s; best = fid; } }
      db.derived[e.id] = { ...(d || {}), folder: bs >= 0.1 ? best : null, by: 'auto' };
      if (bs >= 0.1) n++;
    }
    return n;
  }

  /** Name für eine Gruppe: ein eigenes Schlagwort, das viele tragen, sonst die zwei typischsten Hauptwörter. */
  function folderName(ids) {
    const tagCount = new Map();
    ids.forEach(id => idx.tags.get(id).manual.forEach(t => tagCount.set(t, (tagCount.get(t) || 0) + 1)));
    const topTag = [...tagCount.entries()].sort((a, b) => b[1] - a[1])[0];
    if (topTag && topTag[1] >= Math.max(2, ids.length * 0.2)) return cap(topTag[0]);
    const inDf = new Map();
    ids.forEach(id => idx.vec.get(id).forEach((x, w) => inDf.set(w, (inDf.get(w) || 0) + 1)));
    const nounish = (w) => {
      let up = 0, low = 0;
      for (const id of ids.slice(0, 30)) {
        const t = textOf(idx.byId.get(id));
        const re = new RegExp('(^|[^\\wäöüß])(' + w.charAt(0) + ')' + w.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\wäöüß])', 'gi');
        let m; while ((m = re.exec(t))) { if (m[2] === m[2].toUpperCase()) up++; else low++; }
      }
      return up > low;
    };
    const scored = [...inDf.entries()].filter(([, n]) => n >= 2)
      .map(([w, n]) => [w, (n / ids.length) * Math.log(1 + idx.N / idx.df.get(w)) * (/\d/.test(w) ? 0.3 : 1)])
      .sort((a, b) => b[1] - a[1]).slice(0, 12);
    const nouns = scored.filter(([w]) => nounish(w)).map(x => x[0]);
    const pick = (nouns.length >= 2 ? nouns : [...nouns, ...scored.map(x => x[0]).filter(w => !nouns.includes(w))]).slice(0, 2);
    return pick.map(cap).join(' & ') || 'Ohne Namen';
  }

  /** Themen per Label Propagation bilden und als Ordner speichern. Von Hand benannte Ordner bleiben erhalten. */
  function formFolders(silent) {
    const db = S.db, act = idx.active;
    const label = new Map(act.map(e => [e.id, e.id]));
    const ordered = [...act].sort((a, b) => a.id < b.id ? -1 : 1);
    for (let it = 0; it < 15; it++) {
      let changed = false;
      for (const e of ordered) {
        const score = new Map();
        for (const r of idx.related.get(e.id)) score.set(label.get(r.id), (score.get(label.get(r.id)) || 0) + r.s);
        if (!score.size) continue;
        const best = [...score.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
        if (best !== label.get(e.id)) { label.set(e.id, best); changed = true; }
      }
      if (!changed) break;
    }
    const groups = new Map();
    act.forEach(e => { const l = label.get(e.id); if (!groups.has(l)) groups.set(l, []); groups.get(l).push(e.id); });
    const clusters = [...groups.values()].filter(g => g.length >= 2).sort((a, b) => b.length - a.length);

    const keep = new Set();
    let created = 0;
    for (const ids of clusters) {
      // Gehört die Mehrheit schon zu einem bestehenden Ordner, bleibt er bestehen
      const votes = new Map();
      ids.forEach(id => { const f = folderOf(id); if (f !== 'inbox') votes.set(f, (votes.get(f) || 0) + 1); });
      let fid = [...votes.entries()].filter(([f]) => !keep.has(f)).sort((a, b) => b[1] - a[1])[0];
      fid = fid && fid[1] >= ids.length / 2 ? fid[0] : null;
      if (!fid) {
        fid = null;
        const name = folderName(ids);
        fid = S.uid('f');
        db.folders.push({ id: fid, name, by: 'auto', space: null });
        created++;
      }
      keep.add(fid);
      ids.forEach(id => {
        const d = db.derived[id] || {};
        if (d.by === 'du' && d.folder) return;
        db.derived[id] = { ...d, folder: fid, by: 'auto' };
      });
    }
    // Leere automatische Ordner entfernen
    db.folders = db.folders.filter(f => f.by !== 'auto' || keep.has(f.id) || Object.values(db.derived).some(d => d.folder === f.id));
    if (!silent) S.save();
    return { created, total: db.folders.length };
  }

  Object.defineProperty(S, 'idx', { get: () => idx });
  Object.assign(S, {
    tokens, textOf, isActive, rebuild, formFolders, autoFile, folderOf, cosine, cap,
  });
})();
