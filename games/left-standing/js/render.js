// Sky, sun, cascaded shadows, ambient occlusion, shadow-mapped light shafts, bloom, auto exposure, 4K output.
import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';

export const QUALITY = {
  low:    { label: 'Low', px: 0.75, max: 1280 * 720, tex: 512, shadow: 1024, casc: 2, far: 110, msaa: 0, ao: 0, shafts: 0, aniso: 2, grass: 5000, trees: .35, debris: .35, pom: false, sky: 768, probe: 8 },
  medium: { label: 'Medium', px: 1, max: 1920 * 1080, tex: 1024, shadow: 1536, casc: 3, far: 170, msaa: 2, ao: 8, shafts: 16, aniso: 4, grass: 16000, trees: .6, debris: .65, pom: false, sky: 1024, probe: 10 },
  high:   { label: 'High', px: 1.25, max: 2560 * 1440, tex: 1024, shadow: 2048, casc: 3, far: 240, msaa: 4, ao: 12, shafts: 24, aniso: 8, grass: 36000, trees: 1, debris: 1, pom: true, sky: 2048, probe: 14 },
  uhd:    { label: 'Native 4K', px: 0, fixed: [3840, 2160], tex: 2048, shadow: 3072, casc: 3, far: 280, msaa: 4, ao: 14, shafts: 28, aniso: 16, grass: 52000, trees: 1.2, debris: 1.3, pom: true, sky: 2048, probe: 16 }
};
const V = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const fsq = (fs, un, def = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'precision highp float;precision highp int;varying vec2 vUv;\n' + fs, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), defines: def, depthTest: false, depthWrite: false });

const SKY = /* glsl */`
uniform sampler2D tNoise;uniform vec3 sun,gnd;uniform float cov,dens,haze,night,cseed,csteps;
const float PI=3.14159265;
float vn(vec3 x){vec3 p=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec4 r=vec4(0);for(int z=0;z<2;z++){vec2 b=p.xy+vec2(37.,17.)*(p.z+float(z));float a00=textureLod(tNoise,(b+.5)/256.,0.).a,a10=textureLod(tNoise,(b+vec2(1.5,.5))/256.,0.).a,a01=textureLod(tNoise,(b+vec2(.5,1.5))/256.,0.).a,a11=textureLod(tNoise,(b+1.5)/256.,0.).a;float v=mix(mix(a00,a10,f.x),mix(a01,a11,f.x),f.y);if(z==0)r.x=v;else r.y=v;}return mix(r.x,r.y,f.z);}
float cl(vec3 p,int o){vec3 q=p*.00042+cseed;float s=0.,a=.55;for(int i=0;i<6;i++){if(i>=o)break;s+=a*vn(q);q=q*2.17+vec2(3.1,1.7).xyx;a*=.48;}float h=clamp((p.y-1300.)/1700.,0.,1.);float sh=smoothstep(0.,.12,h)*(1.-smoothstep(.45,1.,h));return max(0.,s-(1.02-cov*.62))*sh*dens;}
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 atm(vec3 d,vec3 s,out vec3 tr){vec3 o=vec3(0.,6371e3+60.,0.);float t=rs(o,d,6471e3).y;vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6),R=vec3(0),M=vec3(0);float bM=5e-6*haze,or=0.,om=0.;float ds=t/20.;float mu=dot(d,s);
 for(int i=0;i<20;i++){vec3 p=o+d*(float(i)+.5)*ds;float h=length(p)-6371e3;float hr=exp(-h/8000.)*ds,hm=exp(-h/1200.)*ds;or+=hr;om+=hm;float tl=rs(p,s,6471e3).y,dl=tl/6.,lr=0.,lm=0.;bool sh=false;for(int j=0;j<6;j++){vec3 q=p+s*(float(j)+.5)*dl;float hh=length(q)-6371e3;if(hh<-200.){sh=true;break;}lr+=exp(-hh/8000.)*dl;lm+=exp(-hh/1200.)*dl;}
  if(!sh){vec3 a=exp(-(bR*(or+lr)+bM*1.1*(om+lm)+vec3(.65e-6,1.881e-6,.085e-6)*(or+lr)));R+=a*hr;M+=a*hm;}}
 tr=exp(-(bR*or+bM*1.1*om));float g=.76;float pr=3./(16.*PI)*(1.+mu*mu),pm=3./(8.*PI)*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*min(mu,.9995),1.5));return 20.*(R*bR*pr+M*bM*pm);}
vec3 sunT(vec3 s){vec3 t;atm(normalize(vec3(s.x,max(s.y,.01),s.z)),s,t);return t*smoothstep(-.09,.03,s.y);}
void main(){float ph=(vUv.x-.5)*2.*PI,th=(vUv.y-.5)*PI;vec3 d=vec3(cos(th)*cos(ph),sin(th),cos(th)*sin(ph));vec3 dd=normalize(vec3(d.x,max(d.y,.004),d.z));vec3 tr;vec3 c=atm(dd,sun,tr);
 vec3 sT=sunT(sun)*20.;vec3 zen;vec3 am=atm(vec3(0.,1.,0.),sun,zen)*1.6+vec3(.0025,.0035,.006)*night;
 c+=night*vec3(.0016,.0026,.0052)*(1.+.6*(1.-dd.y));
 if(dd.y>.015&&cov>.02){float t0=1300./dd.y,t1=3000./dd.y;t0=min(t0,42000.);t1=min(t1,t0+9000.);float N=csteps;float st=(t1-t0)/N;float T=1.;vec3 L=vec3(0);float mu=dot(dd,sun);float g=.6,pf=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.0796+.05;
  float j=textureLod(tNoise,(floor(gl_FragCoord.xy)+.5)/256.,0.).a;for(float i=0.;i<64.;i++){if(i>=N||T<.02)break;vec3 p=dd*(t0+(i+j)*st);float de=cl(p,6);if(de>.0005){float od=0.;for(int k=1;k<5;k++)od+=cl(p+normalize(vec3(sun.x,max(sun.y,.12),sun.z))*float(k*k)*55.,3)*float(2*k-1)*55.;float be=exp(-od*.022)+.22*exp(-od*.006);float hh=clamp((p.y-1300.)/1700.,0.,1.);vec3 e=sT*pf*be*1.5+am*(.35+.75*hh);float a=1.-exp(-de*st*.022);L+=T*a*e;T*=1.-a;}}
  float ho=exp(-t0*.000045*haze);ho*=smoothstep(.015,.09,dd.y);c=mix(c,c*T+L,ho);}
 if(d.y<0.){vec3 h=c;vec3 gg=gnd*(am*.9+sT*max(sun.y,0.)*.10);c=mix(h,gg,smoothstep(0.,-.06,d.y));}
 gl_FragColor=vec4(min(c,vec3(60.)),1.);}`;

