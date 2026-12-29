// Physically based materials. One shader family draws everything:
// building pieces (moved by a transform texture), ground, trees, cars and city.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uChunk: { value: null }, uChunkW: { value: 512 },
  uPow: { value: 1 }, uHalf: { value: null }, tFr: { value: null },
  uDustMap: { value: null }, uDustRect: { value: new THREE.Vector4(0, 0, 200, 0) },
  uCloudMap: { value: null }, uCloudRect: { value: new THREE.Vector4(0, 0, 200, 30) },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uView: { value: 0 },       // 0 normal, 1 load view
  uCut: { value: 1e4 },      // hides everything above this height (cutaway)
  uSnow: { value: 0 }, uWet: { value: 0 }, uWind: { value: 1 },
  uDustCol: { value: new THREE.Color(0.42, 0.39, 0.35) },
  uNight: { value: 0 },
};

let TEX = null;
export const setTextures = (t) => { TEX = t; U.tFr.value = t.fracture ? t.fracture.a : null; };

const CHUNK_V = /* glsl */`
attribute float aId;
uniform highp sampler2D uChunk,uHalf; uniform float uChunkW;
varying vec3 vLp; varying vec3 vHf; varying float vOwn; varying vec4 vC2; varying vec4 vC3; varying float vRestY;
vec4 ck(float o){ float i=aId*4.+o; return texelFetch(uChunk,ivec2(int(mod(i,uChunkW)),int(floor(i/uChunkW))),0); }
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;

const COMMON_F = /* glsl */`
varying vec3 vW; varying vec2 vT;
uniform sampler2D uDustMap,uCloudMap; uniform vec4 uDustRect,uCloudRect; uniform vec3 uSun,uDustCol; uniform float uTime,uSnow,uWet,uNight;
float hh(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y); }
float dustShade(vec3 w){ vec3 p=w-uSun*(w.y/max(uSun.y,.08)); vec2 q=(p.xz-uCloudRect.xy)/uCloudRect.z+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.; return mix(texture2D(uCloudMap,q).r,1.,smoothstep(uCloudRect.w*.4,uCloudRect.w,w.y)); }
vec3 bend(vec3 N,vec3 nt,vec2 uv,float k){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),b=cross(N,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); float m=d==0.?0.:inversesqrt(d); return normalize(T*(nt.x*m*k)+B*(nt.y*m*k)+N*nt.z); }
`;

const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= gSun;');

/* options: tex (surface name), tile (override metres), chunk, uv: 'attr'|'world'|'box', color, rough (multiplier),
   metal, bump, grime, extraV/extraF (shader snippets), plus any MeshStandardMaterial setting in `std`. */
export function pbr(o) {
  const t = o.tex ? TEX[o.tex] : null;
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 1, metalness: o.metal ?? 0, vertexColors: !!o.vcol, ...(o.std || {}) });
  const mode = o.uv || 'attr';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    if (t) { s.uniforms.tA = { value: t.a }; s.uniforms.tN = { value: t.n }; }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec2 vT; uniform float uTime,uWind; ${mode === 'attr' ? 'attribute vec2 aUv;' : ''} ${o.chunk ? CHUNK_V : ''} ${o.headV || ''}`)
      .replace('#include <beginnormal_vertex>', o.chunk ? 'vec4 cq=ck(1.); vec3 objectNormal=qrot(cq,normal);' : `#include <beginnormal_vertex>\n${o.normalV || ''}`)
      .replace('#include <begin_vertex>', (o.chunk ? `vec4 c0=ck(0.); vC2=ck(2.); vC3=ck(3.); vRestY=position.y+vC3.y; vLp=position; { vec4 h4=texelFetch(uHalf,ivec2(int(mod(aId,uChunkW)),int(floor(aId/uChunkW))),0); vHf=h4.xyz; vOwn=h4.w; } float on=c0.w${o.glass ? '*vC2.w' : ''}; vec3 transformed=qrot(cq,position*on)+c0.xyz; if(on<.5)transformed=vec3(0.,-900.,0.);`
        : 'vec3 transformed=position;') + (o.extraV || ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w=instanceMatrix*w;
        #endif
        w=modelMatrix*w; vW=w.xyz; }
        ${mode === 'attr' ? 'vT=aUv;' : mode === 'world' ? 'vT=vW.xz;' : 'vec3 an=abs(normal); vT=an.y>max(an.x,an.z)?position.xz:an.x>an.z?position.zy:position.xy; vT*=' + (o.boxScale || 1).toFixed(2) + ';'}`);
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON_F} ${t ? 'uniform sampler2D tA,tN;' : ''} ${o.chunk ? 'varying vec3 vLp; varying vec3 vHf; varying float vOwn; uniform float uPow; uniform sampler2D tFr; varying vec4 vC2; varying vec4 vC3; varying float vRestY; uniform float uView,uCut;' : ''} float gSun; float gAO; ${o.headF || ''}`)
      .replace('#include <map_fragment>', `gAO=1.; float gR=1.; vec3 gN=vec3(0,0,1); vec2 uvT=vT/${(o.tile || (t ? t.tile : 1)).toFixed(3)};
        ${o.chunk ? 'if(vRestY>uCut)discard; if(uView>.5&&vC2.z<.5&&mod(gl_FragCoord.x+gl_FragCoord.y*2.,5.)>.9)discard;' : ''}
        ${t ? `vec4 a4=texture2D(tA,uvT),n4=texture2D(tN,uvT); vec3 mac=texture2D(tA,uvT*.137+.31).rgb; diffuseColor.rgb*=a4.rgb*a4.rgb*(.62+.55*mac.g/${(o.macro || 0.7).toFixed(2)}); gN=vec3(n4.xy*2.-1.,0.); gN.z=sqrt(max(.05,1.-dot(gN.xy,gN.xy))); gR=n4.z; gAO=.35+.65*smoothstep(0.,.5,n4.w); { float nd=length(vViewPosition),fk=smoothstep(34.,5.,nd); if(fk>0.){ vec4 f4=texture2D(tN,uvT*5.3+.17),g4=texture2D(tA,uvT*5.3+.17); gN.xy+=(f4.xy*2.-1.)*.55*fk; gN.z=sqrt(max(.05,1.-min(.9,dot(gN.xy,gN.xy)))); diffuseColor.rgb*=mix(1.,.62+.62*g4.g/${(o.macro || 0.7).toFixed(2)},fk*.55); gAO*=mix(1.,.6+.5*f4.w,fk*.5); } }` : ''}
        ${o.grime ? `{ float st=vns(vec2(vT.x*2.3,vT.y*.11))*.6+vns(vec2(vT.x*7.1,vT.y*.17))*.4; float lo=${o.chunk ? 'vRestY' : 'vW.y'}; diffuseColor.rgb*=1.-${o.grime.toFixed(2)}*(.55*smoothstep(.45,.85,st)+.5*smoothstep(1.6,0.,lo+st)); }` : ''}
        ${o.map || ''}
        ${o.tex === 'brick' ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.90)*(.84+.30*vns(vT*.23+vColor.rg*9.));' : ''}
        ${mode === 'world' && t && ['asphalt', 'paving', 'dirt', 'concrete'].includes(o.tex) ? 'float g1=vns(vW.xz*.083)*.6+vns(vW.xz*.29)*.4; diffuseColor.rgb*=.70+.52*g1; float oil=smoothstep(.70,.92,vns(vW.xz*1.1+7.)*.75+vns(vW.xz*4.3)*.25)*smoothstep(.45,.75,vns(vW.xz*.17+3.)); diffuseColor.rgb*=1.-.42*oil; gR*=1.-.25*oil;' : ''}
        ${o.chunk && t ? `if(vC2.y>.03){ float dg=smoothstep(.03,.5,vC2.y); vec3 fr3=texture2D(tFr,vT/3.2+vC3.xz*.13).rgb; float cr=max(fr3.r*smoothstep(0.,.25,dg),fr3.g*smoothstep(.25,.9,dg)*.8); diffuseColor.rgb*=1.-.66*cr; gAO*=1.-.45*cr;
          ${o.solid ? `vec3 qe=vHf-abs(vLp); if(min(qe.x,min(qe.y,qe.z))>-.035){ float em=max(min(qe.x,qe.y),min(max(qe.x,qe.y),qe.z)); float en=vns(vT*5.3+vC3.xz)*.55+vns(vT*15.)*.3+vns(vT*41.)*.15; float am=dg*${o.solid.toFixed(3)}; if(em<am*(en*1.7-.55))discard; float raw=smoothstep(am*(en*2.6-.15)+.012,am*(en*2.6-.15)-.012,em); vec3 rc=mix(vec3(.40,.385,.36),diffuseColor.rgb,${o.tex === 'brick' ? '.55' : '.25'})*(.55+.75*vns(vT*23.)); diffuseColor.rgb=mix(diffuseColor.rgb,rc,raw); gN.xy=mix(gN.xy,(vec2(vns(vT*31.),vns(vT*31.+9.))-.5)*1.5,raw); gR=mix(gR,1.,raw); }` : ''} }` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*gR;')
      .replace('#include <normal_fragment_maps>', `${t ? `normal=bend(normal,gN,uvT,${(o.bump ?? 1).toFixed(2)});` : ''} vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 wg=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
        ${o.noDust ? '' : `{ vec2 q=(vW.xz-uDustRect.xy)/uDustRect.z+.5; vec2 dq=(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)?texture2D(uDustMap,q).rg:vec2(0.); float dm=dq.x; float so=dq.y*smoothstep(.2,.7,wg.y)*smoothstep(6.,.5,vW.y); so*=.7+.5*vns(vW.xz*6.); diffuseColor.rgb*=1.-.86*clamp(so,0.,1.); dm*=smoothstep(-.15,.5,wg.y+.25*(gAO-.6)); ${o.chunk ? 'dm=max(dm*smoothstep(12.,2.,vW.y),vC2.y*(.35+.65*smoothstep(-.2,.7,wg.y)));' : ''} dm=clamp(dm*(1.1-.35*vns(vW.xz*9.+vW.y*5.)),0.,.94); diffuseColor.rgb=mix(diffuseColor.rgb,uDustCol*(.8+.35*vns(vW.xz*40.)),dm); roughnessFactor=mix(roughnessFactor,1.,dm); }`}
        if(uSnow>0.){ float sn=smoothstep(.45,.75,wn.y+.22*(vns(vW.xz*1.7)-.5)+.12*(vns(vW.xz*13.)-.5))*uSnow; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90),sn*${(o.snow ?? 0.95).toFixed(2)}); roughnessFactor=mix(roughnessFactor,.75,sn); }
        ${o.surf || ''}
        diffuseColor.rgb*=mix(1.,gAO,.6); gSun=dustShade(vW);`)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <opaque_fragment>', `${o.out || ''} ${o.chunk && o.lit ? 'if(vOwn>.0){ float pw=smoothstep(-.02,.05,uPow>.999?1.:uPow-fract(vOwn*61.7)*.93); pw*=uPow<.999&&pw>.01?step(.25,fract(sin(floor(uTime*17.)+vOwn*91.)*437.5)):1.; outgoingLight=outgoingLight*pw+diffuseColor.rgb*.05*(1.-pw); }' : ''}
        ${o.chunk ? `if(uView>.5&&vC2.z>.5){ float q=clamp(vC2.x,0.,1.); vec3 hc=q<.5?mix(vec3(.05,.42,.30),vec3(.95,.72,.08),q*2.):mix(vec3(.95,.72,.08),vec3(1.,.07,.03),q*2.-1.); float sh=.35+.65*clamp(dot(normal,normalize(vViewPosition)),0.,1.); outgoingLight=hc*sh*.9; }
          if(vC3.w>.01){ float pu=.55+.45*sin(uTime*7.); outgoingLight+=vec3(1.,.42,.06)*vC3.w*(.12+.25*pu); }` : ''}
        #include <opaque_fragment>`);
    f = f.replace('totalEmissiveRadiance = emissive;', 'totalEmissiveRadiance = emissive;');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify([o.tex, o.tile, o.chunk, mode, o.grime, o.glass, o.map, o.surf, o.out, o.extraV, o.normalV, o.headF, o.headV, o.bump, o.boxScale, o.noDust, o.snow, o.macro, o.solid, o.lit]);
  return m;
}

