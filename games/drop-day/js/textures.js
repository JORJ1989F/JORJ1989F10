// Every surface in the game is painted by the graphics card at load time:
// no image files, so the detail can be as fine as the chosen texture size.
import * as THREE from 'three';

const NOISE = /* glsl */`
precision highp float;
vec2 h22(vec2 p){ vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
float h21(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+1.,per));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 uv,float per,int oct){ float s=0.,a=.5,n=0.; for(int i=0;i<9;i++){ if(i>=oct)break; s+=a*vn(uv*per+float(i)*17.,per); n+=a; per*=2.; a*=.5; } return s/n; }
// x: distance to nearest point, y: distance to border, z: cell id
vec3 vor(vec2 uv,float per){ vec2 p=uv*per,i=floor(p),f=fract(p); float d=9.; vec2 mr,mg; float id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h22(mod(i+g,per)+3.7),r=g+o-f; float q=dot(r,r); if(q<d){d=q;mr=r;mg=g;id=h21(mod(i+g,per)+9.1);} }
  float e=9.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y),o=h22(mod(i+g,per)+3.7),r=g+o-f; if(dot(mr-r,mr-r)>1e-5)e=min(e,dot(.5*(mr+r),normalize(r-mr))); }
  return vec3(sqrt(d),e,id); }
float crack(vec2 uv,float per,float w){ vec2 q=uv+.03*vec2(fbm(uv,8.,4),fbm(uv+.37,8.,4)); vec3 v=vor(q,per); return smoothstep(w,0.,v.y)*smoothstep(.42,.6,fbm(uv+.7,4.,3)); }
`;
// Each surface writes colour c, height h (metres), roughness r, metalness-free.
const SURF = {
  fracture: [3.2, `
    vec2 q=uv+.022*(vec2(fbm(uv,9.,6),fbm(uv+.37,9.,6))-.5); vec3 a=vor(q,4.),b=vor(q+.31,11.); float n=fbm(uv,7.,7),g=fbm(uv+.6,40.,5);
    float w=.006+.016*fbm(uv+.2,5.,3); float k=smoothstep(w,w*.3,a.y),k2=smoothstep(w*1.4,w*.4,b.y)*step(.35,b.z); c=vec3(k,k2,n); c*=c; h=-.012*k-.006*k2+.004*g; r=1.;`],
  concrete: [4, `
    float f=fbm(uv,4.,8),g=fbm(uv+.31,16.,6),m=fbm(uv+.77,64.,4);
    c=vec3(.50,.485,.46)*(.72+.42*f)*(.88+.24*g)*(.93+.14*m);
    float by=fract(uv.y*6.),line=smoothstep(.012,.0,min(by,1.-by)); float bid=h21(vec2(floor(uv.y*6.),3.));
    c*=.94+.12*bid; h=.002*g+.0012*m-.003*line; c*=1.-.28*line;
    vec3 v=vor(uv,56.); float pit=smoothstep(.2,.1,v.x)*step(.72,v.z); h-=.004*pit; c*=1.-.45*pit;
    vec3 v2=vor(uv+.13,17.); float hole=smoothstep(.055,.035,v2.x)*step(.86,v2.z); h-=.01*hole; c*=1.-.6*hole;
    float st=fbm(vec2(uv.x*1.,uv.y*.0)+vec2(0,.2),32.,4)*fbm(uv,4.,3); c*=1.-.35*smoothstep(.28,.45,st);
    float k=crack(uv,5.,.010); c*=1.-.5*k; h-=.004*k; r=.86-.12*f+.1*pit;`],
  broken: [2, `
    vec3 a=vor(uv+.02*fbm(uv,16.,4),22.),b=vor(uv+.41,58.); float f=fbm(uv,8.,8),n=fbm(uv+.2,40.,5);
    float st=smoothstep(.06,.16,a.y)*step(.35,a.z),s2=smoothstep(.05,.2,b.y)*step(.4,b.z);
    vec3 mat=vec3(.56,.54,.505)*(.72+.5*f); vec3 stone=mix(vec3(.40,.385,.37),vec3(.60,.55,.48),fract(a.z*7.3)); stone=mix(stone,vec3(.36,.29,.25),step(.86,fract(a.z*3.1)));
    c=mix(mat,stone*(.8+.4*n),st*.75); c=mix(c,vec3(.48,.46,.44)*(.7+.6*b.z),s2*(1.-st)*.5);
    h=.045*f+.014*st*(1.-a.x)+.006*s2+.006*n; c*=.8+.35*f; r=.96;`],
  brick: [1.8, `
    vec2 q=uv*vec2(8.,24.); float row=floor(q.y); q.x+=mod(row,2.)*.5; vec2 id=vec2(mod(floor(q.x),8.),row),f=fract(q);
    vec2 w=vec2(fbm(uv,32.,4),fbm(uv+.5,32.,4))-.5; vec2 e=min(f,1.-f)*vec2(.225,.075)+w*.006;
    float m=smoothstep(.0035,.0075,min(e.x,e.y)); float a=h21(id),b=h21(id+7.7),n=fbm(uv+a,48.,5),g=fbm(uv,8.,6);
    vec3 br=mix(vec3(.215,.105,.078),vec3(.305,.160,.115),a); br=mix(br,vec3(.130,.085,.075),step(.86,b)); br=mix(br,vec3(.360,.235,.170),step(.94,a)); br*=.72+.55*n;
    float chip=smoothstep(.62,.72,fbm(uv+.2,40.,4)); br=mix(br,br*1.35+.03,chip*.6);
    vec3 mo=vec3(.47,.44,.40)*(.7+.5*fbm(uv+.6,64.,4)); c=mix(mo,br,m)*(.78+.4*g);
    float ef=smoothstep(.58,.75,fbm(uv+.9,6.,6)); c=mix(c,vec3(.6,.57,.53),ef*.18);
    h=.0085*m+.0025*n*m-.004*chip*m+(b-.5)*.002*m; r=mix(.95,.8+.12*n,m);`],
  plaster: [3, `
    float f=fbm(uv,4.,8),g=fbm(uv+.4,32.,5),o=fbm(uv,128.,3); c=vec3(.80)*(.86+.2*f)*(.96+.08*g);
    float k=crack(uv,4.,.006); c*=1.-.35*k; float pl=smoothstep(.70,.73,fbm(uv+.13,7.,7)); c=mix(c,vec3(.55,.53,.5),pl*.8);
    h=.0012*g+.0010*o-.0022*pl-.002*k; r=.78+.14*g;`],
  steel: [2, `
    float f=fbm(uv,6.,8),g=fbm(uv+.3,48.,5); float h9=fbm(uv+.17,120.,3); float ru=smoothstep(.60,.80,f+.30*(g-.5)+.22*(h9-.5)); float dr=smoothstep(.5,.62,fbm(vec2(uv.x,uv.y*.0+.1)+vec2(0.,floor(uv.y*3.)*.3),40.,4))*smoothstep(.45,.6,f);
    vec3 p=vec3(.78)*(.86+.22*fbm(uv+.6,8.,6)); vec3 q=mix(vec3(.235,.085,.035),vec3(.42,.19,.075),g)*(.7+.6*fbm(uv,96.,3));
    ru=max(ru*.85,dr*.42); c=mix(p*(1.-.25*smoothstep(.48,.62,f)),q,ru); h=.0006*g+.0016*ru*g-.0008*step(.1,ru)*(1.-ru); r=mix(.42+.12*g,.9,ru);`],
  roof: [3, `
    vec3 a=vor(uv,90.),b=vor(uv+.3,160.); float f=fbm(uv,5.,7); c=mix(vec3(.17,.165,.16),vec3(.34,.33,.315),a.z)*(.6+.7*f)*(.75+.5*b.z);
    float se=smoothstep(.006,.0,abs(fract(uv.y*3.)-.5)); c*=1.-.4*se; h=.006*smoothstep(0.,.3,a.y)+.004*se+.002*b.z; r=.95;`],
  asphalt: [4, `
    vec3 a=vor(uv,150.),b=vor(uv+.37,260.); float f=fbm(uv,4.,8),g=fbm(uv+.6,24.,5); float s=step(.55,a.z)*smoothstep(.05,.2,a.y);
    c=vec3(.105,.104,.103)*(.7+.65*f); c=mix(c,vec3(.27,.26,.25)*(.6+.7*fract(a.z*9.)),s*.55); c*=.82+.36*b.z;
    float k=crack(uv,4.,.012); float k2=crack(uv+.43,9.,.012); c*=1.-.62*max(k,k2*.7); float pa=smoothstep(.62,.64,fbm(uv+.21,3.,3)); c*=1.-.24*pa;
    h=.0032*s+.0012*b.z+.002*g-.008*max(k,k2)+.002*pa; r=.88-.12*pa+.08*g;`],
  dirt: [5, `
    float f=fbm(uv,4.,9),g=fbm(uv+.5,20.,6); vec3 a=vor(uv+.01*g,64.),b=vor(uv+.3,28.);
    c=mix(vec3(.215,.150,.095),vec3(.40,.305,.21),f)*(.7+.6*g); float p=smoothstep(.05,.22,a.y)*step(.66,a.z),q=smoothstep(.06,.24,b.y)*step(.84,b.z);
    c=mix(c,vec3(.44,.40,.35)*(.55+.8*fract(a.z*13.)),p*.8); c=mix(c,vec3(.46,.43,.39)*(.6+.6*fract(b.z*31.)),q*.9);
    h=.05*f+.018*g+.010*p*(1.-a.x)+.022*q*(1.-b.x); r=.96;`],
  grass: [4, `
    float f=fbm(uv,5.,8),g=fbm(uv+.3,48.,5),s=fbm(vec2(uv.x,uv.y)+.9,120.,3); c=mix(vec3(.060,.082,.022),vec3(.165,.178,.058),f)*(.55+.9*g)*(.6+.8*s);
    float d=smoothstep(.63,.72,fbm(uv+.7,7.,7)); c=mix(c,vec3(.25,.185,.115)*(.7+.6*g),d*.8); h=.02*g+.02*s-.012*d; r=.95;`],
  paving: [3.6, `
    vec2 q=uv*2.,f=fract(q),id=mod(floor(q),2.); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*1.8; float j=smoothstep(.022,.010,e); float n=fbm(uv,8.,8),g=fbm(uv+.3,64.,5);
    c=vec3(.275,.265,.25)*(.68+.52*n)*(.9+.2*g)*(.92+.16*h21(id+5.)); vec3 v=vor(uv,40.); float gum=smoothstep(.16,.13,v.x)*step(.94,v.z); c=mix(c,vec3(.12),gum*.6);
    float k=crack(uv,4.,.008); c*=1.-.55*k; c=mix(c,vec3(.12,.115,.10),j*.8); h=-.010*j+.002*g-.005*k; r=.88;`],
  metal: [2, `
    float w=uv.x*10.,t=abs(fract(w)-.5)*2.; float rib=smoothstep(.25,.6,t); float f=fbm(uv,5.,8),g=fbm(uv+.4,40.,5); float ru=smoothstep(.66,.86,f+.30*(g-.5))*.7;
    float dr=smoothstep(.56,.74,fbm(vec2(uv.x,.3),48.,4))*smoothstep(.3,.8,fract(uv.y*2.))*.45; ru=max(ru,dr*smoothstep(.4,.6,f));
    c=mix(vec3(.72)*(.84+.24*fbm(uv+.7,8.,6)),mix(vec3(.24,.09,.04),vec3(.43,.21,.09),g),ru); h=.022*rib+.001*g; r=mix(.45+.1*g,.88,ru);`],
  bark: [1, `
    float f=fbm(vec2(uv.x,uv.y*.25+.1),16.,6),g=fbm(uv,32.,5); vec3 v=vor(vec2(uv.x,uv.y)+.05*g,9.); c=mix(vec3(.11,.082,.06),vec3(.30,.255,.21),f)*(.6+.7*g); h=.03*f+.012*smoothstep(0.,.3,v.y); c*=.6+.6*smoothstep(0.,.25,v.y); r=.96;`],
};

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

