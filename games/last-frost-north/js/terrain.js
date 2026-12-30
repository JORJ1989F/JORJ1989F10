// The land: real-looking ridges and hollows, a worn footpath carved through them, streams, lakes, and 30 km of mountains beyond.
import { THREE, Noise, rng, clamp, lerp, sstep, TAU } from './util.js';
import { U, COMMON, HEIGHT, patch, std } from './shade.js';
import { GLSL_NOISE } from './textures.js';

const N = 1024, W = 1024; // 1024 samples, 2 m apart, world spans -1024..1024

export function makeLand(st) {
  const n = new Noise(st.seed * 7 + 11), n2 = new Noise(st.seed * 13 + 5), L = st.land, ca = Math.cos(.62), sa = Math.sin(.62), R = L.relief;
  const cx = z => L.wander * (n.n(z / 420 + 3.1, 1.7) * 1.1 + n.n(z / 150 + 9, 4.2) * .35);
  const far = (x, z) => { const u = x * ca + z * sa + n.n(x / 9000, z / 9000) * 1800, v = -x * sa + z * ca; const r = n2.ridge(u / (L.farW || 3300), v / 9500 + 2.3, 6, .47), m = n2.fbm(u / 1300, v / 2600, 4, .5); const w = .5 + .5 * n.n(x / 16000 + 5, z / 16000); return -L.drop + Math.pow(r, 1.35) * L.far * (.65 + .7 * w) + m * L.far * .12; };
  const loc = (x, z) => {
    const c = cx(z), dx = x - c, t = clamp((600 - z) / 1200), nn = n.fbm(x / 260, z / 260, 6, .5), rg = n2.ridge(x / 420 + 9, z / 420, 5, .5); let h = 0;
    switch (L.type) {
      case 'ridge': { const w = L.width || 90, a = Math.abs(dx); h = -R * (1 - Math.exp(-Math.pow(a / w, 1.5) * .35)) - a * .12 + (n.n(z / 230, 7) * .5 + n.n(z / 90, 2) * .18) * L.roll + nn * R * .16 * sstep(10, 120, a) + rg * R * .12 * sstep(40, 200, a); break; }
      case 'climb': { const p = sstep(0, 1, t); h = lerp(-L.gain, 0, p) - Math.abs(dx) * (dx > 0 ? .34 : -.2) + nn * R * .2 + (rg - .4) * R * .16 * sstep(20, 160, Math.abs(dx)); break; }
      case 'summit': { const r = Math.hypot(x - cx(-520), (z + 520) * .8), k = r / 700; h = -L.gain * (1 - 1 / (1 + Math.pow(k * 1.9, 1.7))) * 1.35 + nn * R * .17 * sstep(20, 220, r) + n.n(x / 60, z / 60) * 2.2; break; }
      case 'cove': { const a = Math.abs(dx - 26); h = R * (1 - Math.exp(-Math.pow(a / (L.width || 210), 1.7))) + lerp(-L.gain * .5, L.gain * .5, t) + nn * R * .2 * sstep(20, 160, a) + rg * R * .15 * sstep(60, 260, a); break; }
      case 'side': { h = -dx * (L.slope || .42) + (rg - .45) * R * .5 * sstep(10, 180, Math.abs(dx)) + nn * R * .3 + lerp(-L.gain * .5, L.gain * .5, t); h = h > R ? R + (h - R) * .3 : h; break; }
      case 'cliff': { const w = 120, a = Math.max(0, -dx); h = -R * .5 * (1 - Math.exp(-Math.pow(a / w, 1.5) * .3)) + (n.n(z / 230, 7) * .5) * L.roll + nn * R * .08; const e = dx - 16 - n.n(z / 38, 3) * 9 - n.n(z / 11, 8) * 2.5; if (e > 0) h -= L.cliff * sstep(0, 9, e) * (.82 + .3 * n.n(x / 30, z / 30)) + e * .55; break; }
      case 'flat': { h = nn * L.roll + n.n(x / 40, z / 40) * L.roll * .16 + sstep(260, 900, Math.abs(dx)) * R * (.4 + rg); break; }
      case 'lake': { h = nn * L.roll + Math.max(0, -dx - 30) * .16 * (1 + rg) + rg * R * sstep(180, 800, -dx); const e = dx - 14 - n.n(z / 120, 6) * 22; h -= sstep(0, 60, e) * 9; h += sstep(520, 980, dx) * (R * .7 + rg * R); break; }
      case 'alpine': { const a = Math.abs(dx); h = -R * (1 - Math.exp(-Math.pow(a / 150, 1.35) * .5)) - a * .2 + (n.n(z / 260, 7) * .8 + n.n(z / 110, 2) * .28) * L.roll + (rg - .4) * R * .3 * sstep(16, 180, a) + nn * R * .16 * sstep(6, 60, a) + lerp(-L.gain, 0, sstep(0, .85, t)); break; }
    } return h;
  };
  const full = (x, z) => { const r = Math.max(Math.abs(x), Math.abs(z) * .92), w = 1 - sstep(520, 2500, r); return w <= 0 ? far(x, z) : w >= 1 ? loc(x, z) : lerp(far(x, z), loc(clamp(x, -1500, 1500), clamp(z, -1500, 1500)), w); };
  return { far, loc, full, cx, n, n2 };
}

