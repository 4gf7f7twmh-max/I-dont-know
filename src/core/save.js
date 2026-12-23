// Spielstand und Einstellungen. Ohne lokalen Speicher läuft alles im Arbeitsspeicher weiter.
const KEY = 'kurssturz.v1', mem = {};
const rd = (k) => { try { return localStorage.getItem(k); } catch { return mem[k] || null; } }, wr = (k, v) => { mem[k] = v; try { localStorage.setItem(k, v); } catch { /* bleibt im Speicher */ } };
export const DEFAULT_OPT = { quality: 'auto', gore: 1, diff: 1, sens: 1, invert: false, music: 0.6, sfx: 0.9, speech: 0.9, voice: 'echt', shake: 1, subs: 1, hints: true, soft: false, fov: 62, name: '' };
export class Save {
  constructor() { let d = {}; try { d = JSON.parse(rd(KEY) || '{}') || {}; } catch { d = {}; } this.opt = Object.assign({}, DEFAULT_OPT, d.opt); if (!this.opt.v2) { this.opt.v2 = 1; if (this.opt.voice !== 'aus') this.opt.voice = 'echt'; } this.run = d.run || null; this.ends = d.ends || {}; this.best = d.best || {}; this.open = d.open || 1; }
  write() { try { wr(KEY, JSON.stringify({ opt: this.opt, run: this.run, ends: this.ends, best: this.best, open: this.open })); } catch { /* egal */ } }
}
export const newRun = (fem, diff) => ({ fem: !!fem, diff, ch: 1, beat: -1, cash: 0, flags: {}, arms: { faust: true }, ammo: {}, perks: [], look: 'billig', stats: { kills: 0, fin: 0, deaths: 0, windows: 0, cash: 0, scam: 0, interns: 0, calls: 0, heads: 0, time: 0, names: {} } });
