// One lighting model shared by every surface: sky light, sun visibility, wetness, snow, fog, headlamp, small lamps.
import { THREE } from './util.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), u = v => ({ value: v });

export const U = {
  uTime: u(0), uCam: u(V3()), uPanoA: u(null), uPanoB: u(null), uPanoMix: u(0), uSunDir: u(V3(0, 1, 0)), uSunCol: u(V3(1, 1, 1)), uBounce: u(V3(.1, .1, .1)), uAmb: u(1),
  uFog: u(new THREE.Vector4(.00002, 0, 40, 0)), // haze density, ground fog density, its height scale, its base height
  uFogTint: u(V3(1, 1, 1)), uSea: u(new THREE.Vector4(-9999, 30, 0, 0)), // sea-of-fog level, thickness, strength
  uWet: u(0), uSnow: u(0), uRain: u(0), uRime: u(0), uWind: u(new THREE.Vector4(1, 0, .3, 0)), uFlash: u(new THREE.Vector4(0, 1, 0, 0)),
  uH: u(null), uT: u(null), uD: u(null), uVis: u(null), uN2: u(null), uCloudSh: u(0), uWorld: u(1024),
  uLampP: u(V3()), uLampD: u(V3(0, 0, -1)), uLamp: u(0), uPL: u([0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 1))), uPLc: u([0, 1, 2, 3].map(() => V3())),
  uCanA: u(V3(.05, .09, .03)), uCanB: u(V3(.1, .14, .05)), uSeason: u(1), uShR: u(new THREE.Vector2(419, 1 / 100)), uIce: u(0), uRough: u(1), uMirT: u(null), uMirM: u(new THREE.Matrix4()), uMirOn: u(0), uTk: u(null), uTkC: u(V3(0, 0, 17)),
};
Object.defineProperty(U, 'soft', { value: { blk: 7, taps: 12, leaf: 5 }, enumerable: false });