function erode(H, r, drops) {
  const at = (x, y) => H[y * N + x];
  for (let d = 0; d < drops; d++) {
    let x = 2 + r() * (N - 5), y = 2 + r() * (N - 5), dx = 0, dy = 0, v = 1, w = 1, s = 0;
    for (let i = 0; i < 46; i++) {
      const xi = x | 0, yi = y | 0, u = x - xi, k = y - yi, a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), e = at(xi + 1, yi + 1), gx = (b - a) * (1 - k) + (e - c) * k, gy = (c - a) * (1 - u) + (e - b) * u, h = a * (1 - u) * (1 - k) + b * u * (1 - k) + c * (1 - u) * k + e * u * k;
      dx = dx * .12 - gx * .88; dy = dy * .12 - gy * .88; const l = Math.hypot(dx, dy); if (l < 1e-5) break; dx /= l; dy /= l; const nx = x + dx, ny = y + dy; if (nx < 2 || ny < 2 || nx > N - 4 || ny > N - 4) break;
      const xj = nx | 0, yj = ny | 0, uj = nx - xj, kj = ny - yj, h2 = at(xj, yj) * (1 - uj) * (1 - kj) + at(xj + 1, yj) * uj * (1 - kj) + at(xj, yj + 1) * (1 - uj) * kj + at(xj + 1, yj + 1) * uj * kj, dh = h2 - h;
      const cap = Math.max(-dh, .02) * v * w * 5; const id = yi * N + xi;
      if (s > cap || dh > 0) { const q = dh > 0 ? Math.min(dh, s) : (s - cap) * .28; s -= q; H[id] += q * (1 - u) * (1 - k); H[id + 1] += q * u * (1 - k); H[id + N] += q * (1 - u) * k; H[id + N + 1] += q * u * k; }
      else { const q = Math.min((cap - s) * .26, -dh); s += q; const f = q / 9; for (let j = -1; j <= 1; j++) for (let m = -1; m <= 1; m++) H[(yi + j) * N + xi + m] -= f; }
      v = Math.sqrt(Math.max(.01, v * v - dh * .4)); w *= .98; x = nx; y = ny;
    }
  }
}

