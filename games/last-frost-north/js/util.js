// Shared helpers: random numbers, noise, small math, and an SDF mesher for organic shapes.
import * as THREE from '../vendor/three.module.min.js';
export { THREE };

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}

// 2D gradient noise with a seeded permutation; returns about -1..1
export class Noise {
  constructor(seed) {
    const r = rng(seed), p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
    this.gx = new Float32Array(256); this.gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const a = r() * TAU; this.gx[i] = Math.cos(a); this.gy[i] = Math.sin(a); }
  }
  n(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255, p = this.p, gx = this.gx, gy = this.gy;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = p[p[X] + Y], b = p[p[X + 1] + Y], c = p[p[X] + Y + 1], d = p[p[X + 1] + Y + 1];
    const n00 = gx[a] * fx + gy[a] * fy, n10 = gx[b] * (fx - 1) + gy[b] * fy, n01 = gx[c] * fx + gy[c] * (fy - 1), n11 = gx[d] * (fx - 1) + gy[d] * (fy - 1);
    const l = n00 + (n10 - n00) * u, h = n01 + (n11 - n01) * u; return (l + (h - l) * v) * 1.5;
  }
  fbm(x, y, o = 5, g = .5, l = 2.03) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += a * this.n(x, y); t += a; a *= g; const nx = x * l + 17.3; y = y * l - 9.1; x = nx; } return s / t; }
  ridge(x, y, o = 5, g = .5, l = 2.03) { let s = 0, a = 1, t = 0, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(this.n(x, y)); v *= v; s += a * v * w; w = clamp(v * 1.4); t += a; a *= g; const nx = x * l + 5.7; y = y * l + 3.3; x = nx; } return s / t; }
}

// Signed distance helpers for sculpting (units: meters)
export const sd = {
  sphere: (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r,
  ell: (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); },
  cap: (p, a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2]; const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h); },
  box: (p, c, h, r = 0) => { const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; },
  u: (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); },
  sub: (a, b, k) => { const h = clamp(.5 - .5 * (a + b) / k); return a + (-b - a) * h + k * h * (1 - h); },
};

// Naive surface nets: turns a distance function into a smooth indexed mesh
export function sculpt(f, min, max, cell) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const g = new Float32Array(nx * ny * nz), P = [0, 0, 0], id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { P[0] = min[0] + i * cell; P[1] = min[1] + j * cell; P[2] = min[2] + k * cell; g[id(i, j, k)] = f(P); }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const ed = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = g[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of ed) { if ((m >> a & 1) === (m >> b & 1)) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2 & 1) + ((b >> 2 & 1) - (a >> 2 & 1)) * t; n++; }
    vid[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== g[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (s !== g[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (s !== g[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
  }
  const geo = new THREE.BufferGeometry(), nor = new Float32Array(pos.length), e = cell * .5;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    let a = f([x + e, y, z]) - f([x - e, y, z]), b = f([x, y + e, z]) - f([x, y - e, z]), c = f([x, y, z + e]) - f([x, y, z - e]); const l = Math.hypot(a, b, c) || 1;
    nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l;
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const uv = new Float32Array(pos.length / 3 * 2); for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = pos[i * 3] * 6 + pos[i * 3 + 2] * 3; uv[i * 2 + 1] = pos[i * 3 + 1] * 6 + pos[i * 3 + 2] * 3; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); return geo;
}

// Build and merge simple geometry quickly
export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.x = []; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u, v, r = 1, g = 1, b = 1, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v); this.c.push(r, g, b); this.x.push(w); return this.p.length / 3 - 1; }
  add(geo, m = null, col = [1, 1, 1], uvs = 1, w = 0) {
    const g = geo.index ? geo : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, b = this.count, a = new THREE.Vector3(), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    for (let i = 0; i < P.count; i++) {
      a.fromBufferAttribute(P, i); if (m) a.applyMatrix4(m); const x = a.x, y = a.y, z = a.z;
      a.fromBufferAttribute(N, i); if (nm) a.applyMatrix3(nm).normalize();
      this.v(x, y, z, a.x, a.y, a.z, U ? U.getX(i) * uvs : 0, U ? U.getY(i) * uvs : 0, col[0], col[1], col[2], w);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
    return this;
  }
  box(cx, cy, cz, sx, sy, sz, col, ry = 0, rx = 0, rz = 0, uvs = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
    const g = new THREE.BoxGeometry(sx, sy, sz), U = g.attributes.uv, N = g.attributes.normal, P = g.attributes.position;
    for (let i = 0; i < U.count; i++) { const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)); let u = nx > .5 ? P.getZ(i) : P.getX(i), v = ny > .5 ? P.getZ(i) : P.getY(i); const su = nx > .5 ? sz : sx, sv = ny > .5 ? sz : sy; if (su > sv) { const q = u; u = v; v = q; } const o = (Math.abs(cx * 7.31 + cy * 3.17 + cz * 5.77) % 1); U.setXY(i, u * uvs + o, v * uvs + o * 3.7); }
    return this.add(g, m, col);
  }
  // Tube through points with radii. uvs: metres per wrap
  tube(pts, rad, seg = 8, col = [1, 1, 1], vscale = 1, caps = true, uwrap = 1) {
    const b0 = this.count, T = new THREE.Vector3(), U = new THREE.Vector3(1, 0, 0), V = new THREE.Vector3(), n = pts.length; let vv = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)], p = pts[i]; T.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      if (i === 0) { U.set(1, 0, 0); if (Math.abs(T.x) > .9) U.set(0, 0, 1); }
      V.crossVectors(T, U).normalize(); U.crossVectors(V, T).normalize();
      if (i) vv += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) * vscale;
      const r = typeof rad === 'number' ? rad : rad[i];
      for (let s = 0; s <= seg; s++) { const t = s / seg * TAU, cs = Math.cos(t), sn = Math.sin(t), nx = U.x * cs + V.x * sn, ny = U.y * cs + V.y * sn, nz = U.z * cs + V.z * sn; this.v(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, s / seg * uwrap, vv, col[0], col[1], col[2]); }
    }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) { const a = b0 + i * (seg + 1) + s, b = a + seg + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
    if (caps) for (const e of [0, n - 1]) { const p = pts[e], q = pts[e ? n - 2 : 1], l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1, N = [(p[0] - q[0]) / l, (p[1] - q[1]) / l, (p[2] - q[2]) / l], c = this.v(p[0], p[1], p[2], ...N, .5, .5, ...col), r0 = b0 + e * (seg + 1); const base = this.count; for (let s = 0; s <= seg; s++) { const j = (r0 + s) * 3; this.v(this.p[j], this.p[j + 1], this.p[j + 2], ...N, .5 + .5 * Math.cos(s / seg * TAU), .5 + .5 * Math.sin(s / seg * TAU), ...col); } for (let s = 0; s < seg; s++) e ? this.i.push(c, base + s, base + s + 1) : this.i.push(c, base + s + 1, base + s); }
    return this;
  }
  build(extra = null) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (extra) g.setAttribute(extra, new THREE.Float32BufferAttribute(this.x, 1)); g.setIndex(this.i); return g;
  }
}

export const srgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const nextFrame = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 40); });
export function disposeTree(o) { o.traverse(c => { if (c.geometry && !c.geometry.userData.keep) c.geometry.dispose(); if (c.customDepthMaterial && !c.customDepthMaterial.userData.keep) c.customDepthMaterial.dispose(); if (c.material) for (const m of [].concat(c.material)) if (!m.userData.keep) m.dispose(); if (c.isInstancedMesh) c.dispose(); }); }