export function bakeTextures(renderer, size, onStep) {
  const out = {};
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const jobs = Object.keys(SURF).map((name) => () => {
    const [tile, code] = SURF[name];
    const px = name === 'bark' || name === 'fracture' ? size / 2 : size;
    const mk = () => new THREE.WebGLRenderTarget(px, px, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, depthBuffer: false,
    });
    const head = `${NOISE}varying vec2 vUv; void surf(vec2 uv,out vec3 c,out float h,out float r){ c=vec3(1);h=0.;r=1.; ${code} }`;
    const A = mk(), N = mk();
    const ma = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `${head} void main(){ vec3 c;float h,r; surf(vUv,c,h,r); gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),1.); }`, depthTest: false });
    const mn = new THREE.ShaderMaterial({
      vertexShader: VS, depthTest: false,
      fragmentShader: `${head} void main(){ vec3 c;float h,r,h1,h2,h3,h4,t; float e=1./${px.toFixed(1)}; surf(vUv,c,h,r); surf(vUv+vec2(e,0),c,h1,t); surf(vUv-vec2(e,0),c,h2,t); surf(vUv+vec2(0,e),c,h3,t); surf(vUv-vec2(0,e),c,h4,t);
        float s=${(px / tile / 2).toFixed(2)}; vec2 g=vec2(h2-h1,h4-h3)*s; vec3 n=normalize(vec3(g,1.)); float cav=clamp(.5+(h*4.-h1-h2-h3-h4)*s*.9,0.,1.); gl_FragColor=vec4(n.xy*.5+.5,r,cav); }`,
    });
    for (const [rt, m] of [[A, ma], [N, mn]]) {
      quad.material = m; renderer.setRenderTarget(rt); renderer.render(scene, cam); m.dispose();
    }
    renderer.setRenderTarget(null);
    out[name] = { a: A.texture, n: N.texture, tile, free() { A.dispose(); N.dispose(); } }; renderer.getContext().flush();
    onStep && onStep(name);
  });
  return { out, jobs };
}