export class Terrain {
  constructor(forge, tex, q) { this.f = forge; this.tex = tex; this.q = q; this.group = new THREE.Group(); this.mkDetail(); this.visRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false }); U.uVis.value = this.visRT.texture; this.grid = this.mkGrid(); }
  mkDetail() { // small bumps shared by the shader and the walking code
    const S = 256, n = new Noise(77), a = this.dt = new Float32Array(S * S), b = new Uint8Array(S * S), P = 8, pn = (x, y, p) => { const f = (u, v) => n.n(u, v), wx = x / p, wy = y / p; return f(x, y) * (1 - wx) * (1 - wy) + f(x - p, y) * wx * (1 - wy) + f(x, y - p) * (1 - wx) * wy + f(x - p, y - p) * wx * wy; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S * P, y = j / S * P, v = clamp(.5 + pn(x, y, P) * .42 + pn(x * 2 + 100, y * 2, P * 2 + 0) * 0 + pn(x * 2, y * 2, P * 2) * .24 + pn(x * 4, y * 4, P * 4) * .12); b[j * S + i] = v * 255; a[j * S + i] = b[j * S + i] / 255; }
    const t = new THREE.DataTexture(b, S, S, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uD.value = t;
  }
  det(x, y) { const S = 256; x = x * S - .5; y = y * S - .5; const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = this.dt, X = xi & 255, Y = yi & 255, X1 = X + 1 & 255, Y1 = Y + 1 & 255; return (a[Y * S + X] * (1 - u) + a[Y * S + X1] * u) * (1 - v) + (a[Y1 * S + X] * (1 - u) + a[Y1 * S + X1] * u) * v; }
  base(x, z) {
    const H = this.H, gx = this.Gx, gz = this.Gz, qx = clamp((x + W) / 2, 0, N - 1.001), qz = clamp((z + W) / 2, 0, N - 1.001), i = qx | 0, j = qz | 0, t = qx - i, s = qz - j, a = j * N + i, b = a + 1, c = a + N, d = c + 1, ux = t * t * (3 - 2 * t), uy = s * s * (3 - 2 * s), L = lerp, t1 = t - 1, s1 = s - 1;
    return L(L(H[a], H[b], ux), L(H[c], H[d], ux), uy) + 2 * (L(gx[a], gx[c], uy) * t * t1 * t1 + L(gx[b], gx[d], uy) * t * t * t1 + L(gz[a], gz[b], ux) * s * s1 * s1 + L(gz[c], gz[d], ux) * s * s * s1);
  }
  tm(x, z, ch) { const M = this.TN, q = clamp((x / (2 * W) + .5) * M - .5, 0, M - 1.001), r = clamp((z / (2 * W) + .5) * M - .5, 0, M - 1.001), i = q | 0, j = r | 0, u = q - i, v = r - j, T = this.Tj, a = (j * M + i) * 4 + ch, b = a + 4, c = a + M * 4, d = c + 4; return (T[a] * (1 - u) + T[b] * u) * (1 - v) + (T[c] * (1 - u) + T[d] * u) * v; }
  height(x, z) { const ad = Math.abs(this.tm(x, z, 0)), k = 1 - sstep(.5, 1.9, ad), dn = (this.det(x / 17, z / 17) - .5) * .5 + (this.det(x / 4.3, z / 4.3) - .5) * .13; return this.base(x, z) + this.tm(x, z, 1) * k + dn * (1 - .82 * k) - .1 * (1 - sstep(.2, .95, ad)); }
  normal(x, z, e = .5) { const a = this.height(x - e, z) - this.height(x + e, z), b = this.height(x, z - e) - this.height(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; }
  open(x, z) { return this.tm(x, z, 3); }
  dTrail(x, z) { return this.tm(x, z, 0); }

  async build(st, tick) {
    const L = st.land, land = this.land = makeLand(st), r = rng(st.seed + 99), H = this.H = new Float32Array(N * N); this.st = st;
    for (let j = 0; j < N; j++) { const z = j * 2 - W; for (let i = 0; i < N; i++) H[j * N + i] = land.full(i * 2 - W, z); if (j % 90 === 0) await tick(j / N * .5); }
    if (L.type !== 'flat') erode(H, r, L.type === 'lake' ? 25000 : this.q.drops); await tick(.55);
    // the path
    const pts = []; const Z0 = 590, Z1 = -590, sw = L.switch || 0, bw = L.bend || 10; let ph = r() * 9;
    for (let z = Z0; z >= Z1; z -= 2) { const t = (Z0 - z) / (Z0 - Z1), e = sstep(0, .08, t) * sstep(1, .92, t), s = sw ? Math.asin(Math.sin(z / 27 + ph)) / 1.57 * sw * e : 0; pts.push([land.cx(z) + s + (land.n.n(z / 34, 12) * bw * .55 + land.n.n(z / 13, 5) * bw * .13) * (sw ? .4 : 1), z]); }
    if (L.type === 'lake') for (const p of pts) p[0] -= 6;
    const P = this.path = []; let acc = 0; P.push([...pts[0], 0]); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l)); for (let m = 1; m <= k; m++) { const t = m / k; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0]); } }
    for (let q = 0; q < 6; q++) for (let i = 1; i < P.length - 1; i++) { P[i][0] = (P[i - 1][0] + P[i][0] * 2 + P[i + 1][0]) / 4; P[i][1] = (P[i - 1][1] + P[i][1] * 2 + P[i + 1][1]) / 4; }
    const S = this.S = [0]; for (let i = 1; i < P.length; i++) S.push(acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); this.length = acc;
    const hb = (x, z) => { const qx = clamp((x + W) / 2, 0, N - 1.001), qz = clamp((z + W) / 2, 0, N - 1.001), i = qx | 0, j = qz | 0, u = qx - i, v = qz - j, a = j * N + i; return (H[a] * (1 - u) + H[a + 1] * u) * (1 - v) + (H[a + N] * (1 - u) + H[a + N + 1] * u) * v; };
    // lakes and ponds press the ground down to a level
    this.water = []; if (L.type === 'lake') { let lo = 1e9; for (const p of P) lo = Math.min(lo, hb(p[0], p[1])); this.water.push({ y: lo - 1.1, x: 300, z: 0, r: 620, lake: true }); }
    if (st.pond) { const i = this.at(st.pond.at), p = P[i], x = p[0] + (st.pond.dx || 24), y = hb(p[0], p[1]) - .35; this.water.push({ y, x, z: p[1], r: st.pond.r, pond: true }); for (let j = 0; j < N; j++) for (let q = 0; q < N; q++) { const X = q * 2 - W, Z = j * 2 - W, d = Math.hypot(X - x, Z - p[1]) + land.n.n(X / 22, Z / 22) * 9; if (d < st.pond.r * 1.9) { const k = sstep(st.pond.r * 1.9, st.pond.r * .7, d); H[j * N + q] = lerp(H[j * N + q], y - 1.3 * sstep(st.pond.r * 1.05, st.pond.r * .5, d) + .5 * sstep(st.pond.r * .9, st.pond.r * 1.3, d), k); } } }
    // smooth the grade and pull the hillside to meet it
    const Y = P.map(p => hb(p[0], p[1])); const flat = st.flats || []; for (let q = 0; q < 80; q++) for (let i = 1; i < Y.length - 1; i++) Y[i] = (Y[i - 1] + 2 * Y[i] + Y[i + 1]) / 4; const mg = L.grade || .3; for (let i = 1; i < Y.length; i++) { const d = P[i], e = P[i - 1], l = Math.hypot(d[0] - e[0], d[1] - e[1]); Y[i] = clamp(Y[i], Y[i - 1] - mg * l, Y[i - 1] + mg * l); }
    this.water.forEach(w => { if (w.lake) for (let i = 0; i < Y.length; i++) Y[i] = Math.max(Y[i], w.y + .75); });
    P.forEach((p, i) => p[2] = Y[i]);
    // clear, level ground for camps, views and events
    this.spots = { start: 6, sun: 128, camp: P.length - 14 }; const clr = [[this.spots.start, 11, .9], [this.spots.sun, 15, 1], [this.spots.camp, 13, .85], ...flat.map(f => [this.at(f[0]), f[1], f[2]])];
    const D = new Float32Array(N * N).fill(99), DI = new Int32Array(N * N); for (let k = 0; k < P.length; k += 2) { const p = P[k], ci = Math.round((p[0] + W) / 2), cj = Math.round((p[1] + W) / 2); for (let j = Math.max(0, cj - 16); j <= Math.min(N - 1, cj + 16); j++) for (let i = Math.max(0, ci - 16); i <= Math.min(N - 1, ci + 16); i++) { const d = Math.hypot(i * 2 - W - p[0], j * 2 - W - p[1]); if (d < D[j * N + i]) { D[j * N + i] = d; DI[j * N + i] = k; } } }
    const dl = P.map((p, i) => Y[i] - hb(p[0], p[1])); for (let i = 0; i < N * N; i++) if (D[i] < 30) H[i] += dl[DI[i]] * sstep(L.type === 'cliff' ? 16 : 30, 1.5, D[i]);
    for (const [k, rad] of clr) { const p = P[k], ci = (p[0] + W) / 2, cj = (p[1] + W) / 2, R = rad / 2 + 4; for (let j = Math.floor(cj - R); j <= cj + R; j++) for (let i = Math.floor(ci - R); i <= ci + R; i++) { const d = Math.hypot(i - ci, j - cj) * 2; if (d < rad + 7) H[j * N + i] = lerp(H[j * N + i], p[2] + (H[j * N + i] - p[2]) * .12, sstep(rad + 7, rad * .5, d)); } }
    // the dawn seat looks east: the ground falls away there
    { const p = P[this.spots.sun]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * 2 - W - p[0], z = j * 2 - W - p[1]; if (x > 6 && Math.abs(z) < x * 1.1 + 24) { const lim = p[2] - 1.2 - Math.max(0, x - 14) * (L.type === 'lake' || L.type === 'flat' ? .004 : .15), k = sstep(6, 18, x) * sstep(x * 1.1 + 24, x * .8 + 10, Math.abs(z)) * sstep(900, 500, x); const y = j * N + i; if (H[y] > lim) H[y] = lerp(H[y], lim + (H[y] - lim) * .06, k); } } }
    // streams: roll downhill from above the path and cut a bed
    this.streams = []; for (const s of (st.streams || [])) {
      const k = this.at(s.at), p = P[k], T = this.tangent(k), run = []; const wd = s.w || 2.2; let x = p[0], z = p[1]; const go = (sg) => { let X = x, Z = z, dx = 0, dz = 0; const out = []; for (let i = 0; i < 130; i++) { const e = 5, gx = hb(X + e, Z) - hb(X - e, Z), gz = hb(X, Z + e) - hb(X, Z - e), l = Math.hypot(gx, gz) + 1e-5; let tx = gx / l * sg, tz = gz / l * sg; const away = 26 / (6 + i); tx += -T[1] * sg * away * (s.flip ? -1 : 1); tz += T[0] * sg * away * (s.flip ? -1 : 1); dx = dx * .72 + tx * .28; dz = dz * .72 + tz * .28; const m = Math.hypot(dx, dz) || 1; const wob = land.n.n(X / 14, Z / 14) * .5; X += (dx / m - dz / m * wob) * 2; Z += (dz / m + dx / m * wob) * 2; if (Math.abs(X) > W - 20 || Math.abs(Z) > W - 20) break; out.push([X, Z]); } return out; };
      const up = go(1).reverse(), dn = go(-1), all = [...up, [x, z], ...dn]; let y = hb(all[0][0], all[0][1]) + .2; const cross = up.length; const line = all.map(([X, Z], i) => { y = Math.min(y - .004, hb(X, Z) - .25); return [X, Z, y]; });
      const fix = p[2] - .32 - line[cross][2]; line.forEach((q, i) => { q[2] += fix * sstep(26, 0, Math.abs(i - cross)); }); for (let i = 1; i < line.length; i++) line[i][2] = Math.min(line[i][2], line[i - 1][2] - .003);
      line.forEach((q, i) => { const ci = (q[0] + W) / 2, cj = (q[1] + W) / 2, w0 = wd * (.8 + .3 * land.n.n(i / 6, 3)); for (let j = Math.max(0, Math.floor(cj - 5)); j <= Math.min(N - 1, cj + 5); j++) for (let m = Math.max(0, Math.floor(ci - 5)); m <= Math.min(N - 1, ci + 5); m++) { const d = Math.hypot(m - ci, j - cj) * 2, tgt = q[2] - .5 * (s.deep || 1) + Math.max(0, d - w0 * .5) * .5; const id = j * N + m; if (H[id] > tgt && d < 11) H[id] = lerp(H[id], tgt, sstep(11, w0 * .5, d)); } });
      this.streams.push({ line, w: wd, k: cross, s: this.S[k], ford: s.ford, dry: s.dry, flow: s.flow || 1 });
    }
    await tick(.68);
    const gx = this.Gx = new Float32Array(N * N), gz = this.Gz = new Float32Array(N * N); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const a = j * N + i; gx[a] = (H[a + 1] - H[a - 1]) / 4; gz[a] = (H[a + N] - H[a - N]) / 4; }
    // trail map: signed distance, cross-slope lift, stream distance, openness
    const M = this.TN = 2048, T = this.Tj = new Float32Array(M * M * 4); for (let i = 0; i < M * M; i++) { T[i * 4] = 24; T[i * 4 + 2] = 24; }
    const best = new Float32Array(M * M).fill(24); for (let k = 0; k < P.length; k++) { const p = P[k], t = this.tangent(k), ci = Math.round(p[0] + W - .5), cj = Math.round(p[1] + W - .5), R = 20; for (let j = Math.max(0, cj - R); j <= Math.min(M - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(M - 1, ci + R); i++) { const dx = i + .5 - W - p[0], dz = j + .5 - W - p[1], d2 = dx * dx + dz * dz, id = j * M + i; if (d2 < best[id] * best[id]) { best[id] = Math.sqrt(d2); const lat = dx * -t[1] + dz * t[0], al = dx * t[0] + dz * t[1]; const u = clamp(k + Math.round(al), 0, P.length - 1); T[id * 4] = Math.abs(al) < 1.2 ? lat : Math.sign(lat) * best[id]; T[id * 4 + 1] = best[id] < 6 ? p[2] - this.base(i + .5 - W, j + .5 - W) : 0; } } if (k % 500 === 0) await tick(.68 + k / P.length * .08); }
    for (const s of this.streams) for (const q of s.line) { const ci = Math.round(q[0] + W), cj = Math.round(q[1] + W); for (let j = Math.max(0, cj - 10); j <= Math.min(M - 1, cj + 10); j++) for (let i = Math.max(0, ci - 10); i <= Math.min(M - 1, ci + 10); i++) { const d = Math.max(0, Math.hypot(i + .5 - W - q[0], j + .5 - W - q[1]) - s.w * .5), id = (j * M + i) * 4 + 2; if (d < T[id]) T[id] = d; } }
    // no trail bench where a stream crosses: you step down to the stones
    for (const s of this.streams) { const q = s.line[s.k]; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const a = Math.round(q[0] + W) + i, b = Math.round(q[1] + W) + j, id = (b * M + a) * 4; T[id + 1] *= sstep(s.w * .5 + .3, s.w * .5 + 2.6, T[id + 2]); } }
    const of = st.open, sp = P[this.spots.sun]; for (let j = 0; j < M; j += 1) { const z = j + .5 - W; if (j % 300 === 0) await tick(.78 + j / M * .12); for (let i = 0; i < M; i++) { const x = i + .5 - W, id = (j * M + i) * 4; if (i & 1 && j & 1 && i > 1 && j > 1) { T[id + 3] = T[id - 1]; continue; } const hi = this.H[(j >> 1) * N + (i >> 1)], nn = land.n.n(x / 70, z / 70) * .6 + land.n.n(x / 23, z / 23) * .3; let o = of ? of(x, z, hi, nn, land, T[id]) : 0; const dx = x - sp[0], dz = z - sp[1]; if (dx > -8 && Math.abs(dz) < Math.max(12, dx * .85) && dx < 260) o = Math.max(o, sstep(260, 170, dx) * sstep(-8, 0, dx) * sstep(Math.max(12, dx * .85), Math.max(8, dx * .7), Math.abs(dz))); for (const [k, rad, a] of clr) { const p = P[k], d = Math.hypot(x - p[0], z - p[1]); if (d < rad + 5) o = Math.max(o, a * sstep(rad + 5, rad * .6, d)); } for (const w of this.water) if (hi < w.y + .3 && Math.hypot(x - w.x, z - w.z) < w.r * 1.6) o = Math.max(o, sstep(w.y + .3, w.y - .1, hi)); T[id + 3] = clamp(o); } }
    this.upload(M); await tick(.93); this.mesh(st); this.farMesh(st, land); this.waters(st); await tick(1);
  }
  at(f) { return clamp(Math.round(f * (this.path.length - 1)), 0, this.path.length - 1); }
  tangent(k) { const P = this.path, a = P[Math.max(0, k - 2)], b = P[Math.min(P.length - 1, k + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  nearest(x, z, guess = -1) { const P = this.path; let b = 1e9, k = 0; const lo = guess < 0 ? 0 : Math.max(0, guess - 40), hi = guess < 0 ? P.length : Math.min(P.length, guess + 40); for (let i = lo; i < hi; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < b) { b = d; k = i; } } return [k, Math.sqrt(b)]; }
  upload(M) {
    const a = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) { a[i * 4] = this.H[i]; a[i * 4 + 1] = this.Gx[i]; a[i * 4 + 2] = this.Gz[i]; } if (this.hT) this.hT.dispose(); const t = this.hT = new THREE.DataTexture(a, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; U.uH.value = t;
    const h = new Uint16Array(M * M * 4), T = this.Tj, F = THREE.DataUtils.toHalfFloat; for (let i = 0; i < h.length; i++) h[i] = F(T[i]); if (this.tT) this.tT.dispose(); const q = this.tT = new THREE.DataTexture(h, M, M, THREE.RGBAFormat, THREE.HalfFloatType); q.minFilter = q.magFilter = THREE.LinearFilter; q.needsUpdate = true; U.uT.value = q; U.uWorld.value = W;
  }
  sunShadow(dir) { // which slopes the low sun has reached
    if (!this.visM) this.visM = this.f.mat('uniform highp sampler2D uH;uniform vec3 uS;float h(vec2 p){vec2 q=clamp((p+1024.)/2.,vec2(0.),vec2(1022.9));ivec2 i=ivec2(q);vec2 f=q-vec2(i);return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y);}void main(){vec2 p=(vUv-.5)*2048.;float m=-9999.;vec2 d=normalize(uS.xz+1e-5);float s=uS.y/max(length(uS.xz),1e-3);float t=8.;for(int i=0;i<56;i++){vec2 q=p+d*t;if(abs(q.x)>1020.||abs(q.y)>1020.)break;m=max(m,h(q)-t*s);t*=1.095;t+=3.;}O=vec4(m,0.,0.,1.);}', { uH: U.uH, uS: { value: new THREE.Vector3() } });
    this.visM.uniforms.uS.value.set(...dir); this.f.draw(this.visM, this.visRT);
  }
  mkGrid() { // nested rings, finest under your boots
    const n = this.q.grid, p = [], idx = [], lv = 9; for (let L = 0; L < lv; L++) { const c = this.q.cell * 2 ** L, h = n / 2, b = p.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push((i - h) * c, L, (j - h) * c); const q = n / 4; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (L && i >= q + 1 && i < n - q - 1 && j >= q + 1 && j < n - q - 1) continue; const a = b + j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(idx); g.userData.keep = true; return g;
  }
  mesh(st) {
    const G = st.ground, u = this.gu = { uAlb: { value: this.tex.ground.alb.texture }, uNor: { value: this.tex.ground.nor.texture }, uMixA: { value: new THREE.Vector4(G.needle, G.moss, G.rocky, G.mud) }, uMixB: { value: new THREE.Vector4(G.tread ?? 2, G.talus || 0, G.puddle || 0, G.wear ?? 1) }, uTurf: { value: new THREE.Vector3(...(G.turfTint || [1, 1, 1])) }, uCell: { value: this.q.cell }, uGN: { value: this.q.grid } };
    if (this.gm) { this.group.remove(this.gm); this.gm.material.dispose(); }
    const m = std({ roughness: .9 }, {
      key: 'terrain', uniforms: u, vcommon: true, canopy: true, under: '.5', vhead: 'uniform float uCell,uGN;varying vec4 vT;varying vec2 vG;',
      vnormal: `float lv=position.y,cl=uCell*exp2(lv);vec2 sn=floor(uCam.xz/(cl*2.))*cl*2.;vec2 wp=position.xz+sn;vT=tmap(wp);float gh=hGround(wp,vT);vec2 g0;hBase(wp,g0);vG=g0;vec3 objectNormal=normalize(vec3(-g0.x,1.,-g0.y));`,
      vertex: `vec2 rr=abs(wp-uCam.xz);float mm=max(rr.x,rr.y),fine=uCell*exp2(lv-1.)*uGN*.5;if(lv>.5&&mm<fine)gh-=cl*.3*smoothstep(fine,fine-cl*2.,mm);vec3 transformed=vec3(wp.x,gh,wp.y);if(max(abs(wp.x),abs(wp.y))>1022.)transformed.y=gh-600.;`,
      ffull: true, fhead: `varying vec4 vT;varying vec2 vG;uniform highp sampler2DArray uAlb,uNor;uniform vec4 uMixA,uMixB;uniform vec3 uTurf;
 struct Lay{vec3 c;float h;vec2 n;float r;float ao;};
 Lay smp(vec2 p,float i){vec4 a=texture(uAlb,vec3(p,i)),b=texture(uNor,vec3(p,i));return Lay(a.rgb*a.rgb,a.a,b.xy*2.-1.,b.z,b.w);}
 Lay smp2(vec2 p,float i){Lay a=smp(p,i),b=smp(mat2(.8,.6,-.6,.8)*p*.37+.31,i);float k=.35+.3*n2(p*.05);a.c=mix(a.c,b.c,k);a.h=mix(a.h,b.h,k);a.n=mix(a.n,(b.n*mat2(.8,.6,-.6,.8)),k*.8);a.r=mix(a.r,b.r,k);a.ao=mix(a.ao,b.ao,k);return a;}
 void bl(inout Lay a,Lay b,float w){float d=clamp((w*1.35-.175)*2.2+(b.h-a.h)*1.1-.6+w*.2,0.,1.)*step(.004,w);d=max(d,smoothstep(.9,1.,w));a.c=mix(a.c,b.c,d);a.h=mix(a.h,b.h,d);a.n=mix(a.n,b.n,d);a.r=mix(a.r,b.r,d);a.ao=mix(a.ao,b.ao,d);}
 vec2 ripple(vec2 p){vec2 r=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?5.:8.)+float(k)*7.3,i=floor(q);vec2 o=fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5);float t=fract(uTime*1.4+o.x*7.);vec2 d=fract(q)-.3-.4*o;float l=length(d);r+=d/max(l,.01)*sin((l-t*.5)*50.)*smoothstep(.1,0.,abs(l-t*.5))*(1.-t);}return r;}`,
      map: `vec4 tt=tmap(vW.xz);float ad=abs(tt.r),D=length(vW-uCam);vec2 p2=vW.xz*.5;float na=n2(vW.xz*.031),nb=n2(vW.xz*.12+3.),nc=n2(vW.xz*.41);
 vec3 gN=normalize(vec3(-vG.x,1.,-vG.y));float sl=1.-gN.y;float op=tt.a;
 Lay g=smp2(p2,0.);if(uMixA.x>.01)bl(g,smp2(p2*1.1,1.),smoothstep(1.-uMixA.x-.2,1.-uMixA.x+.25,na*.6+nb*.4));
 {Lay q=smp2(p2*1.05,4.);q.c*=uTurf*(.75+.5*na);bl(g,q,smoothstep(.3,.72,op+(nb-.5)*.45));}
 if(uMixA.y>.01)bl(g,smp(p2*1.3,5.),smoothstep(1.02-uMixA.y,1.3-uMixA.y,nb*.65+na*.45+(1.-op)*.1));
 if(uMixB.y>.01)bl(g,smp2(p2*.7,7.),smoothstep(1.05-uMixB.y,1.25-uMixB.y,na*.7+nc*.3+smoothstep(0.,.25,sl)*.25));
 float rk=max(smoothstep(.2,.34,sl+(nb-.5)*.16),smoothstep(1.06-uMixA.z,1.22-uMixA.z,na*.55+nb*.45+op*.12));
 if(rk>.004){Lay r;if(sl>.22){vec3 aw=pow(abs(gN),vec3(3.));aw/=aw.x+aw.y+aw.z;Lay a=smp(vW.zy*.22,3.),b=smp(vW.xy*.22,3.),c=smp(vW.xz*.22,3.);r=Lay(a.c*aw.x+b.c*aw.z+c.c*aw.y,a.h*aw.x+b.h*aw.z+c.h*aw.y,(a.n*aw.x+b.n*aw.z+c.n*aw.y)*1.3,.85,a.ao*aw.x+b.ao*aw.z+c.ao*aw.y);float strata=n2(vec2(vW.y*.21,na*.6));r.c*=.55+.5*strata;}else r=smp2(p2*.44,3.);bl(g,r,rk);}
 float st0=1.-smoothstep(0.,1.6,tt.b);if(st0>.01)bl(g,smp(p2*.9,7.),st0*.95);
 float ew=ad+(nb-.5)*.55+(nc-.5)*.35;float tw=(1.-smoothstep(.34,.95,ew))*uMixB.w;if(tw>.004){Lay t=smp2(p2*1.15,uMixB.x);if(uMixA.w>.01)bl(t,smp2(p2,6.),smoothstep(1.05-uMixA.w,1.2-uMixA.w,na*.6+nc*.4));t.c*=.86;bl(g,t,tw*.93);}
 float pud=0.;if(uMixB.z>0.&&D<70.){float lo=smoothstep(.66,.8,n2(vW.xz*.052+9.)+.1*(1.-g.h))*smoothstep(.09,.02,sl)*max(1.-smoothstep(.2,1.,ad),.35*(1.-op));pud=smoothstep(1.-uMixB.z,1.12-uMixB.z,lo+.02);}
 vec3 gc=g.c*(.72+.55*na);gc*=mix(1.,.8+.4*nb,smoothstep(20.,200.,D));
 if(D>220.&&op<.6){float cr=n2(vW.xz*.05),c2=n2(vW.xz*.019);vec3 cc=mix(uCanA,uCanB,c2)*(.45+cr*1.1);gc=mix(gc,cc,smoothstep(220.,520.,D)*smoothstep(.6,.3,op)*.8);}
 diffuseColor.rgb=gc;if(pud>0.)diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.035,.028,.02),pud*.85);`,
      normal: `{vec3 bn=normalize(vec3(-vG.x,1.,-vG.y));vec2 dn=g.n*(1.-pud)*1.1;float fd=smoothstep(140.,20.,D);vec3 w=normalize(bn+vec3(-dn.x,0.,-dn.y)*mix(.3,1.,fd));w=normalize(w+vec3((n2(vW.xz*.3+.01)-n2(vW.xz*.3))*0.,0.,0.));if(pud>.3)w=normalize(mix(w,vec3(0.,1.,0.),pud));if(uRain>0.&&pud>.2&&D<18.){vec2 rp=ripple(vW.xz)*uRain;w=normalize(w+vec3(rp.x,0.,rp.y)*.35*pud);}normal=normalize((viewMatrix*vec4(w,0.)).xyz);roughnessFactor=mix(g.r,.04,pud);}`,
      surface: 'occ=mix(g.ao,1.,pud);', porous: '(1.-pud)', shine: '(.8*(1.-pud*.0))', snowMask: 'c*=1.-pud;c=mix(c,c*(.35+.65*smoothstep(.2,.8,ad+nc*.6)),uMixB.w);c=mix(c,1.,smoothstep(.75,1.,uSnow)*smoothstep(.3,.55,up));',
    });
    this.gm = new THREE.Mesh(this.grid, m); this.gm.frustumCulled = false; this.gm.receiveShadow = true; this.gm.renderOrder = 10; this.group.add(this.gm);
  }
  farMesh(st, land) {
    if (this.fm) { this.group.remove(this.fm); this.fm.geometry.dispose(); this.fm.material.dispose(); }
    const A = this.q.farA, R = this.q.farR, p = [], idx = [], r0 = 990, r1 = 46000; for (let j = 0; j <= R; j++) { const r = r0 * Math.pow(r1 / r0, j / R); for (let i = 0; i <= A; i++) { const a = i / A * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; let y = land.full(x, z); if (Math.max(Math.abs(x), Math.abs(z)) < 1015) y -= 40; y -= r * r / 12742000; p.push(x, y, z); } } for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    const F = st.farLook || {}; const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uSL: { value: F.snowLine ?? 99999 }, uTL: { value: F.treeLine ?? 99999 }, uCity: { value: F.city || 0 }, uNight: { value: 0 }, uLakeY: { value: F.lakeY ?? -99999 } }, vertexShader: 'out vec3 vW,vN;void main(){vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: 'precision highp float;precision highp int;in vec3 vW,vN;out vec4 O;uniform float uSL,uTL,uNight,uLakeY;\n' + COMMON + `void main(){float D=length(vW-uCam);vec3 n=normalize(vN);float a=textureLod(uN2,vW.xz*.0007,0.).a,b=textureLod(uN2,vW.xz*.0041,0.).r,e1=textureLod(uN2,vW.xz*.019,clamp(log2(D/900.),0.,8.)).r,e2=textureLod(uN2,(vW.xz+8.)*.019,clamp(log2(D/900.),0.,8.)).r,cr=textureLod(uN2,vW.xz*.061,clamp(log2(D/300.),0.,8.)).b;
 float bk=smoothstep(9000.,900.,D);n=normalize(n+vec3((e1-e2)*2.6*bk+(b-.5)*.5,0.,(e1-.5)*1.1*bk));vec3 c=mix(uCanA,uCanB,clamp(a*.7+b*.5-.1,0.,1.))*(.74+.3*mix(.5,1.-cr,bk*.6)+.25*(e1-.5)*bk);
 float rk=max(smoothstep(.42,.62,1.-n.y),smoothstep(uTL-60.,uTL+60.,vW.y+(b-.5)*180.));c=mix(c,vec3(.24,.235,.22)*(.6+.8*b),rk*.85);c=mix(c,vec3(.8,.84,.9),smoothstep(uSL-90.,uSL+90.,vW.y+(b-.5)*160.)*smoothstep(.35,.7,n.y)*.9);c=mix(c,vec3(.8,.84,.9),uSnow*.5*n.y);
 float sv=1.;if(uCloudSh>0.){float q=n2(vW.xz*.00023+uTime*uWind.xy*.00035);sv=mix(1.,smoothstep(.62,.42,q)*.85+.15,uCloudSh);}
 vec3 l=uSunCol*.3183*max(dot(n,uSunDir)*.9+.1*step(0.,uSunDir.y),0.)*sv+skyAmb(n)*(.62+.3*b);O=vec4(air(c*l,vW),1.);}` });
    this.fm = new THREE.Mesh(g, m); this.fm.frustumCulled = false; this.fm.renderOrder = 40; this.group.add(this.fm);
  }
  waters(st) {
    if (this.wg) { this.group.remove(this.wg); this.wg.traverse(o => { o.geometry && o.geometry.dispose(); }); } const wg = this.wg = new THREE.Group(); this.group.add(wg);
    const mk = (flow) => std({ color: 0xffffff, roughness: .06, transparent: true, side: THREE.DoubleSide }, { key: 'water' + flow, noWeather: true, vhead: 'attribute float dep;varying float vDp;varying vec2 vU;', vertex: 'vec3 transformed=position;vDp=dep;vU=uv;', fhead: `varying float vDp;varying vec2 vU;uniform float uFlow,uChop;uniform vec3 uTintW;
 float wv(vec2 p){return n2(p)*.6+n2(p*2.7+.4)*.3+n2(p*6.1+.2)*.1;}`, uniforms: { uFlow: { value: 1 }, uChop: { value: flow ? 1 : (st.chop ?? .3) }, uTintW: { value: new THREE.Vector3(...(st.waterTint || [.05, .055, .035])) } },
      map: flow ? `float t=uTime*.55;vec2 f=vec2(vU.x*.6,vU.y*.28);vec2 a=f-vec2(0.,t*.28),b=f*vec2(1.6,1.3)-vec2(.13,t*.4);float h=wv(a)+wv(b)*.6;float hx=wv(a+vec2(.02,0.))+wv(b+vec2(.02,0.))*.6,hy=wv(a+vec2(0.,.02))+wv(b+vec2(0.,.02))*.6;vec2 wn=vec2(hx-h,hy-h)*4.2;float foam=smoothstep(.98,1.22,h+smoothstep(.16,.02,vDp)*.22+uFlow*.12-.12);diffuseColor=vec4(mix(uTintW,vec3(.75,.78,.78),foam),mix(clamp(vDp*2.2,.0,.86),.9,foam)*smoothstep(0.,.05,vDp));`
        : `vec2 f=vW.xz;float t=uTime;vec2 w1=f*.021+uWind.xy*t*.012,w2=f*.063-uWind.yx*t*.02,w3=f*.19+t*.03;float e=.004;float amp=uChop*(.4+.6*n2(f*.003+t*.004))+uRain*.12;vec2 wn=vec2(n2(w1+vec2(e,0.))-n2(w1),n2(w1+vec2(0.,e))-n2(w1))*3.+vec2(n2(w2+vec2(e,0.))-n2(w2),n2(w2+vec2(0.,e))-n2(w2))*2.+vec2(n2(w3+vec2(e,0.))-n2(w3),n2(w3+vec2(0.,e))-n2(w3))*.9;wn*=amp*3.;float foam=0.;float D=length(vW-uCam);diffuseColor=vec4(uTintW,clamp(vDp*1.7+.15,0.,.97)*smoothstep(-.02,.12,vDp));`,
      normal: `{vec3 w=normalize(vec3(-wn.x,1.,-wn.y));normal=normalize((viewMatrix*vec4(w,0.)).xyz);roughnessFactor=mix(${flow ? '.1' : '.05'},.7,foam);}`, spec: '1.6', under: '.8', last: `{float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);gl_FragColor.a=mix(gl_FragColor.a,1.,fr*.9);}` });
    for (const s of this.streams) { if (s.dry) continue; const L = s.line, p = [], dp = [], uv = [], idx = [], nx = 8; let v = 0; for (let i = 0; i < L.length; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; if (i) v += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); for (let k = 0; k <= nx; k++) { const o = (k / nx - .5) * (s.w + 3.2), x = L[i][0] - tz * o, z = L[i][1] + tx * o, y = L[i][2]; p.push(x, y, z); dp.push(y - this.height(x, z)); uv.push(o, v); } } for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < nx; k++) { const a = i * (nx + 1) + k, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('dep', new THREE.Float32BufferAttribute(dp, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); const m = new THREE.Mesh(g, this.ws || (this.ws = mk(1))); m.renderOrder = 60; m.receiveShadow = true; wg.add(m); }
    for (const w of this.water) { const R = w.lake ? 900 : w.r * 2, n = w.lake ? 220 : 90, p = [], dp = [], uv = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = clamp(w.x + (i / n - .5) * 2 * R, -1020, 1020), z = clamp(w.z + (j / n - .5) * 2 * R, -1020, 1020); p.push(x, w.y, z); dp.push(w.y - this.height(x, z)); uv.push(0, 0); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if (Math.max(dp[a], dp[a + 1], dp[b], dp[b + 1]) < -.1) continue; idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('dep', new THREE.Float32BufferAttribute(dp, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); const mt = mk(0); const m = new THREE.Mesh(g, mt); m.renderOrder = 59; m.receiveShadow = true; wg.add(m); }
  }
  waterAt(x, z) { let y = -1e9; for (const w of this.water) if (Math.hypot(x - w.x, z - w.z) < (w.lake ? 900 : w.r * 2)) y = Math.max(y, w.y); for (const s of this.streams) { if (s.dry) continue; for (let i = 0; i < s.line.length; i++) { const q = s.line[i]; if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (s.w * .5 + 1) ** 2) { y = Math.max(y, q[2]); break; } } } return y; }
}
