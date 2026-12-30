// Sun and moon from the real date, latitude and hour; a physically based sky; volumetric clouds painted into a panorama a strip at a time.
import { THREE, clamp, lerp, sstep, TAU } from './util.js';
import { U, COMMON } from './shade.js';

const ATM = /* glsl */`
const float RG=6360.,RT=6460.;const vec3 BR=vec3(5.802,13.558,33.1)*1e-3;const float BM=3.996e-3;const vec3 BO=vec3(.650,1.881,.085)*1e-3;uniform float uHaze;
void med(float h,out vec3 sr,out float sm,out vec3 ex){float r=exp(-h/8.),m=exp(-h/1.2)*uHaze,o=max(0.,1.-abs(h-25.)/15.);sr=BR*r;sm=BM*m;ex=sr+sm*1.11+BO*o;}
float rs(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R,D=b*b-c;if(D<0.)return -1.;D=sqrt(D);float a=-b-D;return a>0.?a:-b+D;}
vec2 tUv(float r,float mu){float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(r*r-RG*RG,0.));float D=r*r*(mu*mu-1.)+RT*RT,d=max(0.,-r*mu+sqrt(max(D,0.)));float a=RT-r,b=rho+H;return vec2((d-a)/(b-a),rho/H);}
`;
const TRANS = ATM + `void main(){float H=sqrt(RT*RT-RG*RG),rho=H*vUv.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,d=a+vUv.x*(b-a);float mu=d==0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);vec3 o=vec3(0.,r,0.),v=vec3(sqrt(1.-mu*mu),mu,0.);float L=rs(o,v,RT);vec3 t=vec3(0.);for(int i=0;i<40;i++){vec3 p=o+v*L*(float(i)+.5)/40.;vec3 sr,ex;float sm;med(length(p)-RG,sr,sm,ex);t+=ex*L/40.;}O=vec4(exp(-t),1.);}`;
const SMP = `uniform sampler2D uTr,uMs;vec3 Tr(float h,float mu){float r=RG+clamp(h,.001,99.9);float hz=-sqrt(max(0.,1.-(RG/r)*(RG/r)));vec3 t=texture(uTr,tUv(r,max(mu,hz+.0005))).rgb;return t*smoothstep(hz-.0125,hz+.0045,mu);}\n`;
const MS = ATM + SMP + `void main(){float mu=vUv.x*2.-1.,h=vUv.y*99.+.2;vec3 S=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.),o=vec3(0.,RG+h,0.),L=vec3(0.),F=vec3(0.);for(int i=0;i<8;i++)for(int j=0;j<8;j++){float a=(float(i)+.5)/8.*6.2832,c=1.-2.*(float(j)+.5)/8.,s=sqrt(1.-c*c);vec3 d=vec3(cos(a)*s,c,sin(a)*s);float g=rs(o,d,RG),t=rs(o,d,RT);bool hit=g>0.;if(hit)t=g;vec3 T=vec3(1.);for(int k=0;k<20;k++){vec3 p=o+d*t*(float(k)+.5)/20.;float hh=length(p)-RG;vec3 sr,ex;float sm;med(hh,sr,sm,ex);vec3 dt=exp(-ex*t/20.);float ms=dot(normalize(p),S);vec3 sc=(sr+sm);vec3 I=sc*Tr(hh,ms)*.0796;L+=T*(I-I*dt)/ex;F+=T*(sc-sc*dt)/ex;T*=dt;}}L/=64.;F/=64.;O=vec4(L/(1.-F),1.);}`;
const PANO = ATM + SMP + /* glsl */`
uniform sampler3D uN3;uniform sampler2D uN2,uPrev;uniform vec3 uS,uM;uniform float uE,uME,uAlt,uCov,uDens,uBase,uTop,uCir,uT0,uStep,uGloom;uniform vec2 uW;
float uFineK=1.;
float hg(float c,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
vec3 msS(float h,float mu){return texture(uMs,vec2(mu*.5+.5,clamp((h-.2)/99.,0.,1.))).rgb;}
float cd(vec3 p,bool fine){float h=(length(p)-RG-uBase)/(uTop-uBase);if(h<0.||h>1.)return 0.;vec2 q=p.xz+uW*uT0;float big=texture(uN2,q*.021).a;float n=texture(uN3,vec3(q*.075,h*.33+q.x*.013)).r*.72+texture(uN3,vec3(q.yx*.19+.3,h*.7)).r*.28;float cov=uCov+(big-.5)*.55*(1.-abs(uCov*2.-1.));float shape=smoothstep(0.,.14,h)*smoothstep(1.,.45-.2*uCov,h);float d=n*shape-(1.-cov)*.78;if(d<=0.)return 0.;if(fine){float e=texture(uN3,vec3(q*.42,h*1.3)).g;d-=(1.-e)*.2*(1.-d)*uFineK;}return smoothstep(0.,.3,d)*uDens;}
void main(){
 float az=(vUv.x-.5)*6.2831853,e=clamp((vUv.y-.002)/.996,0.,1.);e=e*e*1.5707963;vec3 d=vec3(cos(e)*cos(az),sin(e),cos(e)*sin(az)),o=vec3(0.,RG+uAlt,0.);
 float t=rs(o,d,RT),c=dot(d,uS),cm=dot(d,uM);float pr=.0597*(1.+c*c),pm=mix(hg(c,.8),hg(c,.92),.18),prm=.0597*(1.+cm*cm),pmm=hg(cm,.8);vec3 T=vec3(1.),L=vec3(0.);float pt=0.;
 for(int i=0;i<30;i++){float x=(float(i)+1.)/30.;float nt=t*x*x;float dt=nt-pt;vec3 p=o+d*(pt+dt*.4);pt=nt;float h=length(p)-RG;vec3 sr,ex;float sm;med(h,sr,sm,ex);vec3 u=normalize(p);float ms=dot(u,uS),mm=dot(u,uM);vec3 I=uE*(Tr(h,ms)*(sr*pr+sm*pm)+msS(h,ms)*(sr+sm))+uME*vec3(.75,.88,1.)*(Tr(h,mm)*(sr*prm+sm*pmm)+msS(h,mm)*(sr+sm));vec3 st=exp(-ex*dt);L+=T*(I-I*st)/ex;T*=st;}
 L+=vec3(.0011,.0014,.0021)*.35;
 vec3 amb=textureLod(uPrev,vec2(.5,.85),8.).rgb;float A=1.;
 // high thin cloud
 if(uCir>0.&&d.y>.004){float tc=rs(o,d,RG+9.);vec3 p=o+d*tc;vec2 q=p.xz+uW*uT0*1.7;float n=texture(uN2,vec2(q.x*.006+q.y*.0035,q.y*.021-q.x*.004)).a,m=texture(uN2,vec2(q.x*.03+q.y*.02,q.y*.09)).r,g=texture(uN2,q*.0045+.3).a;float a=smoothstep(.62-uCir*.35,.98-uCir*.1,n*.62+m*.26+g*.34)*.75*uCir;a*=smoothstep(.004,.07,d.y);vec3 u=normalize(p);vec3 S=uE*Tr(9.,dot(u,uS));vec3 cc=S*(hg(c,.7)*1.3+.055)+amb*.75+uME*vec3(.75,.88,1.)*Tr(9.,dot(u,uM))*(hg(cm,.7)+.05);float f=exp(-tc*.0085);cc=mix(L,cc,f);L=mix(L,cc,a);A*=1.-a*.8;}
 if(uCov>0.&&d.y>.001){
  float t0=rs(o,d,RG+uBase),t1=rs(o,d,RG+uTop);if(uAlt>uBase)t0=0.;float mx=min(t1,t0+26.);if(t0<130.){uFineK=1./(1.+t0*.05);float N=uStep;float dt=(mx-t0)/N,j=.35+.3*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 C=vec3(0.);float Tc=1.,dav=0.,wa=0.;
   for(float i=0.;i<N;i++){float tt=t0+dt*(i+j);vec3 p=o+d*tt;float de=cd(p,true);if(de>.001){float h=length(p)-RG;vec3 u=normalize(p);float od=0.;float st=.12,x=0.;for(int k=0;k<4;k++){x+=st;od+=cd(p+uS*x,false)*st;st*=1.9;}
     float mu=dot(u,uS);vec3 S=uE*Tr(h,mu);float ph=mix(hg(c,.72),hg(c,-.2),.35);float be=exp(-od*6.)*ph+exp(-od*1.7)*.045+exp(-od*.5)*.012;float hh=(h-uBase)/(uTop-uBase);vec3 I=S*be*2.7*(.72+.5*hh)+amb*(.3+.85*hh)*uGloom+uME*vec3(.75,.88,1.)*Tr(h,dot(u,uM))*.08;float a=1.-exp(-de*dt*7.);C+=Tc*a*I;dav+=tt*Tc*a;wa+=Tc*a;Tc*=1.-a;if(Tc<.01)break;}}
   if(wa>0.){dav/=wa;float f=exp(-dav*.021);C=mix(L*wa,C,f);L=L*Tc+C;A*=Tc;}}}
 O=vec4(L,A);}`;

