// Zeilenweises Zusammenführen (diff3). Ergebnis: { text, konflikt }.

/** Längste gemeinsame Teilfolge als Liste von [i, j]-Paaren. */
function lcs(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const paare = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { paare.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  return paare;
}

/** Stabile Abschnitte zwischen Basis O, A und B. */
export function diff3(basis, a, b) {
  const O = basis.split('\n'), A = a.split('\n'), B = b.split('\n');
  const ma = new Map(lcs(O, A).map(([o, x]) => [o, x]));
  const mb = new Map(lcs(O, B).map(([o, x]) => [o, x]));
  const out = [];
  let konflikt = false;
  let o = 0, ia = 0, ib = 0;
  const push = (zeilen) => out.push(...zeilen);
  while (o <= O.length) {
    // nächste Basiszeile, die in beiden stabil ist
    let s = o;
    while (s < O.length && !(ma.has(s) && mb.has(s) && ma.get(s) >= ia && mb.get(s) >= ib)) s++;
    const ea = s < O.length ? ma.get(s) : A.length;
    const eb = s < O.length ? mb.get(s) : B.length;
    const ob = O.slice(o, s), ab = A.slice(ia, ea), bb = B.slice(ib, eb);
    const gleich = (x, y) => x.length === y.length && x.every((v, k) => v === y[k]);
    if (gleich(ab, ob)) push(bb);
    else if (gleich(bb, ob)) push(ab);
    else if (gleich(ab, bb)) push(ab);
    else { konflikt = true; push(['<<<<<<< Gerät', ...ab, '=======', ...bb, '>>>>>>> Server']); }
    if (s >= O.length) break;
    push([O[s]]);
    o = s + 1; ia = ea + 1; ib = eb + 1;
  }
  return { text: out.join('\n'), konflikt };
}

/** Vereinigung zweier Texte für Duplikate: Zeilen von b, die in a fehlen, werden angehängt. */
export function vereinige(a, b) {
  const da = new Set(a.split('\n').map((z) => z.trim()).filter(Boolean));
  const neu = b.split('\n').filter((z) => z.trim() && !da.has(z.trim()));
  return neu.length ? `${a.replace(/\s+$/, '')}\n\n${neu.join('\n')}\n` : a;
}
