// Kleiner Ausdrucks-Interpreter für Ansichten (.base): Filter und Formeln.
// Unterstützt: Zahlen, Texte, Listen, file.*, note.*, formula.*, Eigenschaften, Funktionen, Methoden,
// ! - * / % + - < <= > >= == != && || (auch and/or/not), Klammern.

export class AusdruckFehler extends Error { constructor(m) { super(m); this.name = 'AusdruckFehler'; } }

const OPS = ['&&', '||', '==', '!=', '<=', '>=', '<', '>', '+', '-', '*', '/', '%', '!', '(', ')', '[', ']', ',', '.'];

export function tokens(text) {
  const out = [];
  let i = 0;
  const s = String(text);
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1, v = '';
      while (j < s.length && s[j] !== c) { if (s[j] === '\\') j++; v += s[j]; j++; }
      if (j >= s.length) throw new AusdruckFehler('Text nicht geschlossen');
      out.push({ t: 'str', v }); i = j + 1; continue;
    }
    if (/\d/.test(c)) { const m = s.slice(i).match(/^\d+(\.\d+)?/); out.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    if (/[\p{L}_$]/u.test(c)) {
      const m = s.slice(i).match(/^[\p{L}\p{N}_$-]*[\p{L}\p{N}_$]|^[\p{L}_$]/u);
      const w = m[0];
      if (w === 'and') out.push({ t: 'op', v: '&&' }); else if (w === 'or') out.push({ t: 'op', v: '||' }); else if (w === 'not') out.push({ t: 'op', v: '!' });
      else if (w === 'true' || w === 'false') out.push({ t: 'bool', v: w === 'true' });
      else if (w === 'null') out.push({ t: 'null' });
      else out.push({ t: 'id', v: w });
      i += w.length; continue;
    }
    const op = OPS.find((o) => s.startsWith(o, i));
    if (!op) throw new AusdruckFehler(`Unerwartetes Zeichen „${c}“`);
    out.push({ t: 'op', v: op }); i += op.length;
  }
  return out;
}

const VORRANG = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

export function parse(text) {
  const tk = tokens(text);
  let p = 0;
  const sieh = () => tk[p];
  const nimm = (v) => { const t = tk[p]; if (v && (!t || t.v !== v)) throw new AusdruckFehler(`„${v}“ erwartet`); p++; return t; };
  function primaer() {
    const t = nimm();
    if (!t) throw new AusdruckFehler('Ausdruck endet zu früh');
    let knoten;
    if (t.t === 'num' || t.t === 'str' || t.t === 'bool') knoten = { k: 'wert', v: t.v };
    else if (t.t === 'null') knoten = { k: 'wert', v: null };
    else if (t.t === 'id') knoten = { k: 'name', v: t.v };
    else if (t.v === '(') { knoten = ausdruck(0); nimm(')'); }
    else if (t.v === '[') {
      const el = [];
      while (sieh() && sieh().v !== ']') { el.push(ausdruck(0)); if (sieh()?.v === ',') nimm(','); }
      nimm(']'); knoten = { k: 'liste', el };
    } else if (t.v === '!' || t.v === '-') knoten = { k: 'un', op: t.v, a: primaer() };
    else throw new AusdruckFehler(`Unerwartet: ${t.v}`);
    // Zugriff und Aufrufe
    for (;;) {
      const n = sieh();
      if (n?.v === '.') { nimm('.'); const id = nimm(); knoten = { k: 'feld', o: knoten, v: id.v }; continue; }
      if (n?.v === '(') {
        nimm('(');
        const args = [];
        while (sieh() && sieh().v !== ')') { args.push(ausdruck(0)); if (sieh()?.v === ',') nimm(','); }
        nimm(')');
        knoten = { k: 'aufruf', f: knoten, args };
        continue;
      }
      if (n?.v === '[') { nimm('['); const i = ausdruck(0); nimm(']'); knoten = { k: 'index', o: knoten, i }; continue; }
      break;
    }
    return knoten;
  }
  function ausdruck(min) {
    let links = primaer();
    for (;;) {
      const t = sieh();
      if (!t || t.t !== 'op' || !(t.v in VORRANG) || VORRANG[t.v] <= min - 1 || VORRANG[t.v] < min) break;
      nimm();
      const rechts = ausdruck(VORRANG[t.v] + 1);
      links = { k: 'bin', op: t.v, a: links, b: rechts };
    }
    return links;
  }
  const baum = ausdruck(0);
  if (p < tk.length) throw new AusdruckFehler(`Unerwartet: ${tk[p].v}`);
  return baum;
}

const alsDatum = (v) => (v instanceof Date ? v : typeof v === 'string' || typeof v === 'number' ? new Date(v) : null);
const leer = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const gleich = (a, b) => (a instanceof Date || b instanceof Date ? +alsDatum(a) === +alsDatum(b) : Array.isArray(a) ? JSON.stringify(a) === JSON.stringify(b) : a == b); // eslint-disable-line eqeqeq

const GLOBAL = {
  if: (c, a, b = null) => (c ? a : b),
  now: () => new Date(),
  today: () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; },
  date: (s) => alsDatum(s),
  number: (x) => Number(x),
  string: (x) => String(x ?? ''),
  list: (x) => (Array.isArray(x) ? x : x == null ? [] : [x]),
  link: (x) => `[[${x}]]`,
  min: (...a) => Math.min(...a.flat()),
  max: (...a) => Math.max(...a.flat()),
  round: (x, n = 0) => Math.round(x * 10 ** n) / 10 ** n,
};