// Smoke puffs: a ball of 3D noise is ray-marched once and lit from six sides,
// so dust and smoke sprites can be shaded by the real sun direction.
export function bakePuffs(renderer, px) {
  const cols = 4, rows = 2;
  const mk = () => new THREE.WebGLRenderTarget(px * cols, px * rows, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const code = (which) => `precision highp float; varying vec2 vUv;
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 S;
  float den(vec3 p){ float r=length(p); if(r>1.)return 0.; vec3 q=p*2.6+S; q+=.8*(vec3(n3(q*1.3),n3(q*1.3+9.),n3(q*1.3+21.))-.5); float f=n3(q)*.44+(1.-abs(2.*n3(q*2.2)-1.))*.24+(1.-abs(2.*n3(q*4.7)-1.))*.16+n3(q*9.7)*.10+n3(q*19.)*.06; return smoothstep(0.,.5,f*1.5-.26-r*r*.95-.12*r); }
  float lit(vec3 p,vec3 d){ float s=0.; for(int i=1;i<=4;i++)s+=den(p+d*.16*float(i)); return exp(-s*.62); }
  void main(){ vec2 c=vUv*vec2(${cols}.,${rows}.); vec2 id=floor(c); vec2 q=(fract(c)-.5)*2.12; S=vec3(id*7.31+3.,id.x*3.7+id.y*11.); float T=1.; vec3 L=vec3(0);
   for(int i=0;i<22;i++){ vec3 p=vec3(q,1.-float(i)/10.5); float d=den(p); if(d>.004){ float a=1.-exp(-d*.42); L+=T*a*vec3(${which ? 'lit(p,vec3(0,-1,0)),lit(p,vec3(0,0,1)),lit(p,vec3(0,0,-1))' : 'lit(p,vec3(1,0,0)),lit(p,vec3(-1,0,0)),lit(p,vec3(0,1,0))'}); T*=1.-a; } }
   float A=1.-T; gl_FragColor=vec4(L/max(A,.001),A); }`;
  const res = [], rts = []; res.free = () => rts.forEach((x) => x.dispose());
  for (const w of [0, 1]) {
    const rt = mk(), m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: code(w), depthTest: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; scene.add(mesh);
    renderer.setRenderTarget(rt); renderer.render(scene, cam); scene.remove(mesh); m.dispose(); mesh.geometry.dispose(); res.push(rt.texture); rts.push(rt); renderer.getContext().flush();
  }
  renderer.setRenderTarget(null);
  return res;
}
