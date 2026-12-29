// The demolition simulation: rigid bodies (Rapier), cracking on impact, splitting, blasts.
import * as THREE from 'three';
import { U } from './materials.js';
import { PHYS } from './builder.js';
import { clamp, V, rng } from './util.js';

let RP = null;
export async function loadPhysics(tick) {
  const base = new URL('../lib/', import.meta.url).href;
  let m; try { m = await import(base + 'rapier-simd.mjs'); await m.default.init(); } catch (e) { console.warn('simd physics unavailable', e); m = await import(base + 'rapier.mjs'); await m.default.init(); }
  RP = m.default || m; return RP;
}
export const rapier = () => RP;

let worker = null, wgen = 0, wcb = null;
async function getWorker() {
  if (worker) return worker; const url = new URL('./stress.js', import.meta.url);
  const attempt = async (make) => { let w; try { w = await make(); return await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('no answer')), 5000); w.onmessage = () => { clearTimeout(t); ok(w); }; w.onerror = (e) => { clearTimeout(t); no(new Error(e.message || 'blocked')); }; }); } catch (e) { w && w.terminate(); return null; } };
  worker = (await attempt(() => new Worker(url, { type: 'module' }))) || (await attempt(async () => new Worker(URL.createObjectURL(new Blob([await (await fetch(url)).text()], { type: 'text/javascript' })), { type: 'module' })));
  if (!worker) { console.warn('load solver runs on the page'); const m = await import('./stress.js'), f = m.serve((d) => { if (d.gen === wgen && wcb) wcb(d); }); worker = { postMessage: (d) => setTimeout(() => f(d), 0) }; } else { worker.onerror = (e) => console.warn('load solver', e.message); worker.onmessage = (e) => { if (e.data.gen === wgen && wcb) wcb(e.data); }; }
  return worker;
}

export class Sim {
  constructor(b, fx, target) {
    this.target = target; this.b = b; this.fx = fx; this.C = b.chunks; this.B = b.bonds; const n = this.C.length, m = this.B.length; this.r = rng(77);
    this.time = 0; this.dt = 1 / 60; this.alive = new Uint8Array(m).fill(1); this.hp = new Float32Array(m).fill(1);
    this.adj = Array.from({ length: n }, () => []); this.B.forEach((q, i) => { this.adj[q.a].push(i); if (q.b >= 0) this.adj[q.b].push(i); });
    this.util = new Float32Array(n); this.events = []; this.charges = []; this.pend = []; this.wait = 0; this.stats = { bonds: 0, shattered: 0, ke: 0, moving: 0 };
    this.listeners = {}; this.quake = 0; this.moved = new Set(); this.glassLog = null; this.cx = 0; this.cz = 0;
    this.world = new RP.World({ x: 0, y: -9.81, z: 0 }); this.world.timestep = this.dt; this.world.numSolverIterations = 3;
    try { this.world.integrationParameters.normalizedAllowedLinearError = 0.002; } catch (e) { /* older build */ }
    this.eq = new RP.EventQueue(true); this.h2c = new Map(); this.ext = new Map(); this.bodies = new Set();
    const g = this.world.createCollider(RP.ColliderDesc.cuboid(400, 5, 400).setTranslation(0, -5, 0).setFriction(0.95).setRestitution(0.02)); this.ground = g.handle;
    // transform texture: four pixels per piece
    const W = 512, H = Math.max(1, Math.ceil((n * 4) / W)); this.tex = new Float32Array(W * H * 4); this.tx = new THREE.DataTexture(this.tex, W, H, THREE.RGBAFormat, THREE.FloatType); this.tx.minFilter = this.tx.magFilter = THREE.NearestFilter; U.uChunk.value = this.tx; U.uChunkW.value = W; { const h = Math.max(1, Math.ceil(n / W)), d = new Float32Array(W * h * 4); this.C.forEach((c) => { const b = c.bb, i = c.id * 4; for (let k = 0; k < 3; k++) d[i + k] = Math.max(b[k + 3] - c.com[k], c.com[k] - b[k]); d[i + 3] = c.grp === 0 ? 0.01 + ((c.id * 0.61803) % 1) * 0.98 : 0; }); this.hx = new THREE.DataTexture(d, W, h, THREE.RGBAFormat, THREE.FloatType); this.hx.minFilter = this.hx.magFilter = THREE.NearestFilter; this.hx.needsUpdate = true; U.uHalf.value = this.hx; }
    // rest state: one fixed body per structure group
    const by = {}; this.C.forEach((c) => { (by[c.grp] || (by[c.grp] = [])).push(c); c.alive = true; c.hits = 0; c.dust = 0; });
    this.groups = Object.keys(by).map(Number); this.initMass = {}; this.count = {};
    for (const gk in by) { const l = by[gk]; this.initMass[gk] = l.reduce((s, c) => s + c.mass, 0); this.count[gk] = l.length; const body = this.world.createRigidBody(RP.RigidBodyDesc.fixed()); this.mkIsland(body, l, true); for (const c of l) this.mkCol(c, body); }
    this.C.forEach((c) => { this.put(c, c.com[0], c.com[1], c.com[2], 0, 0, 0, 1, 1); const o = c.id * 16; this.tex[o + 10] = c.st ? 1 : 0; this.tex[o + 11] = c.glass ? 1 : 0; this.tex[o + 12] = c.com[0]; this.tex[o + 13] = c.com[1]; this.tex[o + 14] = c.com[2]; }); this.tx.needsUpdate = true;
    this.world.step(this.eq);
  }
  on(k, f) { this.listeners[k] = f; } emit(k, ...a) { this.listeners[k] && this.listeners[k](...a); }

