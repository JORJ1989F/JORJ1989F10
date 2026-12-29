// Builds structures out of pre-fractured pieces. Pieces fit together without a visible
// seam while a building stands; once joints fail you see jagged concrete, toothed brick and bent bars.
import * as THREE from 'three';
import { GeoBuf } from './materials.js';
import { V, rng, hash3, hex, clamp } from './util.js';

// density kg/m3, stiffness, tension/compression/shear strength (Pa), imp = impact speed that cracks a joint, shat = speed that turns a piece to rubble
export const PHYS = {
  concrete: { rho: 2400, E: 25e9, ft: 3.2e6, fc: 28e6, fs: 4.5e6, imp: 3.6, shat: 10, dust: 1, snd: 'rock' },
  brick: { rho: 1850, E: 7e9, ft: 0.5e6, fc: 9e6, fs: 0.9e6, imp: 2.0, shat: 7, dust: 1.25, snd: 'rock' },
  steel: { rho: 1500, E: 160e9, ft: 240e6, fc: 200e6, fs: 130e6, imp: 8.5, shat: 99, dust: 0.12, snd: 'metal' },
  sheet: { rho: 300, E: 3e9, ft: 6e6, fc: 6e6, fs: 3e6, imp: 3.2, shat: 99, dust: 0.1, snd: 'metal' },
  wood: { rho: 500, E: 8e9, ft: 9e6, fc: 9e6, fs: 3e6, imp: 2.6, shat: 9, dust: 0.35, snd: 'wood' },
  glazed: { rho: 420, E: 2e9, ft: 3e6, fc: 6e6, fs: 2e6, imp: 1.9, shat: 6.5, dust: 0.3, snd: 'glass' },
  prop: { rho: 220, E: 2e9, ft: 4e6, fc: 6e6, fs: 3e6, imp: 1.0, shat: 12, dust: 0.1, snd: 'wood' },
};
const WHITE = [1, 1, 1];
const ax3 = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], X: [-1, 0, 0], Y: [0, -1, 0], Z: [0, 0, -1] };
export const AX = ax3;

export class Builder {
  constructor(seed = 1) { this.r = rng(seed); this.chunks = []; this.bonds = []; this.bufs = {}; this.panelN = 1; this.grp = 0; this.floor = 0; this.members = []; this.noAuto = new Set(); }
  buf(m) { return this.bufs[m] || (this.bufs[m] = new GeoBuf()); }