const DOME_F = COMMON + /* glsl */`
in vec3 vD;out vec4 O;uniform vec3 uTrueSun,uMoon,uPole;uniform float uNight,uSid,uDisc,uMoonPh;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 rot(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
vec3 stars(vec3 d){vec3 q=rot(d,uPole,-uSid);vec3 r=vec3(0.);for(int L=0;L<3;L++){float g=L==0?34.:L==1?72.:130.;vec3 a=abs(q);float m=max(a.x,max(a.y,a.z));vec2 f=(m==a.x?vec2(q.y,q.z):m==a.y?vec2(q.x,q.z):vec2(q.x,q.y))/m;float fc=m==a.x?sign(q.x):m==a.y?2.*sign(q.y):3.*sign(q.z);vec2 p=f*g,i=floor(p);float h=h2(i+fc*37.+float(L)*91.);if(h>.72){vec2 o=vec2(h2(i+fc*7.1+1.7),h2(i+fc*3.3+8.1))*.7+.15;float D=length(fract(p)-o)/g;float b=pow(h2(i+fc*11.+4.),L==0?3.:6.)*(L==0?1.6:.75);float tw=.8+.2*sin(uTime*(2.+h*7.)+h*60.);r+=mix(vec3(1.,.82,.65),vec3(.7,.84,1.),h2(i+5.))*b*tw*smoothstep(.0016,.0002,D);}}
 float mw=exp(-pow(dot(q,normalize(vec3(.3,.5,.81)))*3.1,2.));vec3 qq=q*1.7;float n=textureLod(uN2,qq.xy+qq.z*.7,1.).a*.6+textureLod(uN2,qq.yz*2.3,1.).r*.4;r+=vec3(.55,.62,.8)*mw*smoothstep(.3,.75,n)*.05;return r;}
vec4 bic(sampler2D t,vec2 q){vec2 s=vec2(textureSize(t,0)),x=q*s-.5,f=fract(x);x-=f;vec2 f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=(w1/g0-.5+x)/s,h1=(w3/g1+1.5+x)/s;h0.y=clamp(h0.y,.0,1.);h1.y=min(h1.y,1.);return (textureLod(t,vec2(h0.x,h0.y),0.)*g0.x+textureLod(t,vec2(h1.x,h0.y),0.)*g1.x)*g0.y+(textureLod(t,vec2(h0.x,h1.y),0.)*g0.x+textureLod(t,vec2(h1.x,h1.y),0.)*g1.x)*g1.y;}
void main(){vec3 d=normalize(vD);vec2 pq=panoUv(d);{vec2 cl=d.xz/max(d.y+.12,.06);float a=textureLod(uN2,cl*.31+uTime*.0006,0.).r-.5,b=textureLod(uN2,cl*.27+.4-uTime*.0005,0.).a-.5,e=textureLod(uN2,cl*.9,0.).r-.5;pq+=vec2(a+e*.4,(b+e*.35)*.6)*.0042*smoothstep(.0,.15,d.y);}pq.y=clamp(pq.y,.0015,.998);vec4 p=mix(bic(uPanoA,pq),bic(uPanoB,pq),uPanoMix);vec3 c=p.rgb;float hz=smoothstep(-.012,.02,d.y);
 if(uNight>0.)c+=stars(d)*uNight*.024*p.a*p.a*p.a*hz*smoothstep(0.,.18,d.y+.03);
 float cs=dot(d,uTrueSun);if(cs>.9999&&uDisc>0.){float r=sqrt(max(0.,2.*(1.-cs)))/.0052;c+=uSunCol*uDisc*(1.-smoothstep(.86,1.04,r))*(1.-.55*r*r*.6)*p.a*p.a;}
 float cm=dot(d,uMoon);if(cm>.9998){vec3 X=normalize(cross(uMoon,vec3(0.,1.,0.))),Y=cross(X,uMoon);vec2 m=vec2(dot(d,X),dot(d,Y))/.0066;float r=dot(m,m);if(r<1.){vec3 n=vec3(m,sqrt(1.-r));float a=uMoonPh*6.2832;float li=max(0.,dot(n,vec3(sin(a),0.,-cos(a))));float cr=.72+.5*textureLod(uN2,m*.21+.3,0.).a;c+=vec3(.95,.93,.86)*(li*cr*.09+.0008)*p.a*hz;}}
 if(uFog.y>0.){float H=uFog.z,tau=uFog.y*H*exp(-clamp((uCam.y-uFog.w)/H,-6.,60.))/max(d.y,.0025);float s=pow(max(dot(d,uSunDir),0.),10.);vec3 f=mix(pano(vec3(0.,1.,0.),7.).rgb,airCol(d),.6)*uAmb+uSunCol*s*.06+uFlash.rgb*uFlash.a*.6;c=mix(f,c,exp(-tau));}
 if(uSea.z>0.&&d.y<.01)c=mix(c,air(c,uCam+d*30000.),smoothstep(.01,-.01,d.y));O=vec4(c,1.);}`;

