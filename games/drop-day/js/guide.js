// The coach: turns a plan into glowing targets you can click, counts them off, and says what went wrong.
import * as THREE from 'three';
import { R } from './render.js';
import { PLANS } from './plans.js';
import { V } from './util.js';

function ringTex(hot) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.lineWidth = 12; x.strokeStyle = 'rgba(20,20,18,.75)'; x.beginPath(); x.arc(64, 64, 44, 0, 7); x.stroke(); x.lineWidth = 8; x.strokeStyle = hot ? '#fff' : '#ff5a36'; x.beginPath(); x.arc(64, 64, 44, 0, 7); x.stroke(); x.fillStyle = hot ? '#fff' : '#ff5a36'; x.beginPath(); x.arc(64, 64, 17, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Guide {
  constructor() { this.g = new THREE.Group(); R.scene.add(this.g); this.m = new THREE.SpriteMaterial({ map: ringTex(false), depthTest: false, transparent: true, sizeAttenuation: false }); this.on = true; this.steps = []; this.pool = []; }
  load(site, sim) {
    this.sim = sim; this.site = site; this.steps = this.make(PLANS[site.id] || []); this.clean = false; this.hide();
  }
  make(plan) {
    const S = this.sim, a = this.site.cam, out = []; for (const s of plan) { const pts = []; for (const c of S.C) { if (c.grp !== 0 || !c.alive || !s.f(c)) continue; const p = [...c.com], b = c.bb; p[1] = Math.min(b[4] - 0.1, Math.max(b[1] + 0.1, s.y)); const ax = b[3] - b[0] < b[5] - b[2] ? 0 : 2; if (pts.some((q) => V.len(V.sub(q.p, p)) < s.gap && (!s.walls || q.ax === ax))) continue; const half = (b[ax + 3] - b[ax]) / 2; if (half < 0.5 || c.vol > 0.7 * (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2])) p[ax] += (a[ax] > p[ax] ? 1 : -1) * half * 0.96; pts.push({ p, ax, c, d: Math.max(0, s.d ? s.d(c) : 0), t: s.t, g: s.gap, done: false }); } if (pts.length) out.push({ say: s.say, t: s.t, pts }); } return out;
  }
  cost(tools) { return this.steps.reduce((n, s) => n + s.pts.length * tools(s.t).cost, 0); }
  // After a blast: point at whatever is still holding on.
  cleanup() { const S = this.sim, L = S.C.filter((c) => c.grp === 0 && c.alive && c.I.fixed && c.st && c.bb[1] < Math.max(3, S.C[c.id].bb[1])).sort((a, b) => a.bb[1] - b.bb[1] || b.mass - a.mass); const pts = []; for (const c of L) { const p = S.pos(c); if (pts.length > 23) break; if (pts.every((q) => V.len(V.sub(q.p, p)) > 1.8)) pts.push({ p, c, d: 0, t: c.mat === 'steel' ? 'cut' : 'drill', done: false }); } this.clean = true; this.steps = pts.length ? [{ say: 'These parts are still holding on. Charge them, or knock them down with a machine.', t: pts[0].t, pts }] : []; }
  tally(charges) { let n = 0, k = 0; for (const s of this.steps) for (const q of s.pts) { q.done = charges.some((h) => V.len(V.sub(h.p, q.p)) < 1.25); n++; if (q.done) k++; } this.n = n; this.k = k; return this.step(); }
  step() { return this.steps.findIndex((s) => s.pts.some((q) => !q.done)); }
  show(on) { const i = on ? this.step() : -1, L = i < 0 ? [] : this.steps[i].pts.filter((q) => !q.done); while (this.pool.length < L.length) { const s = new THREE.Sprite(this.m); s.renderOrder = 18; this.pool.push(s); this.g.add(s); } this.pool.forEach((s, j) => { s.visible = j < L.length; if (s.visible) s.position.set(...L[j].p); }); this.cur = L; }
  hide() { this.pool.forEach((s) => { s.visible = false; }); this.cur = []; }
  tick(t) { const b = 1 + 0.18 * Math.sin(t * 5), C = R.cam.position; this.pool.forEach((s, j) => { if (!s.visible) return; const q = this.cur[j], k = Math.min(0.052, Math.max(0.024, (1.3 * ((q && q.g) || 2)) / C.distanceTo(s.position))) * b * (window.Box.h < 480 ? 1.6 : window.Box.h < 640 ? 1.25 : 1); s.scale.set(k, k, 1); }); }
  pick(nx, ny, reach) { let b = null, d0 = reach || (window.Box.h < 640 ? 0.075 : 0.05); const v = new THREE.Vector3(), asp = R.W / R.H; for (const q of this.cur || []) { v.set(...q.p).project(R.cam); if (v.z > 1) continue; const d = Math.hypot((v.x - nx) * asp, v.y - ny) * 0.5; if (d < d0) { d0 = d; b = q; } } return b; }
  advice(r, site) { // one honest sentence about the result
    const S = this.sim, base = S.C.filter((c) => c.grp === 0 && c.st && c.bb[1] < 1), up = base.filter((c) => c.alive && c.I.fixed).length; if (r.down < site.need) return up > base.length * 0.35 ? `${up} of ${base.length} ground-level supports are still in place. The weight just moved onto those. Break more of them, all in one go.` : 'The bottom is gone but some of it is still hanging on. Choose Keep working and clear the glowing parts.'; if (r.top > site.maxH) return `It came down, but the pile stands ${r.top.toFixed(1)} m high. Charges on a floor higher up break it into smaller pieces.`; const n = r.nb.find((q) => q.d >= 0.03); if (n) return `${n.name} got hit. Fire the side next to it later, so the building leans away.`; if (r.cont < 0.9) return 'Too much landed outside the red line. Fewer block charges, and start from the middle.'; if (!r.chk.par) return 'Perfect drop. Use fewer charges next time for the third star.'; return ''; }
}
