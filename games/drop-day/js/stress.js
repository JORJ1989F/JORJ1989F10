// Structural load solver. Every building piece is a node, every contact between
// pieces is a small elastic beam. We solve K·u = f (six unknowns per piece) with a
// preconditioned conjugate gradient, then compare the stress in each joint with its strength.
// The same file runs as a Web Worker so the game never waits for the maths.
export class Fem {
  constructor(d) {
    const n = this.n = d.mass.length, m = this.m = d.a.length;
    Object.assign(this, d); // mass, com, a, b, c, ax (n,l,s = 9 per bond), dim (L,t), E, ft, fc, fs
    this.alive = new Uint8Array(m).fill(1); this.act = new Uint8Array(n).fill(1);
    this.u = new Float64Array(6 * n); this.f = new Float64Array(6 * n); this.ext = new Float64Array(3 * n);
    this.r = new Float64Array(6 * n); this.z = new Float64Array(6 * n); this.p = new Float64Array(6 * n); this.q = new Float64Array(6 * n);
    this.inv = new Float64Array(36 * n); this.k = new Float64Array(6 * m); this.ra = new Float64Array(6 * m); this.str = new Float64Array(m).fill(1);
    this.quake = [0, 0]; this.util = new Float32Array(n); this.bu = new Float32Array(m);
    this.adj = Array.from({ length: n }, () => []);
    for (let i = 0; i < m; i++) {
      const A = this.a[i], B = this.b[i]; this.adj[A].push(i); if (B >= 0) this.adj[B].push(i);
      const L = this.dim[2 * i], t = this.dim[2 * i + 1], ar = L * t, E = this.E[i], G = E * 0.4;
      const ca = this.com, c = this.c; let dist = 0;
      for (let k = 0; k < 3; k++) { this.ra[6 * i + k] = c[3 * i + k] - ca[3 * A + k]; this.ra[6 * i + 3 + k] = B >= 0 ? c[3 * i + k] - ca[3 * B + k] : 0; }
      dist = Math.hypot(this.ra[6 * i], this.ra[6 * i + 1], this.ra[6 * i + 2]) + Math.hypot(this.ra[6 * i + 3], this.ra[6 * i + 4], this.ra[6 * i + 5]); dist = Math.max(0.3, dist);
      this.k.set([E * ar / dist, G * ar / dist, G * ar / dist, G * L * t * (L * L + t * t) / 12 / dist, E * L * t * t * t / 12 / dist, E * t * L * L * L / 12 / dist], 6 * i);
    }
    this.connect(); this.precond(); this.load(); this.restart();
  }
  connect() { // which pieces still reach the ground
    const s = new Uint8Array(this.n), st = [];
    for (let i = 0; i < this.m; i++) if (this.alive[i] && this.b[i] < 0 && !s[this.a[i]]) { s[this.a[i]] = 1; st.push(this.a[i]); }
    while (st.length) { const x = st.pop(); for (const e of this.adj[x]) if (this.alive[e]) { const y = this.a[e] === x ? this.b[e] : this.a[e]; if (y >= 0 && !s[y]) { s[y] = 1; st.push(y); } } }
    for (let i = 0; i < this.n; i++) if (!s[i] && this.act[i]) { this.act[i] = 0; this.u.fill(0, 6 * i, 6 * i + 6); this.util[i] = 0; }
  }
  blockOf(i, side) { // 6x6 stiffness of one end of a bond
    const ax = this.ax, k = this.k, r = this.ra, o = 6 * i + side * 3, M = new Float64Array(36);
    for (let d = 0; d < 3; d++) {
      const x = ax[9 * i + 3 * d], y = ax[9 * i + 3 * d + 1], z = ax[9 * i + 3 * d + 2], rx = r[o], ry = r[o + 1], rz = r[o + 2];
      const j = [x, y, z, ry * z - rz * y, rz * x - rx * z, rx * y - ry * x], kk = k[6 * i + d], kr = k[6 * i + 3 + d], w = [x, y, z];
      for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) M[6 * a + b] += kk * j[a] * j[b];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) M[6 * (a + 3) + b + 3] += kr * w[a] * w[b];
    }
    return M;
  }
  precond(list) {
    const A = new Float64Array(72);
    const one = (i) => {
      A.fill(0); let any = false;
      for (const e of this.adj[i]) if (this.alive[e]) { any = true; const M = this.blockOf(e, this.a[e] === i ? 0 : 1); for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) A[12 * a + b] += M[6 * a + b]; }
      if (!any) { this.inv.fill(0, 36 * i, 36 * i + 36); return; }
      for (let a = 0; a < 6; a++) { A[12 * a + a] *= 1.0000001; A[12 * a + a] += 1; A[12 * a + 6 + a] = 1; }
      for (let c = 0; c < 6; c++) { const p = 1 / A[13 * c]; for (let k = c; k < 12; k++) A[12 * c + k] *= p; for (let q = 0; q < 6; q++) if (q !== c) { const g = A[12 * q + c]; if (g) for (let k = c; k < 12; k++) A[12 * q + k] -= g * A[12 * c + k]; } }
      for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) this.inv[36 * i + 6 * a + b] = A[12 * a + 6 + b];
    };
    if (list) list.forEach(one); else for (let i = 0; i < this.n; i++) one(i);
  }
  load() { const g = 9.81; for (let i = 0; i < this.n; i++) { const o = 6 * i, m = this.act[i] ? this.mass[i] : 0, a = this.act[i]; this.f[o] = m * this.quake[0] + a * this.ext[3 * i]; this.f[o + 1] = -m * g + a * this.ext[3 * i + 1]; this.f[o + 2] = m * this.quake[1] + a * this.ext[3 * i + 2]; } }
  mul(u, out) {
    out.fill(0); const { a, b, ax, k, ra, alive, act } = this;
    for (let i = 0; i < this.m; i++) {
      if (!alive[i]) continue; const A = 6 * a[i], bi = b[i]; if (!act[a[i]]) continue;
      const o = 6 * i, q = 9 * i, r0 = ra[o], r1 = ra[o + 1], r2 = ra[o + 2], s0 = ra[o + 3], s1 = ra[o + 4], s2 = ra[o + 5];
      const wx = u[A + 3], wy = u[A + 4], wz = u[A + 5];
      let dx = -(u[A] + wy * r2 - wz * r1), dy = -(u[A + 1] + wz * r0 - wx * r2), dz = -(u[A + 2] + wx * r1 - wy * r0), tx = -wx, ty = -wy, tz = -wz; let B = -1;
      if (bi >= 0) { B = 6 * bi; const vx = u[B + 3], vy = u[B + 4], vz = u[B + 5]; dx += u[B] + vy * s2 - vz * s1; dy += u[B + 1] + vz * s0 - vx * s2; dz += u[B + 2] + vx * s1 - vy * s0; tx += vx; ty += vy; tz += vz; }
      const n0 = ax[q], n1 = ax[q + 1], n2 = ax[q + 2], l0 = ax[q + 3], l1 = ax[q + 4], l2 = ax[q + 5], t0 = ax[q + 6], t1 = ax[q + 7], t2 = ax[q + 8];
      const fn = k[o] * (dx * n0 + dy * n1 + dz * n2), fl = k[o + 1] * (dx * l0 + dy * l1 + dz * l2), ft = k[o + 2] * (dx * t0 + dy * t1 + dz * t2);
      const mn = k[o + 3] * (tx * n0 + ty * n1 + tz * n2), ml = k[o + 4] * (tx * l0 + ty * l1 + tz * l2), mt = k[o + 5] * (tx * t0 + ty * t1 + tz * t2);
      const fx = fn * n0 + fl * l0 + ft * t0, fy = fn * n1 + fl * l1 + ft * t1, fz = fn * n2 + fl * l2 + ft * t2, mx = mn * n0 + ml * l0 + mt * t0, my = mn * n1 + ml * l1 + mt * t1, mz = mn * n2 + ml * l2 + mt * t2;
      out[A] -= fx; out[A + 1] -= fy; out[A + 2] -= fz; out[A + 3] -= mx + r1 * fz - r2 * fy; out[A + 4] -= my + r2 * fx - r0 * fz; out[A + 5] -= mz + r0 * fy - r1 * fx;
      if (B >= 0) { out[B] += fx; out[B + 1] += fy; out[B + 2] += fz; out[B + 3] += mx + s1 * fz - s2 * fy; out[B + 4] += my + s2 * fx - s0 * fz; out[B + 5] += mz + s0 * fy - s1 * fx; }
    }
  }
  prec() { const { r, z, inv } = this; for (let i = 0; i < this.n; i++) { const o = 6 * i, q = 36 * i; for (let a = 0; a < 6; a++) { const j = q + 6 * a; z[o + a] = inv[j] * r[o] + inv[j + 1] * r[o + 1] + inv[j + 2] * r[o + 2] + inv[j + 3] * r[o + 3] + inv[j + 4] * r[o + 4] + inv[j + 5] * r[o + 5]; } } }
  restart() { const N = 6 * this.n; this.mul(this.u, this.q); let rz = 0, fz = 0; for (let i = 0; i < N; i++) { this.r[i] = this.f[i] - this.q[i]; fz += this.f[i] * this.f[i]; } this.prec(); for (let i = 0; i < N; i++) { this.p[i] = this.z[i]; rz += this.r[i] * this.z[i]; } this.rz = rz; this.ff = Math.sqrt(fz) || 1; this.res = 1; this.it = 0; }
  iterate(k) {
    const N = 6 * this.n, { u, r, z, p, q } = this;
    for (let it = 0; it < k; it++) {
      if (!(this.rz > 1e-12)) { this.res = 0; return true; }
      this.mul(p, q); let pq = 0; for (let i = 0; i < N; i++) pq += p[i] * q[i]; if (!(pq > 0)) { this.res = 0; return true; }
      const al = this.rz / pq; let rr = 0; for (let i = 0; i < N; i++) { u[i] += al * p[i]; r[i] -= al * q[i]; rr += r[i] * r[i]; }
      this.prec(); let rz = 0; for (let i = 0; i < N; i++) rz += r[i] * z[i]; const be = rz / this.rz; this.rz = rz; for (let i = 0; i < N; i++) p[i] = z[i] + be * p[i];
      this.it++; this.res = Math.sqrt(rr) / this.ff; if (this.res < this.tol) return true;
    }
    return false;
  }
  stress() {
    const { a, b, ax, k, ra, u, alive, act, util, bu } = this; util.fill(0); let mx = 0;
    for (let i = 0; i < this.m; i++) {
      if (!alive[i] || !act[a[i]]) { bu[i] = 0; continue; }
      const A = 6 * a[i], o = 6 * i, B = b[i] < 0 ? -1 : 6 * b[i], d = [0, 0, 0], t = [0, 0, 0];
      const add = (X, s, e) => { const w = [u[X + 3], u[X + 4], u[X + 5]], r = [ra[e], ra[e + 1], ra[e + 2]]; d[0] += s * (u[X] + w[1] * r[2] - w[2] * r[1]); d[1] += s * (u[X + 1] + w[2] * r[0] - w[0] * r[2]); d[2] += s * (u[X + 2] + w[0] * r[1] - w[1] * r[0]); for (let j = 0; j < 3; j++) t[j] += s * w[j]; };
      add(A, -1, o); if (B >= 0) add(B, 1, o + 3);
      const q = 9 * i, dt = (v, s) => v[0] * ax[q + s] + v[1] * ax[q + s + 1] + v[2] * ax[q + s + 2];
      // Bond normals point from a to b: separation is tension. The ground bond uses the downward normal.
      const N = k[o] * dt(d, 0), S1 = k[o + 1] * dt(d, 3), S2 = k[o + 2] * dt(d, 6), Mn = k[o + 3] * dt(t, 0), Ml = k[o + 4] * dt(t, 3), Mt = k[o + 5] * dt(t, 6);
      const L = this.dim[2 * i], th = this.dim[2 * i + 1], ar = L * th, sN = N / ar, sB = Math.abs(Ml) / (L * th * th / 6) + Math.abs(Mt) / (th * L * L / 6), tau = Math.hypot(S1, S2) / ar + Math.abs(Mn) / (L * th * Math.max(L, th) * 0.3), s = this.str[i];
      const e = Math.max((Math.max(sN, 0) + sB * 0.7 + Math.min(0, sN) * 0.7) / (this.ft[i] * s), (Math.max(-sN, 0) + sB * 0.5) / (this.fc[i] * s), tau / (this.fs[i] * s));
      bu[i] = e; if (e > mx) mx = e; if (e > util[a[i]]) util[a[i]] = e; if (B >= 0 && e > util[b[i]]) util[b[i]] = e;
    }
    return mx;
  }
  calibrate(target = 0.55) { // engineers size members for their load: nothing in an intact building works above ~55 %
    this.tol = 2e-4; const lim = 2600; while (this.it < lim) if (this.iterate(50)) break;
    this.stress(); const q = Array.from(this.bu).sort((x, y) => x - y)[Math.floor(this.m * 0.95)] || 0, lo = Math.min(0.3, Math.max(0.015, q / (target * 0.7))); for (let i = 0; i < this.m; i++) this.str[i] = Math.max(lo, this.bu[i] / target); this.stress(); this.tol = 2.5e-3;
  }
  cut(list) { const t = new Set(); for (const i of list) if (this.alive[i]) { this.alive[i] = 0; t.add(this.a[i]); if (this.b[i] >= 0) t.add(this.b[i]); } if (!t.size) return; this.connect(); this.precond([...t]); this.load(); this.restart(); this.dirty = true; }
  hotNow() { let mx = 0; for (let i = 0; i < this.m; i++) if (this.bu[i] > mx) mx = this.bu[i]; return mx > 2.4; }
  failing() { let mx = 0; for (let i = 0; i < this.m; i++) if (this.bu[i] > mx) mx = this.bu[i]; if (mx <= 1) return []; const lim = Math.max(1, Math.min(mx * 0.45, 3)), o = []; for (let i = 0; i < this.m; i++) if (this.alive[i] && this.bu[i] >= lim) o.push(i); o.sort((x, y) => this.bu[y] - this.bu[x]); return o.slice(0, 160); }
}