export const COMMON = /* glsl */`
#define TAU2 6.2831853
uniform float uIce,uTime,uPanoMix,uAmb,uWet,uSnow,uRain,uRime,uCloudSh,uWorld,uLamp,uSeason;uniform vec3 uCam,uSunDir,uSunCol,uBounce,uFogTint,uLampP,uLampD,uCanA,uCanB;uniform vec4 uFog,uSea,uWind,uFlash,uPL[4];uniform vec3 uPLc[4];
uniform sampler2D uPanoA,uPanoB,uVis,uN2,uT;
vec2 panoUv(vec3 d){float e=max(asin(clamp(d.y,-1.,1.))/1.5707963,0.);return vec2(atan(d.z,d.x)/TAU2+.5,sqrt(e)*.996+.002);}
vec4 pano(vec3 d,float lod){vec2 q=panoUv(d);return mix(textureLod(uPanoA,q,lod),textureLod(uPanoB,q,lod),uPanoMix);}
vec3 skyAmb(vec3 n){vec3 h=normalize(vec3(n.x,.32+max(n.y,0.)*.8,n.z)+1e-4);vec3 a=pano(h,6.5).rgb,b=pano(vec3(0.,1.,0.),7.5).rgb;vec3 s=mix(a,b,.35+.25*n.y);float k=.5+.5*n.y;return (mix(uBounce,s,k*k*.35+k*.65)+uFlash.rgb*uFlash.a*(.35+.65*k))*uAmb;}
vec3 airCol(vec3 v){vec3 d=normalize(vec3(v.x,max(v.y,.015)+.02,v.z));return pano(d,4.2).rgb;}
float n2(vec2 p){return textureLod(uN2,p,0.).r;}
vec3 air(vec3 c,vec3 w){
 vec3 v=w-uCam;float D=length(v);vec3 d=v/max(D,1e-3);vec3 fc=airCol(d);
 vec3 beta=vec3(.55,.95,1.75)*uFog.x+uFog.x*uFogTint*.9;vec3 T=exp(-D*beta);c=c*T+fc*(1.-T);
 if(uFog.y>0.){float H=uFog.z,a=(uCam.y-uFog.w)/H,b=(w.y-uFog.w)/H,dy=b-a;float g=abs(dy)>1e-3?(exp(-clamp(a,-6.,60.))-exp(-clamp(b,-6.,60.)))/dy:exp(-clamp(a,-6.,60.));float nz=.72+.56*n2(w.xz*.0021+uTime*uWind.xy*.0006);float tr=exp(-uFog.y*D*max(g,0.)*nz);
  float s=pow(max(dot(d,uSunDir),0.),10.);vec3 f=mix(pano(vec3(0.,1.,0.),7.).rgb,fc,.6)*uAmb+uSunCol*s*.06+uFlash.rgb*uFlash.a*.6;c=mix(f,c,tr);}
 if(uSea.z>0.){ // cloud sea below a ridge: soft surface lit from the side
  float wob=(n2(w.xz*.00035+uTime*.00012)-.5)*46.+(n2(w.xz*.0013-uTime*.0002)-.5)*16.,top=uSea.x+wob*step(1.,D),q=top-w.y;float inside=smoothstep(-4.,uSea.y,q)*smoothstep(40.,240.,D);
  if(inside>0.&&uCam.y>uSea.x){float tt=d.y<-1e-3?(uSea.x-uCam.y)/d.y:D;vec2 hp=uCam.xz+d.xz*min(tt,D);float e=60.;float a0=n2(hp*.00035+uTime*.00012)*.7+n2(hp*.0013-uTime*.0002)*.3,a1=n2((hp+uSunDir.xz*e)*.00035+uTime*.00012)*.7+n2((hp+uSunDir.xz*e)*.0013-uTime*.0002)*.3;float li=clamp(.55+(a0-a1)*3.5+(a0-.5)*.7,.12,1.3);
   vec3 amb=pano(vec3(0.,1.,0.),7.).rgb,sc=amb*(.6+.5*a0)+uSunCol*li*(.05+.12*clamp(uSunDir.y*3.+.25,0.,1.));float dd=min(tt,D);vec3 T2=exp(-dd*beta);sc=sc*T2+fc*(1.-T2);c=mix(c,sc,clamp(inside*uSea.z,0.,1.));}}
 return c;}
vec2 wuv(vec2 p){return p/(2.*uWorld)+.5;}
vec4 tmap(vec2 p){return textureLod(uT,wuv(p),0.);}
float sunVis(vec3 w){vec2 q=wuv(w.xz);float v=1.;if(all(greaterThan(q,vec2(.004)))&&all(lessThan(q,vec2(.996))))v=smoothstep(-5.,9.,w.y-textureLod(uVis,q,0.).r);
 if(uCloudSh>0.){float c=n2(w.xz*.00023+uTime*uWind.xy*.00035);v*=mix(1.,smoothstep(.62,.42,c)*.85+.15,uCloudSh);}return v;}
float ign2(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 lampLight(vec3 w,vec3 n){vec3 r=vec3(0.);if(uLamp>0.){vec3 v=uLampP-w;float d2=dot(v,v);vec3 l=v*inversesqrt(d2);float c=dot(-l,uLampD);float k=smoothstep(.72,.97,c)*.8+smoothstep(.955,.995,c)*1.6+smoothstep(.3,.8,c)*.06;r+=vec3(1.,.93,.82)*uLamp*k*max(dot(n,l)*.8+.2,0.)/(1.+d2*.55);}
 for(int i=0;i<4;i++){vec3 v=uPL[i].xyz-w;float d2=dot(v,v);if(d2<uPL[i].w*uPL[i].w){vec3 l=v*inversesqrt(d2);float f=1.-d2/(uPL[i].w*uPL[i].w);r+=uPLc[i]*f*f*max(dot(n,l)*.75+.25,0.)/(.35+d2);}}return r;}
`;

