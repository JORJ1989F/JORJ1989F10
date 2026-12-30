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
  uNight: { value: 0 }, uCity: { value: 0 }, uCS: { value: 0 },
};

let TEX = null; const OFFS = { brick: '.375,.41666', concrete: '.37,.33333', plaster: '.43,.29', steel: '.31,.57', metal: '.3,.37', asphalt: '.41,.27', dirt: '.37,.61', grass: '.43,.31', paving: '.5,.5', roof: '.37,.66667', broken: '.4,.3' };
export const setTextures = (t) => { TEX = t; U.tFr.value = t.fracture ? t.fracture.a : null; };

const CHUNK_V = /* glsl */`
attribute float aId;
uniform highp sampler2D uChunk,uHalf; uniform float uChunkW;
varying vec3 vLp; varying vec3 vHf; varying float vOwn; varying vec4 vC2; varying vec4 vC3; varying float vRestY;
vec4 ck(float o){ float i=aId*4.+o; return texelFetch(uChunk,ivec2(int(mod(i,uChunkW)),int(floor(i/uChunkW))),0); }
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;

const COMMON_F = /* glsl */`
varying vec3 vW; varying vec2 vT; varying float vNy;
uniform sampler2D uDustMap,uCloudMap; uniform vec4 uDustRect,uCloudRect; uniform vec3 uSun,uDustCol; uniform float uTime,uSnow,uWet,uNight,uCity,uCS;
float hh(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y); }
float dustShade(vec3 w){ vec3 p=w-uSun*(w.y/max(uSun.y,.08)); vec2 q=(p.xz-uCloudRect.xy)/uCloudRect.z+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.; return mix(texture2D(uCloudMap,q).r,1.,smoothstep(uCloudRect.w*.4,uCloudRect.w,w.y)); }
float cloudShade(vec3 w){ float k=uCS*smoothstep(55.,170.,length(w.xz)); if(k<=0.)return 1.; vec2 p=(w.xz-uSun.xz/max(uSun.y,.2)*w.y)*.0058+uTime*vec2(.006,.003); return 1.-k*smoothstep(.47,.60,vns(p)*.62+vns(p*2.7+3.)*.27+vns(p*7.1)*.11); } // clouds drag their shadows over the land around the site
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
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec2 vT; varying float vNy; uniform float uTime,uWind; ${mode === 'attr' ? 'attribute vec2 aUv;' : ''} ${o.chunk ? CHUNK_V : ''} ${o.headV || ''}`)
      .replace('#include <beginnormal_vertex>', o.chunk ? 'vec4 cq=ck(1.); vec3 objectNormal=qrot(cq,normal);' : `#include <beginnormal_vertex>\n${o.normalV || ''}`)
      .replace('#include <begin_vertex>', (o.chunk ? `vec4 c0=ck(0.); vC2=ck(2.); vC3=ck(3.); vRestY=position.y+vC3.y; vLp=position; { vec4 h4=texelFetch(uHalf,ivec2(int(mod(aId,uChunkW)),int(floor(aId/uChunkW))),0); vHf=h4.xyz; vOwn=h4.w; } float on=c0.w${o.glass ? '*vC2.w' : ''}; vec3 transformed=qrot(cq,position*on)+c0.xyz; if(on<.5)transformed=vec3(0.,-900.,0.);`
        : 'vec3 transformed=position;') + (o.extraV || ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w=instanceMatrix*w;
        #endif
        w=modelMatrix*w; vW=w.xyz; vNy=abs(normal.y); }
        ${mode === 'attr' ? 'vT=aUv;' : mode === 'world' ? 'vT=vW.xz;' : 'vec3 an=abs(normal); vT=an.y>max(an.x,an.z)?position.xz:an.x>an.z?position.zy:position.xy; vT*=' + (o.boxScale || 1).toFixed(2) + ';'}`);
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON_F} ${t ? 'uniform sampler2D tA,tN;' : ''} ${o.chunk ? 'varying vec3 vLp; varying vec3 vHf; varying float vOwn; uniform float uPow; uniform sampler2D tFr; varying vec4 vC2; varying vec4 vC3; varying float vRestY; uniform float uView,uCut;' : ''} float gSun; float gAO; ${o.headF || ''}`)
      .replace('#include <color_fragment>', '') // the paint colour goes on first, so dirt, rust and wear can cover it
      .replace('#include <map_fragment>', `
#ifdef USE_COLOR
 diffuseColor.rgb*=vColor;
#endif
 gAO=1.; float gR=1.; float vRY=${o.chunk ? 'vRestY' : 'vW.y'}; ${o.fac ? 'gGl=0.; gWS=1.; gF0=vec3(.04);' : ''} vec3 gN=vec3(0,0,1); vec2 uvT=vT/${(o.tile || (t ? t.tile : 1)).toFixed(3)};
        ${o.chunk ? 'if(vRestY>uCut)discard; if(uView>.5&&vC2.z<.5&&mod(gl_FragCoord.x+gl_FragCoord.y*2.,5.)>.9)discard;' : ''}
        ${t ? `vec4 a4=texture2D(tA,uvT),n4=texture2D(tN,uvT); ${OFFS[o.tex] ? `{ float tb=smoothstep(.40,.60,vns(vT*${(1.7 / (o.tile || t.tile)).toFixed(3)}+.37)); if(tb>0.){ vec2 u2=uvT+vec2(${OFFS[o.tex]}); a4=mix(a4,textureGrad(tA,u2,dFdx(uvT),dFdy(uvT)),tb); n4=mix(n4,textureGrad(tN,u2,dFdx(uvT),dFdy(uvT)),tb); } }` : ''} vec3 mac=texture2D(tA,uvT*.137+.31).rgb; diffuseColor.rgb*=a4.rgb*a4.rgb*(.62+.55*mac.g/${(o.macro || 0.7).toFixed(2)}); gN=vec3(n4.xy*2.-1.,0.); gN.z=sqrt(max(.05,1.-dot(gN.xy,gN.xy))); gR=n4.z; gAO=.35+.65*smoothstep(0.,.5,n4.w); { float nd=length(vViewPosition),fk=smoothstep(34.,5.,nd); if(fk>0.){ vec4 f4=texture2D(tN,uvT*5.3+.17),g4=texture2D(tA,uvT*5.3+.17); gN.xy+=(f4.xy*2.-1.)*.55*fk; gN.z=sqrt(max(.05,1.-min(.9,dot(gN.xy,gN.xy)))); diffuseColor.rgb*=mix(1.,.62+.62*g4.g/${(o.macro || 0.7).toFixed(2)},fk*.55); gAO*=mix(1.,.6+.5*f4.w,fk*.5); } }` : ''}
        ${o.grime ? `{ float st=vns(vec2(vT.x*2.3,vT.y*.11))*.6+vns(vec2(vT.x*7.1,vT.y*.17))*.4; if(vNy>.7)st=vns(vT*.7)*.55+vns(vT*2.3+4.)*.45; float lo=${o.chunk ? 'vRestY' : 'vW.y'}; diffuseColor.rgb*=1.-${o.grime.toFixed(2)}*(.55*smoothstep(.45,.85,st)+.5*smoothstep(1.6,0.,lo+st)); }` : ''}
        ${o.map || ''}
        ${o.tex === 'brick' ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.90)*(.74+.46*vns(vT*.23+vColor.rg*9.))*(.90+.20*vns(vT*vec2(.9,1.7)+3.)); { float wl=smoothstep(.66,.86,vns(vT*vec2(.5,.33)+11.)*.65+vns(vT*vec2(5.,2.))*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.48,.45),wl*.26); float dp=smoothstep(.9,0.,vRY)*(.5+.6*vns(vT*vec2(2.2,1.))); diffuseColor.rgb*=1.-.38*dp; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.115,.06),dp*.18); }' : ''}
        ${mode === 'world' && t && ['asphalt', 'paving', 'dirt', 'concrete'].includes(o.tex) ? 'float g1=vns(vW.xz*.083)*.6+vns(vW.xz*.29)*.4; diffuseColor.rgb*=.70+.52*g1; float oil=smoothstep(.70,.92,vns(vW.xz*1.1+7.)*.75+vns(vW.xz*4.3)*.25)*smoothstep(.45,.75,vns(vW.xz*.17+3.)); diffuseColor.rgb*=1.-.42*oil; gR*=1.-.25*oil;' : ''}
        ${o.chunk && t ? `if(vC2.y>.03){ float dg=smoothstep(.03,.5,vC2.y); vec3 fr3=texture2D(tFr,vT/3.2+vC3.xz*.13).rgb; float cr=max(fr3.r*smoothstep(0.,.25,dg),fr3.g*smoothstep(.25,.9,dg)*.8); diffuseColor.rgb*=1.-.66*cr; gAO*=1.-.45*cr;
          ${o.solid ? `vec3 qe=vHf-abs(vLp); if(min(qe.x,min(qe.y,qe.z))>-.035){ float em=max(min(qe.x,qe.y),min(max(qe.x,qe.y),qe.z)); float en=vns(vT*5.3+vC3.xz)*.55+vns(vT*15.)*.3+vns(vT*41.)*.15; float am=dg*${o.solid.toFixed(3)}; if(em<am*(en*1.7-.55))discard; float raw=smoothstep(am*(en*2.6-.15)+.012,am*(en*2.6-.15)-.012,em); vec3 rc=mix(vec3(.40,.385,.36),diffuseColor.rgb,${o.tex === 'brick' ? '.55' : '.25'})*(.55+.75*vns(vT*23.)); diffuseColor.rgb=mix(diffuseColor.rgb,rc,raw); gN.xy=mix(gN.xy,(vec2(vns(vT*31.),vns(vT*31.+9.))-.5)*1.5,raw); gR=mix(gR,1.,raw); }` : ''} }` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*gR;')
      .replace('#include <normal_fragment_maps>', `${t ? `normal=bend(normal,gN,uvT,${(o.bump ?? 1).toFixed(2)});` : ''} vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 wg=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
        ${o.noDust ? '' : `{ vec2 q=(vW.xz-uDustRect.xy)/uDustRect.z+.5; vec2 dq=(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)?texture2D(uDustMap,q).rg:vec2(0.); float dm=dq.x; float so=dq.y*smoothstep(.2,.7,wg.y)*smoothstep(6.,.5,vW.y); so*=.7+.5*vns(vW.xz*6.); diffuseColor.rgb*=1.-.86*clamp(so,0.,1.); dm*=smoothstep(-.15,.5,wg.y+.25*(gAO-.6)); ${o.chunk ? 'dm=max(dm*smoothstep(12.,2.,vW.y),vC2.y*(.35+.65*smoothstep(-.2,.7,wg.y)));' : ''} dm=clamp(dm*(1.1-.35*vns(vW.xz*9.+vW.y*5.)),0.,.94); diffuseColor.rgb=mix(diffuseColor.rgb,uDustCol*(.8+.35*vns(vW.xz*40.)),dm); roughnessFactor=mix(roughnessFactor,1.,dm); }`}
        if(uSnow>0.){ float sn=smoothstep(.45,.75,wn.y+.22*(vns(vW.xz*1.7)-.5)+.12*(vns(vW.xz*13.)-.5))*uSnow; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90),sn*${(o.snow ?? 0.95).toFixed(2)}); roughnessFactor=mix(roughnessFactor,.75,sn); }
        ${o.surf || ''}
        diffuseColor.rgb*=mix(1.,gAO,.6); gSun=dustShade(vW)*cloudShade(vW)${o.fac ? '*gWS' : ''};`)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${o.fac ? 'material.specularColor=mix(material.specularColor,gF0,gGl);' : ''}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${o.fac ? SKYL.replaceAll('GL', 'gGl') : o.glass ? SKYL.replaceAll('GL', '1.') : ''}`)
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
// Neighbour buildings are flat walls, so depth is worked out per pixel: window openings are set back into the wall,
// the sun throws a shadow inside them, and behind the glass there is a room with walls, ceiling lights and blinds.
const FAC = /* glsl */`float gGl,gWS; vec3 gF0;
void wframe(vec3 nv,out vec3 rd,out vec3 sn){ vec3 N=normalize((vec4(nv,0.)*viewMatrix).xyz); vec3 T=normalize(vec3(N.z,0.,-N.x)); vec3 dx=dFdx(vW),dy=dFdy(vW); float s=dot(dx,T)*dFdx(vT.x)+dot(dy,T)*dFdy(vT.x); T*=s<0.?-1.:1.;
  vec3 d=normalize(vW-cameraPosition); rd=vec3(dot(d,T),d.y,max(.05,-dot(d,N))); sn=vec3(dot(uSun,T),uSun.y,dot(uSun,N)); }
float bx(vec2 p,vec2 a,vec2 b,vec2 w){ vec2 q=smoothstep(a-w,a+w,p)*smoothstep(b+w,b-w,p); return q.x*q.y; }
vec4 room(vec2 p,vec2 sz,vec3 rd,float D,float h,float off){ // rgb: colour, a: how much ceiling light is seen
  float tx=rd.x>0.?(sz.x-p.x)/max(rd.x,1e-3):p.x/max(-rd.x,1e-3),ty=rd.y>0.?(sz.y-p.y)/max(rd.y,1e-3):p.y/max(-rd.y,1e-3),tz=D/rd.z,t=max(0.,min(tz,min(tx,ty))); vec3 q=vec3(p,0.)+rd*t; float h2=fract(h*17.3),h3=fract(h*41.7);
  vec3 w=mix(mix(vec3(.60,.55,.46),vec3(.40,.47,.45),h2),vec3(.62,.62,.60),off); vec3 c; float L=0.;
  if(t==tz){ c=w*.85; float x=q.x-sz.x*(.2+.6*h3); c*=1.-.6*step(abs(x),.45)*step(q.y,2.1); float x2=q.x-sz.x*(.8-.6*h3); c=mix(c,vec3(.24,.20,.16)+.3*vec3(h,h2,h3),step(abs(x2),.55)*step(abs(q.y-1.6),.38)*.8); }
  else if(t==ty){ if(rd.y>0.){ c=vec3(.72); L=off>.5?step(abs(fract(q.x/2.4)-.5),.09)*step(abs(fract(q.z/2.4)-.5),.30):smoothstep(.34,.26,length(q.xz-vec2(sz.x*.5,1.8))); } else c=mix(vec3(.26,.18,.11),vec3(.24,.25,.27),off)*(.8+.3*step(.5,fract(q.x*3.))); }
  else c=w*.75;
  float zf=1.2+1.5*h3,xf=p.x+rd.x/rd.z*zf,yf=p.y+rd.y/rd.z*zf,top=.72+.35*step(.5,hh(vec2(floor(xf/1.1),h*50.))); if(rd.z*t>zf&&yf<top&&hh(vec2(floor(xf/1.1),h*90.))>.45){ c=mix(vec3(.16,.13,.11),vec3(.33,.31,.29),h2); q.z=zf; L=0.; }
  return vec4(c*(.22+.78*exp(-q.z*.34)),L); }`;
