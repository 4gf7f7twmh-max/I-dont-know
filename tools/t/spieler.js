// Selbstspieler für Durchläufe im Browser: läuft zu Zielen, benutzt Dinge, kämpft, hält still, wenn die Regie spricht
import { makeBot } from '/src/game/bot.js';
export function spieler(KS, tap = 0) {
  const kampf = makeBot({ skill: 0.8, hunt: true }), ST = KS.S.V3(0, 0, 0); let ut = 0, tp = 0;
  return (p, c, dt) => {
    const g = KS.g, I = g.input; if (tap && (tp -= dt) <= 0) { tp = tap; I.edge.add('attack'); I.edgeT.attack = performance.now() + 1e6; } if (g.locked) return false; const L = g.level, G = L.goal || KS.S.L && KS.S.L.goal, feind = L.actors.some((a) => a.team === 'e' && a.alive && a.canHit !== false && (a.aware || p.distTo(a) < 12));
    if (G && !feind) { const dx = G.x - p.pos.x, dz = G.z - p.pos.z, d = Math.hypot(dx, dz) || 1; let ux = dx / d, uz = dz / d; if (d > 1) { const F = L.world.field('bot', G.x, G.z, L.time); if (L.world.steer(F, p.pos.x, p.pos.z, ST) && ST.lengthSq() > 0.01) { ux = ST.x; uz = ST.z; } } c.mx = ux; c.mz = uz; c.sprint = d > 5; c.yaw = Math.atan2(ux, uz); g.cam.yaw = c.yaw; ut -= dt; if (d < 2.2 && ut <= 0) { c.use = true; ut = 0.7; } return true; }
    return kampf(p, c, dt);
  };
}
