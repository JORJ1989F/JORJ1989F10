// Cameras: orbit, on foot, machine chase, and the director that films a blast.
import * as THREE from 'three';
import { R } from './render.js';
import { clamp, lerp, V } from './util.js';

export const cam = { t: [0, 5, 0], yaw: 0.8, pitch: 0.3, dist: 50, gt: [0, 5, 0], gy: 0.8, gp: 0.3, gd: 50, mode: 'orbit', shake: 0, foot: [0, 0, 20], fy: 0, fp: 0, shakeOn: true, fov: 46, shot: null };
export function aimFrom(a) { const d = [a[0] - a[3], a[1] - a[4], a[2] - a[5]], l = V.len(d); Object.assign(cam, { gt: [a[3], a[4], a[5]], t: [a[3], a[4], a[5]], gd: l, dist: l, gy: Math.atan2(d[0], d[2]), gp: Math.asin(d[1] / l) }); cam.yaw = cam.gy; cam.pitch = cam.gp; }
export const dirs = () => ({ f: [-Math.sin(cam.gy), 0, -Math.cos(cam.gy)], r: [Math.cos(cam.gy), 0, -Math.sin(cam.gy)] });
export function orbit(dx, dy) { if (cam.mode === 'foot') { cam.fy -= dx; cam.fp = clamp(cam.fp - dy, -1.45, 1.45); } else { cam.gy -= dx; cam.gp = clamp(cam.gp + dy, -0.12, 1.5); } }
export function zoom(k) { cam.gd = clamp(cam.gd * k, 4, 210); }
export function pan(fx, rx, up) { const { f, r } = dirs(); cam.gt = [clamp(cam.gt[0] + f[0] * fx + r[0] * rx, -110, 110), clamp(cam.gt[1] + up, 0.5, 90), clamp(cam.gt[2] + f[2] * fx + r[2] * rx, -110, 110)]; }

const P = new THREE.Vector3(), T = new THREE.Vector3();
export function updateCam(dt, ctx) {
  const c = R.cam, k = 1 - Math.exp(-dt * 11); let fov = cam.fov;
  if (cam.shot) { const s = cam.shot(ctx.shotT); P.set(...s.p); T.set(...s.t); fov = s.fov || 46; if (s.hand && cam.shakeOn) { const t = (cam.hk = ((cam.hk || 0) + dt) % 900), d = P.distanceTo(T) * 0.0035 * s.hand, w = (a, b) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 2.3 + b * 3) * 0.3 + Math.sin(t * a * 5.1 + b * 7) * 0.1; T.x += w(0.7, 1) * d; T.y += w(0.83, 4) * d * 0.8; T.z += w(0.61, 2) * d; P.y += w(0.9, 5) * 0.012; } /* held by hand, not on rails */ } else if (cam.mode === 'foot') { const p = cam.foot; P.set(p[0], p[1] + 1.68, p[2]); T.set(P.x - Math.sin(cam.fy) * Math.cos(cam.fp), P.y + Math.sin(cam.fp), P.z - Math.cos(cam.fy) * Math.cos(cam.fp)); fov = 68; } else {
    if (cam.mode === 'machine' && ctx.machine) { const f = ctx.machine.focus(); cam.gt = f.look; } for (let i = 0; i < 3; i++) cam.t[i] += (cam.gt[i] - cam.t[i]) * k; let dy = cam.gy - cam.yaw; cam.yaw += dy * k; cam.pitch += (cam.gp - cam.pitch) * k; cam.dist += (cam.gd - cam.dist) * k; const cp = Math.cos(cam.pitch); P.set(cam.t[0] + Math.sin(cam.yaw) * cp * cam.dist, cam.t[1] + Math.sin(cam.pitch) * cam.dist, cam.t[2] + Math.cos(cam.yaw) * cp * cam.dist); if (P.y < 0.6) P.y = 0.6; T.set(...cam.t);
  }
  cam.shake = Math.max(0, cam.shake - dt * (0.5 + cam.shake * 1.6)); if (cam.shakeOn && cam.shake > 0.001) { const t = (cam.ck = ((cam.ck || 0) + dt) % 600), s = Math.min(1.2, cam.shake) ** 1.4, d = P.distanceTo(T) * 0.010; T.x += Math.sin(t * 61) * s * d; T.y += Math.sin(t * 73 + 1) * s * d * 1.2; T.z += Math.cos(t * 67) * s * d; P.y += Math.sin(t * 53) * s * 0.06; }
  c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(T); const asp = R.W / R.H; c.fov = asp < 1 && cam.mode !== 'foot' ? clamp(fov * (1 + (1 - asp) * 0.55), 20, 78) : fov;
}
export function walk(dt, f, r, sim, climb) { // on foot, with walls and floors
  const y = cam.fy, sp = 4.6 * dt, d = [(-Math.sin(y) * f + Math.cos(y) * r) * sp, 0, (-Math.cos(y) * f - Math.sin(y) * r) * sp], p = cam.foot; for (const [dx, dz] of [[d[0], 0], [0, d[2]]]) { const l = Math.hypot(dx, dz); if (l < 1e-5) continue; const n = [dx / l, 0, dz / l]; let ok = true; for (const h of [0.55, 1.45]) { const q = sim.ray([p[0], p[1] + h, p[2]], n, 0.42 + l); if (q) ok = false; } if (ok) { p[0] = clamp(p[0] + dx, -110, 110); p[2] = clamp(p[2] + dz, -110, 110); } }
  if (climb) { const q = climb > 0 ? sim.ray([p[0], p[1] + 7, p[2]], [0, -1, 0], 6.6) : sim.ray([p[0], p[1] - 0.6, p[2]], [0, -1, 0], 9); if (q && (climb < 0 || q.p[1] > p[1] + 0.5)) p[1] = q.p[1]; return; }
  const q = sim.ray([p[0], p[1] + 0.7, p[2]], [0, -1, 0], 40); const gy = q ? q.p[1] : 0; if (gy >= p[1]) p[1] = lerp(p[1], gy, 1 - Math.exp(-dt * 16)); else { cam.vy = (cam.vy || 0) + 9.8 * dt; p[1] = Math.max(gy, p[1] - cam.vy * dt); if (p[1] <= gy + 0.001) cam.vy = 0; }
}