// o0,o1: the opening in metres, rec: how deep the glass sits, sz: size of the room behind it, off: office or home
const WIN = (cw, ch, set) => `
  vec3 rd,sn; wframe(vNormal,rd,sn); vec2 cs=vec2(${cw.toFixed(2)},${ch.toFixed(2)}),id=floor(vT/cs),p=vT-id*cs,aa=fwidth(vT)*.7+.002; vec2 bid=floor(vColor.rg*97.); float bh=hh(bid+.5),hs=hh(id+bid*.37),k1=fract(hs*13.),k2=fract(hs*29.),k3=fract(hs*51.),shop=0.; vec2 o0,o1,rs=vec2(cs.x,cs.y-.3); float rec=.17,rx=0.,D=3.4+2.4*k1,off=0.,nx=1.,fw=.055; vec3 fcol=vec3(.62,.60,.56); ${set}
  vec2 q2=rd.xy/rd.z,pg=p+q2*rec; float op=bx(p,o0,o1,aa),ig=bx(pg,o0,o1,aa),fz=smoothstep(.12,.5,max(aa.x,aa.y)); vec2 lw=(pg-o0)/(o1-o0),wm=o1-o0;
  float sh=sn.z>.02?bx(pg+sn.xy/max(sn.z,.04)*rec,o0,o1,vec2(.03)):0.; gWS=mix(1.,sh,op);
  vec2 em=min(lw,1.-lw)*wm; float px=abs(fract(lw.x*nx+.5)-.5)*wm.x/nx; float mull=max(smoothstep(fw+aa.x,fw-aa.x,em.x),smoothstep(fw+aa.y,fw-aa.y,em.y)); if(nx>1.)mull=max(mull,smoothstep(fw*.5+aa.x,fw*.5-aa.x,px));`;
