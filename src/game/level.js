// Ein Schauplatz: Geometrie, Kollision, Licht, Effekte, Figuren, Auslöser.
import * as THREE from '../../vendor/three.module.min.js';
import { World } from './world.js';
import { Props } from './props.js';
import { Shots } from './shots.js';
import { Director } from './enemies.js';
import { Kit, screens, glassMaterial, gBox } from '../gfx/kit.js';
import { FX } from '../gfx/fx.js';
import { LightRig, Beams, bakeLight, useGrid, makeEnv } from '../gfx/light.js';
import { RIM, RIMK } from '../gfx/character.js';
import { clamp, damp } from '../core/util.js';

const V = new THREE.Vector3();
export class Level {
  constructor(game, o = {}) {
    this.g = game; this.o = o; this.seed = o.seed || 7; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(o.bg === undefined ? 0x08090c : o.bg); if (o.fog) this.scene.fog = new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]);
    this.world = new World(); if (o.bounds) this.world.bounds = o.bounds; if (o.noFloor) this.world.noFloor = o.noFloor; if (o.killY !== undefined) this.world.killY = o.killY;
    this.lights = []; this.fx = new FX(this, game.engine.q.fx); this.fx.gore = game.opt ? game.opt.gore : 1; this.props = new Props(this); this.beams = new Beams(this.scene); this.shots = new Shots(this); this.director = new Director(); this.kit = new Kit(this); this.players = [];
    this.panes = []; this.actors = []; this.interacts = []; this.hazards = []; this.ticks = []; this.goal = null; this.time = 0; this.spawns = {}; this.focus = new THREE.Vector3();
  }
  // Glasscheibe: Kollisionsquader plus Netz, zerbricht bei Schuss, Wurf und Kollegen
  pane(pos, yaw, w, h, o = {}) {
    const m = new THREE.Mesh(gBox(1, 1, 1), glassMaterial()); m.scale.set(w, h, 0.02); m.position.copy(pos); m.rotation.y = yaw; m.renderOrder = 5; this.scene.add(m);
    const box = this.world.add(pos.x, pos.y, pos.z, w / 2, h / 2, 0.05, yaw, { kind: 'glass' }); const p = { m, box, pos: pos.clone(), yaw, w, h, broken: false, out: !!o.out, hp: o.hp || 1, tough: o.tough }; box.pane = p; this.panes.push(p); return p;
  }
  breakPane(p, vel, force) { if (!p || p.broken || (p.tough && !force)) return false; p.broken = true; p.box.on = false; p.m.visible = false; this.fx.glass(p.pos, p.yaw, p.w, p.h, vel ? V.copy(vel).multiplyScalar(0.5) : null, 80); this.sound('scheibe', p.pos); if (p.out && this.onWindow) this.onWindow(p); return true; }
  beam(pos, dir, len, rad, col, k) { return this.beams.add(pos, dir, len, rad, col, k); }
  sound(n, p, vol) { if (this.g.audio) this.g.audio.play(n, p, vol); }
  finish() {
    const o = this.o, E = this.g.engine; this.static = this.kit.build(); this.scene.add(this.static); this.world.buildNav(o.navCell || 0.5);
    this.grid = bakeLight(this.world, this.lights, this.world.bounds, { k: o.bake === undefined ? 0.55 : o.bake }); this.rig = new LightRig(this.scene, E.q.lights, Object.assign({ shadowSize: E.q.shadow }, o.light)); this.env = makeEnv(E.renderer, o.env); this.scene.environment = this.env.texture; this.scene.environmentIntensity = o.envK === undefined ? 0.7 : o.envK; this.use(); return this;
  }
  use() { useGrid(this.grid); this.g.engine.setGrade(this.o.grade); RIM.value.set(this.o.rim || 0x5a74c0); RIMK.value = this.o.rimK === undefined ? 0.9 : this.o.rimK; }
  setQuality() { const E = this.g.engine; this.rig.dispose(); this.rig = new LightRig(this.scene, E.q.lights, Object.assign({ shadowSize: E.q.shadow }, this.o.light)); this.fx.k = E.q.fx; }
  add(a) { this.actors.push(a); if (a.ch) this.scene.add(a.ch.root); a.L = this; return a; }
  remove(a) { const i = this.actors.indexOf(a); if (i >= 0) this.actors.splice(i, 1); a.gone = true; if (a.dispose) a.dispose(); }
  // Auslöser
  interact(x, z, label, fn, o = {}) { const i = Object.assign({ x, z, y: 0, r: 1.5, label, fn, on: true }, o); this.interacts.push(i); return i; }
  hazard(x, z, r, kind, o = {}) { const h = Object.assign({ x, z, y: 0, r, h: 1.6, kind, on: true }, o); this.hazards.push(h); return h; }
  tick(f) { this.ticks.push(f); return f; }
  update(dt) {
    this.time += dt; screens.update(dt); for (let i = this.actors.length - 1; i >= 0; i--) { const a = this.actors[i]; if (a) a.update(dt * (a.timeK || 1)); } this.props.update(dt); this.shots.update(dt); this.director.tick(this.time); for (const f of this.ticks.slice()) f(dt); this.fx.update(dt, this.g.engine.h || 700); this.beams.update(this.time);
  }
  light(dt, focus, cam) { this.focus.copy(focus); this.rig.update(focus, this.lights, this.world, dt, cam || this.g.engine.camera); }
  dispose() {
    for (const a of this.actors.slice()) this.remove(a); this.shots.clear(); this.props.dispose(); this.fx.dispose(); this.static && this.static.traverse((m) => m.geometry && m.geometry.dispose()); this.rig && this.rig.dispose(); this.env && this.env.dispose(); this.grid && this.grid.tex.dispose(); for (const f of this.disposers || []) f(); this.scene.clear();
  }
}