export class Renderer {
  constructor(canvas, q) {
    this.q = QUALITY[q]; this.qName = q;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    this.maxTex = r.capabilities.maxTextureSize; this.float = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(68, 1.6, 0.12, 14000);
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fs.frustumCulled = false; this.fscene = new THREE.Scene(); this.fscene.add(this.fs); this.fcam = new THREE.Camera();
    this.csm = new CSM({ maxFar: this.q.far, cascades: this.q.casc, mode: 'custom', customSplitsCallback: (n, near, far, t) => { const s = n === 2 ? [.16, 1] : [.07, .30, 1]; t.push(...s); }, parent: this.scene, shadowMapSize: this.q.shadow, lightDirection: new THREE.Vector3(-1, -1, -1).normalize(), camera: this.camera, lightIntensity: 1, lightNear: 1, lightFar: 1600, lightMargin: 420, shadowBias: -0.00012 });
    this.csm.fade = false; this.csm.lights.forEach((l, i) => { l.shadow.normalBias = [.025, .07, .22][i]; l.shadow.radius = 1.6; });
    this.torch = new THREE.SpotLight('#fff1da', 0, 70, .62, 1, 1.5); this.torch.castShadow = true; this.torch.shadow.mapSize.set(this.q.shadow >> 1, this.q.shadow >> 1); this.torch.shadow.camera.near = .25; this.torch.shadow.bias = -.0006; this.torch.shadow.normalBias = .02; this.torch.shadow.autoUpdate = false; this.torch.shadow.needsUpdate = true; this.scene.add(this.torch, this.torch.target);
    this.env = { hour: 16.5, cov: .45, haze: 1.4, fog: .0007, fogK: .02, wet: 0, rain: 0, snow: 0, night: 0, lat: 45, seed: 3 };
    this.exposure = 1; this.expBias = 1; this.sunC = new THREE.Color(); this.sunD = new THREE.Vector3(0, 1, 0); this.time = 0; this.grade = { sat: .92, con: 1.04, tint: new THREE.Vector3(1, 1, 1) };
    this.mats = {}; this.initPost(); this.initSky();
  }
  setMaterials(M) { this.M = M; M.csm = this.csm; }
  pass(m, rt) { this.fs.material = m; this.r.setRenderTarget(rt); this.r.render(this.fscene, this.fcam); }
  initPost() {
    this.pAO = fsq(/* glsl */`uniform highp sampler2D tD;uniform mat4 iP;uniform vec4 pr;uniform vec2 px;uniform float fr;
     vec3 P(vec2 u){u=(floor(u/px)+.5)*px;float z=texture2D(tD,u).r;vec4 p=iP*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
     void main(){vec2 c0=(floor(vUv/px+.25)+.5)*px;vec3 p=P(c0);if(p.z<-900.){gl_FragColor=vec4(1.);return;}vec3 r1=P(c0+vec2(px.x,0.))-p,r2=p-P(c0-vec2(px.x,0.)),u1=P(c0+vec2(0.,px.y))-p,u2=p-P(c0-vec2(0.,px.y));vec3 dx=abs(r1.z)<abs(r2.z)?r1:r2,dy=abs(u1.z)<abs(u2.z)?u1:u2;vec3 n=normalize(cross(dx,dy));
      ivec2 q4=ivec2(gl_FragCoord.xy)&3;float ig=fract((float((((q4.x+q4.y)&3)<<2)+q4.x)+.5)/16.+fr*.618);float R=1.25;float sr=clamp(R*pr.x/-p.z,.004,.22);float o=0.;const float N=float(NS);
      for(float i=0.;i<N;i++){float a=(i+ig)*2.39996+ig*6.283,l=sqrt((i+.5)/N);l*=l;vec2 u=c0+vec2(cos(a),sin(a)*pr.y)*sr*(l+.02);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;vec3 v=P(u)-p;float d2=dot(v,v),d=max(dot(v,n)-.012-.0012*-p.z,0.);float f=max(R*R-d2,0.);o+=f*f*f*d/(d2+.012);}
      float a=max(0.,1.-o*5.2/(R*R*R*R*R*R*N)*1.15);gl_FragColor=vec4(a,-p.z,0.,1.);}`, { tD: null, iP: new THREE.Matrix4(), pr: new THREE.Vector4(), px: new THREE.Vector2(), fr: 0 }, { NS: Math.max(4, this.q.ao) });
    this.pBlur = fsq(/* glsl */`uniform sampler2D tA;uniform vec2 px;void main(){vec4 c=texture2D(tA,vUv);float s=0.,w=0.;for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec4 a=texture2D(tA,vUv+vec2(x,y)*px);float k=1./(1.+abs(a.g-c.g)*(40./max(c.g,1.)));s+=a.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`, { tA: null, px: new THREE.Vector2() });
    this.pShaft = fsq(/* glsl */`uniform highp sampler2D tD;uniform sampler2D s0,s1,s2;uniform mat4 m0,m1,m2,iP,iV;uniform vec3 cam;uniform vec3 br;uniform float fr,far,k;
     float ud(vec4 v){return dot(v,vec4(255./256.,255./65536.,255./16777216.,1./16777216.));}
     float vis(vec3 w,float z){vec4 c;float d;if(z<br.x){c=m0*vec4(w,1.);c.xyz/=c.w;d=ud(texture2D(s0,c.xy));}else if(z<br.y){c=m1*vec4(w,1.);c.xyz/=c.w;d=ud(texture2D(s1,c.xy));}else{c=m2*vec4(w,1.);c.xyz/=c.w;d=ud(texture2D(s2,c.xy));}if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.))))return 1.;return step(c.z-.0004,d);}
     void main(){float z=texture2D(tD,vUv).r;vec4 p=iP*vec4(vec3(vUv,z)*2.-1.,1.);p.xyz/=p.w;vec3 w=(iV*vec4(p.xyz,1.)).xyz;vec3 r=w-cam;float L=length(r);r/=L;float zf=-p.z/L;L=min(L,far);float ig=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))+fr*.618));const float N=float(NS);float s=0.,W=0.;
      for(float i=0.;i<N;i++){float a=(i+ig)/N;float t=L*a*a;float dt=2.*L*a/N;vec3 q=cam+r*t;s+=vis(q,t*zf)*dt*exp(-t*k)*exp(-max(q.y,0.)*.012);}
      gl_FragColor=vec4(s,-p.z,0.,1.);}`, { tD: null, s0: null, s1: null, s2: null, m0: new THREE.Matrix4(), m1: new THREE.Matrix4(), m2: new THREE.Matrix4(), iP: new THREE.Matrix4(), iV: new THREE.Matrix4(), cam: new THREE.Vector3(), br: new THREE.Vector3(), fr: 0, far: 120, k: .01 }, { NS: Math.max(6, this.q.shafts) });
    this.pDown = fsq(/* glsl */`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0);float W=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);float w=(2.-abs(o.x))*(2.-abs(o.y));vec3 s=min(texture2D(t,vUv+o*px).rgb,vec3(80.));if(th>0.)w/=1.+dot(s,vec3(.3,.6,.1))*.6;c+=s*w;W+=w;}gl_FragColor=vec4(max(c/W,vec3(0.)),1.);}`, { t: null, px: new THREE.Vector2(), th: 0 });
    this.pUp = fsq(/* glsl */`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);c+=texture2D(t,vUv+o*px).rgb*(2.-abs(o.x))*(2.-abs(o.y));}gl_FragColor=vec4(mix(texture2D(b,vUv).rgb,c/16.,k),1.);}`, { t: null, b: null, px: new THREE.Vector2(), k: .55 });
    this.pLum = fsq(/* glsl */`uniform sampler2D t,old;uniform float dt;void main(){float s=0.,W=0.;for(int y=0;y<12;y++)for(int x=0;x<12;x++){vec2 u=(vec2(x,y)+.5)/12.;float w=exp(-dot(u-.5,u-.5)*5.);s+=log(max(dot(texture2D(t,u).rgb,vec3(.2126,.7152,.0722)),1e-4))*w;W+=w;}float l=exp(s/W);float o=texture2D(old,vec2(.5)).r;if(!(o>0.)||o>1e4)o=l;gl_FragColor=vec4(mix(o,l,dt));}`, { t: null, old: null, dt: 1 });
    this.pComp = fsq(/* glsl */`uniform sampler2D t,ao,sh,bl,lm;uniform vec3 sunC,sunV,tint;uniform float eb,sat,con,ph,shk,time,hand;uniform vec2 px;uniform mat4 iP;uniform float aoOn,shOn,rainA;
     vec3 agx(vec3 c){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);c=m*c;c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;return c;}
     vec3 agxE(vec3 c){const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);c=m*c;return max(c,0.);}
     void main(){vec2 q=vUv-.5;float r2=dot(q,q);vec3 c;vec2 ca=q*r2*.0035;c.r=texture2D(t,vUv-ca).r;c.g=texture2D(t,vUv).g;c.b=texture2D(t,vUv+ca).b;
      if(aoOn>.5){float a=texture2D(ao,vUv).r;float l=dot(c,vec3(.3,.6,.1));c*=mix(a,1.,clamp(l*.05,0.,.55));}
      vec4 v=iP*vec4(q*2.,1.,1.);vec3 vd=normalize(v.xyz);if(shOn>.5){float mu=dot(vd,sunV);float g=.72,hg=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.0796+.02;c+=sunC*texture2D(sh,vUv).r*hg*shk;}
      vec3 b=texture2D(bl,vUv).rgb;c=mix(c,b,.055+.05*rainA);float L=texture2D(lm,vec2(.5)).r;float key=.17*mix(.42,1.,smoothstep(.002,.25,L));float ex=key/max(L,.004)*eb;c*=ex;c*=1.-r2*.55;c*=tint;
      c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,sat)-.5,vec3(-.5))*con*1.10+.5;l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.12);c=agxE(clamp(c,0.,1.));gl_FragColor=vec4(clamp(c,0.,1.),1.);}`, { t: null, ao: null, sh: null, bl: null, lm: null, sunC: new THREE.Color(), sunV: new THREE.Vector3(), tint: new THREE.Vector3(1, 1, 1), eb: 1, sat: .95, con: 1.03, ph: 0, shk: .01, time: 0, hand: 0, px: new THREE.Vector2(), iP: new THREE.Matrix4(), aoOn: 1, shOn: 1, rainA: 0 });
    this.pFinal = fsq(/* glsl */`uniform sampler2D t;uniform vec2 px;uniform float time,sharp,grain,k,fx,flip;
     float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
     void main(){vec2 u=vUv;if(flip>.5)u.y=1.-u.y;vec3 c=texture2D(t,u).rgb*k;
      if(fx>.5){vec3 nw=texture2D(t,u+vec2(-1,-1)*px).rgb,ne=texture2D(t,u+vec2(1,-1)*px).rgb,sw=texture2D(t,u+vec2(-1,1)*px).rgb,se=texture2D(t,u+px).rgb;float a=lu(nw),b=lu(ne),d=lu(sw),e=lu(se),m=lu(c),mn=min(m,min(min(a,b),min(d,e))),mx=max(m,max(max(a,b),max(d,e)));vec2 dir=vec2(-((a+b)-(d+e)),(a+d)-(b+e));float rd=max((a+b+d+e)*.03125,.0078);float rm=1./(min(abs(dir.x),abs(dir.y))+rd);dir=clamp(dir*rm,-8.,8.)*px;vec3 A=.5*(texture2D(t,u+dir*(-.1667)).rgb+texture2D(t,u+dir*.1667).rgb),B=A*.5+.25*(texture2D(t,u-dir*.5).rgb+texture2D(t,u+dir*.5).rgb);float lb=lu(B);c=(lb<mn||lb>mx)?A:B;}
      if(sharp>0.){vec3 a=texture2D(t,u+vec2(px.x,0.)).rgb*k,b=texture2D(t,u-vec2(px.x,0.)).rgb*k,d=texture2D(t,u+vec2(0.,px.y)).rgb*k,e=texture2D(t,u-vec2(0.,px.y)).rgb*k;vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));vec3 am=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.));vec3 w=-am*sharp;c=(c+(a+b+d+e)*w)/(1.+4.*w);}
      float g=h(gl_FragCoord.xy+fract(time)*vec2(971.,613.))+h(gl_FragCoord.xy*1.7+fract(time*1.3)*vec2(331.,877.))-1.;c+=g*grain*(1.-.6*lu(c));gl_FragColor=vec4(clamp(c,0.,1.),1.);}`, { t: null, px: new THREE.Vector2(), time: 0, sharp: .14, grain: .022, k: 1, fx: 0, flip: 0 });
    this.pAcc = fsq(`uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);}`, { t: null }); this.pAcc.blending = THREE.AdditiveBlending; this.pAcc.transparent = true;
    const L = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.lum = [L(), L()]; this.lumI = 0;
  }
  sizeTargets(w, h, msaa = this.q.msaa) {
    if (this.tw === w && this.th === h && this.tm === msaa) return; for (const k of ['rt', 'ao', 'ao2', 'sh', 'sh2', 'ldr']) this[k]?.dispose(); this.mips?.forEach(m => { m.d.dispose(); m.u?.dispose(); });
    this.tw = w; this.th = h; this.tm = msaa; const hf = { type: THREE.HalfFloatType, depthBuffer: false }, R = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), o);
    this.rt = R(w, h, { type: THREE.HalfFloatType, samples: msaa }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.ao = R(w / 2, h / 2, hf); this.ao2 = R(w / 2, h / 2, hf); const sd = w > 2200 ? 4 : 2.5; this.sh = R(w / sd, h / sd, hf); this.sh2 = R(w / sd, h / sd, hf); this.ldr = R(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push({ d: R(a, b, hf), u: i < 5 ? R(a, b, hf) : null, w: a, h: b }); }
  }
  resize(cw, ch, dpr) {
    const q = this.q; let w, h; if (q.fixed) { const asp = cw / ch; if (asp >= 16 / 9) { w = q.fixed[0]; h = Math.round(w / asp); } else { h = q.fixed[1]; w = Math.round(h * asp); } w = Math.min(w, this.maxTex); h = Math.min(h, this.maxTex); }
    else { const s = Math.min(dpr, 2) * q.px; w = cw * s; h = ch * s; const k = Math.sqrt(q.max / (w * h)); if (k < 1) { w *= k; h *= k; } w *= this.dyn || 1; h *= this.dyn || 1; }
    w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h)); this.r.setSize(w, h, false); this.outW = w; this.outH = h; this.sizeTargets(w, h); this.camera.aspect = cw / ch; this.camera.updateProjectionMatrix(); this.csm.updateFrustums();
  }
  initSky() {
    this.pSky = fsq(SKY, { tNoise: null, sun: new THREE.Vector3(0, 1, 0), gnd: new THREE.Color('#5c5848'), cov: .5, dens: 1, haze: 1.4, night: 0, cseed: 3, csteps: 40 });
    const w = this.q.sky; this.skyRT = new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.skyRT.texture.mapping = THREE.EquirectangularReflectionMapping;
    this.pm = new THREE.PMREMGenerator(this.r);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { t: { value: this.skyRT.texture }, sun: { value: this.sunD }, sc: { value: new THREE.Color() }, night: { value: 0 }, time: { value: 0 }, fog: { value: 0 }, fc: { value: new THREE.Color() }, fs: { value: new THREE.Color() }, cov: { value: .5 } },
      vertexShader: `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*1000.,1.);gl_Position=p.xyww;gl_Position.z=p.w*.9999995;}`,
      fragmentShader: /* glsl */`precision highp float;varying vec3 d;uniform sampler2D t;uniform vec3 sun,sc,fc,fs;uniform float night,time,fog,cov;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      void main(){vec3 v=normalize(d);vec2 u=vec2(atan(v.z,v.x)/6.2831853+.5,asin(clamp(v.y,-1.,1.))/3.14159265+.5);vec3 c=texture2D(t,u,0.).rgb;float m=dot(v,sun);float lum=dot(c,vec3(.3,.6,.1));c+=sc*smoothstep(.99996,.99999,m)*26.*step(0.,v.y)*exp(-cov*2.5);
       if(night>.01&&v.y>0.){vec3 q=v*260.;vec3 i=floor(q);float s=h(i);vec3 f=fract(q)-.5;float st=smoothstep(.985,1.,s)*exp(-dot(f,f)*28.)*(.4+.6*h(i+3.));c+=vec3(.9,.95,1.)*st*night*.10*smoothstep(0.,.25,v.y);vec3 mo=normalize(vec3(-sun.x,.55,-sun.z));float md=dot(v,mo);float disc=smoothstep(.99990,.99992,md);c=mix(c,vec3(.55,.56,.52)*(.6+.4*h(floor(v*900.))),disc*night);c+=vec3(.05,.06,.08)*pow(max(md,0.),400.)*night*.5;}
       float k=fog*exp(-max(v.y,0.)*9.);k=clamp(max(k,fog*fog*.96),0.,1.);float s6=pow(max(m,0.),6.)*.55+pow(max(m,0.),48.)*.45;c=mix(c,mix(fc,fs,s6),k);gl_FragColor=vec4(c,1.);}` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 5; this.scene.add(this.dome);
  }
  readEq(dirs) { // CPU readback of a few sky directions, used for fog colour
    const w = this.skyRT.width, h = this.skyRT.height, b = new Uint16Array(4 * 4 * 4), out = []; for (const d of dirs) { const u = Math.atan2(d.z, d.x) / (2 * Math.PI) + .5, v = Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + .5; const x = Math.min(w - 4, Math.max(0, u * w | 0)), y = Math.min(h - 4, Math.max(0, v * h | 0)); this.r.readRenderTargetPixels(this.skyRT, x, y, 4, 4, b); const c = [0, 0, 0]; for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) c[k] += THREE.DataUtils.fromHalfFloat(b[i * 4 + k]) / 16; out.push(c); } return out;
  }
  updateSky() {
    const e = this.env, a = (e.hour - 12) / 12 * Math.PI, dec = .18, la = e.lat * Math.PI / 180; const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(a)); const az = Math.atan2(Math.sin(a), Math.cos(a) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) + (e.lat >= 0 ? 0 : 0) + (e.az || 0);
    this.sunD.set(-Math.sin(az) * Math.cos(alt) * -1, Math.sin(alt), Math.cos(az) * Math.cos(alt)).normalize(); const sy = this.sunD.y; e.night = THREE.MathUtils.smoothstep(-sy, -.02, .16);
    const u = this.pSky.uniforms; u.tNoise.value = this.M.noise; u.sun.value.copy(this.sunD); u.cov.value = e.cov; u.dens.value = .6 + e.cov * 1.1; u.haze.value = e.haze; u.night.value = e.night; u.cseed.value = e.seed * 1.37; u.csteps.value = this.q.sky >= 2048 ? 48 : 26; if (e.gnd) u.gnd.value.copy(e.gnd); this.pass(this.pSky, this.skyRT);
    const old = this.scene.environment; const rt = this.pm.fromEquirectangular(this.skyRT.texture); this.scene.environment = rt.texture; this.envRT?.dispose(); this.envRT = rt;
    // direct sun or moon
    const am = 1 / (Math.max(sy, 0) + .15 * Math.pow(Math.max(93.885 - (90 - Math.asin(Math.max(sy, -.02)) * 57.3), 3.885), -1.253)); const t = [.05 + .02 * e.haze, .11 + .024 * e.haze, .26 + .03 * e.haze].map(k => Math.exp(-k * Math.min(am, 38)));
    const over = Math.pow(1 - THREE.MathUtils.smoothstep(e.cov, .55, .98), 1.4), day = THREE.MathUtils.smoothstep(sy, -.015, .05); this.moon = day < .01; const dir = new THREE.Vector3();
    if (this.moon) { dir.set(-this.sunD.x, .55, -this.sunD.z).normalize(); this.sunC.setRGB(.055, .07, .10).multiplyScalar(over); } else { dir.copy(this.sunD); dir.y = Math.max(dir.y, .035); dir.normalize(); this.sunC.setRGB(t[0] * 21, t[1] * 20, t[2] * 19).multiplyScalar(over * day * (1 - e.fogT * .8 || 1)); }
    this.lightD = dir; this.csm.lightDirection.copy(dir).negate(); this.csm.lights.forEach(l => { l.color.setRGB(1, 1, 1); l.color.copy(this.sunC); l.intensity = 1; });
    const h1 = new THREE.Vector3(-dir.x, 0, -dir.z).normalize().setY(.035).normalize(), h2 = new THREE.Vector3(dir.z, 0, -dir.x).setY(.05).normalize(), h3 = new THREE.Vector3(dir.x, 0, dir.z).normalize().setY(.06).normalize(); let c; try { c = this.readEq([h1, h2, h3]); } catch { c = [[.4, .45, .5], [.4, .45, .5], [.7, .7, .7]]; }
    const S = this.M.shared; S.uFogH.value.setRGB(...[0, 1, 2].map(i => (c[0][i] + c[1][i]) / 2)); S.uFogS.value.setRGB(...c[2]).lerp(S.uFogH.value, e.cov * .6); if (e.fogTint) S.uFogH.value.multiply(e.fogTint), S.uFogS.value.multiply(e.fogTint);
    S.uSunC.value.copy(this.sunC); S.uSunD.value.copy(this.moon ? dir : this.sunD); S.uFogP.value.set(e.fog, e.fogK, 0, 0); S.uWet.value = e.wet;
    const D = this.dome.material.uniforms; D.sun.value.copy(this.sunD); D.sc.value.setRGB(t[0] * 20, t[1] * 20, t[2] * 20); D.night.value = e.night * (1 - e.cov * .9); D.fog.value = Math.min(1, e.fog * 160); D.fc.value.copy(S.uFogH.value); D.fs.value.copy(S.uFogS.value); D.cov.value = e.cov;
    this.skyDirty = false; this.resetExp = true;
  }
  render(dt, target = null) {
    const r = this.r, c = this.camera; this.time += dt; this.frame = (this.frame || 0) + 1; r.info.reset(); if (this.skyDirty) this.updateSky();
    this.M.shared.uTime.value = this.time; c.updateMatrixWorld(); this.csm.update(); this.dome.material.uniforms.time.value = this.time;
    r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c); this.tris = r.info.render.triangles; this.calls = r.info.render.calls;
    this.post(dt); this.present(target);
  }
  post(dt) {
    const c = this.camera, D = this.rt.depthTexture, w = this.tw, h = this.th, q = this.q, iP = c.projectionMatrixInverse; const T = this.rt.texture;
    if (q.ao) { const u = this.pAO.uniforms; u.tD.value = D; u.iP.value.copy(iP); u.pr.value.set(c.projectionMatrix.elements[0] * .5, w / h, 0, 0); u.px.value.set(1 / w, 1 / h); u.fr.value = this.jit ? this.frame % 32 : 0; this.pass(this.pAO, this.ao); this.pBlur.uniforms.tA.value = this.ao.texture; this.pBlur.uniforms.px.value.set(2 / w, 2 / h); this.pass(this.pBlur, this.ao2); }
    const sm = this.csm.lights.map(l => l.shadow.map?.texture); const shOn = q.shafts && sm.every(Boolean) && this.sunC.r > .002;
    if (shOn) { const u = this.pShaft.uniforms; const n = sm.length; u.tD.value = D; u.s0.value = sm[0]; u.s1.value = sm[1]; u.s2.value = sm[n - 1]; const L = this.csm.lights; u.m0.value.copy(L[0].shadow.matrix); u.m1.value.copy(L[1].shadow.matrix); u.m2.value.copy(L[n - 1].shadow.matrix); u.br.value.set(this.csm.breaks[0] * this.csm.maxFar, this.csm.breaks[1] * this.csm.maxFar, 0); u.iP.value.copy(iP); u.iV.value.copy(c.matrixWorld); u.cam.value.copy(c.position); u.far.value = Math.min(110, this.csm.maxFar * .8); u.fr.value = this.jit ? this.frame % 32 : 0; this.pass(this.pShaft, this.sh); this.pBlur.uniforms.tA.value = this.sh.texture; this.pBlur.uniforms.px.value.set(1.4 / this.sh.width, 1.4 / this.sh.height); this.pass(this.pBlur, this.sh2); }
    let src = T, sw = w, sh = h; this.mips.forEach((m, i) => { const u = this.pDown.uniforms; u.t.value = src; u.px.value.set(1 / sw, 1 / sh); u.th.value = i === 0 ? 1 : 0; this.pass(this.pDown, m.d); src = m.d.texture; sw = m.w; sh = m.h; });
    let up = this.mips[5].d.texture; for (let i = 4; i >= 0; i--) { const u = this.pUp.uniforms; u.t.value = up; u.b.value = this.mips[i].d.texture; u.px.value.set(1 / this.mips[i + 1].w, 1 / this.mips[i + 1].h); u.k.value = .62; this.pass(this.pUp, this.mips[i].u); up = this.mips[i].u.texture; }
    const a = this.lum[this.lumI], b = this.lum[this.lumI ^= 1]; if (!this.lockExp) { const u = this.pLum.uniforms; u.t.value = this.mips[4].d.texture; u.old.value = a.texture; u.dt.value = this.resetExp ? 1 : 1 - Math.exp(-dt * 1.7); this.pass(this.pLum, b); this.resetExp = false; } else this.lumI ^= 1; const lm = this.lum[this.lumI];
    const u = this.pComp.uniforms, e = this.env; u.t.value = T; u.ao.value = this.ao2.texture; u.sh.value = this.sh2.texture; u.bl.value = up; u.lm.value = lm.texture; u.aoOn.value = q.ao ? 1 : 0; u.shOn.value = shOn ? 1 : 0; u.sunC.value.copy(this.sunC); u.sunV.value.copy(this.lightD).transformDirection(c.matrixWorldInverse); u.shk.value = .0015 + e.fog * .8 + (e.dust || 0); u.eb.value = this.expBias; u.sat.value = this.grade.sat; u.con.value = this.grade.con; u.tint.value.copy(this.grade.tint); u.iP.value.copy(iP); u.rainA.value = e.rain;
    this.pass(this.pComp, this.ldr);
  }
  present(target, k = 1, src = this.ldr.texture, flip = 0) { const u = this.pFinal.uniforms; u.t.value = src; u.px.value.set(1 / this.tw, 1 / this.th); u.time.value = this.time % 10; u.k.value = k; u.fx.value = this.q.msaa || src !== this.ldr.texture ? 0 : 1; u.sharp.value = this.q.msaa ? .15 : .10; u.flip.value = flip; this.pass(this.pFinal, target); this.r.setRenderTarget(null); }
  // Supersampled still: many jittered frames averaged at full UHD
  async still(W, H, samples, onStep) {
    const c = this.camera, pw = this.tw, ph = this.th, pm = this.tm, asp = c.aspect, fov = c.fov; const acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }), out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    const L0 = this.csm.lightDirection.clone(); this.lockExp = true; this.jit = true; this.sizeTargets(W, H, 0); c.aspect = W / H; if (asp > c.aspect) c.fov = fov; c.updateProjectionMatrix(); this.csm.updateFrustums(); const r = this.r; r.setRenderTarget(acc); r.setClearColor(0, 0); r.clear();
    for (let i = 0; i < samples; i++) {
      const hx = ((i * .7548776662) % 1) - .5, hy = ((i * .5698402910) % 1) - .5; c.setViewOffset(W, H, hx, hy, W, H); const s = .0048; this.csm.lightDirection.copy(L0).add(new THREE.Vector3(hx * s * 2, hy * s, (hx - hy) * s * 2)).normalize(); this.csm.update(); c.updateMatrixWorld(); this.frame++;
      r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, c); this.post(0); this.pAcc.uniforms.t.value = this.ldr.texture; r.autoClear = false; this.pass(this.pAcc, acc); r.autoClear = true; onStep?.((i + 1) / samples); if (i % 2) await new Promise(f => setTimeout(f));
    }
    this.present(out, 1 / samples, acc.texture, 1); const px = new Uint8ClampedArray(W * H * 4); r.readRenderTargetPixels(out, 0, 0, W, H, px); for (let i = 3; i < px.length; i += 4) px[i] = 255; acc.dispose(); out.dispose();
    c.clearViewOffset(); c.aspect = asp; c.fov = fov; c.updateProjectionMatrix(); this.csm.lightDirection.copy(L0); this.lockExp = false; this.jit = false; this.sizeTargets(pw, ph, pm); this.csm.updateFrustums(); r.setRenderTarget(null);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0); return cv;
  }
}
