// Renderer: sky, sun, shadows and the full-screen image pipeline.
import * as THREE from 'three';
import { U } from './materials.js';
import { clamp } from './util.js';

export const R = {
  renderer: null, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(50, 16 / 9, 0.25, 4000),
  dustScene: new THREE.Scene(), sun: null, W: 1280, H: 720, scale: 1, mode: 'auto4k', shadowDirty: true,
  quality: { tex: 2048, shadow: 4096, msaa: 4, ao: true, shafts: true, bloom: true, puff: 256, sky: 3072, dustDiv: 2 },
  exposure: 1, shocks: [], flash: 0, hurt: 0, grade: null,
};

// Shadows as the real sun makes them: sharp where a thing touches the ground, softer the further the shadow falls.
const SMAP = THREE.ShaderChunk.shadowmap_pars_fragment;
export const shadowTaps = (a, b) => { THREE.ShaderChunk.shadowmap_pars_fragment = SMAP.replace(/if \( frustumTest \) \{[\s\S]*?#endif\s*\}/, `
  vec2 tx=vec2(1.)/shadowMapSize; vec3 sdx=dFdx(shadowCoord.xyz),sdy=dFdy(shadowCoord.xyz); float sdt=sdx.x*sdy.y-sdx.y*sdy.x; vec2 sgr=abs(sdt)>1e-14?vec2(sdy.y*sdx.z-sdx.y*sdy.z,sdx.x*sdy.z-sdy.x*sdx.z)/sdt:vec2(0.);
  if(frustumTest){ float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float bz=0.,bn=0.,sr=clamp(shadowRadius*.09,2.5*tx.x,26.*tx.x);
    for(int k=0;k<${a};k++){ float a=(float(k)+ign)*2.39996; vec2 o=vec2(cos(a),sin(a))*sqrt((float(k)+.5)/${a}.)*sr; float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+o)); if(d<shadowCoord.z+clamp(dot(sgr,o),-.0016,.0004)){ bz+=d; bn+=1.; } }
    if(bn>${a}.-.5)shadow=0.; else if(bn>.5){ float pen=clamp((shadowCoord.z-bz/bn)*shadowRadius,1.15*tx.x,26.*tx.x),s=0.; for(int k=0;k<${b};k++){ float a=(float(k)+ign)*2.39996; vec2 o=vec2(cos(a),sin(a))*sqrt((float(k)+.5)/${b}.)*pen; s+=texture2DCompare(shadowMap,shadowCoord.xy+o,shadowCoord.z+clamp(dot(sgr,o),-.0016,.0004)); } shadow=s/${b}.; } }`); };
shadowTaps(7, 14);

export function initRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false });
  r.setPixelRatio(1); r.toneMapping = THREE.NoToneMapping;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
  r.info.autoReset = false;
  R.renderer = r;
  const sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true;
  R.sun = sun; R.scene.add(sun, sun.target);
  R.fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 0); R.scene.add(R.fill);
  R.scene.background = null;
  buildPost();
  return r;
}

// Lets the graphics card finish what it was given, so loading never queues up seconds of work and freezes the whole browser.
export async function gpuIdle(ms = 6000) {
  if (document.hidden) return; // timers crawl in a background tab
  const gl = R.renderer.getContext(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush(); if (!s) return; for (;;) { await new Promise((q) => setTimeout(q, 3)); const k = gl.clientWaitSync(s, 0, 0); if (k !== gl.TIMEOUT_EXPIRED || performance.now() - t > ms) break; } gl.deleteSync(s);
}

/* ---------- sky ---------- */
const SKY_F = /* glsl */`precision highp float; varying vec2 vUv;
uniform vec3 sun,zen,hor,sunC,gnd,clit,cdark; uniform float cov,haze,night,cscale;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float den(vec3 p,int o){ float hh=clamp((p.y-1.)/.55,0.,1.); vec3 q=p*vec3(2.3,3.2,2.3)*cscale+vec3(11.,0.,4.); float cv=n3(p*.55+7.)*.6+n3(p*1.3+2.)*.4; float f=0.,a=.5,n=0.; for(int i=0;i<6;i++){ if(i>=o)break; f+=a*n3(q); n+=a; q=q*2.13+vec3(3.1,1.7,5.3); a*=.5; } f/=n; float prof=smoothstep(0.,.08,hh)*pow(1.-hh,.55); float th=mix(.80,.26,cov)-(cv-.5)*.55*(1.-cov*.6); return clamp((f*(.55+.45*prof)+.10*prof-th)*9.*prof,0.,1.); }
void main(){ float th=(vUv.x-.5)*6.2831853,ph=(vUv.y-.5)*3.14159265; vec3 d=vec3(cos(ph)*cos(th),sin(ph),cos(ph)*sin(th));
  float y=max(d.y,0.),mu=dot(d,sun),a=pow(1.-y,3.2+2.*haze); vec3 c=mix(zen,hor,a);
  float hi=0.; float day=1.-night; c+=sunC*(.55*pow(max(mu,0.),6.)*a*.35+.09*pow(max(mu,0.),28.)+.25*pow(max(mu,0.),260.))*(.35+.65*day);
  float disc=smoothstep(.99975,.99993,mu); c+=sunC*disc*mix(26.,2.2,night);
  if(night>.5&&d.y>0.){ vec3 q=floor(d*260.); float s=h31(q); c+=vec3(.9,.95,1.)*step(.9975,s)*fract(s*8131.)*.35*smoothstep(0.,.35,d.y); }
  if(d.y>.015&&cov>.01){ float t0=1./d.y,t1=1.55/d.y,far=smoothstep(15.,4.5,t0); if(far>0.){ float T=1.; vec3 L=vec3(0); const int N=44; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float ds=(t1-t0)/float(N);
    for(int i=0;i<N;i++){ vec3 p=d*(t0+ds*(float(i)+j)); float k=den(p,6); if(k>.01){ float l=0.; for(int s=1;s<=4;s++)l+=den(p+sun*.07*float(s),3); float tr=exp(-l*1.25); float pw=1.-exp(-k*3.); vec3 e=mix(cdark,clit,tr*(.55+.45*pw))+sunC*tr*pow(max(mu,0.),12.)*.35; float al=1.-exp(-k*ds*15.); L+=T*al*e; T*=1.-al; if(T<.02)break; } }
    vec3 cl=L+c*T; c=mix(c,cl,far); } }
  if(d.y>.03&&night<.5&&cov<.8){ vec2 q=d.xz/(d.y+.12)*.55; float w1=n3(vec3(q*vec2(.7,2.6)+vec2(n3(vec3(q*1.3,2.))*1.6,0.),5.)),w2=n3(vec3(q*vec2(2.6,11.)+w1*2.,8.)),w3=n3(vec3(q*vec2(7.,31.)+w2*2.5,3.)); float ci=smoothstep(.50,.95,w1*.62+w2*.26+w3*.12)*smoothstep(.03,.22,d.y); hi=ci*.55; } 
  if(hi>0.)c=mix(c,mix(clit*.72,hor*1.05,.35)+sunC*.12*pow(max(mu,0.),8.),hi*(1.-smoothstep(.55,1.2,dot(c,vec3(.33)))));
  if(d.y<0.)c=mix(hor*.9,gnd,smoothstep(0.,-.09,d.y));
  gl_FragColor=vec4(c,1.); }`;

export async function makeSky(p) {
  const r = R.renderer, w = R.quality.sky, h = w / 2;
  if (R.skyRT) R.skyRT.dispose();
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  const c = (x) => new THREE.Vector3(...x), cool = (x) => { const v = c(x); if (!p.vio) v.y = Math.max(v.y, (v.x + v.z) * 0.495); return v; }; // shade is blue or grey, never pink
  const m = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: SKY_F, depthTest: false,
    uniforms: { sun: { value: c(p.sun).normalize() }, zen: { value: (z => p.zen[2] > p.zen[0] * 2 && p.zen[2] > 0.15 ? z.set(p.zen[0] * 0.62, p.zen[1] * 1.12, p.zen[2] * 0.94) : z)(c(p.zen)) }, hor: { value: c(p.hor) }, sunC: { value: c(p.sunC) }, gnd: { value: c(p.gnd) }, clit: { value: c(p.clit) }, cdark: { value: cool(p.cdark) }, cov: { value: p.cov }, haze: { value: p.haze ?? 0.4 }, night: { value: p.night ? 1 : 0 }, cscale: { value: p.cscale ?? 1 } },
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const nx = 8, ny = 4; rt.scissorTest = true;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { rt.scissor.set((i * w) / nx, (j * h) / ny, w / nx, h / ny); r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(null); await gpuIdle(); }
  rt.scissorTest = false; r.setRenderTarget(null); m.dispose(); q.geometry.dispose();
  R.skyRT = rt;
  const pm = new THREE.PMREMGenerator(r); const env = pm.fromEquirectangular(rt.texture);
  if (R.envRT) R.envRT.dispose(); R.envRT = env; R.scene.environment = env.texture; R.scene.environmentIntensity = (p.env ?? 1) * (p.night ? 1 : p.cov > 0.8 ? 0.86 : 0.74); pm.dispose();
  if (!R.dome) {
    R.dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: null }, uTime: U.uTime },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; uniform sampler2D t; void main(){ vec3 n=normalize(d); vec2 u=vec2(atan(n.z,n.x)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5); vec2 gx=dFdx(u),gy=dFdy(u); gx.x-=floor(gx.x+.5); gy.x-=floor(gy.x+.5); vec2 q=vec2(textureSize(t,0)); q=.6/q; vec3 c=textureGrad(t,u+q,gx,gy).rgb+textureGrad(t,u-q,gx,gy).rgb+textureGrad(t,u+q*vec2(1.,-1.),gx,gy).rgb+textureGrad(t,u+q*vec2(-1.,1.),gx,gy).rgb; gl_FragColor=vec4(c*.25,1.); }',
    }));
    R.dome.frustumCulled = false; R.dome.renderOrder = -10; R.scene.add(R.dome);
  }
  R.dome.material.uniforms.t.value = rt.texture;
  const S = new THREE.Vector3(...p.sun).normalize(); U.uSun.value.copy(S);
  R.sunDir = S; R.sun.color.setRGB(...p.light); R.sun.intensity = p.power * (p.cov > 0.8 || p.night ? 1.1 : 1.24);
  R.eyeNew = 3; R.eyeI = 0; R.preset = p; R.exposure = p.exposure ?? 1; U.uNight.value = p.night ? 1 : 0; U.uCS.value = p.night || p.cov > 0.72 ? 0 : 0.7 * clamp(p.cov * 2.4, 0, 1);
  setShadowBox(p.shadow || 90, p.center || [0, 0, 0]);
}
export function setShadowBox(r, c) {
  const s = R.sun, S = R.sunDir; s.target.position.set(...c); s.position.set(c[0], c[1], c[2]).addScaledVector(S, 260);
  const k = s.shadow.camera; k.left = -r; k.right = r; k.top = r; k.bottom = -r; k.near = 20; k.far = 520; k.updateProjectionMatrix();
  s.shadow.mapSize.set(R.quality.shadow, R.quality.shadow); s.shadow.bias = -0.00035; s.shadow.normalBias = (r * 2 / R.quality.shadow) * 1.6; s.shadow.radius = ((k.far - k.near) * ((R.preset?.cov ?? 0) > 0.8 ? 0.055 : 0.019)) / (2 * r); // how wide the edge grows for each step of height
  if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; }
  R.shadowDirty = true;
}

/* ---------- post ---------- */
const P = {};
const FS_V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const DEP = `uniform sampler2D tD; uniform vec4 cp; uniform vec2 ifov; // near, far
float lin(float z){ return cp.x*cp.y/(cp.y-z*(cp.y-cp.x)); }
vec3 vpos(vec2 u){ float z=lin(texture2D(tD,u).r); return vec3((u*2.-1.)*ifov*z,-z); }`;
function mat(frag, uni) { return new THREE.ShaderMaterial({ vertexShader: FS_V, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + frag, uniforms: uni, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); }

function buildPost() {
  P.scene = new THREE.Scene(); P.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  P.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); P.quad.frustumCulled = false; P.scene.add(P.quad);
  const cp = { value: new THREE.Vector4() }, ifov = { value: new THREE.Vector2() }, tD = { value: null };
  Object.assign(P, { cp, ifov, tD });
  P.ao = mat(`${DEP}
   #include <packing>
   uniform vec2 px; uniform mat4 invV,shM; uniform sampler2D tSh; uniform float shafts,time;
   void main(){ float z0=texture2D(tD,vUv).r; vec3 p=vpos(vUv); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float ao=1.;
    if(z0<.99999&&-p.z<220.){ vec3 r=vpos(vUv+vec2(px.x,0)),l=vpos(vUv-vec2(px.x,0)),t=vpos(vUv+vec2(0,px.y)),b=vpos(vUv-vec2(0,px.y));
      vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b; vec3 N=normalize(cross(dx,dy)); float o=0.;
      for(int k=0;k<2;k++){ float R=k==0?.55:2.6; vec2 rs=R/(-p.z*ifov)*.5; rs=min(rs,vec2(.16)); if(rs.y>px.y)for(int i=0;i<7;i++){ float a=(float(i)+n)*2.39996+float(k)*1.3,q=sqrt((float(i)+.5)/7.); vec3 s=vpos(vUv+vec2(cos(a),sin(a))*q*rs)-p; float d2=dot(s,s); o+=max(0.,dot(s,N)-.02*R-.0015*-p.z)/(d2+.02*R)*sqrt(d2)*smoothstep(R*R*2.2,R*R*.6,d2)*(k==0?.8:1.); } }
      ao=clamp(1.-o/7.*1.05,0.,1.); }
    float sh=1.; if(shafts>.5){ float D=min(-p.z,190.); vec3 rd=p/max(-p.z,.01); sh=0.; for(int i=0;i<12;i++){ float t=(float(i)+n)/12.; t*=t; vec3 w=(invV*vec4(rd*t*D,1.)).xyz; vec4 q=shM*vec4(w,1.); q.xyz/=q.w; float v=1.; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.)v=step(q.z-.001,unpackRGBAToDepth(texture2D(tSh,q.xy))); sh+=v; } sh/=12.; }
    gl_FragColor=vec4(ao,sh,0.,1.); }`, { tD, cp, ifov, px: { value: new THREE.Vector2() }, invV: { value: new THREE.Matrix4() }, shM: { value: new THREE.Matrix4() }, tSh: { value: null }, shafts: { value: 1 }, time: U.uTime });
  // The eye of the camera: how bright the picture is on the whole, followed with a short delay
  P.lum = mat(`uniform sampler2D t,tDust,tO; uniform float k; void main(){ float s=0.; for(int y=0;y<9;y++)for(int x=0;x<12;x++){ vec2 u=(vec2(float(x),float(y))+.5)/vec2(12.,9.); vec4 d=texture2D(tDust,u); vec3 c=min(texture2D(t,u).rgb,vec3(6.))*(1.-d.a)+d.rgb; s+=log2(max(dot(c,vec3(.2126,.7152,.0722)),.004)); } s/=108.; gl_FragColor=vec4(mix(texture2D(tO,vec2(.5)).r,s,k),0.,0.,1.); }`, { t: { value: null }, tDust: { value: null }, tO: { value: null }, k: { value: 1 } });
  P.blur = mat(`${DEP} uniform sampler2D tA; uniform vec2 dir; void main(){ float z=lin(texture2D(tD,vUv).r); vec2 s=vec2(0); float w=0.; for(int i=-3;i<=3;i++){ vec2 u=vUv+dir*float(i); float k=exp(-float(i*i)*.12)*exp(-abs(lin(texture2D(tD,u).r)-z)/(.02*z+.05)); s+=texture2D(tA,u).rg*k; w+=k; } gl_FragColor=vec4(s/w,0.,1.); }`, { tD, cp, ifov, tA: { value: null }, dir: { value: new THREE.Vector2() } });
  P.down = mat(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(60.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,2.6,l); } return c; }
   void main(){ vec3 c=g(vec2(0))*.125+(g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.125+(g(vec2(-2,0))+g(vec2(2,0))+g(vec2(0,-2))+g(vec2(0,2)))*.0625+(g(vec2(-2,-2))+g(vec2(2,-2))+g(vec2(-2,2))+g(vec2(2,2)))*.03125; gl_FragColor=vec4(max(c,0.),1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  P.up = mat(`uniform sampler2D t,t2; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb+texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb)*2.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv-px*vec2(1,-1)).rgb; gl_FragColor=vec4(c/16.+texture2D(t2,vUv).rgb,1.); }`, { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() } });
  P.comp = mat(`${DEP}
   uniform sampler2D tC,tAO,tDust,tB; uniform vec2 px,dpx; uniform mat4 invV; uniform vec3 fogA,fogS,sunV,tintS,tintH; uniform float fogD,fogH,expo,time,flash,bloom,aoOn,sat,vig,asp; uniform vec3 camP; uniform vec4 sk[3]; uniform vec4 sunS; uniform sampler2D tL,tL0; uniform float adapt;
   // AgX (Troy Sobotka, fit by Benjamin Wrensch): bright things lose their color the way they do on film
   vec3 agx(vec3 v){ v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(v,0.); v=clamp((log2(max(v,1e-8))+12.47393)/16.5,0.,1.); vec3 a=v*v,b=a*a; v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
    float l=dot(v,vec3(.2126,.7152,.0722)); v=max(v-.035,0.)*1.036; v=mix(v,v*v*(3.-2.*v),.30); v=pow(v,vec3(1.52)); l=dot(v,vec3(.2126,.7152,.0722)); v=max(l+(v-l)*1.16,0.); v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v; return pow(clamp(v,0.,1.),vec3(2.2)); }
   float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
   void main(){ vec2 u=vUv; for(int i=0;i<3;i++){ if(sk[i].w>0.){ vec2 q=(vUv-sk[i].xy)*vec2(asp,1.); float d=length(q); float w=exp(-pow((d-sk[i].z)*26.,2.)); u-=q/max(d,.001)*vec2(1./asp,1.)*w*sk[i].w*.02; } }
    vec3 c=texture2D(tC,u).rgb; { vec2 ca=(vUv-.5)*dot(vUv-.5,vUv-.5)*.0034; c.r=texture2D(tC,u+ca).r; c.b=texture2D(tC,u-ca).b; } vec3 n=texture2D(tC,u+vec2(px.x,0)).rgb+texture2D(tC,u-vec2(px.x,0)).rgb+texture2D(tC,u+vec2(0,px.y)).rgb+texture2D(tC,u-vec2(0,px.y)).rgb; vec3 lo=n*.25; vec3 dd=clamp(c-lo,-.25*lo-.01,.25*lo+.01); c=max(c+dd*.32,0.);
    float z=texture2D(tD,u).r; vec3 p=vpos(u); vec4 ao=texture2D(tAO,u); if(aoOn>.5){ float a=ao.r; float l=dot(c,vec3(.3,.6,.1)); c*=mix(a,1.,smoothstep(.6,3.5,l)*.6); }
    vec3 rd=(invV*vec4(normalize(p),0.)).xyz; float dist=z>.99999?1400.:length(p); float hy=camP.y+rd.y*min(dist,1400.); float hm=exp(-max(.5*(hy+camP.y),0.)*fogH); float f=1.-exp(-dist*fogD*hm); if(z>.99999)f*=smoothstep(.16,.0,rd.y); float mu=max(dot(rd,sunV),0.);
    vec3 fc=fogA+fogS*(.25+.75*pow(mu,5.))*mix(.12,1.,ao.g); c=mix(c,fc,clamp(f,0.,1.)); c+=fogS*pow(mu,10.)*.10*(ao.g*ao.g)*smoothstep(4.,90.,dist);
    vec4 ds=vec4(0); for(int y=0;y<2;y++)for(int x=0;x<2;x++)ds+=texture2D(tDust,u+(vec2(float(x),float(y))-.5)*dpx); ds*=.25; c=c*(1.-ds.a)+ds.rgb;
    c+=texture2D(tB,u).rgb*bloom; c+=flash*vec3(1.,.86,.66)*.6; if(sunS.w>0.){ float vis=0.; for(int i=0;i<5;i++){ vec2 o=vec2(cos(float(i)*1.257),sin(float(i)*1.257))*.008*step(.5,float(i)); vis+=step(.99999,texture2D(tD,clamp(sunS.xy+o,.001,.999)).r); } vis*=.2; float dv=texture2D(tDust,clamp(sunS.xy,0.,1.)).a; vis*=(1.-dv)*sunS.w; vec2 e=(vUv-sunS.xy)*vec2(asp,1.); float d=length(e); vec3 sc=normalize(fogS+.001); c+=sc*vis*(.55*exp(-d*7.)+.16*exp(-abs(e.y)*90.)*exp(-abs(e.x)*3.2)); vec2 g=vec2(.5)+(vec2(.5)-sunS.xy)*.62; vec2 h2=(vUv-g)*vec2(asp,1.); c+=sc.bgr*vis*.035*smoothstep(.10,.085,length(h2)); vec2 g3=vec2(.5)+(vec2(.5)-sunS.xy)*1.25; c+=sc.grb*vis*.03*smoothstep(.05,.035,length((vUv-g3)*vec2(asp,1.))); } c*=expo;
    vec2 q=vUv-.5; c*=1.-vig*dot(q,q)*1.35; c*=exp2(clamp((texture2D(tL0,vec2(.5)).r-texture2D(tL,vec2(.5)).r)*.55,-.75,.62)*adapt); c=agx(c*1.95); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c*=mix(tintS,tintH,smoothstep(0.,.75,l));
    c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); c+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*.014; gl_FragColor=vec4(c,1.); }`,
  { tD, cp, ifov, tL: { value: null }, tL0: { value: null }, adapt: { value: 1 }, tC: { value: null }, tAO: { value: null }, tDust: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() }, dpx: { value: new THREE.Vector2() }, invV: P.ao.uniforms.invV, fogA: { value: new THREE.Vector3() }, fogS: { value: new THREE.Vector3() }, sunV: { value: new THREE.Vector3() }, tintS: { value: new THREE.Vector3(1, 1, 1) }, tintH: { value: new THREE.Vector3(1, 1, 1) }, fogD: { value: 0 }, fogH: { value: 0.01 }, expo: { value: 1 }, time: U.uTime, flash: { value: 0 }, bloom: { value: 0.05 }, aoOn: { value: 1 }, sat: { value: 1.05 }, vig: { value: 0.55 }, asp: { value: 1 }, camP: { value: new THREE.Vector3() }, sunS: { value: new THREE.Vector4() }, sk: { value: [0, 1, 2].map(() => new THREE.Vector4()) } });
  R.post = P;
}

export function setTargets(W, H) {
  W = Math.max(320, Math.round(W / 2) * 2); H = Math.max(180, Math.round(H / 2) * 2);
  if (R.rtScene && R.W === W && R.H === H && R.msaaNow === R.quality.msaa) return;
  R.W = W; R.H = H; R.msaaNow = R.quality.msaa;
  for (const k of ['rtScene', 'rtA', 'rtB', 'rtDust']) if (R[k]) { R[k].depthTexture?.dispose(); R[k].dispose(); }
  (R.mips || []).forEach((m) => { m.d.dispose(); m.u.dispose(); });
  const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  R.rtScene = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: R.quality.msaa, depthTexture: dt });
  const h = (d, t) => new THREE.WebGLRenderTarget(Math.max(1, W >> d), Math.max(1, H >> d), { type: t || THREE.UnsignedByteType, depthBuffer: false });
  R.rtA = h(1); R.rtB = h(1);
  const dd = R.quality.dustDiv; R.rtDust = new THREE.WebGLRenderTarget(Math.round(W / dd), Math.round(H / dd), { type: THREE.HalfFloatType, depthBuffer: false });
  if (!R.rtL) R.rtL = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  R.mips = []; for (let i = 1; i <= 6; i++) R.mips.push({ d: h(i, THREE.HalfFloatType), u: h(i, THREE.HalfFloatType) });
}
function pass(m, rt) { P.quad.material = m; R.renderer.setRenderTarget(rt); R.renderer.render(P.scene, P.cam); }

const v3 = new THREE.Vector3();
export function renderFrame(outTarget) {
  const r = R.renderer, c = R.cam, q = R.quality;
  r.info.reset();
  c.aspect = R.W / R.H; c.updateProjectionMatrix(); c.updateMatrixWorld();
  if (R.dome) R.dome.position.copy(c.position);
  if (R.shadowDirty) { r.shadowMap.needsUpdate = true; R.shadowDirty = false; }
  r.setRenderTarget(R.rtScene); r.setClearColor(0, 1); r.clear(); r.render(R.scene, c);
  const th = Math.tan((c.fov * Math.PI) / 360);
  P.tD.value = R.rtScene.depthTexture; P.cp.value.set(c.near, c.far, 0, 0); P.ifov.value.set(th * c.aspect, th);
  P.ao.uniforms.px.value.set(2 / R.W, 2 / R.H); P.ao.uniforms.invV.value.copy(c.matrixWorld);
  P.ao.uniforms.shM.value.copy(R.sun.shadow.matrix); P.ao.uniforms.tSh.value = R.sun.shadow.map ? R.sun.shadow.map.texture : null; P.ao.uniforms.shafts.value = q.shafts && R.sun.shadow.map ? 1 : 0;
  if (q.ao || q.shafts) {
    pass(P.ao, R.rtA);
    P.blur.uniforms.tA.value = R.rtA.texture; P.blur.uniforms.dir.value.set(2 / R.W, 0); pass(P.blur, R.rtB);
    P.blur.uniforms.tA.value = R.rtB.texture; P.blur.uniforms.dir.value.set(0, 2 / R.H); pass(P.blur, R.rtA);
  }
  r.setRenderTarget(R.rtDust); r.setClearColor(0, 0); r.clear();
  if (R.drawDust) { R.drawDust(P); r.setRenderTarget(R.rtDust); r.render(R.dustScene, c); }
  { // light meter
    const U2 = P.lum.uniforms, L = R.rtL, dt = clamp(U.uTime.value - (R.lt ?? -9), 0, 0.2); R.lt = U.uTime.value; U2.t.value = R.rtScene.texture; U2.tDust.value = R.rtDust.texture; if (R.eyeNew > 0) { R.eyeNew--; U2.tO.value = L[1].texture; U2.k.value = 1; pass(P.lum, L[2]); pass(P.lum, L[0]); } else { const o = R.eyeI || 0; U2.tO.value = L[o].texture; U2.k.value = 1 - Math.exp(-dt * 1.3); pass(P.lum, L[1 - o]); R.eyeI = 1 - o; }
    P.comp.uniforms.tL.value = L[R.eyeNew > 0 ? 0 : R.eyeI || 0].texture; P.comp.uniforms.tL0.value = L[2].texture; if (R.eyeNew === 0) { R.eyeNew = -1; } P.comp.uniforms.adapt.value = R.eyeNew < 0 ? 1 : 0;
  }
  if (q.bloom) {
    let src = R.rtScene.texture, w = R.W, h = R.H;
    R.mips.forEach((m, i) => { P.down.uniforms.t.value = src; P.down.uniforms.px.value.set(1 / w, 1 / h); P.down.uniforms.first.value = i ? 0 : 1; pass(P.down, m.d); src = m.d.texture; w = m.d.width; h = m.d.height; });
    let up = R.mips[5].d; for (let i = 4; i >= 0; i--) { P.up.uniforms.t.value = up.texture; P.up.uniforms.t2.value = R.mips[i].d.texture; P.up.uniforms.px.value.set(1 / up.width, 1 / up.height); pass(P.up, R.mips[i].u); up = R.mips[i].u; }
  }
  const u = P.comp.uniforms, p = R.preset || {};
  u.tC.value = R.rtScene.texture; u.tAO.value = R.rtA.texture; u.tDust.value = R.rtDust.texture; u.tB.value = R.mips[0].u.texture; u.px.value.set(1 / R.W, 1 / R.H); u.dpx.value.set(1 / R.rtDust.width, 1 / R.rtDust.height);
  { const f = p.fogA || [0.5, 0.55, 0.6]; u.fogA.value.set(f[0], p.vio ? f[1] : Math.max(f[1], (f[0] + f[2]) * 0.49), f[2]); } u.fogS.value.set(...(p.fogS || [0.3, 0.27, 0.2])); u.fogD.value = p.fogD ?? 0.0012; u.fogH.value = p.fogH ?? 0.012; u.sunV.value.copy(R.sunDir || v3.set(0, 1, 0));
  u.expo.value = R.exposure; u.flash.value = R.flash; u.bloom.value = q.bloom ? (p.bloom ?? 0.05) : 0; u.aoOn.value = q.ao ? 1 : 0; u.sat.value = (p.sat ?? 1.06) * 0.9; u.asp.value = c.aspect; u.camP.value.copy(c.position);
  if (p.tintS) u.tintS.value.set(p.tintS[0], p.vio ? p.tintS[1] : Math.max(p.tintS[1], (p.tintS[0] + p.tintS[2]) / 2), p.tintS[2]); else u.tintS.value.set(1, 1, 1);
  if (p.tintH) u.tintH.value.set(...p.tintH); else u.tintH.value.set(1, 1, 1);
  for (let i = 0; i < 3; i++) {
    const s = R.shocks[i], k = u.sk.value[i];
    if (!s) { k.w = 0; continue; }
    v3.copy(s.p).project(c); const d = c.position.distanceTo(s.p); k.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, (s.r / (d * th)) * 0.5, v3.z < 1 ? s.k : 0);
  }
  { const S = R.sunDir; if (S && !p.night) { v3.copy(c.position).addScaledVector(S, 1000).project(c); const on = v3.z < 1 && Math.abs(v3.x) < 1.15 && Math.abs(v3.y) < 1.15; u.sunS.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, 0, on ? (p.cov > 0.8 ? 0.15 : 1) : 0); } else u.sunS.value.w = 0; }
  pass(P.comp, outTarget || null);
  r.setRenderTarget(null);
}

// Renders one still at exactly 3840 x 2160 and returns it as a PNG blob.
export async function photo4k() {
  const W = R.W, H = R.H, r = R.renderer, w = 3840, h = 2160, ms = R.quality.msaa; R.quality.msaa = G4K() ? ms : 0; try { return await photo2(W, H, r, w, h); } finally { R.quality.msaa = ms; setTargets(W, H); r.setSize(R.W, R.H, false); }
}
const G4K = () => R.quality.tex >= 2048; // the big picture skips edge smoothing on smaller cards: four times the memory for little gain at this size
async function photo2(W, H, r, w, h) {
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  setTargets(w, h); renderFrame(rt);
  const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  x.putImageData(im, 0, 0);
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}

// Chooses the internal picture size. "4K" is a true 3840 x 2160 pixel budget, whatever the window size.
export const RES = { '720p': [1280, 720], '1080p': [1920, 1080], '1440p': [2560, 1440], '4k': [3840, 2160], auto4k: [3840, 2160] };
export function applySize() { // a size is the sharpness of a whole screen; a smaller window gets its share of the dots
  if (R.film) { setTargets(...R.film); R.renderer.setSize(R.W, R.H, false); return; } // a film is being made at its own size
  const B = window.Box, w = B.w || 1280, h = B.h || 720, [rw, rh] = RES[R.mode] || RES['1080p'], sw = Math.max(w, screen.width || w), sh = Math.max(h, screen.height || h), dpr = window.devicePixelRatio || 1;
  let px = rw * rh * Math.min(1, (w * h) / (sw * sh)); if (R.mode === 'auto4k') { const dots = w * h * dpr * dpr, small = (sw * sh * dpr * dpr) / 4; px = Math.min(px, dots * 2.25, Math.max(dots, small)); /* up to half the screen the count stays the same, so a bigger window is no slower */ R.min = Math.min(1, Math.sqrt(230400 / px)); px *= Math.max(R.scale, R.min) ** 2; }
  const asp = w / h; let H = Math.sqrt(px / asp), W = H * asp; if (Math.abs(asp - 16 / 9) < 0.02 && w >= sw - 8 && R.mode !== 'auto4k') { W = rw; H = rh; } const lim = Math.min(8192, R.renderer.capabilities.maxTextureSize), k = Math.min(1, lim / W, lim / H);
  setTargets(W * k, H * k); R.renderer.setSize(R.W, R.H, false);
}
let ft = 16, still = 0;
export function autoScale(dt, ready, capped) { // capped: running at 30 on purpose, so only time beyond that counts as slow
  if (R.mode !== 'auto4k' || !ready) return;
  ft += (clamp(dt * 1000 - (capped ? 16.7 : 0), 4, 90) - ft) * 0.05; still += dt; if (still < 1.4) return;
  let s = R.scale; if (ft > 27) s *= ft > 45 ? 0.72 : 0.86; else if (!capped && ft < 17.4 && s < 1) s *= 1.09;
  s = clamp(s, R.min || 0.3, 1); if (Math.abs(s - R.scale) > 0.02) { R.scale = s; applySize(); ft = 20; } still = 0;
}
