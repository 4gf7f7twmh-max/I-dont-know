/* Tabellen-Baukasten: zwei Eigenschaften auf den Achsen, eine dritte als Filter, sechs Darstellungsformen. */
(() => {
  'use strict';
  const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const pad = (n) => String(n).padStart(2, '0');
  const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

  const DIMS = {
    ordner: { label: 'Ordner', of: e => [S.folderName(S.folderOf(e.id))] },
    monat: { label: 'Monat', ordered: true, of: e => { const d = new Date(e.created); return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}`]; }, fmt: k => { const [y, m] = k.split('-'); return `${MONTHS[+m - 1]} ${y.slice(2)}`; } },
    jahr: { label: 'Jahr', ordered: true, of: e => [String(new Date(e.created).getFullYear())] },
    wochentag: { label: 'Wochentag', ordered: true, order: WD, of: e => [WD[(new Date(e.created).getDay() + 6) % 7]] },
    stunde: { label: 'Tageszeit', ordered: true, of: e => [pad(new Date(e.created).getHours())], fmt: k => k + ' Uhr' },
    quelle: { label: 'Quelle', of: e => [S.SOURCES[e.source] || e.source] },
    bereich: { label: 'Bereich', of: e => [S.spaceName(S.spaceOf(e.id))] },
    schlagwort: { label: 'Schlagwort', of: e => { const t = S.idx.tags.get(e.id); return t ? [...t.manual.map(x => '#' + x), ...t.auto.slice(0, 2)] : []; } },
  };
  const FORMS = { zahlen: 'Zahlen', heatmap: 'Wärmebild', balken: 'Balken', linien: 'Linien', blasen: 'Blasen', wellen: 'Wellen', torte: 'Ring', kacheln: 'Kacheln', radar: 'Netz', rangliste: 'Rangliste' };
  /** Was in einer Zelle gezählt wird. */
  const MEASURES = { anzahl: 'Anzahl Einträge', woerter: 'Wörter', schnitt: 'Wörter je Eintrag', anteil: 'Anteil an der Spalte (%)' };
  const wc = new Map();
  const wordsOf = (e) => { const k = e.id + ':' + e.versions.length; if (!wc.has(k)) wc.set(k, (S.textOf(e).match(/\S+/g) || []).length); return wc.get(k); };

  function compute(entries, spec) {
    const rd = DIMS[spec.rows], cd = DIMS[spec.cols];
    let list = entries;
    if (spec.filterDim && spec.filterValue) {
      const fd = DIMS[spec.filterDim];
      list = list.filter(e => fd.of(e).some(v => v.toLowerCase() === spec.filterValue.toLowerCase()));
    }
    const cells = new Map(), rc = new Map(), cc = new Map();
    for (const e of list) for (const r of rd.of(e)) for (const c of cd.of(e)) {
      const k = r + '\u0000' + c;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(e.id);
      rc.set(r, (rc.get(r) || 0) + 1); cc.set(c, (cc.get(c) || 0) + 1);
    }
    const keys = (d, counts) => {
      let ks = [...counts.keys()];
      if (d.order) ks.sort((a, b) => d.order.indexOf(a) - d.order.indexOf(b));
      else if (d.ordered) ks.sort();
      else ks = ks.sort((a, b) => counts.get(b) - counts.get(a)).slice(0, 14);
      return ks;
    };
    const rows = keys(rd, rc), cols = keys(cd, cc);
    const byId = new Map(list.map(e => [e.id, e]));
    const count = (r, c) => (cells.get(r + '\u0000' + c) || []).length;
    const colSum = new Map(cols.map(c => [c, rows.reduce((a, r) => a + count(r, c), 0)]));
    const m = spec.measure || 'anzahl';
    const val = (r, c) => {
      const ids = cells.get(r + '\u0000' + c) || [];
      if (!ids.length) return 0;
      if (m === 'woerter') return ids.reduce((a, id) => a + wordsOf(byId.get(id)), 0);
      if (m === 'schnitt') return Math.round(ids.reduce((a, id) => a + wordsOf(byId.get(id)), 0) / ids.length);
      if (m === 'anteil') return Math.round(ids.length / (colSum.get(c) || 1) * 100);
      return ids.length;
    };
    const ids = (r, c) => cells.get(r + '\u0000' + c) || [];
    let max = 0; rows.forEach(r => cols.forEach(c => max = Math.max(max, val(r, c))));
    return { rows, cols, val, ids, max, rd, cd, n: list.length, measure: m };
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function render(el, entries, spec, onCell) {
    const t = compute(entries, spec);
    const fr = (d, k) => d.fmt ? d.fmt(k) : k;
    if (!t.rows.length || !t.cols.length) { el.innerHTML = '<div class="empty">Für diese Auswahl gibt es keine Einträge.</div>'; return t; }
    const colors = t.rows.map((_, i) => S.colorAt(i));
    if (spec.form === 'zahlen' || spec.form === 'heatmap') {
      const heat = spec.form === 'heatmap';
      el.innerHTML = `<div class="scroll"><table class="grid ${heat ? 'heat' : ''}"><thead><tr><th>${esc(t.rd.label)} \\ ${esc(t.cd.label)}</th>${t.cols.map(c => `<th>${esc(fr(t.cd, c))}</th>`).join('')}<th>Summe</th></tr></thead><tbody>${t.rows.map(r => {
        let sum = 0;
        const tds = t.cols.map(c => { const v = t.val(r, c); sum += v; const a = heat && v ? 0.12 + 0.88 * v / t.max : 0; return `<td data-r="${esc(r)}" data-c="${esc(c)}" class="${v ? 'hit' : ''}" style="${heat ? `--a:${a.toFixed(2)}` : ''}">${v || ''}</td>`; }).join('');
        return `<tr><th>${esc(fr(t.rd, r))}</th>${tds}<td class="sum">${sum}</td></tr>`;
      }).join('')}</tbody></table></div>`;
      el.querySelectorAll('td.hit').forEach(td => td.addEventListener('click', () => onCell(t.ids(td.dataset.r, td.dataset.c), `${fr(t.rd, td.dataset.r)} · ${fr(t.cd, td.dataset.c)}`)));
      return t;
    }

    const W = Math.max(320, el.clientWidth || 700), H = 380, L = 54, R = 16, T = 18, B = 46;
    const rowTot = (r) => t.cols.reduce((a, c) => a + t.val(r, c), 0);
    const bindSeg = () => el.querySelectorAll('.seg').forEach(s => s.addEventListener('click', () => {
      const r = s.dataset.r, c = s.dataset.c;
      const ids = c != null ? t.ids(r, c) : t.cols.flatMap(cc => t.ids(r, cc));
      onCell([...new Set(ids)], c != null ? `${fr(t.rd, r)} · ${fr(t.cd, c)}` : fr(t.rd, r));
    }));
    const legendOf = () => `<div class="legend">${t.rows.map((r, i) => `<span><i style="background:${colors[i]}"></i>${esc(fr(t.rd, r))}</span>`).join('')}</div>`;
    if (spec.form === 'rangliste') {
      const cellsL = []; t.rows.forEach((r, ri) => t.cols.forEach(c => { const v = t.val(r, c); if (v) cellsL.push({ r, c, v, ri }); }));
      cellsL.sort((a, b) => b.v - a.v);
      const mx = cellsL.length ? cellsL[0].v : 1;
      el.innerHTML = `<div class="rank">${cellsL.slice(0, 40).map((x, i) => `<button class="seg rk" data-r="${esc(x.r)}" data-c="${esc(x.c)}"><span class="rn">${i + 1}</span><span class="rl">${esc(fr(t.rd, x.r))} · ${esc(fr(t.cd, x.c))}</span><span class="rb"><i style="width:${(x.v / mx * 100).toFixed(1)}%;background:${colors[x.ri]}"></i></span><b>${x.v}</b></button>`).join('')}</div>`;
      bindSeg(); return t;
    }
    if (spec.form === 'torte') {
      const tots = t.rows.map(rowTot), sum = tots.reduce((a, b) => a + b, 0) || 1;
      const cx = W / 2, cy = H / 2, ro = Math.min(W, H) / 2 - 20, ri2 = ro * 0.58;
      let a0 = -Math.PI / 2, body = '';
      t.rows.forEach((r, i) => {
        const a1 = a0 + tots[i] / sum * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
        const p = (a, rr) => `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
        if (tots[i]) body += `<path class="seg" data-r="${esc(r)}" fill="${colors[i]}" d="M${p(a0, ro)}A${ro},${ro} 0 ${big} 1 ${p(a1 - 0.0001, ro)}L${p(a1 - 0.0001, ri2)}A${ri2},${ri2} 0 ${big} 0 ${p(a0, ri2)}Z"><title>${esc(fr(t.rd, r))}: ${tots[i]} (${Math.round(tots[i] / sum * 100)} %)</title></path>`;
        a0 = a1;
      });
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="chart">${body}<text x="${cx}" y="${cy + 8}" text-anchor="middle" class="donut-n">${sum}</text></svg>${legendOf()}`;
      bindSeg(); return t;
    }
    if (spec.form === 'kacheln') {
      // Zeilen als Streifen nach ihrem Anteil, darin die Spalten als Kacheln
      const tots = t.rows.map(rowTot), sum = tots.reduce((a, b) => a + b, 0) || 1;
      let x = 0, body = '';
      t.rows.forEach((r, i) => {
        const w = tots[i] / sum * W; let y = 0;
        t.cols.forEach(c => {
          const v = t.val(r, c); if (!v) return;
          const h = v / (tots[i] || 1) * H;
          body += `<g class="seg" data-r="${esc(r)}" data-c="${esc(c)}"><rect x="${(x + 1).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${Math.max(0, w - 2).toFixed(1)}" height="${Math.max(0, h - 2).toFixed(1)}" fill="${colors[i]}" fill-opacity="${(0.45 + 0.55 * v / t.max).toFixed(2)}"/>${w > 60 && h > 18 ? `<text x="${(x + 6).toFixed(1)}" y="${(y + 15).toFixed(1)}" class="tile">${esc(fr(t.cd, c))} ${v}</text>` : ''}<title>${esc(fr(t.rd, r))} · ${esc(fr(t.cd, c))}: ${v}</title></g>`;
          y += h;
        });
        x += w;
      });
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="chart">${body}</svg>${legendOf()}`;
      bindSeg(); return t;
    }
    if (spec.form === 'radar') {
      const n = t.cols.length, cx = W / 2, cy = H / 2 + 6, rr = Math.min(W, H) / 2 - 42;
      const ang = (i) => -Math.PI / 2 + i / n * Math.PI * 2;
      let body = [0.25, 0.5, 0.75, 1].map(k => `<polygon class="grid-ring" points="${t.cols.map((c, i) => `${(cx + Math.cos(ang(i)) * rr * k).toFixed(1)},${(cy + Math.sin(ang(i)) * rr * k).toFixed(1)}`).join(' ')}"/>`).join('');
      body += t.cols.map((c, i) => `<line class="axis" x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(ang(i)) * rr).toFixed(1)}" y2="${(cy + Math.sin(ang(i)) * rr).toFixed(1)}"/><text class="ax" text-anchor="middle" x="${(cx + Math.cos(ang(i)) * (rr + 16)).toFixed(1)}" y="${(cy + Math.sin(ang(i)) * (rr + 16) + 4).toFixed(1)}">${esc(fr(t.cd, c)).slice(0, 12)}</text>`).join('');
      t.rows.forEach((r, ri) => {
        const pts = t.cols.map((c, i) => { const k = t.val(r, c) / (t.max || 1); return `${(cx + Math.cos(ang(i)) * rr * k).toFixed(1)},${(cy + Math.sin(ang(i)) * rr * k).toFixed(1)}`; }).join(' ');
        body += `<polygon class="seg" data-r="${esc(r)}" points="${pts}" fill="${colors[ri]}" fill-opacity="0.18" stroke="${colors[ri]}" stroke-width="1.6"><title>${esc(fr(t.rd, r))}</title></polygon>`;
      });
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="chart">${body}</svg>${legendOf()}`;
      bindSeg(); return t;
    }
    const iw = W - L - R, ih = H - T - B;
    const xAt = (i) => L + (t.cols.length === 1 ? iw / 2 : i * iw / (t.cols.length - 1));
    const step = Math.max(1, Math.ceil(t.cols.length / Math.floor(iw / 56)));
    const xlab = t.cols.map((c, i) => i % step ? '' : `<text x="${spec.form === 'balken' || spec.form === 'blasen' ? L + (i + 0.5) * iw / t.cols.length : xAt(i)}" y="${H - B + 18}" class="ax" text-anchor="middle">${esc(fr(t.cd, c))}</text>`).join('');
    let body = '';
    const colTotals = t.cols.map(c => t.rows.reduce((a, r) => a + t.val(r, c), 0));
    const maxTot = Math.max(1, ...colTotals);

    if (spec.form === 'balken') {
      const bw = iw / t.cols.length * 0.7;
      t.cols.forEach((c, i) => {
        let y = T + ih;
        const x = L + (i + 0.5) * iw / t.cols.length - bw / 2;
        t.rows.forEach((r, ri) => {
          const v = t.val(r, c); if (!v) return;
          const h = v / maxTot * ih; y -= h;
          body += `<rect class="seg" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0.5, h - 1).toFixed(1)}" fill="${colors[ri]}" data-r="${esc(r)}" data-c="${esc(c)}"><title>${esc(fr(t.rd, r))} · ${esc(fr(t.cd, c))}: ${v}</title></rect>`;
        });
      });
      body += `<text x="${L - 8}" y="${T + 4}" class="ax" text-anchor="end">${maxTot}</text>`;
    } else if (spec.form === 'linien') {
      t.rows.forEach((r, ri) => {
        const pts = t.cols.map((c, i) => [xAt(i), T + ih - t.val(r, c) / t.max * ih]);
        body += `<polyline fill="none" stroke="${colors[ri]}" stroke-width="1.8" points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/>`;
        pts.forEach((p, i) => { const v = t.val(r, t.cols[i]); if (v) body += `<circle class="seg" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="${colors[ri]}" data-r="${esc(r)}" data-c="${esc(t.cols[i])}"><title>${esc(fr(t.rd, r))} · ${esc(fr(t.cd, t.cols[i]))}: ${v}</title></circle>`; });
      });
      body += `<text x="${L - 8}" y="${T + 4}" class="ax" text-anchor="end">${t.max}</text>`;
    } else if (spec.form === 'blasen') {
      const rh = ih / t.rows.length, cw = iw / t.cols.length, rmax = Math.min(rh, cw) * 0.48;
      t.rows.forEach((r, ri) => {
        body += `<text x="${L - 8}" y="${(T + (ri + 0.5) * rh + 4).toFixed(1)}" class="ax" text-anchor="end">${esc(fr(t.rd, r)).slice(0, 10)}</text>`;
        t.cols.forEach((c, i) => {
          const v = t.val(r, c); if (!v) return;
          body += `<circle class="seg" cx="${(L + (i + 0.5) * cw).toFixed(1)}" cy="${(T + (ri + 0.5) * rh).toFixed(1)}" r="${(Math.sqrt(v / t.max) * rmax).toFixed(1)}" fill="${colors[ri]}" fill-opacity="0.8" data-r="${esc(r)}" data-c="${esc(c)}"><title>${esc(fr(t.rd, r))} · ${esc(fr(t.cd, c))}: ${v}</title></circle>`;
        });
      });
    } else if (spec.form === 'wellen') {
      // Streamgraph mit zentrierter Grundlinie
      const n = t.cols.length;
      const base = colTotals.map(v => (maxTot - v) / 2);
      let acc = base.slice();
      const yOf = (v) => T + ih - v / maxTot * ih;
      t.rows.forEach((r, ri) => {
        const lo = acc.slice(), hi = acc.map((a, i) => a + t.val(r, t.cols[i]));
        acc = hi;
        const curve = (arr, rev) => {
          const idxs = [...Array(n).keys()]; if (rev) idxs.reverse();
          return idxs.map((i, k) => {
            const x = xAt(i), y = yOf(arr[i]);
            if (k === 0) return `${rev ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
            const pi = idxs[k - 1], px = xAt(pi), py = yOf(arr[pi]), mx = (px + x) / 2;
            return `C${mx.toFixed(1)},${py.toFixed(1)} ${mx.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
          }).join('');
        };
        body += `<path class="seg wave" d="${curve(hi)}${curve(lo, true)}Z" fill="${colors[ri]}" fill-opacity="0.85" data-r="${esc(r)}"><title>${esc(fr(t.rd, r))}</title></path>`;
      });
    }
    const legend = spec.form === 'blasen' ? '' : `<div class="legend">${t.rows.map((r, i) => `<span><i style="background:${colors[i]}"></i>${esc(fr(t.rd, r))}</span>`).join('')}</div>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="chart"><line x1="${L}" x2="${W - R}" y1="${T + ih}" y2="${T + ih}" class="axis"/>${body}${xlab}</svg>${legend}`;
    el.querySelectorAll('.seg').forEach(s => s.addEventListener('click', () => {
      const r = s.dataset.r, c = s.dataset.c;
      const ids = c != null ? t.ids(r, c) : t.cols.flatMap(cc => t.ids(r, cc));
      onCell([...new Set(ids)], c != null ? `${fr(t.rd, r)} · ${fr(t.cd, c)}` : fr(t.rd, r));
    }));
    return t;
  }

  S.Table = { DIMS, FORMS, MEASURES, render, compute };
})();