const WINOUT = /* glsl */`
  vec2 pc=p+q2*(rec+.10),lc=clamp((pc-o0)/wm,0.,1.); vec4 rm=vec4(.20,.19,.17,.04); if(op*ig>.001&&fz<.995)rm=room(p+vec2(rx,0.),rs,rd,D,off>.5?hh(vec2(floor(id.x/3.),id.y)+bid):hs,off); vec3 inner=mix(rm.rgb,vec3(.20,.19,.17),fz); float cov=0.; vec3 cc=mix(vec3(.62,.58,.49),vec3(.58,.60,.60),k3);
  if(off<.5&&shop<.5){ if(k2>.55)cov=step(k1*1.15,lc.y); else if(k2>.18){ cov=step(.18+.24*k1,abs(lc.x-.5)); cc=mix(cc,vec3(.42,.20,.16)+.25*vec3(k1,k3,k1),step(.7,k3))*(.72+.28*sin(pc.x*58.)*(1.-fz)); } }
  if(off>.5){ float pi=floor(lw.x*nx); float kb=hh(vec2(pi+id.x*3.,id.y)+bid); cov=step(.45,kb)*step(fract(kb*7.)*1.2,lc.y); cc=vec3(.60,.60,.57)*(.78+.22*smoothstep(.2,.8,abs(fract(pc.y/.05)-.5)*2.)*(1.-smoothstep(.01,.04,aa.y))); }
  inner=mix(inner*.17,cc*.40,cov); vec3 rev=pg.y<o0.y?vec3(.50,.47,.42):diffuseColor.rgb*(pg.y>o1.y?.45:.75); vec3 wc=mix(rev,mix(inner,fcol,mull),ig);
  gGl=op*ig*(1.-mull); diffuseColor.rgb=mix(diffuseColor.rgb,wc,op); gAO=mix(gAO,.55+.45*smoothstep(0.,.35,min(o1.y-pg.y,.4)),op); float pn=hh(vec2(floor(lw.x*nx),floor(lw.y*2.))+id*3.1); gN.xy=mix(gN.xy,(vec2(pn,fract(pn*17.))-.5)*.022+(vec2(vns(vT*1.3),vns(vT*1.1+7.))-.5)*.016,op); gR=mix(gR,mix(.05,.55,1.-gGl),op); gF0=vec3(.10);
  float dirt=vns(vT*vec2(1.7,2.9)+hs*9.)*.06+.10*smoothstep(.25,0.,lw.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.38,.34),dirt*gGl);
  totalEmissiveRadiance+=gGl*glow*mix(rm.rgb*(1.-cov)*1.5+rm.a*(1.-cov)*2.6,cc*.9,cov*.75+fz*(1.-cov)*.3);`;
