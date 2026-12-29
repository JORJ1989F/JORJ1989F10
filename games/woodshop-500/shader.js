// One surface shader draws every solid thing: solid-wood grain in 3D, plywood edges, shingles, concrete, paint and stain.
export const KIND={wood:0,ply:1,osb:2,mdf:3,concrete:4,shingle:5,soil:6,sand:7,cushion:8,leaf:9,drywall:10,log:11,metal:12,plain:13,rope:14,grooved:15,gravel:16,glow:17,snow:18};
export const SPECIES=['pine','fir','cedar','oak','walnut','maple','birch','treated','cherry'];
export const FINISH={ // type: 0 raw, 1 oil, 2 stain, 3 paint, 4 clear coat
  raw:{n:'Leave it bare',t:0,c:'#c9a46c',r:.75}, oil:{n:'Natural oil',t:1,c:'#b98046',r:.48}, mineral:{n:'Food-safe mineral oil',t:1,c:'#b4824c',r:.5}, poly:{n:'Clear polyurethane',t:4,c:'#d6ab6c',r:.3},
  walnut:{n:'Dark walnut stain',t:2,c:'#4d3524',r:.42}, stainoak:{n:'Golden oak stain',t:2,c:'#8a6038',r:.42}, cedar:{n:'Cedar deck stain',t:2,c:'#80533a',r:.55}, gray:{n:'Weathered gray stain',t:2,c:'#837b70',r:.6},
  white:{n:'White paint',t:3,c:'#eeebe2',r:.45}, navy:{n:'Navy paint',t:3,c:'#1f3354',r:.42}, sage:{n:'Sage paint',t:3,c:'#8a9a7e',r:.45}, black:{n:'Black paint',t:3,c:'#1d1d1f',r:.4}, red:{n:'Barn red paint',t:3,c:'#8e2a22',r:.5},
  berry:{n:'Christmas red paint',t:3,c:'#b3171f',r:.36}, holly:{n:'Holly green paint',t:3,c:'#1f5a34',r:.42}, gold:{n:'Metallic gold paint',t:3,c:'#c9993a',r:.27}, silver:{n:'Metallic silver paint',t:3,c:'#b9bfc4',r:.26}, brown:{n:'Chestnut brown paint',t:3,c:'#6a4128',r:.5}, ginger:{n:'Gingerbread brown paint',t:3,c:'#a9672f',r:.55}, peach:{n:'Warm skin-tone paint',t:3,c:'#d9a27c',r:.5}, orange:{n:'Carrot orange paint',t:3,c:'#dd6a1c',r:.45}, ice:{n:'Icy blue paint',t:3,c:'#a9cbdc',r:.42}, yellow:{n:'Candle yellow paint',t:3,c:'#e9bf4a',r:.45} };