/* ---------- message handling, in a worker or (as a fallback) on the page ---------- */
export function serve(post) {
  let S = {}, gen = 0; const ch = new MessageChannel(); let queued = false;
  const kick = () => { if (!queued) { queued = true; ch.port2.postMessage(0); } };
  ch.port1.onmessage = () => {
    queued = false; let more = false; const t0 = performance.now();
    for (const g in S) {
      const s = S[g]; if (!s.dirty || s.hold) continue;
      let done = false; while (!done && performance.now() - t0 < 14) { done = s.iterate(8); if (!done && s.res < 0.02 && s.it >= (s.peek || 96)) { s.peek = s.it + 64; if (s.stress() > 2.4) break; } }
      if (done || s.it > 420 || (s.it >= 96 && s.res < 0.02 && s.hotNow())) { s.peek = 96; s.stress(); const fail = s.failing(); if (fail.length) { s.cut(fail); s.hold = true; } else if (done) s.dirty = false; else { s.it = 0; } post({ t: 'res', gen, g, util: s.util.slice(), fail }); }
      if (s.dirty && !s.hold) more = true;
    }
    if (more) kick();
  };
  return (d) => {
    if (d.t === 'reset') { S = {}; gen = d.gen; return; }
    if (d.gen !== gen) return;
    const s = S[d.g];
    if (d.t === 'init') { const f = new Fem(d.data); f.calibrate(d.target); S[d.g] = f; post({ t: 'ready', gen, g: d.g, util: f.util.slice(), it: f.it, res: f.res }); } else if (!s) return;
    else if (d.t === 'cut') { s.cut(d.list); kick(); } else if (d.t === 'go') { s.hold = false; kick(); } else if (d.t === 'load') { for (let i = 0; i < d.idx.length; i++) for (let k = 0; k < 3; k++) s.ext[3 * d.idx[i] + k] = d.f[3 * i + k]; s.load(); s.restart(); s.dirty = true; kick(); } else if (d.t === 'quake') { s.quake = d.a; s.load(); s.restart(); s.dirty = true; kick(); }
  };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { const f = serve((m) => self.postMessage(m)); self.onmessage = (e) => f(e.data); self.postMessage({ t: 'hello' }); }