  chunk(pts, vol, o) {
    const c = [0, 0, 0]; for (const p of pts) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } c[0] /= pts.length; c[1] /= pts.length; c[2] /= pts.length;
    const hull = new Float32Array(pts.length * 3), bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    pts.forEach((p, i) => { for (let k = 0; k < 3; k++) { hull[3 * i + k] = p[k] - c[k]; if (p[k] < bb[k]) bb[k] = p[k]; if (p[k] > bb[k + 3]) bb[k + 3] = p[k]; } });
    const mat = o.mat || 'concrete', P = PHYS[mat];
    const ch = { id: this.chunks.length, com: c, hull, vol, mass: Math.max(15, vol * P.rho * (o.dens || 1)), mat, kind: o.kind || 'wall', st: o.st !== undefined ? o.st : true, floor: o.floor ?? this.floor, gx: o.gx, gz: o.gz, grp: o.grp ?? this.grp, bb, panel: o.panel || 0, sub: o.sub || 0, glass: 0, gl: o.gl, tie: o.tie || 1, noGround: o.noGround, rub: o.rub };
    this.chunks.push(ch); return ch.id;
  }

  /* A flat (or mapped) slab of material, cut into irregular cells.
     O origin, u/v unit axes, w/h size, t thickness going backwards from the front face (front normal = u x v). */
  panel(o) {
    const u = o.u, v = o.v, n = V.cross(u, v), t = o.t, pid = this.panelN++, ids = [];
    const xs = [0, o.w], holes = o.holes || [];
    for (const h of holes) xs.push(clamp(h[0], 0, o.w), clamp(h[2], 0, o.w));
    const ux = [...new Set(xs.map((x) => +x.toFixed(4)))].sort((a, b) => a - b); const rects = [];
    for (let i = 0; i + 1 < ux.length; i++) {
      const a = ux[i], b = ux[i + 1]; if (b - a < 0.02) continue; const mid = (a + b) / 2;
      const hs = holes.filter((h) => h[0] < mid && h[2] > mid).sort((p, q) => p[1] - q[1]); let y = 0;
      for (const h of hs) { if (h[1] - y > 0.02) rects.push([a, y, b, h[1]]); y = Math.max(y, h[3]); } if (o.h - y > 0.02) rects.push([a, y, b, o.h]);
    }
    const map = (x, y, d) => [o.O[0] + u[0] * x + v[0] * y - n[0] * d, o.O[1] + u[1] * x + v[1] * y - n[1] * d, o.O[2] + u[2] * x + v[2] * y - n[2] * d];
    const cell = o.cell || 2.2;
    rects.forEach((R, ri) => {
      const w = R[2] - R[0], h = R[3] - R[1]; let k = o.n || Math.max(1, Math.round((w * h) / (cell * cell))); k = Math.min(k, 24);
      const seeds = [];
      if (Math.max(w, h) / Math.min(w, h) > 2.4 || k <= 2) { const L = w > h; for (let i = 0; i < k; i++) { const f = (i + 0.5 + (this.r() - 0.5) * 0.45) / k, g = 0.5 + (this.r() - 0.5) * 0.7; seeds.push(L ? [R[0] + w * f, R[1] + h * g] : [R[0] + w * g, R[1] + h * f]); } } else { const nx = Math.max(1, Math.round(Math.sqrt((k * w) / h))), ny = Math.max(1, Math.round(k / nx)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) seeds.push([R[0] + (w * (i + 0.5 + (this.r() - 0.5) * 0.75 + (j % 2 ? 0.18 : -0.18))) / nx, R[1] + (h * (j + 0.5 + (this.r() - 0.5) * 0.75)) / ny]); }
      const loc = [];
      seeds.forEach((s, i) => {
        let P = [[R[0], R[1], -1], [R[2], R[1], -1], [R[2], R[3], -1], [R[0], R[3], -1]]; // third entry: which neighbour this edge touches
        for (const k of o.clips || []) P = clip(P, k[0], k[1], k[2], k[3], -1);
        seeds.forEach((q, j) => { if (i !== j) P = clip(P, (s[0] + q[0]) / 2, (s[1] + q[1]) / 2, q[0] - s[0], q[1] - s[1], j); });
        if (P.length < 3 || area2(P) < 0.004) { loc.push(null); return; }
        const pts = []; for (const p of P) pts.push(map(p[0], p[1], 0), map(p[0], p[1], t));
        const id = this.chunk(pts, area2(P) * t, { ...o, panel: pid, sub: ri });
        loc.push({ id, P }); ids.push(id);
        const contour = []; P.forEach((p, e) => { const q = P[(e + 1) % P.length]; contour.push([p[0], p[1], p[2]]); if (p[2] >= 0 && o.jag !== 0) for (const g of jag(p, q, `${pid}.${ri}.${Math.min(i, p[2])}.${Math.max(i, p[2])}`, i < p[2], o.jag || (o.mat === 'brick' ? 'brick' : 'rock'), v[1] > 0.5 ? o.O[1] : 0)) contour.push([g[0], g[1], p[2]]); });
        this.extrude(id, contour, map, n, t, o);
        if (o.rebar !== 0 && (o.mat || 'concrete') === 'concrete') P.forEach((p, e) => { if (p[2] < 0) return; this.bars(id, p, P[(e + 1) % P.length], map, u, v, t); });
      });
      // joints between neighbouring cells of this panel
      loc.forEach((A, i) => A && A.P.forEach((p, e) => { const j = p[2]; if (j <= i || !loc[j]) return; const q = A.P[(e + 1) % A.P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) return; const m = map((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, t / 2), l2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], l = V.add(V.mul(u, l2[0]), V.mul(v, l2[1])); this.bond(A.id, loc[j].id, m, l, n, L, t, 1); }));
    });
    return ids;
  }
  bond(a, b, c, l, s, L, t, tie = 1) { // l: long axis of the joint, s: thin axis
    let nn = V.norm(V.cross(l, s)); const A = this.chunks[a]; const to = b >= 0 ? V.sub(this.chunks[b].com, A.com) : [0, -1, 0]; if (V.dot(nn, to) < 0) nn = V.mul(nn, -1);
    this.bonds.push({ a, b, c, n: nn, l, s, L, t, tie });
  }
  extrude(id, C, map, n, t, o) {
    const com = this.chunks[id].com, tri = THREE.ShapeUtils.triangulateShape(C.map((p) => new THREE.Vector2(p[0], p[1])), []);
    const face = (d, nn, mat, col, flip) => { if (!mat) return; const b = this.buf(mat), ix = C.map((p) => { const w = map(p[0], p[1], d); const uv = boxUv(w, nn); return b.vert(w[0] - com[0], w[1] - com[1], w[2] - com[2], nn[0], nn[1], nn[2], uv[0], uv[1], typeof col === 'function' ? col(w) : col, id); }); for (const f of tri) flip ? b.i.push(ix[f[0]], ix[f[2]], ix[f[1]]) : b.i.push(ix[f[0]], ix[f[1]], ix[f[2]]); };
    const fm = o.mf === null ? null : o.mf || 'concrete'; face(0, n, fm, o.cf || WHITE, false); face(t, V.mul(n, -1), o.mb || fm, o.cb || o.cf || WHITE, true);
    const sm = o.ms || o.mf || 'concrete', sc = o.cs || o.cf || WHITE, km = o.mk || 'broken', kc = o.ck || WHITE;
    for (let e = 0; e < C.length; e++) {
      const p = C[e], q = C[(e + 1) % C.length], cr = p[2] >= 0, w = [map(p[0], p[1], 0), map(q[0], q[1], 0), map(q[0], q[1], t), map(p[0], p[1], t)], nn = V.norm(V.cross(V.sub(w[3], w[0]), V.sub(w[1], w[0]))), b = this.buf(cr ? km : sm), col = cr ? kc : sc;
      const ix = w.map((x) => { const uv = boxUv(x, nn); return b.vert(x[0] - com[0], x[1] - com[1], x[2] - com[2], nn[0], nn[1], nn[2], uv[0], uv[1], typeof col === 'function' ? col(x) : col, id); }); b.i.push(ix[0], ix[2], ix[1], ix[0], ix[3], ix[2]);
    }
  }
  bars(id, p, q, map, u, v, t) { // reinforcement poking out of a broken edge
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.floor(L / 0.62); if (k < 1) return; const nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L;
    for (let i = 0; i < k; i++) { const f = (i + 0.5) / k + (this.r() - 0.5) * 0.1, x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f, len = 0.12 + this.r() ** 2 * 0.55, d = t * (this.r() < 0.5 ? 0.25 : 0.75), bx = (this.r() - 0.5) * 0.25, a = map(x - nx * 0.15, y - ny * 0.15, d), m = map(x + nx * len * 0.55, y + ny * len * 0.55, d), e = map(x + nx * len + ny * bx * len, y + ny * len - nx * bx * len, d + bx * len * 0.6); this.dcyl(id, a, m, 0.011, 3, 'steel', RUST); this.dcyl(id, m, e, 0.011, 3, 'steel', RUST); }
  }

  /* ---- details glued onto an existing piece (no physics of their own) ---- */
  dbox(id, c, s, mat, col = WHITE, ry = 0) {
    const com = this.chunks[id].com, b = this.buf(mat), cs = Math.cos(ry), sn = Math.sin(ry);
    for (let a = 0; a < 3; a++) for (const g of [-1, 1]) {
      const n = [0, 0, 0]; n[a] = g; const u = [0, 0, 0], v = [0, 0, 0]; u[(a + 1) % 3] = 1; v[(a + 2) % 3] = g; const ix = [];
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const l = [0, 1, 2].map((k) => ((n[k] + u[k] * p + v[k] * q) * s[k]) / 2); const w = [c[0] + l[0] * cs + l[2] * sn, c[1] + l[1], c[2] - l[0] * sn + l[2] * cs], nn = [n[0] * cs + n[2] * sn, n[1], -n[0] * sn + n[2] * cs], uv = boxUv(w, nn); ix.push(b.vert(w[0] - com[0], w[1] - com[1], w[2] - com[2], nn[0], nn[1], nn[2], uv[0], uv[1], col, id)); }
      b.i.push(ix[0], ix[1], ix[2], ix[0], ix[2], ix[3]);
    }
  }
  dcyl(id, a, e, r, seg, mat, col = WHITE, r2 = r, cap = false) {
    const com = this.chunks[id].com, b = this.buf(mat), d = V.norm(V.sub(e, a)), s = V.norm(V.cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), t = V.cross(d, s), L = V.len(V.sub(e, a)), ring = [];
    for (let i = 0; i <= seg; i++) { const th = (i / seg) * Math.PI * 2, n = V.add(V.mul(s, Math.cos(th)), V.mul(t, Math.sin(th))), p = V.mad(a, n, r), q = V.mad(e, n, r2); ring.push([b.vert(p[0] - com[0], p[1] - com[1], p[2] - com[2], ...n, th * Math.max(r, 0.1), 0, col, id), b.vert(q[0] - com[0], q[1] - com[1], q[2] - com[2], ...n, th * Math.max(r, 0.1), L, col, id)]); }
    for (let i = 0; i < seg; i++) b.i.push(ring[i][0], ring[i + 1][0], ring[i + 1][1], ring[i][0], ring[i + 1][1], ring[i][1]);
    if (cap) for (const [c, n, k, rr] of [[a, V.mul(d, -1), 0, r], [e, d, 1, r2]]) { const m = b.vert(c[0] - com[0], c[1] - com[1], c[2] - com[2], ...n, 0, 0, col, id), rg = []; for (let i = 0; i <= seg; i++) { const th = (i / seg) * Math.PI * 2, o = V.add(V.mul(s, Math.cos(th) * rr), V.mul(t, Math.sin(th) * rr)); rg.push(b.vert(c[0] + o[0] - com[0], c[1] + o[1] - com[1], c[2] + o[2] - com[2], ...n, Math.cos(th) * rr, Math.sin(th) * rr, col, id)); } for (let i = 0; i < seg; i++) k ? b.i.push(m, rg[i], rg[i + 1]) : b.i.push(m, rg[i + 1], rg[i]); }
  }
  dquad(id, c, u, v, w, h, mat, col = WHITE) { // single-sided rectangle, front normal u x v
    const com = this.chunks[id].com, b = this.buf(mat), n = V.cross(u, v), ix = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const x = V.add(c, V.add(V.mul(u, (p * w) / 2), V.mul(v, (q * h) / 2))); return b.vert(x[0] - com[0], x[1] - com[1], x[2] - com[2], ...n, (p * 0.5 + 0.5) * w, (q * 0.5 + 0.5) * h, col, id); }); b.i.push(ix[0], ix[1], ix[2], ix[0], ix[2], ix[3]);
  }
  /* Window: frame, glazing bars, glass, sill. Lives on piece `id`; O is the hole's lower-left on the outer face. */
  window(id, O, u, v, w, h, o = {}) {
    const n = V.cross(u, v), d = o.depth ?? 0.12, f = o.fw ?? 0.07, col = o.col || [0.75, 0.74, 0.7], at = (x, y, z) => V.add(O, V.add(V.add(V.mul(u, x), V.mul(v, y)), V.mul(n, -z)));
    const bar = (x, y, bw, bh, th = 0.06) => { const c = at(x, y, d + th / 2), s = [0, 1, 2].map((k) => Math.abs(u[k]) * bw + Math.abs(v[k]) * bh + Math.abs(n[k]) * th); this.dbox(id, c, s, o.mat || 'frame', col); };
    bar(w / 2, f / 2, w, f); bar(w / 2, h - f / 2, w, f); bar(f / 2, h / 2, f, h); bar(w - f / 2, h / 2, f, h);
    for (const x of o.mx || []) bar(x * w, h / 2, f * 0.7, h, 0.05); for (const y of o.my || []) bar(w / 2, y * h, w, f * 0.7, 0.05);
    this.dquad(id, at(w / 2, h / 2, d + 0.035), u, v, w - f, h - f, o.glass || 'glass', o.gcol || WHITE); this.dquad(id, at(w / 2, h / 2, d + 0.045), V.mul(u, -1), v, w - f, h - f, o.glass || 'glass', o.gcol || WHITE);
    if (o.sill !== 0) { const c = at(w / 2, -0.04, -0.05), s = [0, 1, 2].map((k) => Math.abs(u[k]) * (w + 0.16) + Math.abs(v[k]) * 0.08 + Math.abs(n[k]) * 0.22); this.dbox(id, c, s, o.sillMat || 'concrete', o.sillCol || [0.9, 0.88, 0.84]); }
    if (o.curtain) { const k = o.curtain; for (const sx of [0.16, 0.84]) this.dquad(id, at(sx * w, h / 2, d + 0.2), u, v, w * 0.3, h * 0.94, 'cloth', k); }
    const c = this.chunks[id]; c.glass += w * h; (c.gpos || (c.gpos = [])).push(V.sub(at(w / 2, h / 2, d), c.com));
  }

  /* ---- whole pieces ---- */
  box(lo, hi, o = {}) { // axis-aligned block, split along its longest side into o.n parts
    const s = V.sub(hi, lo), k = s.indexOf(Math.max(...s)); let u, v, O, w, h, t;
    if (k === 1) { u = ax3.x; v = ax3.y; O = [lo[0], lo[1], hi[2]]; w = s[0]; h = s[1]; t = s[2]; } else if (k === 0) { u = ax3.x; v = ax3.y; O = [lo[0], lo[1], hi[2]]; w = s[0]; h = s[1]; t = s[2]; } else { u = ax3.Z; v = ax3.y; O = [hi[0], lo[1], hi[2]]; w = s[2]; h = s[1]; t = s[0]; }
    return this.panel({ ...o, O, u, v, w, h, t, n: o.n || 1 });
  }
  slab(x0, z0, x1, z1, top, t, o = {}) { return this.panel({ kind: 'slab', ...o, O: [x0, top, z1], u: ax3.x, v: ax3.Z, w: x1 - x0, h: z1 - z0, t }); }
  // Wall facing +x, -x, +z or -z. (a..b) runs along the wall seen from outside, left to right.
  wall(face, at, a, b, y0, y1, t, o = {}) { const F = { '+z': [ax3.x, [a, y0, at]], '-z': [ax3.X, [b, y0, at]], '+x': [ax3.Z, [at, y0, b]], '-x': [ax3.z, [at, y0, a]] }[face]; const p = { ...o, O: F[1], u: F[0], v: ax3.y, w: b - a, h: y1 - y0, t }; const ids = this.panel(p); ids.O = F[1]; ids.u = F[0]; return ids; }
  near(ids, p) { let b = ids[0], d = 1e9; for (const i of ids) { const e = V.len(V.sub(this.chunks[i].com, p)); if (e < d) { d = e; b = i; } } return b; }

  member(a, b, s, o = {}) { // steel or timber bar between two points; welds itself to whatever its ends touch
    const d = V.sub(b, a), L = V.len(d), v = V.mul(d, 1 / L), u = V.norm(Math.abs(v[1]) > 0.95 ? V.cross(o.side || [0, 0, 1], v).map((x) => -x) : V.cross(v, [0, 1, 0])), n = V.cross(u, v), w = s[0], t = s[1], k = o.n || 1; const O = V.add(V.mad(a, u, -w / 2), V.mul(n, t / 2)); const ids = [];
    for (let i = 0; i < k; i++) {
      const y0 = (L * i) / k, y1 = (L * (i + 1)) / k, P = [[0, y0], [w, y0], [w, y1], [0, y1]], map = (x, y, e) => V.add(O, V.add(V.add(V.mul(u, x), V.mul(v, y)), V.mul(n, -e)));
      const pts = []; for (const p of P) pts.push(map(p[0], p[1], 0), map(p[0], p[1], t)); const id = this.chunk(pts, w * t * (y1 - y0), { mat: 'steel', kind: 'beam', ...o }); ids.push(id); if (Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2])) < 0.999) this.noAuto.add(id); const m = o.mf || 'steel', col = o.cf || WHITE;
      if (o.round) this.dcyl(id, V.mad(a, v, y0), V.mad(a, v, y1), w / 2, o.round, m, col, w / 2, true); else if (o.solid) { const mk = (x0, x1, e0, e1) => this.obox(id, map, x0, x1, y0, y1, e0, e1, m, col, u, v, n); mk(0, w, 0, t); } else { const f = Math.max(0.018, t * 0.09), mk = (x0, x1, e0, e1) => this.obox(id, map, x0, x1, y0, y1, e0, e1, m, col, u, v, n); mk(0, w, 0, f); mk(0, w, t - f, t); mk(w / 2 - f * 0.4, w / 2 + f * 0.4, f, t - f); }
      this.members.push({ id, ends: [V.mad(a, v, y0), V.mad(a, v, y1)], A: w * t, w, t, v });
      if (i) this.bond(ids[i - 1], id, V.mad(a, v, y0), u, n, w, t);
    }
    return ids;
  }
  obox(id, map, x0, x1, y0, y1, e0, e1, m, col, u, v, n) {
    const com = this.chunks[id].com, b = this.buf(m), f = (pts, nn, lu) => { const ix = pts.map((p) => { const w = map(...p); return b.vert(w[0] - com[0], w[1] - com[1], w[2] - com[2], ...nn, p[lu], p[1], col, id); }); b.i.push(ix[0], ix[1], ix[2], ix[0], ix[2], ix[3]); };
    f([[x0, y0, e0], [x1, y0, e0], [x1, y1, e0], [x0, y1, e0]], n, 0); f([[x1, y0, e1], [x0, y0, e1], [x0, y1, e1], [x1, y1, e1]], V.mul(n, -1), 0); f([[x1, y0, e0], [x1, y0, e1], [x1, y1, e1], [x1, y1, e0]], u, 2); f([[x0, y0, e1], [x0, y0, e0], [x0, y1, e0], [x0, y1, e1]], V.mul(u, -1), 2); f([[x0, y1, e0], [x1, y1, e0], [x1, y1, e1], [x0, y1, e1]], v, 0); f([[x0, y0, e1], [x1, y0, e1], [x1, y0, e0], [x0, y0, e0]], V.mul(v, -1), 0);
  }

  /* Round shells: chimneys, silos, cooling towers. R(y) outer radius, T(y) thickness, rows of n pieces laid like brickwork. */
  shell(o) {
    const { cx, cz, y0, y1, n, rows, R, T } = o, sid = this.panelN++, K = 2 * n, mat = o.mat || 'concrete', P = [], Rr = o.Rref || R((y0 + y1) / 2);
    const yr = (j) => y0 + (y1 - y0) * (o.yf ? o.yf(j / rows) : j / rows);
    for (let j = 0; j <= rows; j++) { P.push([]); for (let k = 0; k < K; k++) { const e = j === 0 || j === rows ? 0 : 1, hR = (y1 - y0) / rows; P[j].push([((k + (this.r() - 0.5) * 0.34 * e) / K) * Math.PI * 2, yr(j) + (this.r() - 0.5) * 0.30 * hR * e * (o.jy ?? 1)]); } }
    const at = (j, k) => { const q = P[j][((k % K) + K) % K]; return [-(q[0] + Math.floor(k / K) * Math.PI * 2) * Rr, q[1]]; };
    const map = (s, y, d) => { const th = -s / Rr, r = R(y) - d * (T(y) / o.t0); return [cx + r * Math.cos(th), y, cz + r * Math.sin(th)]; };
    const cells = []; const col = o.cf || WHITE, cb = o.cb || col, mf = o.mf || 'concrete', mb = o.mb || mf;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      if (o.skip && o.skip(i, j)) { cells.push(-1); continue; }
      const k0 = 2 * i + (j % 2), E = []; // edge list: [from, to, key, crack?]
      E.push([at(j, k0 + 2), at(j, k0 + 1), `h${j}.${(k0 + 1) % K}`, j > 0], [at(j, k0 + 1), at(j, k0), `h${j}.${k0 % K}`, j > 0], [at(j, k0), at(j + 1, k0), `v${j}.${k0 % K}`, true], [at(j + 1, k0), at(j + 1, k0 + 1), `h${j + 1}.${k0 % K}`, j < rows - 1], [at(j + 1, k0 + 1), at(j + 1, k0 + 2), `h${j + 1}.${(k0 + 1) % K}`, j < rows - 1], [at(j + 1, k0 + 2), at(j, k0 + 2), `v${j}.${(k0 + 2) % K}`, true]);
      const C = [], hp = [], t0 = o.t0; let A = 0;
      E.forEach(([p, q, key, cr]) => { const fw = key[0] === 'v' ? p[1] < q[1] : p[0] > q[0]; C.push([p[0], p[1], cr ? 1 : -1]); const sub = Math.max(1, Math.round(Math.abs(p[0] - q[0]) / Rr / 0.13)); if (cr) for (const g of jag(p, q, `${sid}.${key}`, fw, mat === 'brick' ? 'brick' : 'rock', 0)) C.push([g[0], g[1], 1]); else for (let s = 1; s < sub; s++) C.push([p[0] + ((q[0] - p[0]) * s) / sub, p[1] + ((q[1] - p[1]) * s) / sub, -1]); for (let s = 0; s < 1; s++) { hp.push(map(p[0], p[1], 0), map(p[0], p[1], t0)); } A += p[0] * q[1] - q[0] * p[1]; });
      const ym = (at(j, k0)[1] + at(j + 1, k0)[1]) / 2, id = this.chunk(hp, (Math.abs(A) / 2) * T(ym) * (R(ym) / Rr), { mat, kind: o.kind || 'shell', floor: j, gx: i, gz: o.tag || 0, ...o.ch, panel: sid, gl: j === 0 ? 1 : 0 });
      cells.push(id); this.shellFace(id, C, map, R, Rr, o.t0, { mf, mb, col: o.cj ? o.cj(j) : col, cb, mk: o.mk || 'broken', edge: o.ms || mf, cx, cz });
      if (o.rebar && mat === 'concrete') for (let b = 0; b < 2; b++) { const th = this.r(), e = E[this.r.int(0, 5)]; if (!e[3]) continue; const s = e[0][0] + (e[1][0] - e[0][0]) * th, y = e[0][1] + (e[1][1] - e[0][1]) * th, c0 = [(at(j, k0 + 1)[0] + at(j + 1, k0 + 1)[0]) / 2, ym], dx = s - c0[0], dy = y - c0[1], l = Math.hypot(dx, dy), g = 0.3 + this.r() * 0.7; this.dcyl(id, map(s - (dx / l) * 0.2, y - (dy / l) * 0.2, o.t0 / 2), map(s + (dx / l) * g, y + (dy / l) * g, o.t0 * (0.2 + 0.6 * this.r())), 0.014, 3, 'steel', RUST); }
    }
    const B = (a, b, p, q, up) => { if (a < 0 || b < 0) return; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], c = map(m[0], m[1], o.t0 / 2), l = V.sub(map(q[0], q[1], o.t0 / 2), map(p[0], p[1], o.t0 / 2)), rad = V.norm([c[0] - cx, 0, c[2] - cz]), ln = V.norm(l), s = V.norm(V.sub(rad, V.mul(ln, V.dot(rad, ln)))); this.bond(a, b, c, ln, s, V.len(l), T(m[1])); };
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const a = cells[j * n + i], k0 = 2 * i + (j % 2); B(a, cells[j * n + ((i + 1) % n)], at(j, k0 + 2), at(j + 1, k0 + 2));
      if (j + 1 < rows) { const up = (k) => { const q = ((k % K) + K) % K, s = (j + 1) % 2; return cells[(j + 1) * n + Math.floor((((q - s) % K) + K) % K / 2)]; }; const u1 = up(k0), u2 = up(k0 + 1); if (u1 === u2) B(a, u1, at(j + 1, k0), at(j + 1, k0 + 2)); else { B(a, u1, at(j + 1, k0), at(j + 1, k0 + 1)); B(a, u2, at(j + 1, k0 + 1), at(j + 1, k0 + 2)); } }
    }
    if (y0 < 0.06) for (let i = 0; i < n; i++) { const a = cells[i]; if (a < 0) continue; const p = at(0, 2 * i), q = at(0, 2 * i + 2), m = map((p[0] + q[0]) / 2, y0, o.t0 / 2), l = V.norm(V.sub(map(q[0], y0, 0), map(p[0], y0, 0))); this.bond(a, -1, m, l, V.norm([m[0] - cx, 0, m[2] - cz]), Math.abs(q[0] - p[0]) * (R(y0) / Rr), T(y0)); this.chunks[a].noGround = true; }
    return cells;
  }
  shellFace(id, C, map, R, Rr, t0, o) {
    const com = this.chunks[id].com, tri = THREE.ShapeUtils.triangulateShape(C.map((p) => new THREE.Vector2(p[0], p[1])), []);
    const f = (d, sg, mat, col) => { const b = this.buf(mat), ix = C.map((p) => { const w = map(p[0], p[1], d), sl = (R(p[1] + 0.2) - R(p[1] - 0.2)) / 0.4, n = V.norm([(w[0] - o.cx), 0, (w[2] - o.cz)]), nn = V.mul(V.norm([n[0], -sl, n[2]]), sg); return b.vert(w[0] - com[0], w[1] - com[1], w[2] - com[2], ...nn, p[0] * sg * (R(0) / Rr), p[1], typeof col === 'function' ? col(w) : col, id); }); for (const q of tri) sg > 0 ? b.i.push(ix[q[0]], ix[q[1]], ix[q[2]]) : b.i.push(ix[q[0]], ix[q[2]], ix[q[1]]); };
    f(0, 1, o.mf, o.col); f(t0, -1, o.mb, o.cb);
    for (let e = 0; e < C.length; e++) { const p = C[e], q = C[(e + 1) % C.length], w = [map(p[0], p[1], 0), map(q[0], q[1], 0), map(q[0], q[1], t0), map(p[0], p[1], t0)], nn = V.norm(V.cross(V.sub(w[3], w[0]), V.sub(w[1], w[0]))), b = this.buf(p[2] > 0 ? o.mk : o.edge), ix = w.map((x) => { const uv = boxUv(x, nn); return b.vert(x[0] - com[0], x[1] - com[1], x[2] - com[2], ...nn, uv[0], uv[1], WHITE, id); }); b.i.push(ix[0], ix[2], ix[1], ix[0], ix[3], ix[2]); }
  }

  /* Finds every place two pieces touch and joins them. */
  finish() {
    const C = this.chunks, H = new Map(), S = 3.2, eps = 0.035, key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791;
    const seen = new Set(); for (const b of this.bonds) if (b.b >= 0) seen.add(Math.min(b.a, b.b) * 65536 + Math.max(b.a, b.b));
    for (const c of C) { const b = c.bb; for (let x = Math.floor((b[0] - eps) / S); x <= Math.floor((b[3] + eps) / S); x++) for (let y = Math.floor((b[1] - eps) / S); y <= Math.floor((b[4] + eps) / S); y++) for (let z = Math.floor((b[2] - eps) / S); z <= Math.floor((b[5] + eps) / S); z++) { const k = key(x, y, z); let l = H.get(k); if (!l) H.set(k, l = []); l.push(c.id); } }
    for (const l of H.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const A = C[Math.min(l[i], l[j])], B = C[Math.max(l[i], l[j])], k = A.id * 65536 + B.id; if (A.id === B.id || seen.has(k)) continue; if (A.grp !== B.grp || (A.panel && A.panel === B.panel && A.sub === B.sub) || this.noAuto.has(A.id) || this.noAuto.has(B.id)) continue;
      const o = [0, 1, 2].map((q) => Math.min(A.bb[q + 3], B.bb[q + 3]) - Math.max(A.bb[q], B.bb[q])); if (o[0] < -eps || o[1] < -eps || o[2] < -eps) continue; seen.add(k);
      const n = o.indexOf(Math.min(...o)), r = [0, 1, 2].filter((q) => q !== n), a = o[r[0]], b = o[r[1]]; if (a < 0.04 || b < 0.04 || a * b < 0.008) continue; const L = a > b ? r[0] : r[1], s = a > b ? r[1] : r[0], c = [0, 1, 2].map((q) => (Math.min(A.bb[q + 3], B.bb[q + 3]) + Math.max(A.bb[q], B.bb[q])) / 2), e = (q) => { const v = [0, 0, 0]; v[q] = 1; return v; };
      this.bond(A.id, B.id, c, e(L), e(s), Math.max(a, b), Math.min(a, b), Math.min(A.tie, B.tie));
    }
    // welded members
    const M = this.members; for (const m of M) for (const p of m.ends) for (const c of C) {
      if (c.id === m.id || c.grp !== C[m.id].grp) continue; const b = c.bb, g = 0.12; if (p[0] < b[0] - g || p[1] < b[1] - g || p[2] < b[2] - g || p[0] > b[3] + g || p[1] > b[4] + g || p[2] > b[5] + g) continue; const k = Math.min(c.id, m.id) * 65536 + Math.max(c.id, m.id); if (seen.has(k)) continue;
      { const q = this.memById(c.id); if (q) { const d = segDist(p, q.ends[0], q.ends[1]); if (d > 0.35 + q.w / 2) continue; } } seen.add(k); const dv = Math.abs(m.v[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0], l = V.norm(V.sub(dv, V.mul(m.v, V.dot(dv, m.v)))), s = V.norm(V.cross(m.v, l)); this.bond(m.id, c.id, p, l, s, m.w * 1.2, m.t * 1.2, 1);
    }
    // ground anchors
    for (const c of C) if (c.bb[1] <= 0.05 && !c.noGround) { const dx = c.bb[3] - c.bb[0], dz = c.bb[5] - c.bb[2]; this.bond(c.id, -1, [(c.bb[0] + c.bb[3]) / 2, c.bb[1], (c.bb[2] + c.bb[5]) / 2], dx > dz ? [1, 0, 0] : [0, 0, 1], dx > dz ? [0, 0, 1] : [1, 0, 0], Math.max(dx, dz), Math.min(dx, dz)); }
    return this;
  }
  memById(id) { if (!this._mb) { this._mb = {}; for (const m of this.members) this._mb[m.id] = m; } return this._mb[id]; }
}
export const RUST = [0.34, 0.17, 0.09];
export const boxUv = (w, n) => { const a = Math.abs(n[0]), b = Math.abs(n[1]), c = Math.abs(n[2]); return b > a && b > c ? [w[0], w[2]] : a > c ? [w[2], w[1]] : [w[0], w[1]]; };
function segDist(p, a, b) { const d = V.sub(b, a), t = clamp(V.dot(V.sub(p, a), d) / V.dot(d, d), 0, 1); return V.len(V.sub(p, V.mad(a, d, t))); }
function area2(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
function clip(P, mx, my, nx, ny, tag) {
  const out = [], d = (p) => (p[0] - mx) * nx + (p[1] - my) * ny;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], a = d(p), b = d(q); if (a <= 0) out.push(p); if ((a <= 0) !== (b <= 0)) { const t = a / (a - b), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; out.push([x[0], x[1], a <= 0 ? tag : p[2]]); } }
  return out;
}
const strHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// Broken-edge shape. Both neighbours ask for the same key, so the two sides always match.
function jag(p, q, key, fwd, style, yOff) {
  const a = fwd ? p : q, b = fwd ? q : p, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.25) return []; const r = rng(strHash(key)); const out = [];
  if (style === 'brick') {
    if (Math.abs(dy) > Math.abs(dx)) { const st = Math.max(0.15, 0.075 * Math.ceil(Math.abs(dy) / 14 / 0.075)), sg = Math.sign(dy), n = Math.floor(Math.abs(dy) / st); let side = r() < 0.5 ? 1 : -1, y = a[1], x = a[0]; for (let i = 1; i < n; i++) { const yn = a[1] + sg * st * i, xb = a[0] + (dx * (yn - a[1])) / dy + side * (0.05 + r() * 0.05); out.push([xb, y + (i === 1 ? sg * 0.01 : 0)], [xb, yn]); side = -side; y = yn; } } else { const st = Math.max(0.225, 0.1125 * Math.ceil(Math.abs(dx) / 12 / 0.1125)), sg = Math.sign(dx), n = Math.floor(Math.abs(dx) / st); let x = a[0]; for (let i = 1; i < n; i++) { const xn = a[0] + sg * st * i, yb = Math.round((a[1] + (dy * (xn - a[0])) / dx + (r() - 0.5) * 0.12) / 0.075) * 0.075; out.push([x + (i === 1 ? sg * 0.01 : 0), yb], [xn, yb]); x = xn; } }
  } else { const n = Math.min(12, Math.max(2, Math.round(L / 0.3))), am = Math.min(0.11, L * 0.07); for (let i = 1; i < n; i++) { const t = (i + (r() - 0.5) * 0.5) / n, o = (r() - 0.5) * 2 * am; out.push([a[0] + dx * t - (dy / L) * o, a[1] + dy * t + (dx / L) * o]); } }
  return fwd ? out : out.reverse();
}