/* Shots are functions of time since the first charge. */
export function makeShots(site, sim, first, blocks) {
  const C = sim.C.filter((c) => c.grp === 0), H = Math.max(...C.map((c) => c.bb[4])), W = Math.max(...C.map((c) => Math.max(Math.abs(c.bb[0]), Math.abs(c.bb[3]), Math.abs(c.bb[2]), Math.abs(c.bb[5])))), a = site.cam, az = Math.atan2(a[0] - a[3], a[2] - a[5]), d0 = Math.hypot(a[0] - a[3], a[2] - a[5]);
  const solid = blocks || [], boxed = (p, t) => { for (let k = 0; k <= 40; k++) { const f = k / 43, x = lerp(p[0], t[0], f), y = lerp(p[1], t[1], f), z = lerp(p[2], t[2], f); for (const q of solid) { const m = q[5] ?? 1.5; if (x > q[0] - m && x < q[2] + m && z > q[1] - m && z < q[3] + m && y < q[4] + m) return true; } } return false; }, near = (p, t) => { const v = V.sub(t, p), l = V.len(v), h = sim.ray(p, V.mul(v, 1 / l), Math.min(9, l * 0.5), { pieces: true }); return !!h; }, turn = (o0, d, y, t, w) => [0, 4, 9].some((q) => { const a = o0 + q * w, p = [Math.sin(a) * d, y, Math.cos(a) * d]; return boxed(p, t) || near(p, t); });
  const clear = (az, d, y, t, w = 0) => { const pick = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5].filter((o) => !turn(az + o, d, y, t, w)); if (!pick.length) pick.push(0); return az + (pick.find((o) => seen(az + o, d, y, t)) ?? pick[0]); };
  const seen = (a, d, y, t) => { const p = [Math.sin(a) * d, y, Math.cos(a) * d], v = V.sub(p, t), l = V.len(v); let q = sim.ray(V.mad(t, v, 0.02), V.mul(v, 1 / l), l, { pieces: true }), hops = 0, s = 0.02 * l; while (q && q.c && q.c.grp === 0 && hops++ < 12) { s += q.t + 0.4; if (s >= l) return true; q = sim.ray(V.mad(t, v, s / l), V.mul(v, 1 / l), l - s, { pieces: true }); } return !q; };
  const far = [1.28, 1.18, 1.1].find((m) => { const q = d0 * m; return !boxed([a[3] + Math.sin(az) * q, a[1] * 0.8 + 2, a[5] + Math.cos(az) * q], [a[3], H * 0.4, a[5]]) && !near([a[3] + Math.sin(az) * q, a[1] * 0.8 + 2, a[5] + Math.cos(az) * q], [a[3], H * 0.4, a[5]]); }) ?? 1.05, wide = d0 * (H < 42 ? far : Math.min(far, 1.1)), lowD = Math.max(W + 15, H * 0.62), mid = [0, H * 0.36, 0]; const a1 = clear(az + 0.35, lowD, 2.2, mid), a2 = clear(az - 0.7, d0 * 0.95, H * 1.05 + 12, mid, 0.05), a3 = clear(az + 1.5, d0 * 1.15, 6, mid), fp = first || [0, 2, 0], open = (o) => { const d = [Math.sin(az + o), 0.02, Math.cos(az + o)]; let s = 0.5, q; for (let k = 0; k < 10; k++) { q = sim.ray(V.mad([fp[0], 2.3, fp[2]], d, s), d, 15 - s, { pieces: true }); if (!q) return true; if (q.c && q.c.grp) return false; s += q.t + 0.5; if (s > 14.5) return true; } return true; }; const edgeOf = (a) => { const d = [Math.sin(a), 0, Math.cos(a)]; let m = 3; for (const c of C) if (c.bb[1] < 3) { const k = (c.com[0] - fp[0]) * d[0] + (c.com[2] - fp[2]) * d[2], l = Math.abs((c.com[0] - fp[0]) * d[2] - (c.com[2] - fp[2]) * d[0]); if (l < 9) m = Math.max(m, k); } return Math.min(m, 26) + 10; }, W4 = [0.25, -0.25, 0.6, -0.6, 1, -1, 1.5, -1.5].filter(open), at4 = (o, y) => { const a = az + o, e = edgeOf(a); return !boxed([fp[0] + Math.sin(a) * e, y, fp[2] + Math.cos(a) * e], [fp[0] * 0.8, Math.min(H * 0.3, 4), fp[2] * 0.8]); }, low4 = W4.find((o) => at4(o, 2)), a4 = az + (low4 ?? W4.find((o) => at4(o, 3.6)) ?? W4[0] ?? 0.25), y4 = low4 === undefined ? 3.6 : 2, edge = edgeOf(a4);
  const S = {
    wide: (t) => ({ p: [a[3] + Math.sin(az + t * 0.006) * wide * (1 - t * 0.004), a[1] * 0.8 + 2, a[5] + Math.cos(az + t * 0.006) * wide * (1 - t * 0.004)], t: [a[3], H * 0.40, a[5]], fov: 46 }),
    street: (t) => ({ p: [Math.sin(a1) * lowD, 1.7, Math.cos(a1) * lowD], t: [0, Math.max(3.5, H * 0.42 - t * H * 0.012), 0], fov: clamp(((H * 0.62) / lowD) * 62 + 18, 40, 70), hand: 1.3 }),
    drone: (t) => ({ p: [Math.sin(a2 + t * 0.05) * d0 * 0.95, H * 1.05 + 12, Math.cos(a2 + t * 0.05) * d0 * 0.95], t: [0, H * 0.3, 0], fov: 48 }),
    close: (t) => ({ p: [fp[0] + Math.sin(a4) * edge, y4, fp[2] + Math.cos(a4) * edge], t: [fp[0] * 0.8, Math.min(H * 0.3, 4) + t * 0.12, fp[2] * 0.8], fov: 58, hand: 1.5 }),
    side: (t) => ({ p: [Math.sin(a3) * d0 * 1.15, 6 + t * 0.2, Math.cos(a3) * d0 * 1.15], t: [0, H * 0.34, 0], fov: 40, hand: 0.8 }),
  };
  const cut = H < 42 ? [[0, 'close'], [1.7, 'wide'], [6.5, 'drone'], [13, 'side'], [20, 'wide']] : [[0, 'close'], [1.7, 'wide'], [4.4, 'street'], [6.2, 'drone'], [14, 'side'], [21, 'wide']]; /* low buildings: the street is nothing but dust by then */ S.director = (t) => { let k = cut[0]; for (const c of cut) if (t >= c[0]) k = c; return S[k[1]](t - k[0]); };
  return S;
}