  async survey(progress) { // hand each structure to the load solver
    const w = await getWorker(); wgen++; w.postMessage({ t: 'reset', gen: wgen }); let left = this.groups.length; this.gen = wgen;
    return new Promise((res) => {
      wcb = (d) => this.onWorker(d, () => { left--; progress && progress(1 - left / this.groups.length); if (!left) res(); });
      this.map = {};
      for (const g of this.groups) {
        const idx = new Int32Array(this.C.length).fill(-1), list = this.C.filter((c) => c.grp === g); list.forEach((c, i) => { idx[c.id] = i; }); const bl = []; this.B.forEach((q, i) => { if (this.C[q.a].grp === g) bl.push(i); }); const m = bl.length;
        const d = { mass: new Float64Array(list.length), com: new Float64Array(list.length * 3), a: new Int32Array(m), b: new Int32Array(m), c: new Float64Array(3 * m), ax: new Float64Array(9 * m), dim: new Float64Array(2 * m), E: new Float64Array(m), ft: new Float64Array(m), fc: new Float64Array(m), fs: new Float64Array(m) };
        list.forEach((c, i) => { d.mass[i] = c.mass; d.com.set(c.com, 3 * i); });
        bl.forEach((bi, i) => { const q = this.B[bi], P = PHYS[this.C[q.a].mat], Q = q.b >= 0 ? PHYS[this.C[q.b].mat] : P, k = q.tie; d.a[i] = idx[q.a]; d.b[i] = q.b < 0 ? -1 : idx[q.b]; d.c.set(q.c, 3 * i); d.ax.set([...q.n, ...q.l, ...q.s], 9 * i); d.dim[2 * i] = q.L; d.dim[2 * i + 1] = q.t; d.E[i] = Math.min(P.E, Q.E) * (this.C[q.a].kind === 'facade' || (q.b >= 0 && this.C[q.b].kind === 'facade') ? 0.035 : 1); d.ft[i] = Math.min(P.ft, Q.ft) * k; d.fc[i] = Math.min(P.fc, Q.fc); d.fs[i] = Math.min(P.fs, Q.fs) * k; });
        this.map[g] = { chunks: list.map((c) => c.id), bonds: bl, inv: new Map(bl.map((x, i) => [x, i])) }; w.postMessage({ t: 'init', gen: wgen, g, data: d, target: g ? 0.5 : this.target || 0.55 });
      }
    });
  }
  onWorker(d, ready) {
    const M = this.map[d.g]; if (!M || this.gen !== wgen) return; const f = d.t === 'ready' || !this.exploded;
    d.util.forEach((v, i) => { const c = this.C[M.chunks[i]]; this.util[c.id] = v; this.tex[c.id * 16 + 8] = v; }); this.tx.needsUpdate = true;
    if (d.t === 'ready') { M.ready = true; ready(); return; }
    if (d.fail.length) { this.pend.push({ g: d.g, at: this.time + (this.r() * 0.05 + 0.05), bonds: d.fail.map((i) => M.bonds[i]) }); }
    let hot = 0; for (const v of d.util) if (v > 0.82) hot++; if (hot) this.emit('creak', hot);
  }
  tell(list) { // joints that broke: tell the solver
    const by = {}; for (const i of list) { const g = this.C[this.B[i].a].grp; if (this.map && this.map[g]) (by[g] || (by[g] = [])).push(this.map[g].inv.get(i)); } for (const g in by) worker.postMessage({ t: 'cut', gen: wgen, g: +g, list: by[g] });
  }
  setQuake(k, dir = 0) { this.quake = k; for (const g of this.groups) worker && worker.postMessage({ t: 'quake', gen: wgen, g, a: [Math.cos(dir) * k, Math.sin(dir) * k] }); }

