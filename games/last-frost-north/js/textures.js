// All surface textures are made here at load time: ground, bark, leaves, cloth. Nothing is downloaded.
import { THREE, rng, TAU, clamp, lerp } from './util.js';

export const GLSL_NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float pn(vec2 p,float per){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
 vec2 a=h22(mod(i,per)+.7)*2.-1.,b=h22(mod(i+vec2(1,0),per)+.7)*2.-1.,c=h22(mod(i+vec2(0,1),per)+.7)*2.-1.,d=h22(mod(i+1.,per)+.7)*2.-1.;
 return mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),mix(dot(c,f-vec2(0,1)),dot(d,f-1.),u.x),u.y)*1.3;}
float pf(vec2 p,float per,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*pn(p,per);p*=2.;per*=2.;a*=.5;}return s;}
float pnv(vec2 p,vec2 per){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
 vec2 a=h22(mod(i,per)+.7)*2.-1.,b=h22(mod(i+vec2(1,0),per)+.7)*2.-1.,c=h22(mod(i+vec2(0,1),per)+.7)*2.-1.,d=h22(mod(i+1.,per)+.7)*2.-1.;
 return mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),mix(dot(c,f-vec2(0,1)),dot(d,f-1.),u.x),u.y)*1.3;}
float bf(vec2 uv,vec2 per,int o){vec2 p=uv*per;float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*pnv(p,per);p*=2.;per*=2.;a*=.5;}return s;}
vec3 bv(vec2 uv,vec2 per,vec2 wb){vec2 p=uv*per+wb;vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per),o=h22(c+3.1);float d=length(g+o-f);if(d<a){b=a;a=d;id=h21(c+9.7);}else if(d<b)b=d;}return vec3(a,b,id);}
vec3 pv(vec2 p,float per){vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per),o=h22(c+3.1);float d=length(g+o-f);if(d<a){b=a;a=d;id=h21(c+9.7);}else if(d<b)b=d;}return vec3(a,b,id);}
`;

const VS = `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

export class Forge {
  constructor(renderer) { this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene.add(this.mesh); }
  mat(fs, uniforms = {}, opt = {}) { return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;in vec2 vUv;out vec4 O;\n' + fs, uniforms, depthTest: false, depthWrite: false, ...opt }); }
  draw(mat, target, layer = 0, vp = null) {
    const r = this.r, ac = r.autoClear, xr = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; this.mesh.material = mat;
    const old = r.getRenderTarget(); r.setRenderTarget(target, layer);
    if (vp) { target.scissorTest = true; target.scissor.set(...vp); target.viewport.set(0, 0, target.width, target.height); r.setRenderTarget(target, layer); }
    r.render(this.scene, this.cam); if (vp) target.scissorTest = false; r.setRenderTarget(old); r.autoClear = ac; r.shadowMap.autoUpdate = xr;
  }
}

const arr = (s, h, n, renderer) => { const t = new THREE.WebGLArrayRenderTarget(s, h, n, { type: THREE.UnsignedByteType, depthBuffer: false }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.magFilter = THREE.LinearFilter; t.texture.generateMipmaps = true; t.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };

// ---------- leaf drawing ----------
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function leafPath(c, type, s) {
  c.beginPath();
  if (type === 'oak' || type === 'redoak') {
    const L = type === 'oak' ? [[.1, .1], [.3, .18], [.16, .3], [.42, .4], [.2, .5], [.44, .64], [.22, .72], [.32, .86], [.1, .93], [0, 1]] : [[.06, .12], [.32, .14], [.12, .3], [.46, .36], [.14, .5], [.5, .62], [.16, .7], [.34, .88], [.08, .85], [0, 1]];
    c.moveTo(0, 0); if (type === 'oak') { let p = [0, 0]; for (const q of L) { c.quadraticCurveTo(p[0] * s * 1.05, (p[1] + q[1]) / 2 * s, q[0] * s, q[1] * s); p = q; } p = [0, 1]; for (const q of [...L].reverse().slice(1).concat([[0, 0]])) { c.quadraticCurveTo(-p[0] * s * 1.05, (p[1] + q[1]) / 2 * s, -q[0] * s, q[1] * s); p = q; } } else { for (const q of L) c.lineTo(q[0] * s, q[1] * s); for (const q of [...L].reverse()) c.lineTo(-q[0] * s, q[1] * s); }
  } else if (type === 'maple') {
    const R = [[0, 0], [.12, .06], [.42, -.02], [.36, .16], [.62, .34], [.46, .4], [.5, .54], [.26, .46], [.3, .74], [.18, .7], [0, 1]]; c.moveTo(0, 0); for (const q of R) c.lineTo(q[0] * s, q[1] * s); for (const q of [...R].reverse()) c.lineTo(-q[0] * s, q[1] * s);
  } else if (type === 'tulip') { const R = [[0, 0], [.4, .1], [.38, .42], [.3, .5], [.4, .86], [.12, .82], [0, .74]]; c.moveTo(0, 0); for (const q of R) c.lineTo(q[0] * s, q[1] * s); for (const q of [...R].reverse()) c.lineTo(-q[0] * s, q[1] * s); }
  else if (type === 'heart') { c.moveTo(0, .06 * s); c.bezierCurveTo(.5 * s, -.12 * s, .56 * s, .55 * s, 0, s); c.bezierCurveTo(-.56 * s, .55 * s, -.5 * s, -.12 * s, 0, .06 * s); }
  else if (type === 'long') { c.moveTo(0, 0); c.bezierCurveTo(.2 * s, .25 * s, .2 * s, .75 * s, 0, s); c.bezierCurveTo(-.2 * s, .75 * s, -.2 * s, .25 * s, 0, 0); }
  else { c.moveTo(0, 0); c.bezierCurveTo(.36 * s, .2 * s, .34 * s, .68 * s, 0, s); c.bezierCurveTo(-.34 * s, .68 * s, -.36 * s, .2 * s, 0, 0); }
  c.closePath();
}
export function drawLeaf(c, type, x, y, ang, s, col, sq = 1) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(sq, 1);
  if (type === 'compound') { const n = 7; c.strokeStyle = hsl(col[0], col[1] * .7, col[2] * .7); c.lineWidth = s * .02; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, s * .8); c.stroke(); for (let i = 0; i < n; i++) { const t = i === n - 1 ? .78 : .2 + (i >> 1) * .24, sg = i === n - 1 ? 0 : i & 1 ? 1 : -1; drawLeaf(c, 'long', 0, s * t, sg * -1.05, s * .42, [col[0], col[1], col[2] * (.92 + i % 3 * .06)]); } c.restore(); return; }
  leafPath(c, type, s); const g = c.createLinearGradient(-s * .4, 0, s * .4, s * .5); g.addColorStop(0, hsl(col[0], col[1], col[2] * 1.1)); g.addColorStop(.48, hsl(col[0], col[1], col[2])); g.addColorStop(.52, hsl(col[0], col[1], col[2] * .84)); g.addColorStop(1, hsl(col[0] - 3, col[1], col[2] * .95)); c.fillStyle = g; c.fill(); if (s > 60) c.clip();
  c.strokeStyle = hsl(col[0], col[1] * .7, Math.min(90, col[2] * 1.32), .6); c.lineWidth = Math.max(.6, s * .018); c.beginPath(); c.moveTo(0, -s * .12); c.lineTo(0, s * .94); if (s > 14) for (let i = 1; i < 6; i++) { const t = i / 6.5 * s; c.moveTo(0, t); c.lineTo(s * .26, t + s * .14); c.moveTo(0, t); c.lineTo(-s * .26, t + s * .14); } c.stroke(); c.restore();
}
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const jit = (r, c, k = 1) => [c[0] + (r() - .5) * 16 * k, clamp(c[1] + (r() - .5) * 18 * k, 0, 100), clamp(c[2] * (1 + (r() - .5) * .42 * k), 2, 96)];

