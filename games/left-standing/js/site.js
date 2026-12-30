// Turns one row of the site list into geometry, terrain settings and scale measurements.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { Terrain } from './world.js';
import * as P1 from './parts1.js';
import * as P2 from './parts2.js';
import * as P3 from './parts3.js';
import * as P4 from './parts4.js';
import { SITES } from './sites.js';
import { dress } from './dress.js';
import { MORE2 } from './detail2.js';
const size = (p) => Math.min(400, p.bx[3] - p.bx[0]) * Math.max(3, p.bx[4] - Math.max(p.bx[1], -20)) + Math.min(400, p.bx[5] - p.bx[2]) * 3;
const LIB = { ...P1, ...P2, ...P3, ...P4 };
export { SITES };
export function buildSite(s) {
  const E = { ...s.env }, seed = 1000 + s.i * 7919; if (E.valley === null) delete E.valley; const T = new Terrain(E, seed), k = new Kit(seed); k.ground = (x, z) => T.base(x, z); k.more = (n, o) => k.trim((R) => MORE2[n](k, { ...o }, R));
  const P = new Proxy({}, { get: (_, n) => (o = {}) => {
    const y = (o.y || 0) + (o.g ? T.base(o.x || 0, o.z || 0) : 0); k.at(o.x || 0, y, o.z || 0, o.ry || 0, () => { const w = k.w(0, 0, 0); k._ox = w.x; k._oz = w.z; const bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const old = k.track; const tr = k.track = { inv: new THREE.Matrix4().copy(k.m).invert().elements, bx }; k.L = 0; LIB[n](k, { ...o, x: 0, y: 0, z: 0, ry: 0 }); if (MORE2[n] && !/^(cells|loco|chimney)$/.test(n)) k.trim((R) => MORE2[n](k, { ...o }, R)); k.track = old; k.parts.push({ n, bx, core: tr.core || bx, L: k.L, m: k.m.clone() }); });
  } });
  s.fn(k, P); k.exp = 1;
  const M = [...k.parts].sort((a, b) => size(b) - size(a))[0]; if (M) { const b = M.core, X = b[3] - b[0] > b[5] - b[2], y = Math.max(b[4] * .4, b[1] * .3); const ends = X ? [['Western end', b[0]], ['Eastern end', b[3]]] : [['Northern end', b[2]], ['Southern end', b[5]]]; for (const [n, v] of ends) if (new Set(k.subj.map(q => q.name)).size < 3) { const p = new THREE.Vector3(X ? v * .92 : (b[0] + b[3]) / 2, y, X ? (b[2] + b[5]) / 2 : v * .92).applyMatrix4(M.m); k.subj.push({ name: n, p, r: Math.min(16, Math.max(5, (X ? b[3] - b[0] : b[5] - b[2]) * .16)) }); } } T.take(k); if (k.fine) dress(k, T, E, s); return { k, T, E, seed };
}
// measured size of the built part in the axis a dimension names: x, y (above its base), Y (below its deck), z, L (sloping length)
export function measure(k, code) { if (!code) return null; const m = /^(\d+)([xyYzL])(\*?)$/.exec(code), p = k.parts[+m[1]]; if (!p) return NaN; const b = m[3] ? p.bx : p.core; return { x: b[3] - b[0], y: b[4], Y: -b[1], z: b[5] - b[2], L: p.L }[m[2]]; }
