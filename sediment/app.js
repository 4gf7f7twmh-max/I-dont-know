/* Sediment: ein lokales Zweites Gehirn, das sich selbst ordnet. */
(() => {
  'use strict';

  const KEY = 'sediment.v1';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // ---------- Speicher ----------
  let db = load();
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.notes)) return { threshold: 0.14, theme: 'light', ...d };
    } catch (e) { /* leer */ }
    return { notes: [], threshold: 0.14, theme: 'light' };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- Textanalyse ----------
  const STOP = new Set(`aber alle allem allen aller alles als also am an ander andere anderem anderen anderer anderes anders auch auf aus bei bin bis bist da damit dann das dass dein deine dem den denn der des dessen dich die dies diese diesem diesen dieser dieses dir doch dort du durch ein eine einem einen einer eines einig einige er es etwas euch euer für gegen gewesen hab habe haben hat hatte hatten hier hin hinter ich ihm ihn ihnen ihr ihre im in indem ins ist jede jedem jeden jeder jedes jene jetzt kann kein keine können könnte machen man manche mehr mein meine mich mir mit muss musste nach nicht nichts noch nun nur ob oder ohne schon sehr sein seine sich sie sind so solche soll sollte sondern sonst über um und uns unser unter viel vom von vor war waren warum was weil weiter welche wenn wer werde werden wie wieder will wir wird wo wollen wurde würde zu zum zur zwar zwischen heute morgen gestern mal ganz gut immer wirklich eigentlich einfach geht gibt dazu also bzw ca usw aufs ans beim www com org net html link
a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who why will with would you your`.split(/\s+/));

  function tokens(text) {
    return (text.toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ')
      .match(/[a-zäöüß][a-zäöüß0-9-]{2,}/g) || [])
      .map(w => w.replace(/-+$/, ''))
      .filter(w => !STOP.has(w) && w.length > 2);
  }
  const titleOf = (n) => (n.text.split('\n').find(l => l.trim()) || 'Ohne Titel').replace(/^#+\s*/, '').trim().slice(0, 90);
  const manualTags = (text) => [...new Set((text.match(/(^|\s)#([\wäöüß-]{2,})/gi) || []).map(t => t.trim().slice(1).toLowerCase()))];
  const wikiTargets = (text) => [...text.matchAll(/\[\[([^\]]+)\]\]/g)].map(m => m[1].trim().toLowerCase());

  // Abgeleiteter Zustand: wird nach jeder Änderung neu berechnet.
  let idx = { vec: new Map(), tags: new Map(), related: new Map(), cluster: new Map(), clusters: [], backlinks: new Map() };

  function rebuild() {
    const notes = db.notes;
    const N = notes.length;
    const tf = new Map(), df = new Map();
    for (const n of notes) {
      const t = tokens(n.text);
      const counts = new Map();
      t.forEach(w => counts.set(w, (counts.get(w) || 0) + 1));
      // Titelwörter zählen doppelt
      tokens(titleOf(n)).forEach(w => counts.set(w, (counts.get(w) || 0) + 1));
      tf.set(n.id, counts);
      for (const w of counts.keys()) df.set(w, (df.get(w) || 0) + 1);
    }
    const vec = new Map(), tags = new Map();
    for (const n of notes) {
      const counts = tf.get(n.id);
      const v = new Map();
      let norm = 0;
      for (const [w, c] of counts) {
        const x = (1 + Math.log(c)) * Math.log(1 + N / df.get(w));
        v.set(w, x); norm += x * x;
      }
      norm = Math.sqrt(norm) || 1;
      for (const [w, x] of v) v.set(w, x / norm);
      vec.set(n.id, v);
      // Auto-Schlagwörter: bevorzugt Begriffe, die auch in anderen Notizen vorkommen
      const auto = [...v.entries()]
        .map(([w, x]) => [w, x * (df.get(w) > 1 && df.get(w) < N * 0.6 ? 1.6 : 1)])
        .sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e[0]);
      const man = manualTags(n.text);
      tags.set(n.id, { manual: man, auto: auto.filter(w => !man.includes(w)) });
    }

    // Ähnlichkeit
    const related = new Map(notes.map(n => [n.id, []]));
    for (let i = 0; i < N; i++) {
      const a = vec.get(notes[i].id);
      for (let j = i + 1; j < N; j++) {
        const b = vec.get(notes[j].id);
        let s = 0;
        const [small, big] = a.size < b.size ? [a, b] : [b, a];
        for (const [w, x] of small) { const y = big.get(w); if (y) s += x * y; }
        // gemeinsame manuelle Tags verstärken
        const ta = tags.get(notes[i].id).manual, tb = tags.get(notes[j].id).manual;
        if (ta.some(t => tb.includes(t))) s += 0.2;
        if (s >= db.threshold) {
          related.get(notes[i].id).push({ id: notes[j].id, s });
          related.get(notes[j].id).push({ id: notes[i].id, s });
        }
      }
    }
    // Explizite [[Links]]
    const byTitle = new Map(notes.map(n => [titleOf(n).toLowerCase(), n.id]));
    const backlinks = new Map(notes.map(n => [n.id, []]));
    for (const n of notes) {
      for (const t of wikiTargets(n.text)) {
        const target = byTitle.get(t);
        if (target && target !== n.id) {
          backlinks.get(target).push(n.id);
          for (const [x, y] of [[n.id, target], [target, n.id]]) {
            const r = related.get(x).find(e => e.id === y);
            if (r) r.s += 0.5; else related.get(x).push({ id: y, s: 0.5, explicit: true });
          }
        }
      }
    }
    for (const r of related.values()) r.sort((a, b) => b.s - a.s);

    // Themen per Label Propagation
    const label = new Map(notes.map(n => [n.id, n.id]));
    for (let it = 0; it < 12; it++) {
      let changed = false;
      for (const n of [...notes].sort(() => Math.random() - 0.5)) {
        const score = new Map();
        for (const e of related.get(n.id)) {
          const l = label.get(e.id);
          score.set(l, (score.get(l) || 0) + e.s);
        }
        if (!score.size) continue;
        const best = [...score.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
        if (best !== label.get(n.id)) { label.set(n.id, best); changed = true; }
      }
      if (!changed) break;
    }
    const groups = new Map();
    for (const n of notes) {
      const l = label.get(n.id);
      if (!groups.has(l)) groups.set(l, []);
      groups.get(l).push(n.id);
    }
    const clusters = [];
    const loose = [];
    for (const ids of groups.values()) {
      if (ids.length < 2) { loose.push(...ids); continue; }
      const agg = new Map();
      ids.forEach(id => vec.get(id).forEach((x, w) => agg.set(w, (agg.get(w) || 0) + x)));
      const name = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0]);
      clusters.push({ ids, name });
    }
    clusters.sort((a, b) => b.ids.length - a.ids.length);
    if (loose.length) clusters.push({ ids: loose, name: ['Lose Enden'], loose: true });
    const cluster = new Map();
    clusters.forEach((c, i) => { c.color = c.loose ? '#9a9286' : colorFor(i); c.ids.forEach(id => cluster.set(id, i)); });

    idx = { vec, tags, related, cluster, clusters, backlinks, byTitle };
  }
  const PALETTE = ['#b5532c', '#3b7a78', '#6b5ca5', '#a7852a', '#3f6fb0', '#a14a76', '#5c8a3a', '#c06a3e', '#4d6b8a', '#8a5a3c'];
  const colorFor = (i) => PALETTE[i % PALETTE.length];

  // ---------- Notizen ----------
  const get = (id) => db.notes.find(n => n.id === id);
  function addNote(text, created) {
    text = text.trim();
    if (!text) return null;
    const n = { id: uid(), text, created: created || Date.now(), updated: Date.now() };
    if (/^https?:\/\/\S+$/.test(text)) n.text = `Link: ${new URL(text).hostname}\n${text}`;
    db.notes.push(n);
    return n;
  }
  function commit() { save(); rebuild(); render(); }

  // ---------- Darstellung ----------
  const esc = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (t) => new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtTime = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  function snippet(n, terms) {
    let body = n.text.split('\n').slice(1).join(' ').replace(/\s+/g, ' ').trim() || n.text;
    if (terms && terms.length) {
      const low = body.toLowerCase();
      const pos = Math.min(...terms.map(t => { const p = low.indexOf(t); return p < 0 ? Infinity : p; }));
      if (pos !== Infinity && pos > 60) body = '… ' + body.slice(pos - 40);
    }
    body = esc(body.slice(0, 220));
    if (terms) for (const t of terms) body = body.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>');
    return body;
  }
  function card(n, opts = {}) {
    const c = idx.clusters[idx.cluster.get(n.id)];
    const t = idx.tags.get(n.id) || { manual: [], auto: [] };
    const tagHtml = opts.compact ? '' : `<div class="tags">${t.manual.map(x => `<span class="tag manual">#${esc(x)}</span>`).join('')}${t.auto.slice(0, 3).map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>`;
    return `<div class="card" data-id="${n.id}" style="border-left:3px solid ${c ? c.color : 'var(--line)'}">
      <div class="title">${esc(titleOf(n))}</div>
      ${opts.compact ? '' : `<div class="snippet">${snippet(n, opts.terms)}</div>`}
      <div class="meta">${opts.extra || fmtDate(n.created) + ', ' + fmtTime(n.created)}</div>${tagHtml}</div>`;
  }
  const empty = (msg) => `<div class="empty">${msg}</div>`;

  function render() {
    const s = db.notes.length;
    const words = db.notes.reduce((a, n) => a + n.text.split(/\s+/).length, 0);
    const links = [...idx.related.values()].reduce((a, r) => a + r.length, 0) / 2;
    $('#stats').innerHTML = `${s} Notizen<br>${words.toLocaleString('de-DE')} Wörter<br>${links} Verknüpfungen<br>${idx.clusters.filter(c => !c.loose).length} Themen`;
    const view = $('.nav.active').dataset.view;
    ({ capture: renderRecent, timeline: renderTimeline, topics: renderTopics, graph: startGraph, search: renderSearch, settings: renderSettings })[view]?.();
    if (openId) { if (get(openId)) openDetail(openId); else closeDetail(); }
  }

  function renderRecent() {
    const notes = [...db.notes].sort((a, b) => b.created - a.created).slice(0, 8);
    $('#recentList').innerHTML = notes.length ? notes.map(n => card(n)).join('') : empty('Noch nichts abgelegt. Schreib oben los oder lade unter „Daten“ Beispieldaten.');
  }

  function renderTimeline() {
    // Aktivitäts-Heatmap der letzten 26 Wochen
    const counts = new Map();
    db.notes.forEach(n => counts.set(dayKey(n.created), (counts.get(dayKey(n.created)) || 0) + 1));
    const max = Math.max(1, ...counts.values());
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(today); start.setDate(start.getDate() - 7 * 26 - ((today.getDay() + 6) % 7));
    let cells = '';
    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const c = counts.get(dayKey(d)) || 0;
      const style = c ? `background:var(--accent);opacity:${0.25 + 0.75 * c / max}` : '';
      cells += `<div title="${dayKey(d)}: ${c}" style="${style}"></div>`;
    }
    $('#heatmap').innerHTML = cells;
    const byDay = new Map();
    [...db.notes].sort((a, b) => b.created - a.created).forEach(n => {
      const k = dayKey(n.created);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(n);
    });
    $('#timelineList').innerHTML = byDay.size ? [...byDay.values()].map(ns =>
      `<div class="day-head"><span>${fmtDate(ns[0].created)}</span><span class="meta">${ns.length} ${ns.length === 1 ? 'Notiz' : 'Notizen'}</span></div>
       <div class="list">${ns.map(n => card(n, { extra: fmtTime(n.created) })).join('')}</div>`).join('') : empty('Die Zeitachse füllt sich, sobald du Notizen ablegst.');
  }

  function renderTopics() {
    $('#topicGrid').innerHTML = idx.clusters.length ? idx.clusters.map(c => `
      <div class="topic" style="--c:${c.color}">
        <h4>${esc(c.name.join(' · '))}</h4>
        <div class="meta">${c.ids.length} Notizen</div>
        <ul>${c.ids.map(get).sort((a, b) => b.created - a.created).slice(0, 8).map(n => `<li data-id="${n.id}">${esc(titleOf(n))}</li>`).join('')}
        ${c.ids.length > 8 ? `<li class="meta" data-search="${esc(c.name[0])}">+ ${c.ids.length - 8} weitere</li>` : ''}</ul>
      </div>`).join('') : empty('Themen entstehen, sobald sich Notizen ähneln.');
  }

  function renderSearch() {
    const q = $('#searchInput').value.trim().toLowerCase();
    if (!q) { $('#searchResults').innerHTML = empty('Tippe, um zu suchen.'); return; }
    const parts = q.split(/\s+/);
    const tagQ = parts.filter(p => p.startsWith('#')).map(p => p.slice(1));
    const dateQ = parts.filter(p => /^\d{4}(-\d{2}){0,2}$/.test(p));
    const words = parts.filter(p => !p.startsWith('#') && !dateQ.includes(p));
    const res = [];
    for (const n of db.notes) {
      const low = n.text.toLowerCase();
      const t = idx.tags.get(n.id);
      if (tagQ.some(tq => !t.manual.includes(tq) && !t.auto.includes(tq))) continue;
      if (dateQ.some(d => !dayKey(n.created).startsWith(d))) continue;
      let score = 0, ok = true;
      for (const w of words) {
        const hits = low.split(w).length - 1;
        if (!hits) { ok = false; break; }
        score += Math.log(1 + hits) + (idx.vec.get(n.id).get(w) || 0) * 3 + (titleOf(n).toLowerCase().includes(w) ? 2 : 0);
      }
      if (ok) res.push([n, score + n.created / 1e15]);
    }
    res.sort((a, b) => b[1] - a[1]);
    $('#searchResults').innerHTML = `<div class="meta">${res.length} Treffer</div>` + res.slice(0, 100).map(([n]) => card(n, { terms: words })).join('');
  }

  function renderSettings() {
    $('#threshold').value = db.threshold;
    $('#thresholdVal').textContent = db.threshold.toFixed(2);
  }

  // ---------- Markdown (klein) ----------
  function md(text) {
    const lines = esc(text).split('\n');
    let html = '', inList = false, inCode = false;
    const inline = (s) => s
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
      .replace(/\[\[([^\]]+)\]\]/g, (m, t) => `<span class="wikilink${idx.byTitle.has(t.trim().toLowerCase()) ? '' : ' missing'}" data-title="${t.trim()}">${t}</span>`)
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    for (const l of lines) {
      if (l.startsWith('```')) { html += inCode ? '</pre>' : '<pre>'; inCode = !inCode; continue; }
      if (inCode) { html += l + '\n'; continue; }
      const li = l.match(/^\s*[-*]\s+(.*)/);
      if (li) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(li[1])}</li>`; continue; }
      if (inList) { html += '</ul>'; inList = false; }
      const h = l.match(/^(#{1,3})\s+(.*)/);
      if (h) html += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
      else if (l.trim()) html += `<p>${inline(l)}</p>`;
    }
    if (inList) html += '</ul>';
    if (inCode) html += '</pre>';
    return html;
  }

  // ---------- Detailansicht ----------
  let openId = null, editing = false;
  function openDetail(id) {
    const n = get(id);
    if (!n) return;
    if (openId !== id) editing = false;
    openId = id;
    $('#detail').classList.remove('closed');
    $('#detailDate').textContent = `${fmtDate(n.created)}, ${fmtTime(n.created)}`;
    $('#detailBody').hidden = editing;
    $('#detailEditor').hidden = !editing;
    $('#editBtn').textContent = editing ? 'Fertig' : 'Bearbeiten';
    const body = md(n.text);
    $('#detailBody').innerHTML = body.startsWith('<p>') ? body.replace(/^<p>(.*?)<\/p>/, '<h1>$1</h1>') : body;
    const t = idx.tags.get(id);
    $('#detailTags').innerHTML = t.manual.map(x => `<span class="tag manual" data-tag="${esc(x)}">#${esc(x)}</span>`).join('') + t.auto.map(x => `<span class="tag" data-tag="${esc(x)}">${esc(x)}</span>`).join('');
    const rel = idx.related.get(id).slice(0, 8);
    $('#detailRelated').innerHTML = rel.length ? rel.map(r => card(get(r.id), { compact: true, extra: r.explicit ? 'direkter Link' : `${Math.round(Math.min(1, r.s) * 100)} % ähnlich` })).join('') : empty('Noch keine verwandten Notizen.');
    const bl = idx.backlinks.get(id);
    $('#detailBacklinks').innerHTML = bl.length ? bl.map(b => card(get(b), { compact: true })).join('') : empty('Keine Notiz verweist mit [[…]] hierher.');
  }
  function closeDetail() { openId = null; editing = false; $('#detail').classList.add('closed'); }

  // ---------- Graph ----------
  const G = { nodes: [], edges: [], scale: 1, ox: 0, oy: 0, running: false, drag: null, hover: null };
  function startGraph() {
    const cv = $('#graphCanvas');
    const r = cv.getBoundingClientRect();
    cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio;
    const old = new Map(G.nodes.map(n => [n.id, n]));
    G.nodes = db.notes.map(n => old.get(n.id) || { id: n.id, x: (Math.random() - 0.5) * 400, y: (Math.random() - 0.5) * 400, vx: 0, vy: 0 });
    G.nodes.forEach(gn => { gn.deg = idx.related.get(gn.id).length; gn.color = (idx.clusters[idx.cluster.get(gn.id)] || {}).color || '#999'; gn.label = titleOf(get(gn.id)); });
    const pos = new Map(G.nodes.map(n => [n.id, n]));
    G.edges = [];
    for (const [a, rs] of idx.related) for (const e of rs) if (a < e.id) G.edges.push({ a: pos.get(a), b: pos.get(e.id), s: e.s });
    G.alpha = 1;
    if (!G.running) { G.running = true; requestAnimationFrame(tick); }
  }
  function tick() {
    if (!$('#view-graph').classList.contains('active')) { G.running = false; return; }
    const ns = G.nodes;
    if (G.alpha > 0.01) {
      for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
        const a = ns[i], b = ns[j];
        let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.01;
        if (d2 > 90000) continue;
        const f = 900 / d2;
        a.vx += dx * f * 0.05; a.vy += dy * f * 0.05; b.vx -= dx * f * 0.05; b.vy -= dy * f * 0.05;
      }
      for (const e of G.edges) {
        const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - 70) * 0.01 * Math.min(1, e.s * 2);
        e.a.vx += dx / d * f; e.a.vy += dy / d * f; e.b.vx -= dx / d * f; e.b.vy -= dy / d * f;
      }
      for (const n of ns) {
        n.vx -= n.x * 0.002; n.vy -= n.y * 0.002;
        if (n !== G.drag) { n.x += n.vx * G.alpha; n.y += n.vy * G.alpha; }
        n.vx *= 0.6; n.vy *= 0.6;
      }
      G.alpha *= 0.995;
    }
    draw();
    requestAnimationFrame(tick);
  }
  function draw() {
    const cv = $('#graphCanvas'), ctx = cv.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(G.scale * devicePixelRatio, 0, 0, G.scale * devicePixelRatio, cv.width / 2 + G.ox * devicePixelRatio, cv.height / 2 + G.oy * devicePixelRatio);
    const focus = G.hover || (openId && G.nodes.find(n => n.id === openId));
    const near = new Set(focus ? [focus.id, ...idx.related.get(focus.id).map(r => r.id)] : []);
    for (const e of G.edges) {
      const hl = focus && (e.a === focus || e.b === focus);
      ctx.strokeStyle = hl ? css.getPropertyValue('--accent') : css.getPropertyValue('--line');
      ctx.globalAlpha = focus && !hl ? 0.4 : 1;
      ctx.lineWidth = (hl ? 1.6 : 1) / G.scale;
      ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); ctx.stroke();
    }
    ctx.font = `${11 / G.scale}px ${css.getPropertyValue('--sans')}`;
    for (const n of G.nodes) {
      const r = 4 + Math.sqrt(n.deg) * 2;
      ctx.globalAlpha = focus && !near.has(n.id) ? 0.25 : 1;
      ctx.fillStyle = n.color;
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, Math.PI * 2); ctx.fill();
      if (G.scale > 0.8 || near.has(n.id) || n.deg > 3) {
        ctx.fillStyle = css.getPropertyValue('--ink');
        ctx.fillText(n.label.slice(0, 32), n.x + r + 3, n.y + 4 / G.scale);
      }
    }
    ctx.globalAlpha = 1;
  }
  function graphPoint(ev) {
    const r = $('#graphCanvas').getBoundingClientRect();
    return { x: (ev.clientX - r.left - r.width / 2 - G.ox) / G.scale, y: (ev.clientY - r.top - r.height / 2 - G.oy) / G.scale };
  }
  function nodeAt(p) {
    return G.nodes.find(n => { const r = 6 + Math.sqrt(n.deg) * 2; return (n.x - p.x) ** 2 + (n.y - p.y) ** 2 < r * r; });
  }
  function bindGraph() {
    const cv = $('#graphCanvas');
    let pan = null, moved = false;
    cv.addEventListener('mousedown', ev => {
      moved = false;
      const n = nodeAt(graphPoint(ev));
      if (n) G.drag = n; else pan = { x: ev.clientX - G.ox, y: ev.clientY - G.oy };
    });
    window.addEventListener('mousemove', ev => {
      if (!$('#view-graph').classList.contains('active')) return;
      if (G.drag) { const p = graphPoint(ev); G.drag.x = p.x; G.drag.y = p.y; G.alpha = Math.max(G.alpha, 0.3); moved = true; }
      else if (pan) { G.ox = ev.clientX - pan.x; G.oy = ev.clientY - pan.y; moved = true; }
      else if (ev.target === cv) { G.hover = nodeAt(graphPoint(ev)) || null; cv.style.cursor = G.hover ? 'pointer' : 'grab'; }
    });
    window.addEventListener('mouseup', () => {
      if (G.drag && !moved) openDetail(G.drag.id);
      G.drag = null; pan = null;
    });
    cv.addEventListener('wheel', ev => {
      ev.preventDefault();
      const f = Math.exp(-ev.deltaY * 0.0015);
      G.scale = Math.min(4, Math.max(0.2, G.scale * f));
    }, { passive: false });
  }

  // ---------- Import / Export ----------
  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function importFiles(files) {
    let count = 0;
    for (const f of files) {
      if (!/\.(md|txt|markdown)$/i.test(f.name)) continue;
      let text = await f.text();
      if (!text.trim().startsWith('#') && !text.split('\n')[0].trim()) text = f.name.replace(/\.\w+$/, '') + '\n' + text;
      else if (!text.trim().startsWith('#')) text = '# ' + f.name.replace(/\.\w+$/, '') + '\n' + text;
      if (addNote(text, f.lastModified)) count++;
    }
    commit();
    return count;
  }

  // ---------- Beispieldaten ----------
  function demo() {
    const day = 864e5, now = Date.now();
    const items = [
      ['Idee: Gemüsebeet auf dem Balkon', 'Tomaten, Basilikum und Pflücksalat in Hochbeet-Kästen. Südseite bekommt ab Mittag volle Sonne. Erde mit Kompost mischen. #garten', 40],
      ['Kompost anlegen', 'Wurmkiste für die Wohnung? Küchenabfälle, Kaffeesatz, Eierschalen. Kein Zitrus. Erde später fürs Gemüsebeet auf dem Balkon. #garten', 38],
      ['Tomaten vorziehen', 'Ab März auf der Fensterbank. Sorten: Ochsenherz, Cherry. Nach den Eisheiligen raus aufs Beet. Siehe [[Idee: Gemüsebeet auf dem Balkon]]', 30],
      ['Besprechung Projekt Lagerverwaltung', 'Teilnehmer: Jana, Tim. Datenbank-Schema für Lagerplätze klären. Barcode-Scanner testen. Deadline Prototyp Ende Januar. #arbeit', 21],
      ['Barcode-Scanner Vergleich', 'Zebra DS2208 vs. Honeywell 1450g. Beide USB, Honeywell günstiger. Für die Lagerverwaltung reicht 1D/2D. #arbeit', 19],
      ['Datenbank-Schema Lagerplätze', 'Tabellen: lagerort, regal, fach, artikel, bestand. Bestand als Buchungen, nicht als Zahl speichern. Für [[Besprechung Projekt Lagerverwaltung]]', 17],
      ['Buch: Der Schwarm', 'Frank Schätzing. Meeresbiologie, Tiefsee, kollektive Intelligenz. Etwas lang in der Mitte. #lesen', 14],
      ['Leseliste Winter', 'Tiefsee-Sachbuch suchen, mehr über Meeresbiologie nach dem Schwarm. Außerdem was über kollektive Intelligenz bei Ameisen. #lesen', 12],
      ['Laufen: Trainingsplan 10 km', 'Drei Einheiten pro Woche. Dienstag Intervalle, Donnerstag locker, Sonntag langer Lauf. Ziel unter 55 Minuten. #sport', 9],
      ['Laufschuhe', 'Alte Laufschuhe nach 800 km durch. Neue mit mehr Dämpfung für den langen Lauf am Sonntag. #sport', 7],
      ['Prototyp Lagerverwaltung Stand', 'Scanner liest Barcodes, Buchungen landen in der Datenbank. Offen: Inventur-Funktion, Lagerplätze umbenennen. #arbeit', 3],
      ['Kaffeesatz als Dünger', 'Funktioniert für Tomaten und Kompost, leicht sauer. Nicht zu viel aufs Beet. #garten', 1],
      ['https://de.wikipedia.org/wiki/Zettelkasten', '', 0],
    ];
    for (const [title, body, ago] of items) addNote(body ? `${title}\n${body}` : title, now - ago * day - Math.random() * day * 0.5);
    commit();
  }

  // ---------- Ereignisse ----------
  function show(view) {
    $$('.nav[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    render();
    if (view === 'search') $('#searchInput').focus();
    if (view === 'capture') $('#captureInput').focus();
  }
  function bind() {
    $$('.nav[data-view]').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
    $('#themeToggle').addEventListener('click', () => {
      db.theme = db.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme();
    });
    const saveCapture = () => {
      const n = addNote($('#captureInput').value);
      if (n) { $('#captureInput').value = ''; commit(); openDetail(n.id); }
    };
    $('#saveBtn').addEventListener('click', saveCapture);
    $('#captureInput').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveCapture(); } });
    const ta = $('#captureInput');
    ['dragenter', 'dragover'].forEach(t => ta.addEventListener(t, e => { e.preventDefault(); ta.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(t => ta.addEventListener(t, () => ta.classList.remove('drag')));
    ta.addEventListener('drop', async e => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      const c = await importFiles([...e.dataTransfer.files]);
      $('#dropHint').textContent = `${c} Datei(en) importiert.`;
    });

    // Klicks auf Karten, Tags, Wikilinks
    document.addEventListener('click', e => {
      const tag = e.target.closest('[data-tag], .card .tag');
      if (tag) { e.stopPropagation(); $('#searchInput').value = '#' + (tag.dataset.tag || tag.textContent.replace('#', '')); show('search'); return; }
      const wl = e.target.closest('.wikilink');
      if (wl) {
        const id = idx.byTitle.get(wl.dataset.title.toLowerCase());
        if (id) openDetail(id);
        else if (confirm(`Notiz „${wl.dataset.title}“ anlegen?`)) { const n = addNote(wl.dataset.title + '\n'); commit(); openDetail(n.id); }
        return;
      }
      const srch = e.target.closest('[data-search]');
      if (srch) { $('#searchInput').value = srch.dataset.search; show('search'); return; }
      const c = e.target.closest('.card[data-id], li[data-id]');
      if (c) openDetail(c.dataset.id);
    });

    $('#closeDetail').addEventListener('click', closeDetail);
    $('#editBtn').addEventListener('click', () => {
      const n = get(openId);
      if (!editing) { editing = true; $('#detailEditor').value = n.text; openDetail(openId); $('#detailEditor').focus(); }
      else { editing = false; n.text = $('#detailEditor').value.trim() || n.text; n.updated = Date.now(); commit(); }
    });
    $('#deleteBtn').addEventListener('click', () => {
      if (!confirm('Diese Notiz löschen?')) return;
      db.notes = db.notes.filter(n => n.id !== openId); closeDetail(); commit();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeDetail();
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); show('search'); }
    });

    $('#searchInput').addEventListener('input', renderSearch);
    $('#threshold').addEventListener('input', e => { db.threshold = +e.target.value; $('#thresholdVal').textContent = db.threshold.toFixed(2); });
    $('#threshold').addEventListener('change', commit);
    $('#exportJson').addEventListener('click', () => download(`sediment-${dayKey(Date.now())}.json`, JSON.stringify(db, null, 2), 'application/json'));
    $('#exportMd').addEventListener('click', () => {
      const out = [...db.notes].sort((a, b) => a.created - b.created).map(n => {
        const t = idx.tags.get(n.id);
        return `---\nerstellt: ${new Date(n.created).toISOString()}\nschlagwörter: [${[...t.manual, ...t.auto].join(', ')}]\n---\n${n.text}\n`;
      }).join('\n');
      download(`sediment-${dayKey(Date.now())}.md`, out, 'text/markdown');
    });
    $('#importJson').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        const have = new Set(db.notes.map(n => n.id));
        (d.notes || []).forEach(n => { if (n.id && n.text && !have.has(n.id)) db.notes.push(n); });
        commit(); alert(`${(d.notes || []).length} Notizen gelesen.`);
      } catch (err) { alert('Datei konnte nicht gelesen werden.'); }
      e.target.value = '';
    });
    $('#importFiles').addEventListener('change', async e => { const c = await importFiles([...e.target.files]); alert(`${c} Datei(en) importiert.`); e.target.value = ''; });
    $('#loadDemo').addEventListener('click', () => { demo(); show('topics'); });
    $('#wipe').addEventListener('click', () => { if (confirm('Wirklich alle Notizen löschen? Vorher exportieren!')) { db.notes = []; closeDetail(); commit(); } });
    window.addEventListener('resize', () => { if ($('#view-graph').classList.contains('active')) startGraph(); });
    bindGraph();
  }
  function applyTheme() { document.documentElement.classList.toggle('dark', db.theme === 'dark'); }

  applyTheme();
  rebuild();
  bind();
  render();
  window.sediment = { db: () => db, idx: () => idx, demo };
})();