  mkIsland(body, chunks, fixed) { const I = { body, chunks, fixed, dirty: false, pv: [0, 0, 0], pw: [0, 0, 0], com: [0, 0, 0], mass: 0 }; for (const c of chunks) { c.I = I; I.mass += c.mass; } body.userData = I; this.bodies.add(I); return I; }
  mkCol(c, body) {
    const kq = c.panel && ['shell', 'stack', 'silo', 'tank'].includes(c.kind) ? 0.95 : 0.985; const hull = c.hull.map((v) => v * kq); let d = RP.ColliderDesc.convexHull(hull); if (!d) { const b = c.bb; d = RP.ColliderDesc.cuboid((b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2); }
    d.setTranslation(...c.com).setDensity(1).setMass(c.mass).setFriction(c.mat === 'steel' ? 0.55 : 0.8).setRestitution(0.03).setActiveEvents(RP.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(3000, c.mass * 25));
    c.col = this.world.createCollider(d, body); this.h2c.set(c.col.handle, c);
  }
  put(c, x, y, z, a, b, d, w, vis) { const o = c.id * 16, t = this.tex; t[o] = x; t[o + 1] = y; t[o + 2] = z; t[o + 3] = vis; t[o + 4] = a; t[o + 5] = b; t[o + 6] = d; t[o + 7] = w; }
  pos(c) { const o = c.id * 16, t = this.tex; return [t[o], t[o + 1], t[o + 2]]; }
  vel(I, p) { const w = I.pw, d = V.sub(p, I.com); return [I.pv[0] + w[1] * d[2] - w[2] * d[1], I.pv[1] + w[2] * d[0] - w[0] * d[2], I.pv[2] + w[0] * d[1] - w[1] * d[0]]; }

  breakBond(i, out) { if (!this.alive[i]) return false; this.alive[i] = 0; const q = this.B[i]; this.C[q.a].I.dirty = true; if (q.b >= 0) this.C[q.b].I.dirty = true; this.stats.bonds++; (this.cutList || (this.cutList = [])).push(i); return true; }

  // A hit of severity S (m/s of sudden speed change) spreading through the joints.
  shock(c, S, dir) {
    const Q = [[c, S]], seen = new Set([c.id]); let n = 0;
    while (Q.length && n < 220) {
      const [k, s] = Q.shift(); n++; const P = PHYS[k.mat]; if (!k.alive) continue;
      if (s > P.imp * 0.6) this.breakGlass(k, s);
      for (const i of this.adj[k.id]) {
        const q = this.B[i]; if (!this.alive[i] && q.b >= 0) { continue; } const o = q.b < 0 ? null : this.C[q.a === k.id ? q.b : q.a], T = Math.min(P.imp, o ? PHYS[o.mat].imp : P.imp) * (0.7 + 0.6 * q.tie) * (0.75 + 0.5 * ((i * 7919) % 101) / 101) * Math.min(1.35, 0.75 + q.L * q.t * 0.7);
        if (s > T * this.hp[i]) { if (this.breakBond(i) && this.r() < 0.35) this.puff(q.c, k, q.L * q.t * 0.6 * P.dust, dir); } else if (s > T * 0.45) this.hp[i] = Math.max(0.35, this.hp[i] - (s / T) * 0.22);
        if (o && !seen.has(o.id)) { const nx = (s - 0.3 * T) * 0.7; if (nx > 0.8) { seen.add(o.id); Q.push([o, nx]); } }
      }
    }
  }
  puff(rest, c, k, dir) { const p = this.world2(c, rest); this.fx.dust(p, k, dir || [0, 0, 0], c.mat); }
  world2(c, rest) { // rest-space point to its current place
    const o = c.id * 16, t = this.tex, v = V.sub(rest, c.com), q = [t[o + 4], t[o + 5], t[o + 6]], w = t[o + 7], a = V.add(V.cross(q, v), V.mul(v, w)); return V.add([t[o], t[o + 1], t[o + 2]], V.add(v, V.mul(V.cross(q, a), 2)));
  }
  breakGlass(c, s = 5) { const o = c.id * 16 + 11; if (c.glass && this.tex[o] > 0.5) { this.tex[o] = 0; this.txd = true; this.glassLog && this.glassLog.push(c.id); const I = c.I, v = I.fixed ? [0, 0, 0] : this.vel(I, this.pos(c)); for (const g of c.gpos) this.fx.glass(this.world2(c, V.add(g, c.com)), Math.min(4, c.glass / c.gpos.length), v, s); this.emit('glass', this.pos(c), c); } }
  shatter(c, dir, sp = 3) { // piece is ground to rubble
    if (!c.alive) return; const p = this.pos(c), v = c.I.fixed ? [0, 0, 0] : this.vel(c.I, p); c.alive = false; this.breakGlass(c, 8); for (const i of this.adj[c.id]) this.breakBond(i); this.tex[c.id * 16 + 3] = 0; this.txd = true; this.moved.add(c.id); if (c.col) { this.h2c.delete(c.col.handle); this.world.removeCollider(c.col, true); c.col = null; } c.I.dirty = true; this.stats.shattered++;
    this.fx.rubble(p, c, V.add(v, dir || [0, 0, 0]), sp); this.fx.dust(p, 0.35 * Math.min(3, c.vol) * PHYS[c.mat].dust, V.mul(v, 0.3), c.mat); this.emit('lost', c);
  }

  /* Explosives. P: {p:[x,y,z], r: break radius, k: strength, cut: works on steel, push} */
  blast(P) {
    const p = P.p, L = []; this.exploded = true; (this.blasts || (this.blasts = [])).push({ p, t: this.time });
    for (const c of this.C) { if (!c.alive) continue; const q = this.pos(c), d = this.distTo(c, p, q); if (d < P.r * 3.2) L.push([c, d, q]); }
    L.sort((a, b) => a[1] - b[1]);
    for (const [c, d, q] of L) {
      const own = P.grp === undefined || c.grp === P.grp, f = (d / P.r) * (own ? 1 : 1.9), m = c.mat; const hard = m === 'steel' ? (P.cut ? 1 : 3.2) : m === 'brick' ? 0.75 : 1; const s = (P.k * 16) / (hard * (0.35 + f * f * 2.2)); let out = V.sub(q, p); if (Math.hypot(out[0], out[2]) < 0.12) { const a = this.r() * 6.283; out = [Math.cos(a), 0.1, Math.sin(a)]; } if (c.kind === 'col') out[1] *= 0.15; out = V.norm(out);
      if (f < 2.8) this.breakGlass(c, 9); if (f > 1.7) { if (own && s > 1.2) this.shock1(c, s); continue; }
      if (d < P.r * 0.42 && s > PHYS[m].shat * 1.1 && m !== 'steel' && c.vol < 3.2) this.shatter(c, V.mul(out, 5 + 7 * P.k * this.r()), 5 + 5 * P.k); else { this.shock1(c, s); (this.kick || (this.kick = [])).push([c, V.mul(out, (P.push ?? 1) * P.k * 4.2 / (0.4 + f * f * 2))]); }
    }
    for (const I of this.bodies) if (!I.fixed && !I.dirty) { const t = I.body.worldCom(), d = [t.x - p[0], t.y - p[1], t.z - p[2]], l = V.len(d); if (l < P.r * 3) { const j = (I.mass ** 0.75) * P.k * 9 / (1 + (l / P.r) ** 2); I.body.applyImpulse({ x: (d[0] / l) * j, y: (d[1] / l) * j + j * 0.3, z: (d[2] / l) * j }, true); } }
    this.fx.explosion(p, P); this.emit('blast', p, P);
  }
  shock1(c, s) { const P = PHYS[c.mat]; for (const i of this.adj[c.id]) { const q = this.B[i], T = P.imp * (0.7 + 0.6 * q.tie); if (s > T) this.breakBond(i); else this.hp[i] = Math.max(0.3, this.hp[i] - (s / T) * 0.4); } }
  distTo(c, p, q) { const b = c.bb, h = [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2]; if (!c.I.fixed) { const v = V.sub(p, q), l = V.len(v); if (l > 12) return Math.max(0, l - V.len(h)); const r = c.I.body.rotation(), x = -r.x, y = -r.y, z = -r.z, w = r.w, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]), L = [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; let d = 0; for (let k = 0; k < 3; k++) { const m = c.com[k] + L[k], e = Math.max(b[k] - m, 0, m - b[k + 3]); d += e * e; } return Math.sqrt(d); } let d = 0; for (let k = 0; k < 3; k++) { const e = Math.max(b[k] - p[k], 0, p[k] - b[k + 3]); d += e * e; } return Math.sqrt(d); }