function methode(o, name, args, ctx) {
  if (o && typeof o === 'object' && o.__datei) {
    const f = o;
    if (name === 'hasTag') return args.some((t) => f.tags.some((x) => x === String(t).replace(/^#/, '') || x.startsWith(`${String(t).replace(/^#/, '')}/`)));
    if (name === 'inFolder') return args.some((d) => f.folder === String(d).replace(/\/$/, '') || f.folder.startsWith(`${String(d).replace(/\/$/, '')}/`));
    if (name === 'hasLink') return args.some((l) => f.links.some((x) => x.toLowerCase() === String(l).replace(/^\[\[|\]\]$/g, '').toLowerCase()));
    if (name === 'hasProperty') return args.some((p) => ctx.note?.[p] !== undefined);
  }
  const s = o;
  switch (name) {
    case 'contains': return Array.isArray(s) ? s.some((x) => gleich(x, args[0])) : String(s ?? '').toLowerCase().includes(String(args[0] ?? '').toLowerCase());
    case 'containsAny': return args.some((a) => methode(s, 'contains', [a], ctx));
    case 'containsAll': return args.every((a) => methode(s, 'contains', [a], ctx));
    case 'startsWith': return String(s ?? '').startsWith(String(args[0]));
    case 'endsWith': return String(s ?? '').endsWith(String(args[0]));
    case 'lower': return String(s ?? '').toLowerCase();
    case 'upper': return String(s ?? '').toUpperCase();
    case 'trim': return String(s ?? '').trim();
    case 'replace': return String(s ?? '').split(String(args[0])).join(String(args[1] ?? ''));
    case 'isEmpty': return leer(s);
    case 'join': return (Array.isArray(s) ? s : [s]).join(args[0] ?? ', ');
    case 'round': return GLOBAL.round(Number(s), args[0] ?? 0);
    case 'toFixed': return Number(s).toFixed(args[0] ?? 0);
    case 'format': { const d = alsDatum(s); return d ? d.toISOString().slice(0, 10) : ''; }
    case 'slice': return (Array.isArray(s) ? s : String(s ?? '')).slice(args[0], args[1]);
    case 'abs': return Math.abs(Number(s));
    case 'unique': return [...new Set(s || [])];
    case 'sort': return [...(s || [])].sort();
    default: throw new AusdruckFehler(`Unbekannte Methode ${name}()`);
  }
}

export function auswerten(baum, ctx) {
  const ev = (n) => {
    switch (n.k) {
      case 'wert': return n.v;
      case 'liste': return n.el.map(ev);
      case 'name':
        if (n.v === 'file') return ctx.file;
        if (n.v === 'note') return ctx.note || {};
        if (n.v === 'formula') return ctx.formula || {};
        if (n.v in GLOBAL) return GLOBAL[n.v];
        return ctx.note?.[n.v] ?? ctx.formula?.[n.v] ?? null;
      case 'feld': {
        const o = ev(n.o);
        if (n.v === 'length' && (typeof o === 'string' || Array.isArray(o))) return o.length;
        if (o && n.v === 'year' && alsDatum(o)) return alsDatum(o).getFullYear();
        return o == null ? null : (typeof o.get === 'function' && !Array.isArray(o) ? o.get(n.v) : o[n.v]) ?? null;
      }
      case 'index': { const o = ev(n.o); return o == null ? null : o[ev(n.i)] ?? null; }
      case 'aufruf': {
        if (n.f.k === 'feld') return methode(ev(n.f.o), n.f.v, n.args.map(ev), ctx);
        const f = ev(n.f);
        if (typeof f !== 'function') throw new AusdruckFehler('Kein Aufruf möglich');
        if (n.f.v === 'if') { const c = ev(n.args[0]); return c ? ev(n.args[1]) : n.args[2] ? ev(n.args[2]) : null; }
        return f(...n.args.map(ev));
      }
      case 'un': { const a = ev(n.a); return n.op === '!' ? !a : -a; }
      case 'bin': {
        if (n.op === '&&') return ev(n.a) && ev(n.b);
        if (n.op === '||') return ev(n.a) || ev(n.b);
        const a = ev(n.a), b = ev(n.b);
        const ad = a instanceof Date, bd = b instanceof Date;
        switch (n.op) {
          case '==': return gleich(a, b);
          case '!=': return !gleich(a, b);
          case '<': return (ad ? +a : a) < (bd ? +alsDatum(b) : ad ? +alsDatum(b) : b);
          case '<=': return (ad ? +a : a) <= (bd ? +alsDatum(b) : ad ? +alsDatum(b) : b);
          case '>': return (ad ? +a : a) > (bd ? +alsDatum(b) : ad ? +alsDatum(b) : b);
          case '>=': return (ad ? +a : a) >= (bd ? +alsDatum(b) : ad ? +alsDatum(b) : b);
          case '+': return typeof a === 'number' && typeof b === 'number' ? a + b : `${a ?? ''}${b ?? ''}`;
          case '-': return ad && bd ? +a - +b : a - b;
          case '*': return a * b;
          case '/': return a / b;
          case '%': return a % b;
        }
      }
    }
    throw new AusdruckFehler(`Unbekannter Knoten ${n.k}`);
  };
  return ev(baum);
}

const cache = new Map();
export function werte(text, ctx) {
  if (!cache.has(text)) { if (cache.size > 500) cache.clear(); cache.set(text, parse(text)); }
  return auswerten(cache.get(text), ctx);
}

/** Filter aus einer .base: Text oder { and | or | not: [...] }. */
export function filterPasst(filter, ctx) {
  if (filter == null) return true;
  if (typeof filter === 'string') return !!werte(filter, ctx);
  if (Array.isArray(filter)) return filter.every((f) => filterPasst(f, ctx));
  if (filter.and) return filter.and.every((f) => filterPasst(f, ctx));
  if (filter.or) return filter.or.some((f) => filterPasst(f, ctx));
  if (filter.not) return !filter.not.some((f) => filterPasst(f, ctx));
  return true;
}
