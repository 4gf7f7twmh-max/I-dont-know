// Parkett allein mit Computergegnern. MODE=0|1 BOTS=5 T=30 N=6 PFX=pk AUTO=1 (eigene Figur spielt selbst) DIFF VOR=sekunden
const E = process.env, N = +(E.N || 6), T = +(E.T || 30), P = E.PFX || 'pk';
export default async ({ pg, shot, ev, sleep, log, sim }) => {
  await ev(`KS.flow.adult = true; KS.g.opt.quality = '${E.Q || 'low'}'; KS.g.opt.diff = ${E.DIFF || 1}; KS.g.engine.setQuality && KS.g.engine.setQuality('${E.Q || 'low'}'); KS.S.auto = false;`);
  await ev(`window.PK = KS.flow.arena.start({ mode: ${E.MODE || 0}, bots: ${E.BOTS || 5}, room: '${E.ROOM || 'test'}', name: '${E.NAME || 'Rico Test'}', look: ${E.LOOK || 2} })`).catch((e) => log('start', e.message));
  await pg.waitForFunction('KS.g.mp && KS.flow.arena.netz', null, { timeout: 40000 }); log('drin', await ev('KS.flow.arena.netz.art')); await ev('KS.g.running = false; 0');
  if (E.AUTO !== '0') await ev(`import('/src/game/bot.js').then((m) => { KS.g.bot = m.makeBot({ skill: 0.6, hunt: true, goal: (p, c, S, w) => { w(p, c, Math.sin(S.t * 0.2) * 8, Math.cos(S.t * 0.2) * 6); return true; } }); })`);
  if (E.TON !== '0') log('Ton', await ev('KS.g.audio.unlock(); new Promise((r) => setTimeout(() => r(KS.g.audio.c && KS.g.audio.c.state), 150))'));
  if (E.GOD) await ev('KS.g.player.god = true'); if (E.VOR) await sim(+E.VOR); if (E.PREP) await ev(E.PREP);
  for (let i = 0; i < N; i++) { const t = Date.now(); await sim(T / N); await shot(P + i); const s = await ev(`(() => { const A = KS.flow.arena; return JSON.stringify({ ph: A.ph, t: +A.t.toFixed(1), r: A.r, w: A.w, rest: A.rest, ev: A.evc, host: A.host, it: A.it.size, akt: KS.g.level.actors.length, l: A.liste().map((x) => [x.name, x.konto, Math.round(x.bar), x.kills, x.tode].join(' ')) }); })()`); log(((Date.now() - t) / 1000).toFixed(1) + 's', s); }
  const miss = await ev('KS.g.audio.miss ? [...KS.g.audio.miss].join(",") : ""'); if (miss) log('fehlende Geräusche', miss);
};
