// Puts one stage together and draws it.
import { THREE, clamp, lerp, sstep, damp, nextFrame } from './util.js';
import { U } from './shade.js';
import { Forge, makeGround, makeBark, makeNoise } from './textures.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Forest } from './trees.js';
import { Cover, CARDS } from './cover.js';
import { Post } from './post.js';

export class World {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, stencil: false }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false; r.setClearColor(0, 1); r.info.autoReset = false; r.debug.checkShaderErrors = !!window.LFN_DEBUG;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cam = new THREE.PerspectiveCamera(62, 1.6, .05, 60000); this.f = new Forge(r); this.noise = makeNoise(this.f); this.tex = { bark: makeBark(this.f, q.bark) }; U.uN2.value = this.noise.n2;
    this.sky = new Sky(this.f, this.noise, q); this.scene.add(this.sky.dome, this.sky.sun, this.sky.sun.target); const s = this.sky.sun; s.castShadow = true; s.shadow.mapSize.set(q.shadow, q.shadow); const R = q.shadowR; Object.assign(s.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 420 }); s.shadow.bias = -.00055; s.shadow.normalBias = .06; s.shadow.radius = 1.6; U.uShR.value.set(419, 1 / (2 * R)); U.soft.blk = q.shBlk ?? 7; U.soft.taps = q.shTaps ?? 12; U.soft.leaf = q.shLeaf ?? 5;
    this.terr = new Terrain(this.f, this.tex, q); this.forest = new Forest(this.f, this.tex, q); this.cover = new Cover(this.f, this.tex, q); this.scene.add(this.terr.group, this.forest.group, this.cover.group); this.props = new THREE.Group(); this.scene.add(this.props); this.post = new Post(this.f, q); this.time = 0; this.fr = 0; this.w = {}; this.shafts = .004; this.fx = {}; this.lights = [];
  }
  async load(st, tick = async () => { }) {
    this.st = st; const t = (a, b) => async x => { await tick(lerp(a, b, x)); await nextFrame(); };
    if (this.tex.ground) this.tex.ground.dispose(); this.tex.ground = makeGround(this.f, this.q.ground, st.look); await t(0, .1)(1); this.sky.dome.visible = true;
    await this.terr.build(st, t(.1, .45)); const extra = (st.cards || []).map(c => CARDS[c]); await this.forest.build(st, this.terr, extra, t(.45, .85)); this.cover.build(st, this.terr, this.forest); await t(.85, .92)(1); this.fr = 0; this.post.first = true;
  }
  // wx: live weather state; clock: {doy, lat, hour}
  setSky(clock, wx, instant) {
    const s = this.sky; s.cloudCut = wx.sun ?? 1; s.setWeather(wx, clamp((this.st.alt || 600) / 1000, .05, 2)); s.setTime(clock.doy, clock.lat, clock.hour);
    U.uFog.value.set(wx.hazeD ?? .000022, wx.fog || 0, wx.fogH || 30, wx.fogY ?? 0); U.uSea.value.set(wx.sea ?? -9999, 28, wx.seaK || 0, 0); U.uWet.value = wx.wet || 0; U.uSnow.value = wx.snow || 0; U.uRime.value = wx.rime || 0; U.uRain.value = wx.rain || 0; U.uCloudSh.value = wx.cloudSh ?? sstep(.15, .5, wx.cover) * (1 - sstep(.75, .95, wx.cover)) * (s.night ? 0 : 1); const wa = wx.windDir ?? .6; U.uWind.value.set(Math.cos(wa), Math.sin(wa), (wx.wind ?? 3) / 12, 0); U.uSeason.value = { bare: .22, bud: .55 }[this.st.season] ?? 1;
    if (instant) { this.terr.sunShadow(s.dir); s.now(this.time); }
  }
  resize(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.post.size(w, h); }
  frame(dt, o = {}) {
    const c = this.cam, s = this.sky, sun = s.sun, r = this.r; this.fr++; this.time += dt; U.uTime.value = this.time; c.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(c.matrixWorld); r.info.reset();
    if (!o.freezeSky) s.update(this.time, this.q.skyFrames); if (this.fr % 30 === 2 && !o.freezeSky) this.terr.sunShadow(s.dir);
    this.forest.update(U.uCam.value, this.fr < 3); const R = this.q.shadowR, d = s.dir, f = new THREE.Vector3(); c.getWorldDirection(f); const cx = U.uCam.value.x + f.x * R * .55, cy = U.uCam.value.y - 1.5, cz = U.uCam.value.z + f.z * R * .55; const L = new THREE.Vector3(d[0], Math.max(d[1], .06), d[2]).normalize(); sun.target.position.set(cx, cy, cz); sun.position.set(cx + L.x * 210, cy + L.y * 210, cz + L.z * 210);
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); { const sc = sun.shadow.camera; sc.position.copy(sun.position); sc.lookAt(sun.target.position); sc.updateMatrixWorld(); const tx = 2 * R / this.q.shadow, m = sc.matrixWorldInverse, p = new THREE.Vector3(0, 0, 0).applyMatrix4(m), dx = p.x - Math.round(p.x / tx) * tx, dy = p.y - Math.round(p.y / tx) * tx, X = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 0), Y = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 1); const off = X.multiplyScalar(dx).add(Y.multiplyScalar(dy)); sun.position.add(off); sun.target.position.add(off); }
    sun.castShadow = sun.intensity > .0004; r.shadowMap.needsUpdate = this.fr < 4 || this.fr % (o.shadowEvery || 2) === 0;
    this.post.render(this.scene, c, sun, dt, { shafts: this.shafts, ...this.fx, ...o });
  }
}