// A leafy (or bare) spray on a card: twig grows upward from bottom centre
export function sprayCanvas(o, seed, size = 512) {
  const [cn, c] = cv(size), r = rng(seed), S = size; c.translate(S / 2, S); c.scale(1, -1); c.lineCap = 'round';
  const twig = o.twig || [25, 14, 26], ell = (x, y, k = 1) => (x / (S * .47 * k)) ** 2 + ((y - S * .5) / (S * .49 * k)) ** 2 < 1;
  // A real spray: a leading twig, side twigs that reach forward and shorten toward the tip, all inside an oval so no card edge shows
  const nodes = [], spray = (x, y, a, len, w, d, o2) => {
    let px = x, py = y; const n = d === 0 ? o2.n0 : d === 1 ? o2.n1 : o2.n2, cv0 = (r() - .5) * .16; let sg = r() < .5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n; a += (r() - .5) * .2 + cv0 * .3 - (d ? a * .05 : a * .22); const st = len / n * (.8 + r() * .4), nx = px + Math.sin(a) * st, ny = py + Math.cos(a) * st; if (!ell(nx, ny) && !(d === 0 && i < 2)) return; c.strokeStyle = hsl(twig[0], twig[1], twig[2] * (.75 + r() * .5)); c.lineWidth = Math.max(S * .0016, w * (1 - t * .6)); c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke(); px = nx; py = ny; sg = -sg;
      if (d < o2.depth && (d || i > 0)) spray(px, py, a + sg * (o2.an + r() * .4), len * (d ? .42 : lerp(.62, .34, t)) * (.75 + r() * .5), w * .55, d + 1, o2);
      if (d || i > 1) nodes.push([px, py, a + sg * (.5 + r() * .7), d, t]);
    } nodes.push([px, py, a, d, 1.2]);
  }, shuf = L => { for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), q = L[i]; L[i] = L[j]; L[j] = q; } return L; }, tone = (col, u) => [col[0] - (1 - u) * 5, col[1], col[2] * lerp(.55, 1.16, u)];
  if (o.kind === 'broad') {
    spray(0, 0, (r() - .5) * .16, S * .95, S * .013, 0, { n0: 9, n1: 6, n2: 4, depth: 2, an: .62 }); shuf(nodes);
    const k = o.leaf === 'compound' ? .3 : o.leaf === 'long' ? .3 : .46, want = Math.min(1800, .8 / (k * o.size * o.size)) * clamp(o.amount, 0, 1.5) / 1.2, n = Math.round(want); // enough leaves to fill about half the oval
    for (let i = 0; i < n; i++) { const L = nodes[i % nodes.length], f = i / n, s = S * o.size * (.62 + r() * .55), da = L[2] + (r() - .5) * (i < nodes.length ? .9 : 2.2), j = i < nodes.length ? 0 : S * .035, x = L[0] + (r() - .5) * j, y = L[1] + (r() - .5) * j; if (!ell(x + Math.sin(da) * s * .8, y + Math.cos(da) * s * .8, 1.02) || y < S * .05) continue; const ps = s * .16; c.strokeStyle = hsl(twig[0] + 20, 30, 30); c.lineWidth = Math.max(.6, S * .0014); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(da) * ps, y + Math.cos(da) * ps); c.stroke(); drawLeaf(c, o.leaf, x + Math.sin(da) * ps, y + Math.cos(da) * ps, -da, s, tone(jit(r, r.pick(o.cols), 1), f), .42 + r() * .58); }
  } else if (o.kind === 'flat') { // hemlock, fir, spruce, cedar: needles along forward-reaching twigs, with daylight between them
    const br = (x, y, a, len, d, dk) => { const step = S * .0085, n = Math.max(4, Math.floor(len / step)); let px = x, py = y, next = d ? 4 + r() * 4 : 5, sg = 1, cv0 = (r() - .5) * .012; const pts = []; for (let i = 0; i < n; i++) { const t = i / n, nx = px + Math.sin(a) * step, ny = py + Math.cos(a) * step; if (!ell(nx, ny, 1.03) && i > 3) break; pts.push([px, py, nx, ny, a, t]);
        if (d < 2 && i >= next && t < .93) { next = i + (d ? 6.4 : 4.3) + r() * (d ? 4 : 2.6); sg = -sg; const cl = d ? len * .4 * (1 - t * .75) * (.7 + r() * .5) : S * .52 * Math.pow(1 - t, .75) * clamp(.35 + t * 3.4) * (.72 + r() * .42); if (cl > S * .03) br(nx, ny, a + sg * (d ? .7 : .86) * (.85 + r() * .3), cl, d + 1, dk * (.8 + r() * .3)); } a += cv0 + (r() - .5) * .035 - (d ? a * .006 : a * .01); px = nx; py = ny; }
      for (const [x0, y0, x1, y1, an, t] of pts) { c.strokeStyle = hsl(26, 26, 19 * dk); c.lineWidth = Math.max(.7, S * .008 * (1 - t) / (d * 1.4 + 1)); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const nl = S * o.size * (1 - t * .35) * (d ? .92 : .8); for (let k = 0; k < 2; k++) for (const s of [-1, 1]) { const na = an + s * (.72 + r() * .5), col = jit(r, r.pick(o.cols), .8), fx = lerp(x0, x1, k / 2), fy = lerp(y0, y1, k / 2), q = nl * (.75 + r() * .4), tip = t > .82 && d ? 1.22 : 1; c.strokeStyle = hsl(col[0] - (tip > 1 ? 6 : 0), col[1], col[2] * dk * tip * (s < 0 ? .88 : 1.08)); c.lineWidth = Math.max(.8, S * .0036); c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.sin(na) * q, fy + Math.cos(na) * q); c.stroke(); } } }; br(0, 0, 0, S * .97, 0, 1);
  } else if (o.kind === 'tuft') { // pines: tufts of long needles at the ends of the twigs
    spray(0, 0, (r() - .5) * .1, S * .88, S * .017, 0, { n0: 6, n1: 5, n2: 3, depth: 2, an: .55 }); const T = shuf(nodes.filter(L => L[4] > .55 || L[3] === 2)).slice(0, 84); T.forEach((L, q) => { const f = q / T.length, nn = 34, sp = .95 + r() * .5; for (let i = 0; i < nn; i++) { const a = L[2] * .8 + (r() + r() - 1) * sp, l = S * o.size * (.62 + r() * .42), ex = L[0] + Math.sin(a) * l, ey = L[1] + Math.cos(a) * l; if (!ell(ex, ey, 1.05)) continue; c.strokeStyle = hsl(...tone(jit(r, r.pick(o.cols), .7), f)); c.lineWidth = Math.max(.7, S * .0027); c.beginPath(); c.moveTo(L[0], L[1]); c.quadraticCurveTo(L[0] + Math.sin(a) * l * .5 + (r() - .5) * l * .1, L[1] + Math.cos(a) * l * .55, ex, ey - l * .06); c.stroke(); } });
  } else if (o.kind === 'whorl') { // rhododendron, laurel: leaves in a ring around each twig end
    spray(0, 0, (r() - .5) * .1, S * .84, S * .016, 0, { n0: 5, n1: 4, n2: 3, depth: 2, an: .6 }); const T = shuf(nodes.filter(L => L[4] >= 1 || L[3] === 2)).slice(0, 44), s0 = S * o.size * 1.12; T.forEach((L, q) => { const f = q / T.length, n = 6 + Math.floor(r() * 4), a0 = r() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + (r() - .5) * .4, up = Math.cos(a + L[2]) * .2 + .9, l = s0 * (.7 + r() * .45) * up; if (!ell(L[0] - Math.sin(a) * l, L[1] + Math.cos(a) * l, 1.03)) continue; drawLeaf(c, 'long', L[0], L[1], a, l, tone(jit(r, r.pick(o.cols), .5), f), .95); } });
    if (o.bloom) for (const L of T) { if (r() > o.bloom * .62) continue; const x = L[0], y = L[1]; if (!ell(x, y, .88)) continue; for (let i = 0; i < 18; i++) { const a = r() * TAU, d = Math.sqrt(r()) * S * .058, col = jit(r, o.bloomCol, .5), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, lt = .8 + .34 * (Math.sin(a) * d / (S * .058) * .5 + .5); for (let k = 0; k < 5; k++) { c.fillStyle = hsl(col[0], col[1], Math.min(94, col[2] * lt * (.92 + k * .035))); c.beginPath(); c.ellipse(px + Math.cos(k * 1.257) * S * .0105, py + Math.sin(k * 1.257) * S * .0105, S * .0125, S * .0085, k * 1.257, 0, TAU); c.fill(); } c.fillStyle = hsl(col[0], 60, 45); c.beginPath(); c.arc(px, py, S * .003, 0, TAU); c.fill(); } }
  } else if (o.kind === 'fern') { // one frond: a stalk with feathers of small leaflets, widest a third of the way up
    const pin = o.id === 'fernX' ? 0 : 1, N = pin ? 23 : 27; let x = 0, y = 0, a = (r() - .5) * .06; const len = S * .96, R = []; for (let i = 0; i <= N; i++) { R.push([x, y, a]); a += (r() - .5) * .02; x += Math.sin(a) * len / N; y += Math.cos(a) * len / N; } for (let i = 3; i <= N; i++) { const t = i / N, w = S * .44 * Math.pow(Math.sin(Math.PI * Math.pow(clamp((t - .04) / .98), .62)), .85) * (pin ? 1 : .62), [px, py, pa] = R[i]; for (const sg of [-1, 1]) { const col = tone(jit(r, r.pick(o.cols), .45), .45 + r() * .4), an = pa + sg * (1.28 - t * .35), l = Math.max(S * .02, w * (.92 + r() * .14)); if (!pin) { drawLeaf(c, 'long', px, py, -an, l, col, .46); continue; } const m = Math.max(4, Math.round(l / (S * .019))); c.strokeStyle = hsl(col[0], col[1], col[2] * .8); c.lineWidth = Math.max(.7, S * .0028); c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.sin(an) * l, py + Math.cos(an) * l + l * .06); c.stroke(); for (let q = 1; q <= m; q++) { const u = q / m, qx = px + Math.sin(an) * l * u, qy = py + (Math.cos(an) * l + l * .06) * u, ql = S * .0175 * Math.pow(1.04 - u, .5) * (.9 + r() * .25); for (const s2 of [-1, 1]) { c.fillStyle = hsl(col[0], col[1], col[2] * (s2 > 0 ? 1.06 : .86)); c.save(); c.translate(qx, qy); c.rotate(-(an + s2 * 1.1)); c.beginPath(); c.ellipse(0, ql * .5, S * .0088, ql * .58, 0, 0, TAU); c.fill(); c.restore(); } } } } c.strokeStyle = hsl(62, 32, 27); for (let i = 1; i <= N; i++) { c.lineWidth = S * .013 * (1 - i / N * .8); c.beginPath(); c.moveTo(R[i - 1][0], R[i - 1][1]); c.lineTo(R[i][0], R[i][1]); c.stroke(); } }
  else if (o.kind === 'twig') { spray(0, S * .02, (r() - .5) * .3, S * .92, S * .034, 0, { n0: 8, n1: 5, n2: 3, depth: 2, an: .7 }); }
  else if (o.kind === 'grass') { const nb = Math.round(o.n * 1.55); for (let i = 0; i < nb; i++) { const f = i / nb, x = (r() + r() + r() - 1.5) * S * .3, l = S * (.26 + r() * .68) * (1 - Math.abs(x) / S * .9), b = (r() - .5) * S * .46 + x * .45, w = S * (.0028 + r() * .0046), col = tone(jit(r, r.pick(o.cols), 1), .25 + f * .75), y0 = r() * r() * S * .07, tx = clamp(x + b, -S * .48, S * .48), dr = r() < .35 ? r() * .22 : 0; const g = c.createLinearGradient(0, 0, 0, l); g.addColorStop(0, hsl(col[0] - 16, col[1] * .7, col[2] * .62)); g.addColorStop(.45, hsl(col[0] - 4, col[1], col[2] * .95)); g.addColorStop(1, hsl(col[0], col[1], col[2] * 1.15)); c.fillStyle = g; c.beginPath(); c.moveTo(x - w * .7, y0); c.quadraticCurveTo(x + b * .15 - w, l * .6, tx, l * (1 - dr)); c.quadraticCurveTo(x + b * .15 + w * 1.5, l * .56, x + w, y0); c.fill(); if (o.seed && r() < o.seed * .8) { const h = l * (1 - dr), n = 13; for (let q = 0; q < n; q++) { const u = q / n, sx = lerp(tx, x + b * .55, u * .5), sy = lerp(h, h * .72, u * .8), s2 = q & 1 ? 1 : -1, e = S * .017 * (.4 + u); c.strokeStyle = hsl(40 + r() * 8, 34, 42 + r() * 20); c.lineWidth = Math.max(.7, S * .0032); c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + s2 * e, sy + S * .012); c.stroke(); } } } }
  else if (o.kind === 'flower') { for (let i = 0; i < o.n; i++) { const x = (r() - .5) * S * .7, l = S * (.35 + r() * .5), tx = x + (r() - .5) * S * .12; c.strokeStyle = hsl(95, 40, 28); c.lineWidth = S * .007; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x, l * .5, tx, l); c.stroke(); for (let k = 0; k < 3; k++) drawLeaf(c, 'long', lerp(x, tx, .4 + k * .15), l * (.2 + k * .17), (r() - .5) * 3, S * .13, jit(r, [100, 42, 28], .6), 1.3); const col = r.pick(o.cols), ps = S * o.size * (.8 + r() * .4), np = o.petals; for (let k = 0; k < np; k++) { const a = k / np * TAU + r() * .1; c.save(); c.translate(tx, l); c.scale(1, .72); c.rotate(a); c.fillStyle = hsl(...jit(r, col, .3)); c.beginPath(); c.ellipse(0, ps * .6, ps * (np > 4 ? .3 : .48), ps * .62, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = hsl(46, 80, 50); c.beginPath(); c.arc(tx, l, ps * .22, 0, TAU); c.fill(); } }
  else if (o.kind === 'one') drawLeaf(c, o.leaf, 0, S * .06, 0, S * .88, o.cols[0], 1);
  // spread colour into transparent pixels so mips do not go dark
  const d = c.getImageData(0, 0, S, S), a = d.data; let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200) { R += a[i]; G += a[i + 1]; B += a[i + 2]; n++; }
  if (n) { R /= n; G /= n; B /= n; } for (let i = 0; i < a.length; i += 4) { const t = a[i + 3] / 255; if (t < 1) { const k = clamp(t * 1.6); a[i] = lerp(R, a[i], k); a[i + 1] = lerp(G, a[i + 1], k); a[i + 2] = lerp(B, a[i + 2], k); } }
  return { data: a, size: S, avg: [R / 255, G / 255, B / 255] };
}
export function cardArray(sprays, renderer) {
  const S = sprays[0].size, buf = new Uint8Array(S * S * 4 * sprays.length); sprays.forEach((s, i) => { for (let y = 0; y < S; y++) buf.set(s.data.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (i * S + y) * S * 4); });
  const t = new THREE.DataArrayTexture(buf, S, S, sprays.length); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- ground litter painted leaf by leaf ----------
function litterCanvas(S, cols, types, n, sz, seed) {
  const [ca, a] = cv(S), [ch, h] = cv(S), r = rng(seed); a.fillStyle = hsl(26, 28, 13); a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < n * .5; i++) { a.fillStyle = hsl(24 + r() * 14, 25, 9 + r() * 14, .7); a.fillRect(r() * S, r() * S, 1 + r() * 7, 1 + r() * 3); }
  for (let i = 0; i < n; i++) {
    const t = i / n, x = r() * S, y = r() * S, an = r() * TAU, s = S * sz * (.65 + r() * .6), type = r.pick(types), col = jit(r, r.pick(cols), 1), sq = .7 + r() * .4; col[2] *= .5 + t * .62;
    for (const ox of [0, x > S / 2 ? -S : S]) for (const oy of [0, y > S / 2 ? -S : S]) {
      a.save(); a.shadowColor = 'rgba(8,4,2,.75)'; a.shadowBlur = S * .006; a.shadowOffsetX = S * .002; a.shadowOffsetY = S * .003; drawLeaf(a, type, x + ox, y + oy, an, s, col, sq); a.restore();
      h.save(); h.translate(x + ox, y + oy); h.rotate(an); h.scale(sq, 1); leafPath(h, type === 'compound' ? 'long' : type, s); const b = 40 + t * 150, g = h.createLinearGradient(-s * .4, 0, s * .4, 0), q = v => `rgb(${v | 0},${v | 0},${v | 0})`; g.addColorStop(0, q(b + 62)); g.addColorStop(.5, q(b)); g.addColorStop(1, q(b + 50)); h.fillStyle = g; h.fill(); h.restore();
    }
  }
  return [ca, ch];
}
function needleCanvas(S, seed) {
  const [ca, a] = cv(S), [ch, h] = cv(S), r = rng(seed); a.fillStyle = hsl(24, 30, 11); a.fillRect(0, 0, S, S); h.fillStyle = '#111'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const t = i / 9000, x = r() * S, y = r() * S, an = r() * TAU, l = S * (.012 + r() * .022), lum = 12 + t * 22 + r() * 9; for (const ox of [0, x > S - 40 ? -S : x < 40 ? S : null]) for (const oy of [0, y > S - 40 ? -S : y < 40 ? S : null]) { if (ox === null || oy === null) continue; for (const [c, col] of [[a, hsl(24 + r() * 14, 34, lum)], [h, `rgb(${50 + t * 180 | 0},${50 + t * 180 | 0},${50 + t * 180 | 0})`]]) { c.strokeStyle = col; c.lineWidth = S * .0016; c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + Math.cos(an) * l, y + oy + Math.sin(an) * l); c.stroke(); } } }
  return [ca, ch];
}
function turfCanvas(S, cols, seed) {
  const [ca, a] = cv(S), [ch, h] = cv(S), r = rng(seed); a.fillStyle = hsl(40, 28, 13); a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < 15000; i++) { const t = i / 15000, x = r() * S, y = r() * S, an = r() * TAU, l = S * (.015 + r() * .035), col = jit(r, r.pick(cols), 1); col[2] *= .45 + t * .7; for (const ox of [0, x > S - 60 ? -S : x < 60 ? S : null]) for (const oy of [0, y > S - 60 ? -S : y < 60 ? S : null]) { if (ox === null || oy === null) continue; const bx = Math.cos(an) * l, by = Math.sin(an) * l, kx = -by * .3, ky = bx * .3; for (const [c, st] of [[a, hsl(...col)], [h, `rgb(${t * 220 | 0},${t * 220 | 0},${t * 220 | 0})`]]) { c.strokeStyle = st; c.lineWidth = S * .0024; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + bx * .5 + kx, y + oy + by * .5 + ky, x + ox + bx, y + oy + by); c.stroke(); } } }
  return [ca, ch];
}