  schedule(t, f) { this.events.push({ t: this.time + t, f }); this.events.sort((a, b) => a.t - b.t); }

  step() {
    this.time += this.dt; const W = this.world;
    while (this.events.length && this.events[0].t <= this.time) this.events.shift().f();
    for (let i = this.pend.length - 1; i >= 0; i--) { const q = this.pend[i]; if (q.at > this.time) continue; this.pend.splice(i, 1); for (const b of q.bonds) if (this.breakBond(b)) { const B = this.B[b], c = this.C[B.a]; if (this.r() < 0.5) this.puff(B.c, c, B.L * B.t * 0.5 * PHYS[c.mat].dust); this.emit('snap', B.c, c.mat); } worker.postMessage({ t: 'go', gen: wgen, g: q.g }); }
    if (this.cutList || this.anyDirty()) this.split(null);
    this.pre && this.pre(); this.leanStep(); if ((this.sn = (this.sn || 0) + 1) % 30 === 0) this.settleTall();
    for (const I of this.bodies) if (!I.fixed && !I.body.isSleeping()) { const v = I.body.linvel(), w = I.body.angvel(), c = I.body.worldCom(); I.pv = [v.x, v.y, v.z]; I.pw = [w.x, w.y, w.z]; I.com = [c.x, c.y, c.z]; } else { I.pv = I.pw = [0, 0, 0]; }
    W.step(this.eq);
    this.impacts(); this.tear(); this.post && this.post(); this.sync();
  }
  tear() { // a building in free fall pulls itself apart
    if ((this.tn = (this.tn || 0) + 1) % 3) return; let any = false;
    for (const I of this.bodies) { if (I.fixed || I.lean || I.chunks.length < 40) continue; const v = V.len(I.pv), w = V.len(I.pw); if (v < 2.6 && w < 0.25) continue; const n = Math.min(5, Math.ceil(I.chunks.length / 260)); for (let k = 0; k < n; k++) { if (this.r() > 0.25 + v * 0.05 + w * 0.6) continue; const c = I.chunks[Math.floor(this.r() * I.chunks.length)]; if (!c.alive || (c.mat === 'steel' && this.r() < 0.7)) continue; this.shock(c, PHYS[c.mat].imp * (1.0 + this.r() * 0.9), [0, 0, 0]); any = true; } }
    if (any && (this.cutList || this.anyDirty())) { for (const I of this.bodies) if (!I.fixed) { const l = I.body.linvel(), a = I.body.angvel(), c = I.body.worldCom(); I.pv = [l.x, l.y, l.z]; I.pw = [a.x, a.y, a.z]; I.com = [c.x, c.y, c.z]; } this.split(null); }
  }
  anyDirty() { for (const I of this.bodies) if (I.dirty) return true; return false; }