// Hermite height lookup, identical to the JavaScript version in terrain.js
export const HEIGHT = /* glsl */`
uniform highp sampler2D uH;uniform sampler2D uD;uniform float uRough;
float hBase(vec2 p,out vec2 gr){vec2 q=clamp((p+uWorld)/2.,vec2(0.),vec2(1022.999));ivec2 i=ivec2(q);vec2 f=q-vec2(i);vec3 a=texelFetch(uH,i,0).rgb,b=texelFetch(uH,i+ivec2(1,0),0).rgb,c=texelFetch(uH,i+ivec2(0,1),0).rgb,d=texelFetch(uH,i+ivec2(1,1),0).rgb;
 vec2 u=f*f*(3.-2.*f);float t=f.x,t1=t-1.,k0=t*t1*t1,k1=t*t*t1,s=f.y,s1=s-1.,m0=s*s1*s1,m1=s*s*s1;
 float h=mix(mix(a.x,b.x,u.x),mix(c.x,d.x,u.x),u.y);h+=2.*(mix(a.y,c.y,u.y)*k0+mix(b.y,d.y,u.y)*k1+mix(a.z,b.z,u.x)*m0+mix(c.z,d.z,u.x)*m1);gr=mix(mix(a.yz,b.yz,f.x),mix(c.yz,d.yz,f.x),f.y);return h;}
float hGround(vec2 p,vec4 t){vec2 g;float h=hBase(p,g);float ad=abs(t.r),k=1.-smoothstep(.5,1.9,ad);float dn=(textureLod(uD,p/17.,0.).r-.5)*.5+(textureLod(uD,p/4.3,0.).r-.5)*.13;return h+t.g*k+dn*uRough*(1.-.82*k)-.1*(1.-smoothstep(.2,.95,ad));}
`;


// Sun shadows with a penumbra that widens with distance from whatever casts them
const SOFT = (blk, taps) => /* glsl */`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform vec2 uShR;
float softS0(sampler2D m,vec2 sz,float bias,vec4 co){vec3 c=co.xyz/co.w;c.z+=bias;vec2 e=abs(c.xy-.5);if(max(e.x,e.y)>.5||c.z>1.)return 1.;float a=ign2(gl_FragCoord.xy)*6.2831853,mn=1.35/sz.x,r=mn;
 ${blk ? `{float b=0.,n=0.;for(int i=0;i<${blk};i++){float t=(float(i)+.5)/${blk}.;float an=a+float(i)*2.39996;vec2 q=vec2(cos(an),sin(an))*sqrt(t)*uShR.y*.42;float d=unpackRGBAToDepth(texture2D(m,c.xy+q));if(d<c.z){b+=d;n+=1.;}}if(n<.5)return 1.;r=clamp((c.z-b/n)*uShR.x*.0105*uShR.y,mn,uShR.y*.34);}` : ''}
 float s=0.;for(int i=0;i<${taps};i++){float t=(float(i)+.5)/${taps}.;float an=a+float(i)*2.39996;vec2 q=vec2(cos(an),sin(an))*sqrt(t)*r;s+=step(c.z,unpackRGBAToDepth(texture2D(m,c.xy+q)));}s/=${taps}.;return mix(s,1.,smoothstep(.44,.5,max(e.x,e.y)));}
float softSh(sampler2D m,vec2 sz,float bias,vec4 co){float s=softS0(m,sz,bias,co);vec2 h=.5-floor(mod(gl_FragCoord.xy,2.));s+=dFdx(s)*h.x;s+=dFdy(s)*h.y;return clamp(s,0.,1.);}
#endif
`;