const G = { // shader-made ground layers -> gamma albedo + height
  dirt: `vec2 p=vUv*8.;float n=pf(p,8.,5),m=pf(p*2.+3.,16.,4);vec3 v=pv(p*4.+n*.7,32.),w=pv(p*9.,72.);float peb=smoothstep(.36,.2,v.x)*step(.76,v.z),gr=smoothstep(.3,.1,w.x)*step(.5,w.z);
   vec3 c=mix(vec3(.10,.066,.042),vec3(.27,.19,.125),.5+n*.9);c*=.85+.4*m;c=mix(c,vec3(.27,.245,.215)*(.55+.6*v.z),peb*.8);c=mix(c,vec3(.25,.2,.155)*(.5+.8*w.z),gr*.5);float h=.38+n*.34+m*.12+peb*.34*(1.-v.x*1.6)+gr*.12;O=vec4(sqrt(c),h);`,
  rock: `vec2 p=vUv*4.;float a=pf(p,4.,6),b=pf(p*3.+7.,12.,5);vec2 q=p+vec2(a,b)*.55;vec3 v=pv(q*1.5,6.);float crack=mix(1.,smoothstep(.0,.03+.03*v.z,v.y-v.x),smoothstep(-.02,.16,b+a*.5));float gran=h21(floor(vUv*820.));float sp=h21(floor(vUv*410.)+7.);
   float st=pf(vec2(p.x*.5,p.y*4.),16.,4);vec3 c=mix(uA,uB,clamp(.5+a*.9+st*.35,0.,1.));c*=.78+.34*gran;c=mix(c,vec3(.09),step(.93,sp)*.5);c=mix(c,vec3(.72,.7,.66),step(.965,gran)*.4);
   float l=smoothstep(.12,.34,pf(p*2.+21.,8.,5)),l2=smoothstep(.2,.36,pf(p*3.+51.,12.,5));c=mix(c,vec3(.41,.46,.38)*(.8+.5*b),l*.75);c=mix(c,vec3(.13,.14,.115),l2*.6);c*=mix(.5,1.,crack);c*=.86+.3*pf(p*.5+9.,2.,4);
   float h=.5+a*.42+b*.2+st*.16+(v.z-.5)*.1;h*=mix(.72,1.,crack);h+=(gran-.5)*.035;O=vec4(sqrt(max(c,0.)),h);`,
  moss: `vec2 p=vUv*8.;float a=pf(p,8.,5);vec3 v=pv(p*5.+a*.5,40.),w=pv(p*16.,128.);float cu=1.-v.x,tip=1.-w.x;vec3 c=mix(vec3(.045,.08,.016),vec3(.21,.29,.055),clamp(cu*tip*1.2+a*.5,0.,1.));c=mix(c,vec3(.32,.32,.09),smoothstep(.75,1.,tip)*.35);O=vec4(sqrt(c),.3+cu*.36+tip*.22+a*.3);`,
  mud: `vec2 p=vUv*6.;float a=pf(p,6.,5),b=pf(p*4.,24.,4);vec3 c=mix(vec3(.085,.058,.04),vec3(.2,.145,.1),.5+a+b*.4);float h=.5+a*.5+b*.12;vec3 v=pv(p*1.5,9.);h-=smoothstep(.4,.1,v.x)*step(.7,v.z)*.2;O=vec4(sqrt(max(c,0.)),h);`,
  talus: `vec2 p=vUv*5.;float a=pf(p,5.,4);vec3 v=pv(p+a*.25,5.),w=pv(p*2.6+9.,13.);float e=smoothstep(0.,.16,v.y-v.x),e2=smoothstep(0.,.14,w.y-w.x);float g=h21(floor(vUv*700.));float n=pf(p*4.,20.,5);
   vec3 A=mix(uA,uB,v.z)*(.75+.3*g+n*.5),B=mix(uA,uB,w.z)*.62*(.75+.3*g+n*.5);float ha=e*(.55+.45*v.z)-v.x*.2,hb=e2*(.25+.25*w.z)-w.x*.12;float k=smoothstep(-.03,.05,ha-hb);vec3 c=mix(B*mix(.25,1.,e2),A*mix(.25,1.,e),k);float l=smoothstep(.1,.35,n);c=mix(c,vec3(.36,.4,.3),l*.45);O=vec4(sqrt(max(c,0.)),max(ha,hb)+n*.06+.06);`,
};
const NORM = `uniform sampler2D uT;uniform float uS,uR0,uR1;void main(){vec2 e=1./vec2(textureSize(uT,0));float c=texture(uT,vUv).a,l=texture(uT,vUv-vec2(e.x,0.)).a,r=texture(uT,vUv+vec2(e.x,0.)).a,d=texture(uT,vUv-vec2(0.,e.y)).a,u=texture(uT,vUv+vec2(0.,e.y)).a;
 vec2 g=vec2(l-r,d-u)*uS;vec3 n=normalize(vec3(g,1.));float b=textureLod(uT,vUv,4.).a*.6+textureLod(uT,vUv,6.).a*.4;float ao=clamp(1.+(c-b)*1.7,.25,1.);O=vec4(n.xy*.5+.5,mix(uR0,uR1,c),ao);}`;
