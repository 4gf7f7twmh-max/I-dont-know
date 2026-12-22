// Kleine Helfer für die Drehbücher
import * as THREE from '../../vendor/three.module.min.js';
import { B } from '../gfx/character.js';
import { weaponMesh } from '../game/weapons.js';
import { oneMesh, gCyl, MT } from '../gfx/kit.js';
import { angleDamp, clamp, PI } from '../core/util.js';
const R = Math.random, RS = () => R() * 2 - 1;
// Figur läuft dem Spieler hinterher
export function folge(S, a, o = {}) {
  const L = S.L, ST = new THREE.Vector3(); a.setState('script'); a.lookAt = S.P; const tk = a.guide = (dt) => { const P = S.P; if (!P || a.gone) return; const dx = P.pos.x - a.pos.x, dz = P.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1; if (d < (o.d || 2.2)) { a.moving = false; a.wish.set(0, 0, 0); a.yaw = angleDamp(a.yaw, Math.atan2(dx, dz), 6, dt); return; } a.moving = true; let ux = dx / d, uz = dz / d; if (d > 1.5) { const F = L.world.field('folge' + a.id, P.pos.x, P.pos.z, L.time); if (L.world.steer(F, a.pos.x, a.pos.z, ST) && ST.lengthSq() > 0.01) { ux = ST.x; uz = ST.z; } } const sp = d > 5 ? 5.2 : 3.4; a.wish.set(ux * sp, 0, uz * sp); a.yaw = angleDamp(a.yaw, Math.atan2(ux, uz), 9, dt); };
  return () => { if (a.guide === tk) { a.guide = null; a.moving = false; a.wish.set(0, 0, 0); } };
}
// Linke Hand weg, auf Wunsch ein Haken dran
export function hand(a, haken) { const b = a.ch.bones[B.haL]; b.scale.setScalar(0.0001); if (haken && !a.haken) { const m = a.haken = weaponMesh('fleischerhaken'); m.position.copy(b.position); m.scale.setScalar(1.5); a.ch.bones[B.faL].add(m); } return a; }
// Bogenflug einer Figur, u = 0..1
export function bogen(S, a, to, o = {}) { const from = a.pos.clone(), T = o.t || 0.8, y0 = a.pos.y; let q = 0; a.noclip = true; a.wish.set(0, 0, 0); a.moving = false; if (o.flip) a.ch.root.rotation.order = 'YXZ'; return S.hold((dt) => { q += dt; const k = clamp(q / T); a.pos.set(from.x + (to.x - from.x) * k, y0 + (to.y - y0) * k + Math.sin(k * PI) * (o.h || 1), from.z + (to.z - from.z) * k); a.fixedY = a.pos.y; if (o.flip) a.ch.root.rotation.x = o.flip * k; if (o.spin) a.yaw += o.spin * dt; return k >= 1; }); }
// Eine Maschine frisst jemanden
export function gefressen(S, a, p, o = {}) { const L = S.L, g = S.g, q = new THREE.Vector3(p.x, p.y, p.z); g.audio.play('matsch', null, 1); g.audio.play('knochen', null, 1); g.audio.play('saegestart', null, 0.6); g.shake(0.6); for (let i = 0; i < (o.n || 7); i++) L.fx.after(i * 0.09, () => { L.fx.blood(q, new THREE.Vector3(RS(), 1.6, RS()), 2, 6); L.fx.meat(q, 5, 5); g.audio.play(i % 2 ? 'knochen' : 'matsch', null, 0.5); }); g.hud.lens(o.lens || 3); if (a) S.put(a); g.stats.kills += o.zaehlt === false ? 0 : 1; }
// Gegenstand in die Szene werfen
export function wurf(L, typ, x, y, z, v) { const w = L.props.add(typ, x, y, z); if (w && v) L.props.kick(w, new THREE.Vector3(v[0], v[1], v[2])); return w; }
// Hinsetzen, ohne auf die Lehne gestellt zu werden
export function sitz(a, x, z, yaw, y = 0, clip = 'sit') { a.noclip = true; a.fixedY = y; a.place(x, z, yaw, y); a.an.stop(); a.an.play(clip, { loop: true }); return a; }
export function auf(a) { a.noclip = false; a.fixedY = undefined; a.an.stop(); return a; }
// Kette zwischen zwei Punkten, folgt jedem Bild
export function kette(S, a, b, o = {}) { const L = S.L, m = oneMesh((k) => k.p(gCyl(1, 1, 1, 6), o.c || 0xb8bcc0, MT, 0, 0, 0)), p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0); L.scene.add(m); m.frustumCulled = false; const f = L.tick(() => { a(p); b(q); d.subVectors(q, p); const l = d.length() || 1; m.position.addVectors(p, q).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(U, d.divideScalar(l)); m.scale.set(o.r || 0.012, l, o.r || 0.012); }); return () => { const i = L.ticks.indexOf(f); if (i >= 0) L.ticks.splice(i, 1); m.removeFromParent(); m.geometry.dispose(); }; }
export { R, RS, B };