// Two materials may share a compiled program only when every line of their code is the same.
const codeKey = o => { let h = 5381, n = 0; for (const k of Object.keys(o).sort()) { const v = o[k]; if (k === 'key' || k === 'uniforms' || (typeof v !== 'string' && typeof v !== 'boolean' && typeof v !== 'number')) continue; const t = k + v; n += t.length; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; } return h.toString(36) + n.toString(36); };
export function patch(mat, o = {}) {
  const key = (o.key || 'k') + codeKey(o); mat.customProgramCacheKey = () => key; mat.defines = { ...(mat.defines || {}), USE_UV: '' };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vWN;\n${o.vcommon ? COMMON + HEIGHT : 'uniform float uTime;uniform vec4 uWind;uniform vec3 uCam;'}\n${o.vhead || ''}`)
      .replace('#include <beginnormal_vertex>', (o.vnormal !== undefined ? o.vnormal : '#include <beginnormal_vertex>'))
      .replace('#include <begin_vertex>', (o.vertex !== undefined ? o.vertex : '#include <begin_vertex>'))
      .replace('#include <fog_vertex>', `{vec4 q=vec4(transformed,1.);vec3 on=objectNormal;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;on=mat3(instanceMatrix)*on;\n#endif\nvW=(modelMatrix*q).xyz;vWN=normalize(mat3(modelMatrix)*on);${o.vend || ''}}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vWN;\n${COMMON}\n${o.ffull ? HEIGHT : ''}\n${o.fhead || ''}`)
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${o.leaf ? SOFT(0, U.soft.leaf) : SOFT(U.soft.blk, U.soft.taps)}`)
      .replace('#include <map_fragment>', o.map !== undefined ? o.map : '#include <map_fragment>')
      .replace('#include <normal_fragment_maps>', `${o.normal !== undefined ? o.normal : '#include <normal_fragment_maps>'}
 vec3 wN=inverseTransformDirection(normal,viewMatrix);float occ=1.;${o.surface || ''}
 ${o.noWeather ? '' : `{float por=${o.porous ?? '1.'};float up=clamp(wN.y,0.,1.);float w=uWet*(.35+.65*up);diffuseColor.rgb*=mix(1.,.5,w*por);roughnessFactor=mix(roughnessFactor,mix(.42,.2,up),w*${o.shine ?? '.75'});
 if(uIce>0.){float ik=uIce*smoothstep(.1,.75,up*.7+n2(vW.xz*.9+vW.y*.7)*.5+${o.iceMask || '0.'});diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.7+vec3(.13,.15,.165),ik);roughnessFactor=mix(roughnessFactor,.07,ik);}
 if(uSnow>0.){float sn=n2(vW.xz*.37)*.5+n2(vW.xz*2.1+vW.y)*.5;float c=smoothstep(.62-.0*sn,.82,up+(sn-.5)*.55+uSnow*.35-.2)*smoothstep(0.,.35,uSnow);${o.snowMask || ''}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.87,.92)*(.93+.1*n2(vW.xz*3.7)),c);roughnessFactor=mix(roughnessFactor,.8,c);${o.snowEnd || ''}}}`}
 float opn=tmap(vW.xz).a;`);
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
      .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );float sv=sunVis(vW);directLight.color*=sv;${o.canopy ? 'float dl=length(vW.xz-uCam.xz);directLight.color*=mix(1.,mix(.16+.5*smoothstep(.5,.72,n2(vW.xz*.09)),1.,smoothstep(.3,.8,opn)),smoothstep(38.,60.,dl)*uSeason);' : ''}`)
      .replace(/RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);\s*\}\s*#pragma unroll_loop_end\s*#endif\s*#if \( NUM_RECT/, m => `${o.leaf ? `{float tr=pow(clamp(dot(geometryViewDir,-directLight.direction),0.,1.),3.)*.9+.25;float wrap=clamp(-dot(geometryNormal,directLight.direction)*.6+.5,0.,1.);reflectedLight.directDiffuse+=directLight.color*tr*wrap*${o.leaf}*diffuseColor.rgb*vec3(1.05,1.1,.55)*.62;}` : ''}\n${m}`)
      .replace('getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )', 'softSh(directionalShadowMap[ i ],directionalLightShadow.shadowMapSize,directionalLightShadow.shadowBias,vDirectionalShadowCoord[ i ])')
      .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', `float co=mix(${o.under ?? '.42'},1.,mix(1.,opn,uSeason*.75));vec3 irradiance=3.14159*skyAmb(wN)*co*occ*mix(vec3(1.),vec3(.86,1.,.66),(1.-opn)*uSeason*.75);`)
      .replace('vec3 radiance = vec3( 0.0 );', `vec3 radiance=pano(normalize(inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix)*vec3(1.,1.,1.)+vec3(0.,.05,0.)),roughnessFactor*8.).rgb*co*occ*uAmb*${o.spec ?? '1.'}*smoothstep(-.35,.25,inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix).y);`))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse+=diffuseColor.rgb*.318*lampLight(vW,wN);reflectedLight.directDiffuse+=diffuseColor.rgb*.318*uFlash.rgb*uFlash.a*max(wN.y*.5+.5,0.);`)
      .replace('#include <fog_fragment>', `${o.last || ''}\ngl_FragColor.rgb=air(gl_FragColor.rgb,vW);`);
    s.fragmentShader = f; if (o.compiled) o.compiled(s);
  };
  return mat;
}
export const std = (p, o) => patch(new THREE.MeshStandardMaterial({ metalness: 0, roughness: .85, ...p }), o);