const COPY = `uniform sampler2D uT,uHt;uniform float uCv;void main(){vec4 t=texture(uT,vUv);if(uCv>.5){t.rgb=pow(t.rgb,vec3(2.2));O=vec4(sqrt(t.rgb),texture(uHt,vUv).r);}else O=t;}`;

export const LAYER = { litter: 0, needles: 1, dirt: 2, rock: 3, turf: 4, moss: 5, mud: 6, talus: 7 };

export function makeGround(forge, S, look) {
  const alb = arr(S, S, 8, forge.r), nor = arr(S, S, 8, forge.r), tmp = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const cS = Math.min(1024, S), put = (i, src, ns, r0, r1) => {
    if (typeof src === 'string') { const m = forge.mat(GLSL_NOISE + 'uniform vec3 uA,uB;void main(){' + src + '}', { uA: { value: new THREE.Vector3(...look.rockA) }, uB: { value: new THREE.Vector3(...look.rockB) } }); forge.draw(m, tmp); m.dispose(); }
    else { const a = new THREE.CanvasTexture(src[0]), h = new THREE.CanvasTexture(src[1]); a.generateMipmaps = h.generateMipmaps = false; a.minFilter = h.minFilter = THREE.LinearFilter; const m = forge.mat(COPY, { uT: { value: a }, uHt: { value: h }, uCv: { value: 1 } }); forge.draw(m, tmp); m.dispose(); a.dispose(); h.dispose(); }
    const m1 = forge.mat(COPY, { uT: { value: tmp.texture }, uHt: { value: tmp.texture }, uCv: { value: 0 } }), m2 = forge.mat(NORM, { uT: { value: tmp.texture }, uS: { value: ns * S / 1024 }, uR0: { value: r0 }, uR1: { value: r1 } }); forge.draw(m1, alb, i); forge.draw(m2, nor, i); m1.dispose(); m2.dispose();
  };
  put(0, litterCanvas(cS, look.litter, look.litterTypes, 900, .085, look.seed), 2.6, .95, .72); put(1, needleCanvas(cS, look.seed + 1), 1.6, .95, .85); put(2, G.dirt, 5, .95, .85); put(3, G.rock, 9, .92, .7); put(4, turfCanvas(cS, look.turf, look.seed + 2), 1.8, .95, .75); put(5, G.moss, 6, 1, .85); put(6, G.mud, 6, .55, .8); put(7, G.talus, 7, .95, .75);
  tmp.dispose(); return { alb, nor, dispose() { alb.dispose(); nor.dispose(); } };
}