export const GLSL_COMMON=`
varying vec3 vL; varying vec4 vS; varying vec3 vH; varying vec4 vC;
uniform sampler2D uCov; uniform vec3 uFinC[4]; uniform vec2 uFinT[4]; uniform float uHi;
float gH; float gR; float gM; vec3 gE;
float h1(float n){ n=fract(n*.1031); n*=n+33.33; n*=n+n; return fract(n); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.55+vn(p*2.13+7.)*.28+vn(p*4.31+3.)*.17; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
void species(float s,out vec3 A,out vec3 B,out vec4 k){ // light, dark, (ring spacing, pores, contrast, knots)
  if(s<.5){A=vec3(.90,.74,.52);B=vec3(.76,.52,.29);k=vec4(.21,.1,.9,1.);} else if(s<1.5){A=vec3(.87,.69,.49);B=vec3(.68,.43,.25);k=vec4(.15,.1,1.,.75);} else if(s<2.5){A=vec3(.78,.58,.42);B=vec3(.55,.35,.235);k=vec4(.13,.1,.85,.6);}
  else if(s<3.5){A=vec3(.80,.64,.45);B=vec3(.62,.44,.27);k=vec4(.12,.95,.7,0.);} else if(s<4.5){A=vec3(.47,.35,.26);B=vec3(.27,.185,.13);k=vec4(.17,.6,.8,.1);} else if(s<5.5){A=vec3(.91,.79,.62);B=vec3(.80,.63,.44);k=vec4(.17,.12,.45,.0);}
  else if(s<6.5){A=vec3(.90,.78,.60);B=vec3(.80,.64,.45);k=vec4(.3,.12,.5,.0);} else if(s<7.5){A=vec3(.72,.65,.45);B=vec3(.52,.44,.26);k=vec4(.18,.1,.85,.9);} else {A=vec3(.74,.46,.31);B=vec3(.58,.32,.20);k=vec4(.15,.25,.6,.1);} }
vec3 wood(vec3 q,vec3 H,float sd,float sp,vec3 ln,float px,float rot){
  vec3 A,B; vec4 k; species(sp,A,B,k); A=lin(A*vec3(.955,.93,.93));B=lin(B*vec3(.95,.92,.92));
  float a=h1(sd*91.7+1.),b=h1(sd*37.3+5.),c=h1(sd*13.9+9.);
  if(b>.5) q.x=-q.x; if(a>.5) q.z=-q.z; float X=q.x+c*400.;
  float thick=step(2.6,H.z*2.)*step(H.y,H.z*1.9);
  float py=(a-.5)*H.y*mix(.9,.5,thick)+(vn(vec3(X*.022,sd,1.))-.5)*2.2, pz=-mix(H.z+.5+b*3.2,H.z*.35*b,thick)+(vn(vec3(X*.03,sd,7.))-.5)*1.5;
  if(rot>.5){ pz=-16.-6.*b; py+=(vn(vec3(X*.05,sd,3.))-.5)*7.; k.x*=.5; }
  vec2 e=vec2(q.y-py,q.z-pz); float r=length(e); r+=.05*vn(vec3(X*.1,q.y*1.2,q.z*1.2))+.018*vn(vec3(X*.5,q.yz*5.));
  float km=0.,kd=9.; if(k.w>.05&&rot<.5){ float cs=15.; float ci=floor(X/cs); for(float j=-1.;j<1.5;j++){ float id=ci+j,hh=h1(id*7.13+sd*53.); if(hh>k.w*.62) continue; float kx=(id+.2+.6*h1(id*3.7+sd*11.))*cs, ky=(h1(id*5.1+sd*29.)-.5)*H.y*1.7; vec2 d=normalize(vec2(ky-py,H.z-pz)); float al=dot(e,d); vec2 pr=e-d*al; float ds=length(vec3((X-kx)*.85,pr)); float rk=(.16+.42*h1(id*9.7+sd*3.))*(thick>.5?1.3:1.)*min(1.,H.y*.45); r+=rk*1.5*exp(-ds*ds/(rk*rk*3.5)); float mk=(1.-smoothstep(rk*.82,rk*1.05,ds))*step(0.,al); if(mk>km){km=mk;kd=ds/rk;} } }
  float ring=r/k.x; float fw=fwidth(ring); float f=fract(ring+.25*vn(vec3(ring*.7,sd,0.))); float late=smoothstep(.25,.88,f)*(1.-smoothstep(.93,1.,f)); late=mix(late,.36,smoothstep(.35,.9,fw)); late*=.72+.5*h1(floor(ring)+sd*7.);
  float endg=smoothstep(.75,.95,abs(ln.x)); float fine=1.-smoothstep(.012,.06,px), med=1.-smoothstep(.04,.2,px);
  float fib=mix(.5,vn(vec3(X*.45,q.y*24.,q.z*24.)),med), fi2=mix(.5,vn(vec3(X*1.6,q.y*75.,q.z*75.)),fine), pore=0.;
  if(k.y>.2) pore=smoothstep(.70,.86,vn(vec3(X*.9,q.y*46.,q.z*46.)))*med*k.y*(.45+.8*(1.-smoothstep(0.,.45,f)));
  vec3 col=mix(A,B,clamp(late*k.z*.8+(fib-.5)*.30+(fi2-.5)*.16,0.,1.)); col*=1.-.42*pore; col*=.93+.14*fbm(vec3(X*.05,q.y*.25,sd*20.)); col*=mix(vec3(1.),vec3(1.05,.98,.90),h1(sd*77.)-.4)*(.9+.2*h1(sd*17.));
  if(sp>3.5&&sp<4.5) col*=.8+.45*fbm(vec3(X*.04,q.y*.6,sd*9.));
  if(endg>0.){ vec3 ec=mix(A,B,clamp(late*.75+.2,0.,1.))*(.66+.16*fi2+.1*vn(vec3(q.yz*60.,sd))); float ck=smoothstep(.985,1.,cos(atan(e.y,e.x)*9.+vn(vec3(q.yz*2.,sd))*5.)); ec*=1.-.45*ck*med; col=mix(col,ec,endg); }
  if(km>0.){ vec3 kc=lin(vec3(.42,.23,.12))*(.7+.45*sin(kd*16.)*med*.5+.35*vn(vec3(q.yz*9.,X*9.))); kc=mix(kc,lin(vec3(.20,.10,.06)),smoothstep(.72,1.,kd)); col=mix(col,mix(A*.6,kc,sp>5.5?.85:.92),km*(1.-endg*.6)); }
  gH=(fib-.5)*.006*med-late*.004*med-pore*.012+(fi2-.5)*.002; gR=.62+.12*(fi2-.5)-.08*late; return col; }
`;
export const GLSL_MAIN=`
{ vec3 q=vL; vec3 dx=dFdx(q),dy=dFdy(q); vec3 ln=normalize(cross(dx,dy)); float px=max(length(dx),length(dy)); float kd=floor(vS.z+.5); vec3 col; gM=0.; gH=0.; gR=.7; gE=vec3(0.);
  float md=1.-smoothstep(.05,.35,px);
  if(kd>17.5){ float n=fbm(q*.06),m=vn(q*1.7); col=vec3(.80,.85,.92)*(.90+.12*n+.05*m*md); gH=.5*fbm(q*.11)+.05*m*md; gR=.82-.25*step(.93,vn(q*9.))*md; }
  else if(kd>16.5){ col=vC.rgb*.5; gE=vC.rgb*vH.x; gR=.3; }
  else if(kd<.5) col=wood(q,vH,vS.x,vS.w,ln,px,0.);
  else if(kd<1.5){ if(abs(ln.z)<.6){ float n=max(3.,floor(vH.z*2.*9.+.5)); float ly=(q.z/vH.z*.5+.5)*n; float id=floor(ly); vec3 g=wood(vec3(mod(id,2.)<.5?q.x:q.y,(mod(id,2.)<.5?q.y:q.x),q.z),vH,vS.x+id,vS.w,vec3(0,0,1),px,1.); col=g*(mod(id,2.)<.5?.98:.62)*(.9+.2*vn(vec3(q.xy*14.,id))); float ff=fract(ly); col*=1.-.4*(1.-smoothstep(0.,.12,min(ff,1.-ff)))*md; } else col=wood(q,vH,vS.x,vS.w,ln,px,1.); }
  else if(kd<2.5){ col=lin(vec3(.76,.58,.38)); float hh=0.; for(float i=0.;i<4.;i++){ float an=h1(i*3.3+vS.x)*3.14; vec2 p2=mat2(cos(an),-sin(an),sin(an),cos(an))*(abs(ln.z)>.5?q.xy:q.xz)+i*17.; vec2 c2=vec2(1.6,.38); vec2 id=floor(p2/c2); id.x=floor((p2.x+h1(id.y+i)*1.6)/c2.x); float v=h3(vec3(id,i+vS.x*9.)); if(v>.45){ float gr=vn(vec3(p2.x*.8,p2.y*26.,i)); col=mix(lin(vec3(.86,.68,.45)),lin(vec3(.52,.34,.19)),fract(v*7.3)*.75+(gr-.5)*.4*md); hh=i*.01+v*.02; } } gH=hh*md; gR=.7; if(abs(ln.z)<.5) col*=.72; }
  else if(kd<3.5){ col=lin(vec3(.70,.55,.40))*(.94+.12*vn(q*18.)*md); gR=.8; }
  else if(kd<4.5){ float n=fbm(q*.22+vS.x*9.),m=vn(q*3.),s=vn(q*21.); col=lin(vec3(.60,.59,.56))*(.78+.34*n)*(.93+.12*m)*(1.-.18*smoothstep(.72,.9,s)*md); gH=-.02*smoothstep(.78,.95,vn(q*4.7))*md+.004*s*md; gR=.86; }
  else if(kd<5.5){ float rw=5.; float y=(q.y+vH.y)/rw; float ro=floor(y); float x=q.x/12.+h1(ro*3.1)*3.; float t=floor(x); float fx=fract(x),fy=fract(y); float gap=1.-smoothstep(.012,.03,min(fx,1.-fx)); float v=h3(vec3(t,ro,2.)); col=mix(lin(vec3(.21,.22,.24)),lin(vec3(.40,.39,.38)),v*.7+.3*vn(vec3(q.xy*1.1,3.))); col*=.75+.5*vn(vec3(q.xy*15.,1.))*md+.25*(1.-md); col*=1.-.75*gap; col*=mix(.45,1.,smoothstep(0.,.10,fy)); gH=-(fy)*.16-gap*.06+.02*vn(vec3(q.xy*15.,1.))*md; gR=.93; }
  else if(kd<6.5||(kd>15.5&&kd<16.5)){ float n=fbm(q*1.3); col=mix(lin(vec3(.17,.11,.07)),lin(vec3(.34,.23,.15)),n)*(.7+.6*vn(q*8.)); gH=.12*n+.05*vn(q*8.)*md; gR=.97; }
  else if(kd<7.5){ col=lin(vec3(.84,.74,.56))*(.86+.18*fbm(q*.5)+.12*(vn(q*30.)-.5)*md); gH=.15*fbm(q*.35)+.004*vn(q*30.)*md; gR=.95; }
  else if(kd<8.5){ vec2 w=(abs(ln.z)>.5?q.xy:abs(ln.y)>.5?q.xz:q.yz)*14.; float wv=sin(w.x)*sin(w.y); col=vC.a>.5?vC.rgb:lin(vec3(.80,.77,.70)); col*=.95+.05*wv*md; col*=.93+.12*fbm(q*.3); gH=.008*wv*md; gR=.95; }
  else if(kd<9.5){ col=vC.rgb*(.55+.9*h1(floor(q.x*.7)+floor(q.y*.7)*7.+floor(q.z*.7)*13.)); gR=.7; }
  else if(kd<10.5){ col=(vC.a>.5?vC.rgb:lin(vec3(.80,.79,.76)))*(.97+.05*vn(q*6.)); gR=.95; }
  else if(kd<11.5){ if(abs(ln.x)>.7){ col=wood(q,vec3(vH.x,3.,3.),vS.x,vS.w,vec3(1,0,0),px,0.); } else { float n=fbm(vec3(q.x*.5,q.yz*2.4)); col=mix(lin(vec3(.18,.13,.10)),lin(vec3(.44,.36,.29)),n); gH=.14*n; gR=.95; } }
  else if(kd<12.5){ col=vC.a>.5?vC.rgb:lin(vec3(.62,.63,.64)); col*=.94+.08*vn(vec3(q.x*2.,q.y*60.,q.z*60.))*md; gR=.34; gM=.9; if(vH.y>20.){ float rb=abs(fract(q.x/9.)-.5); gH=.9*smoothstep(.42,.47,rb); col=lin(vec3(.23,.26,.28)); gM=.35; gR=.45; } }
  else if(kd<13.5){ col=vC.rgb; gR=vH.x; gM=vH.y; col*=.97+.05*vn(q*3.); }
  else if(kd<14.5){ float tw=sin((q.x*4.+atan(q.y,q.z))*2.); col=lin(vec3(.80,.72,.56))*(.8+.2*tw); gH=.03*tw*md; gR=.95; }
  else { col=wood(q,vH,vS.x,vS.w,ln,px,1.); float gx=abs(fract(q.y/8.+.5)-.5)*8.; float gv=1.-smoothstep(.16,.24,gx); if(abs(ln.z)>.5){ col*=1.-.62*gv; gH-=.2*gv; } }
  bool lum=kd<3.5||(kd>14.5&&kd<15.5); float cov=0.;
  if(lum&&vC.a>.5){ col=mix(col,vC.rgb*(.95+.08*fbm(q*vec3(.2,3.,3.))),vC.a>1.5?.55:.96); gH*=.35; gR=.6; }
  else if(lum&&vS.y>=0.){ vec4 t=texture2D(uCov,vec2(clamp(q.x/(2.*vH.x)+.5,.008,.992),(vS.y+.5)/1024.)); float ed=(vn(vec3(q.x*.9,q.y*2.2,q.z*2.2))-.5)*.5; float sd=smoothstep(.35,.65,t.r+ed*t.r*(1.-t.r)*4.); cov=smoothstep(.4,.6,t.g+ed*t.g*(1.-t.g)*4.);
    float ms=.5+.5*sin(q.x*7.+vn(vec3(q.x*.4,q.y,vS.x))*3.); float raw=(1.-sd)*(1.-cov); col*=1.-raw*(.10+.05*ms*md+.12*smoothstep(.6,.8,fbm(vec3(q.x*.12,q.y*.7,vS.x*30.)))); gR=mix(gR+.1,gR,sd);
    int g=int(vC.g+.5); vec3 fc=g==0?uFinC[0]:g==1?uFinC[1]:g==2?uFinC[2]:uFinC[3]; vec2 ft=g==0?uFinT[0]:g==1?uFinT[1]:g==2?uFinT[2]:uFinT[3]; if(vC.b>.5) ft.x=0.; float L=dot(col,vec3(.3,.6,.1)); vec3 fin=col;
    if(ft.x>.5&&ft.x<1.5) fin=pow(col,vec3(1.14,1.19,1.24))*.98; else if(ft.x>1.5&&ft.x<2.5) fin=fc*(.38+1.35*pow(L/.42,.9)); else if(ft.x>2.5&&ft.x<3.5){ fin=mix(fc,fc*(.75+.5*L/.45),.12); gH=mix(gH,gH*.3+.0015*vn(vec3(q.x*.7,q.y*22.,q.z*22.))*md,cov);} else if(ft.x>3.5) fin=pow(col,vec3(1.05,1.08,1.12));
    if(ft.x>.5){ col=mix(col,fin,cov); gR=mix(gR,ft.y+.06*(vn(q*2.)-.5),cov); if(ft.x>2.5&&ft.x<3.5&&ft.y<.3) { gM=mix(gM,.42,cov); col*=mix(1.,1.25,cov); } } }
  col*=1.-.0; diffuseColor.rgb*=col; }
`;