  impacts() {
    const ev = []; this.eq.drainContactForceEvents((e) => { ev.push([e.collider1(), e.collider2(), e.totalForceMagnitude(), e.maxForceDirection()]); }); this.eq.drainCollisionEvents(() => {});
    if (!ev.length) return; const hit = new Set(); let loud = 0, lp = null; const load = [];
    if (ev.length > 260) { ev.sort((a, b) => b[2] - a[2]); ev.length = 260; }
    for (const [h1, h2, F, dir] of ev) {
      const A = this.h2c.get(h1), B = this.h2c.get(h2); if (!A && !B) continue; const J = F * this.dt; const ref = A && B ? (A.mass < B.mass ? A : B) : A || B, p = this.pos(ref);
      const xa = A ? this.vel(A.I, p) : this.extVel(h1, p), xb = B ? this.vel(B.I, p) : this.extVel(h2, p), dv = V.sub(xa, xb), s = V.len(dv); const n = [dir.x, dir.y, dir.z];
      const tough = (A && A.I.tough) || (B && B.I.tough); if (s < 1.1) { if (tough) continue;
        for (const c of [A, B]) if (c && c.alive && !c.I.fixed && c.mat !== 'steel' && c.mat !== 'sheet' && F > c.mass * 330 && (A && B ? true : c.I.mass > c.mass * 25)) { c.press = (c.press || 0) + 1; if (c.press > 3 + (c.id % 9)) { c.press = 0; if (c.I.chunks.length < 4 && c.vol < 6) { hit.add(c.id); this.shatter(c, [0, 0, 0], 1.5); } else { hit.add(c.id); for (const i of this.adj[c.id]) if (this.r() < 0.8 && this.breakBond(i) && this.r() < 0.4) this.puff(this.B[i].c, c, 0.5); } } }
        for (const c of [A, B]) if (c && c.I.fixed) { const o = c === A ? B : A, ny = Math.abs(n[1]); if (o && ny > 0.6 && this.tex[o.id * 16 + 1] > this.tex[c.id * 16 + 1]) load.push([c, F * ny]); } continue; }
      const tool = (!A && this.tools.get(h1)) || (!B && this.tools.get(h2)); const vn = Math.max(s * 0.14, Math.abs(V.dot(dv, n)));
      for (const c of [A, B]) {
        if (!c || !c.alive) continue; let S = Math.min(vn * 1.45, J / (c.mass * (c.I.fixed ? 2.2 : 1))); if (c.grp) S *= 0.32; if (tool) S = Math.max(S * tool.k, vn * tool.k * 0.8); const P = PHYS[c.mat];
        if (S > 1) { c.hits++; c.dust = Math.min(1, c.dust + S * 0.05); }
        const big = c.I; if (!big.fixed && !tool && vn > (tough ? 7 : 1.6) && big.chunks.length > 2 && big.mass > c.mass * 3 && J > c.mass * 1.2 && (c.mat !== 'steel' || vn > 4.5)) { // the weight above simply crushes what it lands on
          if (vn > P.imp * (0.45 + 0.45 * this.r())) { for (const i of this.adj[c.id]) if (this.breakBond(i) && this.r() < 0.3) this.puff(this.B[i].c, c, 0.6 * P.dust); if (big.chunks.length > 60 && this.r() < 0.5) this.shock(c, Math.min(9, vn * 1.2), V.mul(dv, 0.1)); (this.crush || (this.crush = new Map())).set(big, (this.crush.get(big) || 0) + 1); }
        }
        if (S > P.shat * (c.vol < 0.25 ? 0.75 : 1.15) * (this.bodies.size > 560 ? 0.62 : 1) && c.vol < 2.6 && (this.r() < 0.4 || tool)) { hit.add(c.id); this.shatter(c, [0, 1.2, 0], Math.min(6, s * 0.5)); } else if (S > 1.4) { hit.add(c.id); this.shock(c, S, V.mul(dv, 0.12)); }
      }
      if (tool) this.emit('toolhit', p, s, (A || B).mat); const e = Math.min(1, (J * s) / 2.5e5); if (e > 0.02 && this.r() < 0.55) { const y = p[1] < 2.5 && s > 3; this.fx.dust([p[0], Math.max(0.2, p[1] - 0.4), p[2]], 0.18 + e * 1.5 * PHYS[(A || B).mat].dust, y ? V.mul(V.norm([p[0] - this.cx, 0.12, p[2] - this.cz]), 2 + s * 0.7) : V.mul(dv, 0.15), (A || B).mat); if (e > 0.12) this.fx.chips(p, Math.ceil(e * 7), s, A || B); }
      const l = J * s; if (l > loud) { loud = l; lp = [p, s, (A || B).mat]; } this.energy = (this.energy || 0) + l;
    }
    if (loud > 900) this.emit('impact', lp[0], loud, lp[1], lp[2]);
    if (load.length && this.map) for (const [c, F] of load) { const v = Math.min(F, c.mass * 25); this.ext.set(c.id, (this.ext.get(c.id) || 0) * 0.6 + v * 0.4); }
    if (this.cutList || this.anyDirty()) this.split(hit); this.crush = null;
  }
  flushLoads() { // weight of rubble lying on standing floors
    if (!this.map || (!this.ext.size && !(this.extOn && this.extOn.size))) return; const by = {}, on = new Set(this.ext.keys()); for (const id of this.extOn || []) if (!on.has(id)) this.ext.set(id, 0); this.extOn = on; for (const [id, F] of this.ext) { const c = this.C[id]; if (!c.alive || !c.I.fixed) continue; const M = this.map[c.grp], i = M.chunks.indexOf(id); (by[c.grp] || (by[c.grp] = { idx: [], f: [] })); by[c.grp].idx.push(i); by[c.grp].f.push(0, -F, 0); } this.ext.clear(); for (const g in by) worker.postMessage({ t: 'load', gen: wgen, g: +g, ...by[g] });
  }
  tools = new Map(); extVel(h, p) { const t = this.tools.get(h); if (!t) return [0, 0, 0]; if (t.vel) return t.vel(p); const v = t.body.linvel(); return [v.x, v.y, v.z]; }