// refl: reflections of the neighbours in window glass, so that city glass does not mirror an empty sky
const SKYL = 'if(uCity>1.&&GL>.01){ vec3 Rw=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); float lr=max(.05,length(Rw.xz)),occ=0.; for(int i=0;i<2;i++){ float ds=i==0?38.:105.; vec2 q=vW.xz+Rw.xz/lr*ds; float hb=uCity*(.35+1.1*hh(floor(q/19.)+float(i)*7.))*(i==0?.6:1.),yy=vW.y+Rw.y/lr*ds; occ=max(occ,smoothstep(1.2,-1.2,yy-hb)*(.55+.45*step(.42,fract(yy/3.4))*step(.4,fract((q.x+q.y)/2.6)))); } radiance*=1.-.66*occ*GL; }';

const DEFS = {
  concrete: { tex: 'concrete', grime: 0.5, solid: 0.15 }, clean: { tex: 'concrete', grime: 0.08, solid: 0.12 }, broken: { tex: 'broken', bump: 1.35, tile: 1.7, solid: 0.15 },
  brick: { tex: 'brick', grime: 0.5, solid: 0.17 }, plaster: { tex: 'plaster', solid: 0.10 }, stucco: { tex: 'plaster', grime: 0.7, solid: 0.10, map: 'float pe=vns(vT*.55+vColor.rg*20.)*.55+vns(vT*2.1)*.28+vns(vT*7.3)*.17+.10*smoothstep(1.4,0.,vRY); float pk=smoothstep(.735,.745,pe); if(pk>0.){ vec2 q=vT/vec2(.225,.075); q.x+=.5*mod(floor(q.y),2.); vec2 f=min(fract(q),1.-fract(q))*vec2(.225,.075); float m=smoothstep(.004,.008,min(f.x,f.y)); vec3 bk=mix(vec3(.36,.34,.31),mix(vec3(.20,.085,.06),vec3(.31,.155,.11),hh(floor(q))),m)*(.75+.4*vns(vT*21.)); diffuseColor.rgb=mix(diffuseColor.rgb,bk,pk); gAO*=mix(1.,.75,pk); } diffuseColor.rgb*=1.-.45*smoothstep(.715,.735,pe)*(1.-pk); diffuseColor.rgb*=.86+.22*vns(vT*.17+4.);' }, steel: { tex: 'steel', metal: 0.3 }, roof: { tex: 'roof', map: 'float fw=max(fwidth(vT.x),fwidth(vT.y)); if(vNy<.965&&vNy>.2){ vec2 q=vec2(vT.x/.30,vT.y/.145); q.x+=.5*mod(floor(q.y),2.)+.21*hh(vec2(floor(q.y),3.)); vec2 id=floor(q),f=fract(q); float nf=smoothstep(.11,.04,fw); float tn=mix(.5,hh(id),nf),lo=mix(.82,smoothstep(.0,.16,f.y)*(1.-.18*f.y),nf),gp=mix(.96,smoothstep(.0,.05,min(f.x,1.-f.x)),nf); float big=vns(vT*.35)*.6+vns(vec2(vT.x*2.3,vT.y*.25))*.4; diffuseColor.rgb*=(.72+.56*tn)*mix(.42,1.,lo)*mix(.6,1.,gp)*(.72+.52*big); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.15,.085),smoothstep(.62,.85,vns(vT*.8+5.)*.6+vns(vT*6.)*.4)*.45); gN.xy+=vec2(0.,(.5-f.y)*.35*nf); } else { float n1=vns(vT*.21+2.)*.6+vns(vT*.77)*.4; diffuseColor.rgb*=.66+.62*n1; float sm=smoothstep(.030+fw,.012,abs(fract(vT.x)-.5)); diffuseColor.rgb*=1.-.34*sm*smoothstep(.35,.0,fw); gR*=1.-.25*sm; vec2 pi=floor(vT/vec2(2.7,3.9)),pf=vT-pi*vec2(2.7,3.9); float ph=hh(pi); if(ph>.66){ vec2 a0=vec2(.2,.3)+.8*vec2(fract(ph*7.),fract(ph*13.)),b0=a0+vec2(.6,.5)+vec2(1.,1.6)*vec2(fract(ph*19.),fract(ph*29.)); vec2 d2=smoothstep(a0-fw,a0+fw,pf)*smoothstep(b0+fw,b0-fw,pf); float in1=d2.x*d2.y; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.085,.088)*(.8+.4*vns(vT*9.)),in1*.8); gR=mix(gR,.62,in1); } float pd=smoothstep(.60,.72,vns(vT*.33+9.)*.75+vns(vT*1.7)*.25); diffuseColor.rgb*=1.-.36*pd; diffuseColor.rgb+=vec3(.05,.046,.038)*smoothstep(.0,.12,pd)*smoothstep(.3,.12,pd); gR*=1.-.38*pd; }' }, metal: { tex: 'metal', metal: 0.25, grime: 0.35, map: 'float cl=smoothstep(.40,.66,vns(vT*.27+vColor.rg*5.)*.7+vns(vT*1.3)*.3); vec3 cb=vColor*.56*(.86+.22*vns(vT*vec2(3.,.3))); diffuseColor.rgb=mix(cb*(.72+.36*gAO),diffuseColor.rgb,.25+.75*cl); float lp=smoothstep(.02,.008,abs(fract(vT.y/2.6)-.5)*2.6)+.6*smoothstep(.016,.006,abs(fract(vT.x)-.5)); diffuseColor.rgb*=1.-.4*min(1.,lp)*smoothstep(.12,.02,fwidth(vT.y));' },
  frame: { rough: 0.5 }, paint: { rough: 0.55, map: 'float pd=vns(vT*1.1+vColor.rg*30.)*.55+vns(vT*vec2(6.,1.7))*.45; float pl=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(vec3(pl),diffuseColor.rgb,.90)*(.78+.32*pd); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.18,.15),smoothstep(.7,0.,vRY)*(.25+.5*pd)*.5); gR=.85+.5*pd;' }, gloss: { rough: 0.22, std: { envMapIntensity: 1.2 } }, rubber: { rough: 0.92 }, chrome: { rough: 0.18, metal: 1 }, cloth: { rough: 1, std: { side: THREE.DoubleSide } },
  tile: { tex: 'plaster', map: 'vec2 tg=abs(fract(vT/.3)-.5); float gl=smoothstep(.485,.47,max(tg.x,tg.y)); diffuseColor.rgb*=mix(.45,.85+.25*hh(floor(vT/.3)),gl); gR*=mix(1.,.45,gl);' },
  wood: { tex: 'plaster', rough: 0.8, map: 'float bw=floor(vT.x/.14),fw=max(fwidth(vT.x),fwidth(vT.y)),f1=smoothstep(.0085,.003,fw),f2=smoothstep(.040,.012,fw); float gr=mix(.5,vns(vec2(vT.x*46.+bw*7.,vT.y*1.6+bw*3.))*.65+vns(vec2(vT.x*140.,vT.y*4.+bw))*.35,f1); float ed=mix(.93,smoothstep(.49,.46,abs(fract(vT.x/.14)-.5)),f2); float bh1=mix(.5,hh(vec2(bw,floor(vT.y/1.9+bw*.37))),f2); vec3 pc0=diffuseColor.rgb; float lu=dot(pc0,vec3(.3,.6,.1)); pc0=mix(vec3(lu),pc0,.80); pc0=mix(pc0,(vec3(lu)*.16+pc0*.92)*.68,smoothstep(.10,.35,max(pc0.r,max(pc0.g,pc0.b))-min(pc0.r,min(pc0.g,pc0.b)))); float st1=vns(vec2(vT.x*5.+bw*.7,vT.y*.35))*.5+vns(vT*.55+3.)*.35+vns(vT*vec2(19.,1.3)+bw)*.25*f2; float wr=smoothstep(.56,.80,st1+.10*bh1+.16*smoothstep(1.3,0.,vRY)); float sat=smoothstep(.10,.35,max(pc0.r,max(pc0.g,pc0.b))-min(pc0.r,min(pc0.g,pc0.b))); pc0*=mix(.93,.66+.42*st1,.8); pc0=mix(pc0,vec3(.30,.275,.245)*(.7+.6*gr),wr*(.35+.45*sat)); diffuseColor.rgb=pc0*(.70+.45*gr)*(.84+.28*bh1)*mix(.35,1.,ed); vec2 nl=vec2(fract(vT.x/.14)-.5,fract(vT.y/.6+bw*.13)-.5)*vec2(.14,.6); diffuseColor.rgb*=1.-.6*f1*smoothstep(.007,.004,length(vec2(abs(nl.x)-.035,nl.y))); gR=mix(.8,1.,wr); gN.xy+=vec2((gr-.5)*.25,0.)*f1;' },
  paving: { tex: 'paving' }, asphalt: { tex: 'asphalt' }, dirt: { tex: 'dirt' }, bark: { tex: 'bark' },
  car: { rough: 0.30, metal: 0.35, std: { envMapIntensity: 1.35 }, map: 'float dl=smoothstep(.95,.30,vW.y)*(.35+.65*vns(vT*vec2(5.,11.))); diffuseColor.rgb=mix(diffuseColor.rgb*(.93+.1*vns(vT*3.)),vec3(.15,.135,.115),dl*.55); gR=1.+dl*2.2;' },
  board: { rough: 0.82, map: 'float bw0=vns(vT*vec2(2.1,17.)+vColor.rg*40.)*.5+vns(vT*9.)*.3+vns(vT*37.)*.2; diffuseColor.rgb*=.62+.62*bw0; float mud=smoothstep(.75,0.,vW.y)*(.4+.8*vns(vW.xz*3.+vW.y*5.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.13),clamp(mud,0.,1.)*.7); float chp=smoothstep(.80,.86,vns(vT*13.)*.6+vns(vT*31.)*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.33,.22),chp*.8);' },
  tint: { rough: 0.05, metal: 0.92, std: { envMapIntensity: 1.15 } },
  leaf: { rough: 0.6, std: { side: THREE.DoubleSide } },
  glow: { rough: 0.4, noDust: true, lit: true, out: 'outgoingLight=vColor*vColor*14.;' },
  facA: { tex: 'brick', grime: 0.3, fac: true, headF: FAC, map: `${WIN(3.2, 3.4, 'shop=step(id.y,.5)*step(.38,bh); float wd=.10*step(.6,fract(bh*7.)); o0=mix(vec2(1.02-wd,.82),vec2(.20,.50),shop); o1=mix(vec2(2.18+wd,2.58),vec2(3.0,2.55),shop); rec=mix(.16,.30,shop); nx=mix(1.,3.,shop); fcol=mix(mix(vec3(.60,.58,.53),vec3(.10,.11,.11),step(.62,fract(bh*3.))),vec3(.09,.10,.10),shop); off=0.; D=mix(D,7.,shop);')}
    if(shop<.5)mull=max(mull,smoothstep(.028+aa.y,.028-aa.y,abs(lw.y-.52)*wm.y)); vec2 wall0=p; { float un=(o0.y-p.y); float sk=step(0.,un)*exp(-un*1.3)*bx(p,vec2(o0.x-.12,-1.),vec2(o1.x+.12,9.),vec2(.05))*vns(vec2(vT.x*11.,id.y*3.+vT.y*.3))*(1.-shop); diffuseColor.rgb*=1.-.55*sk; diffuseColor.rgb*=.80+.34*vns(vT*.19+bid); }
    float stn=max(bx(p,vec2(o0.x-.16,o1.y),vec2(o1.x+.16,o1.y+.24),aa),bx(p,vec2(o0.x-.10,o0.y-.13),vec2(o1.x+.10,o0.y),aa))*(1.-shop); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.43,.375)*(.75+.4*vns(vT*7.)),stn); gN.xy*=1.-.8*stn;
    if(shop>.5){ float fs=bx(p,vec2(-1.,2.62),vec2(9.,3.16),aa); float sc=hh(vec2(floor(id.x/2.),bid.x)); vec3 sg=sc<.25?vec3(.09,.16,.13):sc<.5?vec3(.24,.06,.05):sc<.75?vec3(.07,.10,.19):vec3(.40,.36,.28); diffuseColor.rgb=mix(diffuseColor.rgb,sg*(.8+.3*vns(vT*5.)),fs); float lt=fs*bx(vec2(mod(vT.x,6.4),p.y),vec2(1.3,2.76),vec2(5.1,3.02),aa)*step(.42,vns(vec2(vT.x*7.,sc*50.))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.58,.48),lt*(1.-fz)); gR=mix(gR,.5,fs); gN.xy*=1.-fs; float pl=bx(p,vec2(.02,0.),vec2(3.18,.44),aa); diffuseColor.rgb=mix(diffuseColor.rgb,sg*.7,pl*.8); }
    vec3 glow=vec3(0.); { float lit=step(.60,hs)*(1.-shop)+shop*step(.35,k1); glow=(uNight*(.22+k1*k1*1.5)*(1.+.8*shop)+.035*step(.7,k3))*lit*mix(mix(vec3(1.,.52,.20),vec3(1.,.80,.54),k2),vec3(.55,.70,1.),step(.95,hs)); }
    ${WINOUT}` },
  facB: { tex: 'concrete', grime: 0.45, fac: true, headF: FAC, map: `${WIN(3.6, 3.6, 'o0=vec2(.34,1.04); o1=vec2(3.26,2.86); rec=.24; nx=3.; off=1.; rx=mod(id.x,3.)*3.6; rs=vec2(10.8,3.35); D=7.5; fcol=mix(vec3(.13,.13,.13),vec3(.52,.53,.52),step(.5,bh)); fw=.045;')}
    { float un=o0.y-p.y; float sk=step(0.,un)*exp(-un*.9)*(.35+.65*smoothstep(.5,0.,min(abs(p.x-o0.x),abs(p.x-o1.x))))*vns(vec2(vT.x*13.,id.y*2.+vT.y*.2)); diffuseColor.rgb*=1.-.55*sk; diffuseColor.rgb*=.84+.28*vns(vT*.13+bid); float jt=max(smoothstep(.018+aa.x,.018-aa.x,min(p.x,3.6-p.x)),smoothstep(.018+aa.y,.018-aa.y,abs(p.y-.03))); diffuseColor.rgb*=1.-.5*jt*(1.-fz*.7); diffuseColor.rgb*=.94+.10*hh(id+3.); }
    vec3 glow=vec3(0.); { float q1=hh(vec2(floor(id.x/3.),id.y)+3.+bid),q22=hh(vec2(floor(id.x/3.)+9.,id.y*1.7)); glow=(uNight*step(.60,q1)*(.12+.75*q22*q22)+.05*step(.45,q1))*mix(vec3(1.,.82,.58),vec3(.80,.91,1.),step(.55,q22)); }
    ${WINOUT}` },
  facC: { rough: 1, fac: true, headF: FAC, map: `${WIN(1.6, 3.7, 'o0=vec2(0.,1.02); o1=vec2(1.6,3.66); rec=.03; off=1.; nx=1.; rx=mod(id.x,5.)*1.6; rs=vec2(8.,3.5); D=9.; fcol=vec3(.42,.44,.46); fw=.030;')}
    vec3 vt0=diffuseColor.rgb; diffuseColor.rgb=mix(vec3(.10,.125,.135),vec3(.26,.27,.27),step(.55,bh))*vt0; diffuseColor.rgb=mix(diffuseColor.rgb,fcol,max(smoothstep(.03+aa.x,.03-aa.x,min(p.x,1.6-p.x)),smoothstep(.03+aa.y,.03-aa.y,min(p.y,3.7-p.y)))*(1.-fz*.6));
    vec3 glow=vec3(0.); { float q1=hh(vec2(floor(id.x/5.),id.y)+1.+bid),q22=hh(vec2(floor(id.x/5.)+4.,id.y*1.3)); glow=(uNight*step(.62,q1)*(.10+.60*q22*q22)+.05*step(.40,q1))*mix(vec3(1.,.84,.62),vec3(.82,.92,1.),step(.6,q22)); }
    ${WINOUT} gF0=mix(vec3(.20,.235,.25),vec3(.30,.31,.30),step(.55,bh)); { float sp=(1.-op)*(1.-step(.99,mull)); gR=mix(.10,gR,op); gGl=max(gGl,(1.-op)*.75); }` },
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