const B = [ // bark: every pattern repeats cleanly up and around the trunk
  `float a=bf(p,vec2(6.,3.),4);vec3 v=bv(p,vec2(9.,4.),vec2(a*1.5,a*.6));float f=smoothstep(.02,.4,v.y-v.x),n=bf(p,vec2(24.,18.),4);vec3 c=mix(vec3(.06,.048,.04),vec3(.27,.235,.195),f*(.75+n));c=mix(c,vec3(.25,.29,.2),smoothstep(.1,.35,bf(p+.3,vec2(4.,3.),4))*.4);O=vec4(sqrt(max(c,0.)),f*.75+n*.25);`,
  `float a=bf(p,vec2(4.,6.),5),n=bf(p,vec2(16.,40.),4);vec3 c=mix(vec3(.25,.25,.23),vec3(.43,.43,.4),.5+a);c=mix(c,vec3(.17,.19,.15),smoothstep(.12,.3,bf(p+.4,vec2(5.,3.),5))*.7);c*=.92+n*.3;O=vec4(sqrt(c),.5+a*.18+n*.12);`,
  `float a=bf(p,vec2(4.,3.),5);vec2 lq=vec2(p.x*8.+h11(floor(p.y*64.))*9.,p.y*64.);vec2 lf2=fract(lq)-.5;float l=smoothstep(.74,.86,h21(floor(vec2(mod(lq.x,64.),lq.y))))*smoothstep(.5,.1,length(lf2*vec2(.95,1.1)))*(.6+.4*a);float pe=smoothstep(.22,.3,bf(p+.8,vec2(3.,7.),5));vec3 c=mix(vec3(.62,.6,.55),vec3(.8,.79,.75),.5+a);c=mix(c,vec3(.5,.34,.22),pe*.65);c=mix(c,vec3(.1,.085,.075),l*.85);float s=smoothstep(.3,.42,bf(p+.31,vec2(2.,4.),4));c=mix(c,vec3(.07),s*.9);O=vec4(sqrt(c),.5+a*.1+pe*.25-l*.1-s*.2);`,
  `float a=bf(p,vec2(6.,2.),4);vec2 q=vec2(p.x*6.+a*.8,p.y*2.+h11(floor(p.x*6.+a*.8))*3.);vec2 f=fract(q);float e=smoothstep(0.,.12,f.x)*smoothstep(1.,.88,f.x)*smoothstep(0.,.04,f.y),pl=mix(.35,1.,f.y);float n=bf(p,vec2(30.,8.),4);vec3 c=mix(vec3(.07,.06,.05),vec3(.36,.34,.3),e*pl*(.85+n));O=vec4(sqrt(max(c,0.)),e*pl+n*.12);`,
  `float a=bf(p,vec2(6.,4.),4);vec3 v=bv(p,vec2(7.,5.),vec2(a,a*.6));float f=smoothstep(.02,.22,v.y-v.x),n=bf(p,vec2(20.,30.),4);vec3 c=mix(vec3(.07,.045,.035),mix(vec3(.29,.17,.11),vec3(.38,.29,.24),v.z),f*(.8+n*.9));O=vec4(sqrt(max(c,0.)),f*(.65+.3*v.z)+n*.2);`,
  `float a=bf(p,vec2(7.,6.),4);vec3 v=bv(p,vec2(17.,9.),vec2(a*2.4,a*1.6)),w=bv(p+.37,vec2(31.,19.),vec2(a*2.,a));float f=smoothstep(-.05,.34,v.y-v.x)*.62+smoothstep(-.05,.4,w.y-w.x)*.38,n=bf(p,vec2(30.,30.),3);vec3 c=mix(vec3(.105,.075,.06),mix(vec3(.21,.145,.115),vec3(.29,.24,.2),v.z),f*(.85+n));c=mix(c,vec3(.32,.37,.28),smoothstep(.14,.34,bf(p+.9,vec2(4.,3.),5))*.55);O=vec4(sqrt(max(c,0.)),f*(.6+.35*v.z)+n*.2);`,
  `float a=bf(p,vec2(6.,2.),5);float r=abs(bf(p+vec2(a*.04,0.),vec2(13.,2.),4));float f=smoothstep(.02,.24,r),n=bf(p,vec2(24.,24.),4);vec3 c=mix(vec3(.095,.08,.068),vec3(.31,.28,.24),f*(.8+n));c=mix(c,vec3(.36,.39,.31),smoothstep(.16,.32,bf(p+.3,vec2(5.,4.),5))*.5);O=vec4(sqrt(max(c,0.)),f*.7+n*.25);`,
  `float g=bf(p,vec2(40.,2.),4),a=bf(p,vec2(5.,2.),4);float cr=smoothstep(.0,.05,abs(bf(p+.5,vec2(12.,1.),3)));vec3 c=mix(vec3(.2,.165,.13),vec3(.43,.38,.32),.5+g*.8+a*.4);c*=mix(.3,1.,cr);O=vec4(sqrt(max(c,0.)),(.55+g*.4)*mix(.3,1.,cr));`,
];
export function makeBark(forge, S) {
  const alb = arr(S, S, 8, forge.r), nor = arr(S, S, 8, forge.r), tmp = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  B.forEach((s, i) => { const m = forge.mat(GLSL_NOISE + 'void main(){vec2 p=vUv;' + s + '}'); forge.draw(m, tmp); const m1 = forge.mat(COPY, { uT: { value: tmp.texture }, uHt: { value: tmp.texture }, uCv: { value: 0 } }), m2 = forge.mat(NORM, { uT: { value: tmp.texture }, uS: { value: [7, 1.4, 2, 7, 6, 5, 5, 4][i] * S / 512 }, uR0: { value: .98 }, uR1: { value: .82 } }); forge.draw(m1, alb, i); forge.draw(m2, nor, i); m.dispose(); m1.dispose(); m2.dispose(); });
  tmp.dispose(); return { alb, nor };
}