export class Sky {
  constructor(forge, noise, q) {
    this.f = forge; this.q = q; const HF = THREE.HalfFloatType, rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false, ...o });
    this.tr = rt(256, 64); this.ms = rt(32, 32);
    const mk = () => rt(q.panoW, q.panoW / 3, { wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false }); this.pa = [mk(), mk(), mk()]; // shown, next, being painted
    const hz = { value: 1 }; this.hz = hz; const v = x => ({ value: x });
    this.mTr = forge.mat(TRANS, { uHaze: hz }); this.mMs = forge.mat(MS, { uHaze: hz, uTr: v(this.tr.texture) });
    this.u = { uHaze: hz, uTr: v(this.tr.texture), uMs: v(this.ms.texture), uN3: v(noise.n3), uN2: v(noise.n2), uPrev: v(null), uS: v(new THREE.Vector3()), uM: v(new THREE.Vector3()), uE: v(12), uME: v(.02), uAlt: v(1), uCov: v(.3), uDens: v(1), uBase: v(2.2), uTop: v(3.6), uCir: v(.5), uT0: v(0), uStep: v(q.cloudSteps), uGloom: v(1), uW: v(new THREE.Vector2(.004, .001)) };
    this.mP = forge.mat(PANO, this.u); U.uN2.value = noise.n2;
    this.du = { uTrueSun: v(new THREE.Vector3()), uMoon: v(new THREE.Vector3()), uPole: v(new THREE.Vector3(0, 1, 0)), uNight: v(0), uSid: v(0), uDisc: v(60), uMoonPh: v(.5) };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...this.du }, vertexShader: 'out vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*1000.,1.);gl_Position=p.xyww;}', fragmentShader: 'precision highp float;precision highp int;\n' + DOME_F }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 50; this.dome.material.depthFunc = THREE.LessEqualDepth;
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.strip = 0; this.sunE = 12; this.elev = 0; this.lastKey = '';
  }
  // solar position: day of year, latitude (deg), local solar hour
  static sunAt(doy, lat, hr) { const g = TAU / 365 * (doy - 1 + (hr - 12) / 24), dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g), H = (hr - 12) / 12 * Math.PI, L = lat * Math.PI / 180, sy = Math.sin(L) * Math.sin(dec) + Math.cos(L) * Math.cos(dec) * Math.cos(H); const ex = -Math.cos(dec) * Math.sin(H), nz = Math.cos(L) * Math.sin(dec) - Math.sin(L) * Math.cos(dec) * Math.cos(H); return [ex, sy, -nz]; } // x east, -z north
  static riseHour(doy, lat) { let a = 2, b = 11; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (Sky.sunAt(doy, lat, m)[1] < -.0125) a = m; else b = m; } return a; }
  trans(h, mu) { // sunlight colour through the air, same model as the shader
    const RG = 6360, r0 = RG + h, s = Math.sqrt(Math.max(0, 1 - mu * mu)); if (mu < -Math.sqrt(1 - (RG / r0) ** 2) - .004) return [0, 0, 0]; const b = r0 * mu, D = b * b - r0 * r0 + 6460 * 6460, L = -b + Math.sqrt(D); const o = [0, 0, 0], N = 32; let pt = 0;
    for (let i = 0; i < N; i++) { const x = (i + 1) / N, nt = L * x * x, dt = nt - pt, t = pt + dt * .5; pt = nt; const hh = Math.max(0, Math.hypot(s * t, r0 + mu * t) - RG), r = Math.exp(-hh / 8), m = Math.exp(-hh / 1.2) * this.hz.value * 4.44e-3, z = Math.max(0, 1 - Math.abs(hh - 25) / 15); o[0] += (5.802e-3 * r + m + .65e-3 * z) * dt; o[1] += (13.558e-3 * r + m + 1.881e-3 * z) * dt; o[2] += (33.1e-3 * r + m + .085e-3 * z) * dt; }
    return o.map(v => Math.exp(-v));
  }
  setWeather(w, alt) { const u = this.u; u.uCov.value = w.cover; u.uDens.value = w.dens ?? 1; u.uBase.value = Math.max(w.base ?? 2.2, .05) + Math.min(alt, 1); u.uTop.value = u.uBase.value + (w.thick ?? 1.4); u.uCir.value = w.cirrus ?? .4; u.uAlt.value = alt; u.uGloom.value = w.gloom ?? 1; u.uW.value.set((w.wind ?? 4) * .001, (w.wind ?? 4) * .0004); if (Math.abs(this.hz.value - (w.haze ?? 1)) > .01) { this.hz.value = w.haze ?? 1; this.lut = false; } }
  setTime(doy, lat, hr) {
    const s = Sky.sunAt(doy, lat, hr), ph = ((doy + 6) / 29.53) % 1, m = Sky.sunAt((doy + 180) % 365, lat * .85, hr - ph * 24 + 24); this.s = s; this.m = m; this.elev = Math.asin(s[1]); this.phase = ph;
    this.u.uS.value.set(...s); this.u.uM.value.set(...m); const ill = .5 - .5 * Math.cos(ph * TAU); this.u.uME.value = .035 * (.12 + ill) * sstep(-.05, .15, m[1]) * sstep(.02, -.12, s[1]);
    const L = lat * Math.PI / 180; this.du.uPole.value.set(0, Math.sin(L), -Math.cos(L)); this.du.uSid.value = -(hr / 24 + doy / 365.25) * TAU; this.du.uTrueSun.value.set(...s); this.du.uMoon.value.set(...m); this.du.uMoonPh.value = ph; this.du.uNight.value = sstep(-.03, -.2, s[1]);
    const alt = this.u.uAlt.value, tr = this.trans(alt, s[1]), e = this.sunE; this.cloudCut = this.cloudCut ?? 1; const cut = this.cloudCut;
    if (s[1] > -.02) { const f = sstep(-.013, .03, s[1]); { const l = tr[0] * .3 + tr[1] * .6 + tr[2] * .1, k = .34 * sstep(.35, .0, s[1]); for (let i = 0; i < 3; i++) tr[i] = lerp(tr[i], l * [1.18, .98, .8][i], k); } this.sun.color.setRGB(1, 1, 1); this.sc = tr.map(v => v * e * f * cut); this.dir = s; this.night = 0; }
    else { const k = this.u.uME.value * cut; this.sc = [k * .72, k * .85, k]; this.dir = m[1] > .02 ? m : [.3, .9, .2]; this.night = 1; if (m[1] <= .02) this.sc = [0, 0, 0]; }
    const mx = Math.max(...this.sc, 1e-6); this.sun.color.setRGB(this.sc[0] / mx, this.sc[1] / mx, this.sc[2] / mx, THREE.LinearSRGBColorSpace); this.sun.intensity = mx; U.uSunCol.value.set(...this.sc); U.uSunDir.value.set(...this.dir);
    U.uBounce.value.set(...[0, 1, 2].map(i => (this.sc[i] * Math.max(0, this.dir[1]) * .3183 + .02 * this.sc[i]) * [.13, .12, .08][i]));
  }
  luts() { this.f.draw(this.mTr, this.tr); this.f.draw(this.mMs, this.ms); this.lut = true; }
  paint(target, a = 0, b = 1) { const W = target.width, x0 = Math.floor(a * W), x1 = Math.ceil(b * W); this.u.uPrev.value = this.pa[1].texture; this.f.draw(this.mP, target, 0, [x0, 0, x1 - x0, target.height]); }
  mips(t) { t.texture.generateMipmaps = true; const gl = this.f.r.getContext(), p = this.f.r.properties.get(t.texture); this.f.r.state.activeTexture(gl.TEXTURE0); this.f.r.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); this.f.r.state.unbindTexture(); t.texture.generateMipmaps = false; }
  now(time = 0) { if (!this.lut) this.luts(); this.u.uT0.value = time; const cov = this.u.uCov.value; for (let i = 0; i < 2; i++) { this.paint(this.pa[2]); this.mips(this.pa[2]); this.pa.unshift(this.pa.pop()); this.pa = [this.pa[1], this.pa[0], this.pa[2]]; } this.u.uCov.value = cov; this.paint(this.pa[0]); this.mips(this.pa[0]); this.strip = 0; this.bind(1); }
  bind(m) { U.uPanoA.value = this.pa[0].texture; U.uPanoB.value = this.pa[1].texture; U.uPanoMix.value = m; }
  update(time, frames) { // paint one strip per frame, then cross-fade to the finished sky
    if (!this.lut) this.luts(); const n = frames; if (this.strip === 0) this.u.uT0.value = time; this.paint(this.pa[2], this.strip / n, (this.strip + 1) / n); this.strip++; this.bind(this.strip / n);
    if (this.strip >= n) { this.mips(this.pa[2]); this.pa = [this.pa[1], this.pa[2], this.pa[0]]; this.strip = 0; this.bind(0); }
  }
}
