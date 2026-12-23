// Kapitel 6: Reißwolf-Spiel mit echten Tastendrücken
export default async ({ pg, shot, ev, sleep, log }) => {
  await ev(`(async()=>{const {newRun}=await import('/src/core/save.js');const F=KS.flow;F.adult=true;KS.menu.mode='';KS.save.opt.quality='low';const r=newRun(false,1);F.outfit(r,6);r.beat=0;r.look='gold';KS.save.run=r;F.start(r);})()`);
  await pg.waitForFunction('KS.flow.cur && !KS.flow.busy && KS.g.level && KS.g.player || KS.flow.fehler', null, { timeout: 60000 }); await ev('KS.g.running=false');
  await ev(`KS.sim(40, 1/20, () => { KS.S.skipLine = true; return !KS.S.cutOn && KS.S.L.goal; })`); await ev('KS.g.player.place(5.0,4.2,0)');
  const da = '!!document.querySelector(".akte.da:not(.links):not(.rechts)")'; await ev(`KS.sim(60, 1/20, () => { KS.S.skipLine = true; return ${da}; })`); log('Spiel offen', await ev(da));
  let n = 0; for (let i = 0; i < 20; i++) { const t = await ev(`(()=>{const e=document.querySelector(".akte.da:not(.links):not(.rechts)");return e?e.textContent:""})()`); if (!t) break; const k = i % 3 ? 'KeyA' : 'KeyD'; await pg.keyboard.down(k); await ev('KS.sim(0.1,1/30)'); await pg.keyboard.up(k); if (i === 3) await shot('akten' + n++); await ev('KS.sim(0.35,1/30)'); await sleep(30); if (i % 5 === 4) { await shot('akten' + n++); log(i, t.slice(0, 60), await ev('document.querySelector(".akten .sk")?.textContent')); } }
  await ev('KS.sim(1.5,1/30)'); log('beweise', await ev('KS.save.run.flags.beweise'), await ev('KS.S.eSub.textContent')); await shot('akten' + n);
};