// Tileable helper textures: 2D RGBA noise and 3D cloud noise
export function makeNoise(forge) {
  const n2 = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const m = forge.mat(GLSL_NOISE + `void main(){vec2 p=vUv*8.;vec3 v=pv(vUv*16.,16.);O=vec4(.5+pf(p,8.,5)*.9,.5+pf(p*2.+31.,16.,4)*.9,v.x,.5+pf(p*.5+11.,4.,6)*.9);}`); forge.draw(m, n2); m.dispose();
  const S = 64, d = new Uint8Array(S * S * S * 2), r = rng(5), gr = [], P = 4, N3 = (per) => { const g = new Float32Array(per * per * per * 3); for (let i = 0; i < per * per * per; i++) { let x, y, z, l; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; l = Math.hypot(x, y, z); } while (l > 1 || l < .05); g[i * 3] = x / l; g[i * 3 + 1] = y / l; g[i * 3 + 2] = z / l; } return (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, f = t => t * t * t * (t * (t * 6 - 15) + 10), u = f(fx), v = f(fy), w = f(fz); const D = (a, b, c) => { const i = ((((xi + a) % per + per) % per) + per * ((((yi + b) % per + per) % per) + per * (((zi + c) % per + per) % per))) * 3; return g[i] * (fx - a) + g[i + 1] * (fy - b) + g[i + 2] * (fz - c); }; const L = (a, b, t) => a + (b - a) * t; return L(L(L(D(0, 0, 0), D(1, 0, 0), u), L(D(0, 1, 0), D(1, 1, 0), u), v), L(L(D(0, 0, 1), D(1, 0, 1), u), L(D(0, 1, 1), D(1, 1, 1), u), v), w); }; };
  const o1 = N3(4), o2 = N3(8), o3 = N3(16), o4 = N3(32);
  for (let k = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S, y = j / S, z = k / S, a = o1(x * 4, y * 4, z * 4), b = o2(x * 8, y * 8, z * 8), c = o3(x * 16, y * 16, z * 16), e = o4(x * 32, y * 32, z * 32), q = (i + S * (j + S * k)) * 2; d[q] = clamp(.5 + a * .75 + b * .4 + c * .2) * 255; d[q + 1] = clamp(.5 + b * .55 + c * .45 + e * .35) * 255; }
  const n3 = new THREE.Data3DTexture(d, S, S, S); n3.format = THREE.RGFormat; n3.minFilter = n3.magFilter = THREE.LinearFilter; n3.wrapS = n3.wrapT = n3.wrapR = THREE.RepeatWrapping; n3.needsUpdate = true; return { n2: n2.texture, n3 };
}