export function chunkDepthMaterial(glass) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.uniforms.uChunk = U.uChunk; s.uniforms.uChunkW = U.uChunkW; s.uniforms.uCut = U.uCut;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CHUNK_V)
      .replace('#include <begin_vertex>', `vec4 c0=ck(0.); vC2=ck(2.); vC3=ck(3.); vRestY=position.y+vC3.y; vec3 transformed=qrot(ck(1.),position)+c0.xyz; if(c0.w${glass ? '*vC2.w' : ''}<.5)transformed=vec3(0.,-900.,0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRestY; uniform float uCut;')
      .replace('#include <map_fragment>', 'if(vRestY>uCut)discard;');
  };
  return m;
}

// Merges geometry into plain arrays, grouped later into one mesh per material.
export class GeoBuf {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.id = []; this.i = []; this.v = 0; }
  vert(x, y, z, nx, ny, nz, u, v, col, id) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.t.push(u, v); this.c.push(col[0], col[1], col[2]); this.id.push(id);
    return this.v++;
  }
  build(withId) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (withId) g.setAttribute('aId', new THREE.Float32BufferAttribute(this.id, 1));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}

/* ---------- named materials ---------- */
const WIN = (bw, fh, ww, y0, wh, extra = '') => `
  vec2 g=vT/vec2(${bw.toFixed(2)},${fh.toFixed(2)}),fr=fract(g),id=floor(g); vec2 aa=fwidth(g)*1.2+.002; float inx=smoothstep(${(0.5 - ww / 2).toFixed(3)}-aa.x,${(0.5 - ww / 2).toFixed(3)}+aa.x,fr.x)*smoothstep(${(0.5 + ww / 2).toFixed(3)}+aa.x,${(0.5 + ww / 2).toFixed(3)}-aa.x,fr.x); float iny=smoothstep(${y0.toFixed(3)}-aa.y,${y0.toFixed(3)}+aa.y,fr.y)*smoothstep(${(y0 + wh).toFixed(3)}+aa.y,${(y0 + wh).toFixed(3)}-aa.y,fr.y);
  float wn0=inx*iny*step(0.,vT.y); vec2 lw=vec2((fr.x-${(0.5 - ww / 2).toFixed(3)})/${ww.toFixed(3)},(fr.y-${y0.toFixed(3)})/${wh.toFixed(3)}); float hs=hh(id+floor(vColor.rg*37.)); float mull=max(smoothstep(.035,.02,min(lw.x,1.-lw.x)),max(smoothstep(.03,.015,min(lw.y,1.-lw.y)),smoothstep(.022,.010,abs(lw.y-.52)))); ${extra}
  float sill=smoothstep(.0,.02,fr.y-${(y0 - 0.045).toFixed(3)})*step(fr.y,${y0.toFixed(3)})*smoothstep(${(0.5 - ww / 2 - 0.05).toFixed(3)},${(0.5 - ww / 2 - 0.03).toFixed(3)},fr.x)*step(fr.x,${(0.5 + ww / 2 + 0.05).toFixed(3)}); float rec=smoothstep(.0,.12,1.-lw.y)*smoothstep(0.,.08,lw.x)*smoothstep(0.,.08,1.-lw.x);`;
const WINOUT = `gGl=wn0*(1.-mull); vec3 gc=mix(vec3(.018,.022,.026),vec3(.30,.28,.24),step(.62,hs)*step(1.-fract(hs*7.)*.8,lw.y)*.8)*(.4+.6*rec); vec3 fc=vec3(.55,.53,.49)*(.6+.4*rec);`;

const DEFS = {
  concrete: { tex: 'concrete', grime: 0.5, solid: 0.15 }, clean: { tex: 'concrete', grime: 0.08, solid: 0.12 }, broken: { tex: 'broken', bump: 1.35, tile: 1.7, solid: 0.15 },
  brick: { tex: 'brick', grime: 0.5, solid: 0.17 }, plaster: { tex: 'plaster', solid: 0.10 }, stucco: { tex: 'plaster', grime: 0.7, solid: 0.10 }, steel: { tex: 'steel', metal: 0.3 }, roof: { tex: 'roof' }, metal: { tex: 'metal', metal: 0.25, grime: 0.35 },
  frame: { rough: 0.5 }, paint: { rough: 0.55 }, gloss: { rough: 0.22, std: { envMapIntensity: 1.2 } }, rubber: { rough: 0.92 }, chrome: { rough: 0.18, metal: 1 }, cloth: { rough: 1, std: { side: THREE.DoubleSide } },
  tile: { tex: 'plaster', map: 'vec2 tg=abs(fract(vT/.3)-.5); float gl=smoothstep(.485,.47,max(tg.x,tg.y)); diffuseColor.rgb*=mix(.45,.85+.25*hh(floor(vT/.3)),gl); gR*=mix(1.,.45,gl);' },
  wood: { tex: 'plaster', rough: 0.8, map: 'float bw=floor(vT.x/.14); float gr=vns(vec2(vT.x*46.+bw*7.,vT.y*1.6+bw*3.)); float ed=smoothstep(.49,.46,abs(fract(vT.x/.14)-.5)); diffuseColor.rgb*=(.62+.5*gr)*(.8+.35*hh(vec2(bw,floor(vT.y/1.9+bw*.37))))*mix(.35,1.,ed);' },
  paving: { tex: 'paving' }, asphalt: { tex: 'asphalt' }, dirt: { tex: 'dirt' }, bark: { tex: 'bark' },
  car: { rough: 0.30, metal: 0.35, std: { envMapIntensity: 1.35 }, map: 'float dl=smoothstep(.95,.30,vW.y)*(.35+.65*vns(vT*vec2(5.,11.))); diffuseColor.rgb=mix(diffuseColor.rgb*(.93+.1*vns(vT*3.)),vec3(.15,.135,.115),dl*.55); gR=1.+dl*2.2;' },
  board: { rough: 0.82, map: 'float bw0=vns(vT*vec2(2.1,17.)+vColor.rg*40.)*.5+vns(vT*9.)*.3+vns(vT*37.)*.2; diffuseColor.rgb*=.62+.62*bw0; float mud=smoothstep(.75,0.,vW.y)*(.4+.8*vns(vW.xz*3.+vW.y*5.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.13),clamp(mud,0.,1.)*.7); float chp=smoothstep(.80,.86,vns(vT*13.)*.6+vns(vT*31.)*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.33,.22),chp*.8);' },
  tint: { rough: 0.05, metal: 0.92, std: { envMapIntensity: 1.15 } },
  leaf: { rough: 0.6, std: { side: THREE.DoubleSide } },
  glow: { rough: 0.4, noDust: true, lit: true, out: 'outgoingLight=vColor*vColor*14.;' },
  facA: { tex: 'brick', grime: 0.3, headF: 'float gGl;', map: `${WIN(3.2, 3.4, 0.36, 0.24, 0.52)} ${WINOUT} diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.47,.42),sill); diffuseColor.rgb=mix(diffuseColor.rgb,mix(gc,fc,mull),wn0); gN.xy*=1.-wn0; gAO=mix(gAO,1.,wn0); gR=mix(gR,mix(.06,.6,mull),wn0); { float k1=fract(hs*13.),k2=fract(hs*29.); float bl=mix(1.,.30,step(.55,k2)*step(lw.y,k1)); totalEmissiveRadiance+=uNight*gGl*step(.60,hs)*mix(mix(vec3(1.,.50,.18),vec3(1.,.78,.50),k2),vec3(.45,.62,1.),step(.95,hs))*(.12+k1*k1*1.25)*(.30+.70*smoothstep(.1,1.,lw.y))*bl; }` },
  facB: { tex: 'concrete', grime: 0.6, headF: 'float gGl;', map: `${WIN(3.6, 3.6, 0.80, 0.30, 0.50, 'mull=max(mull,smoothstep(.02,.008,abs(fract(lw.x*3.)-.5)*.33));')} ${WINOUT} diffuseColor.rgb*=mix(.8,1.,smoothstep(0.,.02,abs(fr.y-.02)))*1.02; diffuseColor.rgb=mix(diffuseColor.rgb,mix(gc,fc*.45,mull),wn0); gN.xy*=1.-wn0; gAO=mix(gAO,1.,wn0); gR=mix(gR,mix(.05,.5,mull),wn0); { float q1=hh(vec2(floor(id.x/3.),id.y)+3.),q2=hh(vec2(floor(id.x/3.)+9.,id.y*1.7)); totalEmissiveRadiance+=uNight*gGl*step(.60,q1)*mix(vec3(1.,.80,.55),vec3(.78,.90,1.),step(.55,q2))*(.08+.55*q2*q2)*(.35+.65*lw.y+1.2*smoothstep(.80,.86,lw.y)*smoothstep(.95,.90,lw.y))*(.7+.5*hs); }` },
  facC: { rough: 1, headF: 'float gGl;', map: `vec2 g=vT/vec2(1.6,3.7),fr=fract(g),id=floor(g); vec2 aa=fwidth(g)*1.2; float mu=max(smoothstep(.04+aa.x,.02,min(fr.x,1.-fr.x)),smoothstep(.02+aa.y,.01,min(fr.y,1.-fr.y))); float sp=smoothstep(.27+aa.y,.27-aa.y,fr.y); float hs=hh(id+floor(vColor.rg*31.)); gGl=(1.-mu)*(1.-sp); diffuseColor.rgb*=mix(mix(vec3(.10,.13,.15),vec3(.22,.25,.26),sp),vec3(.75),mu); gN.xy=(vec2(hs,fract(hs*17.))-.5)*.018*gGl; gR=mix(.05,.4,max(mu,sp*.4)); { float q1=hh(vec2(floor(id.x/5.),id.y)+1.),q2=hh(vec2(floor(id.x/5.)+4.,id.y*1.3)); totalEmissiveRadiance+=uNight*gGl*step(.66,q1)*mix(vec3(1.,.82,.58),vec3(.80,.90,1.),step(.6,q2))*(.06+.42*q2*q2)*(.4+.6*fr.y+.9*smoothstep(.86,.90,fr.y))*(.7+.5*hs); }`, surf: 'metalnessFactor=mix(.75,.2,step(gGl,.5)); normal=normalize(normal+(viewMatrix*vec4(gN.x,gN.y,gN.x,0.)).xyz);' },
};
const cache = {};
export function resetMaterials() { for (const k in cache) { cache[k].dispose(); delete cache[k]; } for (const k in HELD) { HELD[k].dispose(); delete HELD[k]; } }
const HELD = {}; // one of each per-site material stays, so its shader is not built again for the next site
export function retire(m) { const k = m.customProgramCacheKey() + m.type + m.transparent + m.side; if (!HELD[k]) HELD[k] = m; else if (HELD[k] !== m) m.dispose(); }
export function mat(name, chunk) {
  const k = name + (chunk ? '#' : ''); if (cache[k]) return cache[k];
  if (name === 'glass' || name === 'mirror') {
    const mi = name === 'mirror'; return cache[k] = pbr({ chunk, glass: true, vcol: true, noDust: false, rough: mi ? 0.06 : 0.05, metal: mi ? 0.85 : 0, color: mi ? 0x9fb6bd : 0x6f8583, std: { transparent: true, opacity: mi ? 0.88 : 0.36, depthWrite: false, envMapIntensity: mi ? 1.1 : 1.5 }, surf: `normal=normalize(normal+(viewMatrix*vec4((vns(vW.xy*.7+vW.z)-.5)*.02,(vns(vW.zy*.8+3.)-.5)*.02,0.,0.)).xyz);`, out: mi ? '' : 'diffuseColor.a=clamp(diffuseColor.a+.5*dot(totalSpecular,vec3(.33)),0.,1.);' });
  }
  return cache[k] = pbr({ ...DEFS[name], chunk, vcol: true });
}
export const depthMats = {}; export function depthMat(glass) { const k = glass ? 'g' : 'n'; return depthMats[k] || (depthMats[k] = chunkDepthMaterial(glass)); }
export function meshesFrom(bufs, chunk) {
  const out = [];
  for (const name in bufs) { const b = bufs[name]; if (!b.v) continue; const m = new THREE.Mesh(b.build(chunk), mat(name, chunk)); const gl = name === 'glass' || name === 'mirror'; m.name = name; if (chunk) { m.frustumCulled = false; m.customDepthMaterial = depthMat(gl); } m.castShadow = name !== 'glass' && name !== 'glow' && !name.startsWith('nosh'); m.receiveShadow = true; if (gl) m.renderOrder = 3; out.push(m); b.p = b.n = b.t = b.c = b.id = b.i = null; }
  return out;
}