  // After joints broke: find what is still connected and turn loose parts into their own bodies.
  split(hit) {
    if (this.cutList) { this.tell(this.cutList); this.cutList = null; }
    const D = [...this.bodies].filter((I) => I.dirty);
    for (const I of D) {
      I.dirty = false; const live = I.chunks.filter((c) => c.alive); if (!live.length) { this.drop(I); continue; }
      const mark = ++this.mk, comps = [];
      for (const c of live) { if (c.mk === mark) continue; const q = [c], comp = { l: [], m: 0, g: false, hit: 0 }; c.mk = mark; while (q.length) { const x = q.pop(); comp.l.push(x); comp.m += x.mass; if (hit && hit.has(x.id)) comp.hit += x.mass; for (const i of this.adj[x.id]) if (this.alive[i]) { const b = this.B[i]; if (b.b < 0) { comp.g = true; continue; } const y = this.C[b.a === x.id ? b.b : b.a]; if (y.mk !== mark && y.alive) { y.mk = mark; q.push(y); } } } comps.push(comp); }
      if (I.fixed) {
        const loose = comps.filter((c) => !c.g); if (!loose.length) { I.chunks = live; continue; } const stay = comps.filter((c) => c.g).flatMap((c) => c.l); const big = loose.reduce((a, b) => (b.l.length > a.l.length ? b : a)); this.emit('loose', loose.reduce((s, c) => s + c.m, 0), I.chunks[0].grp);
        if (big.l.length > stay.length) { // cheaper to free this body and re-anchor the stump
          if (stay.length) { const nb = this.world.createRigidBody(RP.RigidBodyDesc.fixed()); this.move(stay, nb, true); }
          for (const c of loose) if (c !== big) this.free(c, I);
          I.fixed = false; I.chunks = big.l; I.mass = big.m; I.body.setBodyType(RP.RigidBodyType.Dynamic, true); I.body.recomputeMassPropertiesFromColliders(); I.body.enableCcd(false); I.body.setAngularDamping(0.05); this.nudge(I); this.leanCheck(I);
        } else { for (const c of loose) this.free(c, I); I.chunks = stay; }
      } else {
        if (comps.length === 1) { I.chunks = live; I.mass = comps[0].m; continue; } comps.sort((a, b) => b.l.length - a.l.length); const main = comps[0], pv = I.pv, pw = I.pw, pc = I.com, lost = 1 - main.m / I.mass;
        for (let k = 1; k < comps.length; k++) this.free(comps[k], I, hit && !comps[k].hit);
        I.chunks = main.l; I.mass = main.m; I.body.recomputeMassPropertiesFromColliders();
        const cr = this.crush && this.crush.get(I); if (hit && (cr || !main.hit)) { const c = I.body.worldCom(), d = [c.x - pc[0], c.y - pc[1], c.z - pc[2]], k = 1 - clamp(lost * 0.12 + (cr ? 0.005 + Math.min(0.015, (cr / main.l.length) * 0.12) : 0), 0.002, 0.15); I.body.setLinvel({ x: (pv[0] + pw[1] * d[2] - pw[2] * d[1]) * k, y: (pv[1] + pw[2] * d[0] - pw[0] * d[2]) * k, z: (pv[2] + pw[0] * d[1] - pw[1] * d[0]) * k }, true); I.body.setAngvel({ x: pw[0] * 0.98, y: pw[1] * 0.98, z: pw[2] * 0.98 }, true); }
      }
    }
    if (this.kick) { for (const [c, v] of this.kick) if (c.alive && !c.I.fixed) { const m = Math.min(c.mass, c.I.mass) * clamp(3 / c.I.chunks.length, 0.05, 1), p = this.pos(c); c.I.body.applyImpulseAtPoint({ x: v[0] * m, y: v[1] * m, z: v[2] * m }, { x: p[0], y: p[1], z: p[2] }, true); } this.kick = null; }
  }
  mk = 0;
  /* Slender structures hinge on whatever support is left and topple towards the side that was cut. */
  leanCheck(I) {
    if (I.chunks.length < 24 || I.chunks[0].grp) return; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; let m = 0, x = 0, z = 0; for (const c of I.chunks) { for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], c.bb[k]); b[k + 3] = Math.max(b[k + 3], c.bb[k + 3]); } m += c.mass; x += c.com[0] * c.mass; z += c.com[2] * c.mass; }
    const H = b[4] - b[1], W = Math.max(b[3] - b[0], b[5] - b[2]); if (H < 9 || H / W < 1.9) return; x /= m; z /= m; let dx = 0, dz = 0, n = 0; for (const q of this.blasts || []) if (this.time - q.t < 7 && q.p[1] < b[1] + H * 0.35 && Math.hypot(q.p[0] - x, q.p[2] - z) < W) { dx += q.p[0] - x; dz += q.p[2] - z; n++; } if (!n) return; dx /= n; dz /= n; const l = Math.hypot(dx, dz); if (l < W * 0.11) return; I.lean = { d: [dx / l, dz / l], t: 0, H, om: 0.02, th: 0, r: null, P: [x - (dx / l) * W * 0.40, b[1], z - (dz / l) * W * 0.40], h: 0.5 * H }; I.tough = true;
  }
  leanStep() { // an inverted pendulum about the hinge until it has gone too far to stop
    for (const I of this.bodies) { const L = I.lean; if (!L) continue; if (I.fixed || L.th > 0.62 || I.chunks.length < 12) { I.tough = false; I.lean = null; continue; } L.t += this.dt; if (L.t < 0.18) { I.body.setLinvel({ x: 0, y: 0, z: 0 }, true); I.body.setAngvel({ x: 0, y: 0, z: 0 }, true); continue; } L.om += ((1.5 * 9.81) / (L.H * 0.75)) * Math.sin(L.th + 0.055) * this.dt * 0.75; L.th += L.om * this.dt; const ax = [L.d[1] * L.om, 0, -L.d[0] * L.om], c = I.body.worldCom(), r = [c.x - L.P[0], c.y - L.P[1], c.z - L.P[2]]; I.body.setAngvel({ x: ax[0], y: 0, z: ax[2] }, true); I.body.setLinvel({ x: ax[1] * r[2] - ax[2] * r[1], y: ax[2] * r[0] - ax[0] * r[2], z: ax[0] * r[1] - ax[1] * r[0] }, true); if (this.sn % 9 === 0) this.fx.dust([L.P[0] + L.d[0], L.P[1], L.P[2] + L.d[1]], 0.5, [L.d[0] * 2, 0.4, L.d[1] * 2], I.chunks[0].mat); }
  }
  settleTall() { // a tall splinter that happens to balance will not balance for long
    for (const I of this.bodies) { if (I.fixed || I.lean || I.chunks.length < 2 || !this.exploded) continue; const v = V.len(I.pv); if (v > 0.35) { I.still = 0; continue; } let hi = 0, lo = 1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const c of I.chunks) { const p = this.pos(c); hi = Math.max(hi, p[1]); lo = Math.min(lo, p[1]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); } if (hi - lo < 3.2 || hi - lo < 1.1 * Math.min(x1 - x0, z1 - z0)) continue; I.still = (I.still || 0) + 1; if (I.still < 4) continue; I.dirn = I.dirn ?? (x1 - x0 < z1 - z0 ? (this.r() < 0.5 ? 0 : Math.PI) : (this.r() < 0.5 ? 1.57 : -1.57)); const k = Math.min(0.9, 0.16 * (I.still - 3)), h = (hi - lo) / 2, a = I.dirn; I.body.setAngvel({ x: Math.sin(a) * k, y: 0, z: -Math.cos(a) * k }, true); I.body.setLinvel({ x: Math.cos(a) * k * h, y: 0, z: Math.sin(a) * k * h }, true); if (I.still > 9) { const c = I.chunks[Math.floor(this.r() * I.chunks.length)]; this.shock(c, 9); I.still = 2; } }
  }
  nudge(I) { const r = this.r; I.body.setAngvel({ x: (r() - 0.5) * 0.01, y: 0, z: (r() - 0.5) * 0.01 }, true); }
  move(l, body, fixed) { for (const c of l) if (c.col) { this.h2c.delete(c.col.handle); this.world.removeCollider(c.col, false); } const I = this.mkIsland(body, l, fixed); for (const c of l) this.mkCol(c, body); return I; }
  free(comp, I, keep = true) {
    const t = I.body.translation(), q = I.body.rotation(), nb = this.world.createRigidBody(RP.RigidBodyDesc.dynamic().setTranslation(t.x, t.y, t.z).setRotation(q).setAngularDamping(0.12).setLinearDamping(0.02).setCanSleep(true)); const N = this.move(comp.l, nb, false);
    nb.recomputeMassPropertiesFromColliders(); if (I.fixed) { this.nudge(N); this.leanCheck(N); return N; }
    const c = nb.worldCom(); let pv = I.pv, pw = I.pw, pc = I.com; if (!keep) { const a = I.body.linvel(), b = I.body.angvel(), d = I.body.worldCom(); pv = [a.x, a.y, a.z]; pw = [b.x, b.y, b.z]; pc = [d.x, d.y, d.z]; }
    const d = [c.x - pc[0], c.y - pc[1], c.z - pc[2]], j = comp.l.length < 4 ? 0.7 : 0.1, r = this.r; nb.setLinvel({ x: pv[0] + pw[1] * d[2] - pw[2] * d[1] + (r() - 0.5) * j, y: pv[1] + pw[2] * d[0] - pw[0] * d[2], z: pv[2] + pw[0] * d[1] - pw[1] * d[0] + (r() - 0.5) * j }, true); nb.setAngvel({ x: pw[0] + (r() - 0.5) * j, y: pw[1] + (r() - 0.5) * j, z: pw[2] + (r() - 0.5) * j }, true); return N;
  }
  drop(I) { this.bodies.delete(I); this.world.removeRigidBody(I.body); }

  sync() { // copy body motion into the transform texture
    let ke = 0, mv = 0; const T = this.tex;
    for (const I of this.bodies) {
      if (I.fixed) continue; const b = I.body, sl = b.isSleeping(); if (sl && I.rest) continue; I.rest = sl; const t = b.translation(), q = b.rotation(), v = I.pv, sp = Math.hypot(v[0], v[1], v[2]); if (sp > 55) { const k = 45 / sp; b.setLinvel({ x: v[0] * k, y: v[1] * k, z: v[2] * k }, true); } /* nothing here falls faster than this, so anything that does was squeezed out of a gap */ if (sp > 0.25) mv += I.mass; ke += I.mass * sp * sp;
      if (t.y < -60) { for (const c of [...I.chunks]) c.alive && this.shatter(c); continue; }
      const { x: a, y: B, z: c, w } = q;
      for (const k of I.chunks) { if (!k.alive) continue; const x = k.com[0], y = k.com[1], z = k.com[2], ux = B * z - c * y + w * x, uy = c * x - a * z + w * y, uz = a * y - B * x + w * z, o = k.id * 16; T[o] = t.x + x + 2 * (B * uz - c * uy); T[o + 1] = t.y + y + 2 * (c * ux - a * uz); T[o + 2] = t.z + z + 2 * (a * uy - B * ux); T[o + 4] = a; T[o + 5] = B; T[o + 6] = c; T[o + 7] = w; if (k.dust < 0.75 && sp > 0.5) k.dust += 0.004; T[o + 9] = k.dust; this.moved.add(k.id); }
      this.txd = true;
    }
    this.stats.ke = ke * 0.5; this.stats.moving = mv; this.flN = (this.flN || 0) + 1; if (this.flN % 24 === 0) this.flushLoads();
  }
  upload() { if (this.txd) { this.tx.needsUpdate = true; this.txd = false; return true; } return false; }

  ray(o, d, max, opt = {}) { // returns {c, p, n, t}
    const r = new RP.Ray({ x: o[0], y: o[1], z: o[2] }, { x: d[0], y: d[1], z: d[2] }), h = this.world.castRayAndGetNormal(r, max, true, undefined, undefined, undefined, undefined, (k) => { const c = this.h2c.get(k.handle); if (!c) return !this.tools.has(k.handle) && !opt.pieces; if (opt.cut !== undefined && c.com[1] > opt.cut) return false; if (opt.st && !c.st) return false; if (opt.grp !== undefined && c.grp !== opt.grp) return false; return true; }); if (!h) return null; const t = h.timeOfImpact ?? h.toi; return { c: this.h2c.get(h.collider.handle), t, p: V.mad(o, d, t), n: [h.normal.x, h.normal.y, h.normal.z] };
  }
  highlight(ids, v) { for (const i of ids) this.tex[i * 16 + 15] = v; this.txd = true; }
  dispose() { this.world.free(); this.eq.free(); this.tx.dispose(); this.hx.dispose(); wgen++; worker && worker.postMessage({ t: 'reset', gen: wgen }); }
}
