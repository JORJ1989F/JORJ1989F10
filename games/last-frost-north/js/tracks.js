// Boot prints: the last 90 steps, pressed into snow, mud and soft dirt around the walker.
import { THREE } from './util.js';
import { U } from './shade.js';
const N = 90, SIZE = 24;
export class Tracks {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.uTk.value = this.rt.texture; U.uTkC.value.set(0, 0, SIZE); this.L = []; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0; this.g = g;
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uC: { value: new THREE.Vector3() } }, vertexShader: 'in vec4 a;in float b;out vec2 q;out float k;uniform vec3 uC;void main(){q=position.xy*2.;k=b;float s=sin(a.z),c=cos(a.z);vec2 l=position.xy*vec2(.24,.42);vec2 w=a.xy+vec2(-c*l.x*a.w+s*l.y,s*l.x*a.w+c*l.y);vec2 p=(w-uC.xy)/uC.z*2.;gl_Position=vec4(p,0.,1.);}',
      fragmentShader: 'in vec2 q;in float k;out vec4 O;void main(){vec2 p=q*vec2(.12,.21);float w=mix(.036,.049,smoothstep(-.07,.09,p.y));w-=smoothstep(-.005,-.03,p.y)*smoothstep(-.06,-.03,p.y)*.006;float d=length(vec2(max(abs(p.x)-w+.03,0.),max(abs(p.y)-.145+.034,0.)))-.03;float in_=smoothstep(.004,-.004,d);float lug=step(.32,fract(p.y*42.))*step(.16,abs(fract(p.x*14.+.5)-.5));float gap=smoothstep(.006,.0,abs(p.y+.035));float rim=smoothstep(.026,.002,d)*(1.-in_);O=vec4(in_*(.72+.28*lug)*(1.-gap*.5)*k,rim*k,in_*k,1.);}' });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.m); this.clear();
  }
  clear() { this.L = []; this.draw(0, 0); }
  add(x, z, yaw, side, k, cx, cz) { this.L.push([x, z, yaw, side, k]); if (this.L.length > N) this.L.shift(); this.draw(cx, cz); }
  draw(cx, cz) { this.L.forEach((p, i) => { this.a.setXYZW(i, p[0], p[1], p[2], p[3]); this.b.setX(i, p[4] * Math.min(1, (i + 1 + (N - this.L.length)) / 14)); }); this.a.needsUpdate = this.b.needsUpdate = true; this.g.instanceCount = this.L.length; this.m.material.uniforms.uC.value.set(cx, cz, SIZE); U.uTkC.value.set(cx, cz, SIZE); const r = this.r, o = r.getRenderTarget(), au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0, 1); r.clear(); r.render(this.s, this.cam); r.setClearColor(c, a); r.setRenderTarget(o); r.shadowMap.needsUpdate = nu; }
}
