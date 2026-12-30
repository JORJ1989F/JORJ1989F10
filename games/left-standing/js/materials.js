// Procedural PBR materials. Every texture is computed on the GPU at load; nothing is downloaded.
// Textures are laid out in metres, so a brick is brick-sized on every building.
import * as THREE from 'three';

const LIB = /* glsl */`
precision highp float; precision highp int;
float h21(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec2 h22(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
float tn(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h21(mod(i,r)),h21(mod(i+vec2(1,0),r)),f.x),mix(h21(mod(i+vec2(0,1),r)),h21(mod(i+vec2(1,1),r)),f.x),f.y);}
float fb(vec2 uv,vec2 r,int o){float s=0.,a=.5,t=0.;for(int i=0;i<9;i++){if(i>=o)break;s+=a*tn(uv*r+float(i)*7.,r);t+=a;a*=.5;r*=2.;}return s/t;}
float fb(vec2 uv,float r,int o){return fb(uv,vec2(r),o);}
vec4 vo(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,r);vec2 d=g+h22(c+3.)*.9-f;float l=dot(d,d);if(l<a){b=a;a=l;id=c;}else if(l<b)b=l;}return vec4(sqrt(a),sqrt(b),h22(id+9.));}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float crack(vec2 uv,float r,float w){vec2 q=uv+vec2(fb(uv,6.,5),fb(uv+.37,6.,5))*.09;vec4 v=vo(q*r,vec2(r));float m=ss(.42,.6,fb(uv+.6,3.,3));return (1.-ss(0.,w,v.y-v.x))*m;}
`;
const KIND = /* glsl */`
uniform vec3 c1,c2,c3;uniform vec4 p;uniform int kind;uniform float tile;varying vec2 vUv;
layout(location=1) out vec4 o1;
void main(){
 vec2 uv=vUv;vec3 col=c1;float h=.5,ro=.85,me=0.;
 float big=fb(uv,3.,6),mid=fb(uv+.31,14.,5),fin=fb(uv+.7,90.,3),mic=h21(floor(uv*1024.));
 if(kind==0){ // cast concrete: board marks, blow holes, water stains, cracks, exposed aggregate
  float bn=floor(tile/max(p.x,.05)+.5),b=uv.y*bn,bi=floor(b),bf=fract(b);float hb=h21(vec2(bi,4.));
  float grain=fb(vec2(uv.x,uv.y*bn*.5+hb),vec2(5.,64.),4);
  float bm=p.x>.05?1.:0.;h=.55+(mid-.5)*.18+(fin-.5)*.10+bm*((hb-.5)*.10+(grain-.5)*.10);
  float sm=bm*(1.-ss(.0,.05,min(bf,1.-bf)));h-=sm*.12*step(.35,hb);
  col*=.78+.45*big;col*=.9+.2*mid;col*=1.+bm*(hb-.5)*.14;
  vec4 v=vo(uv*46.,vec2(46.));float pore=(1.-ss(.08,.17,v.x))*step(.72,v.z);h-=pore*.35;col*=1.-pore*.45;
  float sp=ss(.60,.68,fb(uv+.13,5.,6)+p.y*.18);vec4 ag=vo(uv*64.,vec2(64.));
  col=mix(col,mix(c2,c1*.7,ag.z)*(.7+.5*ag.w),sp*.85);h=mix(h,.28+(.5-ag.x)*.4,sp);
  float cr=crack(uv,4.,.035);h-=cr*.4;col*=1.-cr*.6;
  float st=ss(.55,.9,fb(uv+vec2(mid*.02,0.),vec2(13.,1.),5))*ss(.35,.65,fb(uv+.44,3.,3));col=mix(col,col*c3*1.7,st*.45);ro=.86-.1*st+.08*sp;
 }else if(kind==1){ // brick
  float nx=floor(tile/p.x+.5),ny=2.*floor(tile/p.y*.5+.5);vec2 q=uv*vec2(nx,ny);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 id=vec2(mod(floor(q.x),nx),row),f=fract(q);
  vec2 wob=(vec2(fb(uv,40.,3),fb(uv+.5,40.,3))-.5)*vec2(.05,.12);vec2 e=min(f+wob,1.-f-wob)*vec2(p.x,p.y);
  float mort=1.-ss(.003,.011,min(e.x,e.y));vec2 r=h22(id);vec3 bc=mix(c1,c2,r.x*r.x);bc*=.72+.5*r.y;bc*=.8+.4*mid;
  float sp=step(.9-p.z*.2,h21(id+7.))*ss(.35,.55,fb(uv+.2,22.,4));
  h=mix(.62+(r.x-.5)*.10+(fin-.5)*.16,.30+(fin-.5)*.12,mort);h=mix(h,.22+mid*.2,sp*(1.-mort));bc=mix(bc,bc*vec3(1.25,1.0,.85),sp);
  col=mix(bc,c3*(.7+.5*big),mort);float ef=ss(.6,.85,fb(uv+.77,4.,6));col=mix(col,vec3(.62,.6,.55),ef*.35);
  float soot=ss(.4,.8,big);col*=1.-.35*soot;ro=.9;
 }else if(kind==2){ // peeling paint over plaster, bare brick where the plaster has gone
  float n=fb(uv+.17,4.,8)*.62+fb(uv+.5,19.,5)*.38+(p.x-.5)*.5,peel=ss(.515,.53,n),edge=ss(.48,.52,n)*(1.-peel);
  float gone=ss(.712,.725,fb(uv+.41,3.,8)*.78+fb(uv+.12,23.,4)*.22+(p.x-.5)*.25);
  vec3 pa=c1*(.85+.25*big);float cq=vo(uv*70.,vec2(70.)).y-vo(uv*70.,vec2(70.)).x;float cl=(1.-ss(0.,.05,cq))*ss(.45,.7,mid);pa*=1.-.16*cl;
  vec3 pl=c2*(.75+.4*mid);h=.70+(mid-.5)*.04-cl*.05;h+=edge*.10;pa*=1.+edge*.18;
  col=mix(pa,mix(pl,pa*.8,.35),peel);h=mix(h,.52+(mid-.5)*.10+(fin-.5)*.06,peel);ro=mix(.55+.2*mid,.95,peel);
  float nx=floor(tile/.22+.5),ny=2.*floor(tile/.075*.5+.5);vec2 q=uv*vec2(nx,ny);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 f=fract(q),e=min(f,1.-f)*vec2(.22,.075);float mo=1.-ss(.004,.012,min(e.x,e.y));
  vec3 bk=mix(c3*(.45+.6*h21(vec2(mod(floor(q.x),nx),row)))*(.6+.6*mid),vec3(.36,.33,.29),mo);bk=mix(bk,vec3(dot(bk,vec3(.33))),.22);col=mix(col,bk*(.8+.4*fin),gone);h=mix(h,mix(.30,.18,mo)+(fin-.5)*.08,gone);ro=mix(ro,.95,gone);
  float mould=ss(.58,.8,fb(uv+.9,4.,7));vec4 ms=vo(uv*60.,vec2(60.));mould*=ss(.75,.2,ms.x)*.8+.2;col=mix(col,vec3(.035,.042,.03),mould*.55*p.y);
  float st=ss(.58,.9,fb(uv+vec2(mid*.02,0.),vec2(11.,1.),5))*ss(.4,.7,fb(uv+.21,3.,3));col=mix(col,col*vec3(.62,.48,.30),st*.55);
 }else if(kind==3){ // stone: coursed rubble (p.x=0) or dressed ashlar (p.x=1)
  if(p.x<.5){vec2 g=vec2(floor(tile/p.y+.5),floor(tile/(p.y*.62)+.5));vec2 w=uv+(vec2(fb(uv,9.,4),fb(uv+.4,9.,4))-.5)*.05;vec4 v=vo(w*g,g);float e=v.y-v.x;float mo=1.-ss(.05,.20,e);
   vec3 sc=mix(c1,c2,v.z)*(.65+.6*v.w)*(.75+.5*mid);h=mix(.45+.35*ss(.0,.5,e)+(v.w-.5)*.2+(fin-.5)*.14,.22+(fin-.5)*.1,mo);col=mix(sc,c3*(.7+.5*fin),mo);}
  else{float ny=floor(tile/p.y+.5),row=floor(uv.y*ny);float nx=floor(tile/(p.y*2.)+.5);vec2 q=vec2(uv.x*nx+.5*mod(row,2.)+.18*h21(vec2(row,2.)),uv.y*ny);vec2 id=vec2(mod(floor(q.x),nx),row),f=fract(q);vec2 e=min(f,1.-f)*vec2(p.y*2.,p.y);
   float wob=(mid-.5)*.02;float mo=1.-ss(.004,.022,min(e.x,e.y)+wob);float r=h21(id);h=mix(.62+(r-.5)*.10+(mid-.5)*.22+(fin-.5)*.10,.28,mo);col=mix(mix(c1,c2,r)*(.75+.5*mid)*(.85+.3*big),c3*.8,mo);
   float er=ss(.55,.75,fb(uv+.23,7.,6));h-=er*.16;col*=1.-er*.22;}
  float li=ss(.56,.86,fb(uv+.66,13.,7));col=mix(col,vec3(.40,.41,.33)*(.7+.5*fin),li*.45*p.z);ro=.92;
 }else if(kind==4){ // timber planks
  float n=floor(tile/p.x+.5),b=uv.x*n,bi=floor(b),bf=fract(b);float r=h21(vec2(bi,1.)),ro2=h21(vec2(bi,8.));float jy=fract(uv.y+r)*2.;float jn=floor(jy);float jr=h21(vec2(bi,jn+20.));
  vec2 g=vec2(uv.x*n*.7+r*9.,uv.y);float gr=fb(vec2(fract(uv.x+r*.3),uv.y+r),vec2(160.,5.),5),gr2=fb(vec2(uv.x,uv.y+ro2),vec2(48.,3.),4);
  float ed=min(bf,1.-bf)*p.x,gap=1.-ss(.0,.005,ed-.001*r);float ej=min(fract(jy),1.-fract(jy))*tile*.5;gap=max(gap,1.-ss(.0,.006,ej));
  vec3 wd=mix(c1,c2,gr)*(.6+.6*jr)*(.8+.35*gr2);h=.55+(gr-.5)*.32+(jr-.5)*.12;float ck=ss(.72,.8,gr2+gr*.25);h-=ck*.25;wd*=1.-.5*ck;
  float pk=ss(.47,.52,fb(uv+.3,vec2(16.,3.),6)+(p.y-.5));vec3 pt=c3*(.85+.25*big);if(p.z>.5){col=mix(pt,wd,pk);h=mix(.72+(gr-.5)*.1,h,pk);ro=mix(.6,.93,pk);}else{col=wd;ro=.92;}
  h=mix(h,.05,gap);col*=1.-.8*gap;
 }else if(kind==5){ // painted / rusted steel; p.x rust, p.y corrugations per tile, p.z panel seams
  float n=fb(uv+.2,6.,7)*.75+fb(uv+.1,vec2(30.,1.),4)*.25;float r=ss(.52-.02,.52+.05,n+(p.x-.5)*.75),ed=ss(.44,.51,n+(p.x-.5)*.75)*(1.-r);
  vec3 rs=mix(vec3(.16,.055,.022),vec3(.36,.15,.05),mid);rs=mix(rs,vec3(.055,.03,.022),ss(.5,.8,big));rs*=.7+.6*fin;
  vec3 pt=c1*(.82+.3*big)*(.93+.14*fin);pt=mix(pt,pt*c2*1.5,ss(.5,.85,fb(uv,vec2(34.,1.),4))*.55);
  col=mix(pt,rs,r);h=.6+ed*.10;h=mix(h,.42+(mid-.5)*.30+(fin-.5)*.22,r);ro=mix(.42+.2*mid,.93,r);me=mix(.0,.25,r)+p.w*(1.-r)*.85;col=mix(col,rs*.7,ed*.5);
  if(p.y>.5){float w=sin(uv.x*6.28318*p.y);h=h*.22+.39+w*.36;col*=.86+.14*w;}
  if(p.z>.5){vec2 q=uv*vec2(p.z,p.z*.5);vec2 f=fract(q),e=min(f,1.-f)*vec2(tile/p.z,tile/(p.z*.5));float sm=1.-ss(.002,.008,min(e.x,e.y));h-=sm*.25;col*=1.-.4*sm;
   vec2 rv=vec2(min(e.x,e.y),mod(e.x<e.y?uv.y*tile:uv.x*tile,.09)-.045);float bo=1.-ss(.008,.013,length(rv-vec2(.035,0.)));h+=bo*.22;}
 }else if(kind==6){ // ceramic tile
  float n=floor(tile/p.x+.5);vec2 q=uv*n,id=floor(q),f=fract(q);vec2 e=min(f,1.-f)*p.x;float r=h21(id);float gr=1.-ss(.0015,.004,min(e.x,e.y));
  float miss=step(1.-p.y*.5,h21(id+5.)*.35+.65*fb((id+.5)/n,5.,4)+.02);vec3 tc=mix(c1,c2,p.z>.5?mod(id.x+id.y,2.):step(.94,r));tc*=.9+.16*r;
  float ck=crack(uv+r,9.,.03);col=mix(tc,c3*(.4+.4*fin),gr);col*=1.-ck*.5;h=mix(.7+(r-.5)*.03,.52,gr)-ck*.1;ro=mix(.16+.25*mid,.9,gr);
  col=mix(col,vec3(.36,.33,.28)*(.6+.6*mid),miss);h=mix(h,.34+(mid-.5)*.2+(fin-.5)*.1,miss);ro=mix(ro,.95,miss);
  float di=ss(.42,.75,big);col=mix(col,vec3(.17,.14,.10),di*.5);ro=mix(ro,.9,di*.75);
 }else if(kind==7){ // soil, turf, leaf litter
  float t=fb(uv+.2,7.,7);vec3 so=mix(c2,c2*.55,mid)*(.75+.5*fin);float gs=fb(vec2(uv.x+mid*.02,uv.y),vec2(190.,150.),3);vec3 gc=mix(c1*.5,c1*1.25,gs)*(.7+.6*big);
  float g=ss(.38,.56,t+(p.x-.5));col=mix(so,gc,g);h=mix(.35+(mid-.5)*.3+(fin-.5)*.2,.52+(gs-.5)*.55,g);
  if(p.y>.0){for(int i=0;i<3;i++){vec2 s=vec2(22.+float(i)*9.);vec4 v=vo(uv*s+float(i)*.37*0.,s);float a=v.z*6.283;vec2 q=fract(uv*s)-.5;vec2 d=vec2(cos(a),sin(a));float lf=ss(.30,.24,v.x)*step(1.-p.y,v.w);vec3 lc=mix(c3,c3*vec3(.6,.42,.32),v.z)*(.6+.7*h21(v.zw*91.));col=mix(col,lc,lf);h=mix(h,.62+.1*float(i)+(v.x)*.2,lf);}}
  vec4 st=vo((uv+(vec2(mid,fin)-.5)*.012)*34.,vec2(34.));float pr=.10+.24*st.z*st.z,pb=ss(pr,pr*.7,st.x)*step(1.-p.z*.7,st.w);col=mix(col,mix(c2*1.5,vec3(.22,.20,.17),st.z)*(.6+.6*fin),pb);h=mix(h,.70-st.x*.8,pb);ro=.95;
 }else if(kind==8){ // wind-rippled sand / salt / ash
  float w=fb(uv,4.,4);float rp=sin((uv.y*p.x+w*3.2+fb(uv+.4,9.,3)*.7)*6.28318);rp=rp*.5+.5;rp=pow(rp,1.4);float rm=ss(.3,.65,fb(uv+.21,3.,4));h=.4+rp*.34*p.y*(.3+.7*rm)+(mid-.5)*.14+(mic-.5)*.05;
  col=mix(c1,c2,rp*.35+big*.5)*(.86+.2*mic)*(.88+.24*mid);vec4 v=vo((uv+(mid-.5)*.012)*50.,vec2(50.));float pr=.06+.2*v.z*v.z,pb=ss(pr,pr*.7,v.x)*step(1.-p.z,v.w);col=mix(col,c3*(.6+.7*v.z),pb);h=mix(h,.75,pb);ro=.94;
 }else if(kind==9){ // gravel, ballast, rubble
  vec2 s=vec2(p.x),w=uv+(vec2(fb(uv,p.x*2.,3),fb(uv+.4,p.x*2.,3))-.5)*(.7/p.x);vec4 a=vo(w*s,s),b=vo(w*s*2.,s*2.),c=vo(w*s*5.,s*5.);float ra=.22+.5*a.w,rb=.2+.5*b.w;float ha=(.5+.5*a.z)*sqrt(max(0.,1.-pow(a.x/ra,2.6)))+.08,hb=(.34+.34*b.z)*sqrt(max(0.,1.-pow(b.x/rb,2.6)))+.05,hc=.26-c.x*.22;ha*=step(1.-p.y*.6,a.z);hb*=step(.25,b.z);
  vec3 ca=mix(c1,c2,a.w)*(.55+.7*a.z),cb=mix(c1,c2,b.w)*(.5+.7*b.z),cc=c3*(.5+.8*c.z);col=cc;h=hc;if(hb>h){h=hb;col=cb;}if(ha>h){h=ha;col=ca;}h+=(fin-.5)*.08;col*=(.8+.4*fin)*(.62+.55*h);col*=.8+.4*big;ro=.93;
 }else if(kind==10){ // snow
  float w=fb(uv,5.,6);h=.5+(w-.5)*.5+(mid-.5)*.12+(mic-.5)*.03;col=mix(c1,c2,ss(.55,.3,w))*(.96+.06*mic);float st=ss(.71,.75,fb(uv+.5,8.,6)+(p.x-.5)*.3);col=mix(col,c3*(.6+.6*mid),st);h=mix(h,.2+mid*.3,st);ro=mix(.62,.95,st);
 }else if(kind==11){ // living rock
  float st=fb(vec2(uv.x+big*.1,uv.y),vec2(3.,22.),6);float rd=1.-abs(fb(uv+.3,6.,7)*2.-1.);vec4 v=vo(uv*7.+vec2(mid)*.0,vec2(7.));float fr=max(crack(uv,7.,.05),crack(uv+.3,15.,.06)*.7);
  h=.3+st*.35*p.x+rd*.35+(fin-.5)*.16-fr*.2;col=mix(c1,c2,st)*(.6+.7*rd)*(.8+.4*fin);col=mix(col,c3,ss(.6,.72,fb(uv+.8,9.,6))*.45);col*=1.-fr*.45;ro=.92;
 }else if(kind==12){ // roof covering: pantiles (p.z=1) or slate
  float nx=floor(tile/p.x+.5),ny=2.*floor(tile/p.y*.5+.5);vec2 q=uv*vec2(nx,ny);float row=floor(q.y);if(p.z<.5)q.x+=.5*mod(row,2.);vec2 id=vec2(mod(floor(q.x),nx),row),f=fract(q);float r=h21(id);
  float prof=p.z>.5?sin(f.x*3.14159)*.42:.12;h=.2+prof+(1.-f.y)*.30+(r-.5)*.08+(fin-.5)*.08;float e=min(f.x,1.-f.x)*p.x;float gp=1.-ss(.0,.006,e);h-=gp*.2;
  float ms=step(1.-p.w*.4,h21(id+3.));h=mix(h,.05,ms);col=mix(c1,c2,r)*(.65+.6*mid)*(.8+.3*big);col*=.55+.45*ss(.0,.12,1.-f.y);col*=1.-gp*.5;col=mix(col,vec3(.05,.04,.03),ms);col=mix(col,c3*(.6+.7*fin),ss(.56,.72,fb(uv+.4,8.,6))*.7);ro=.85;
 }else if(kind==13){ // asphalt
  vec4 a=vo(uv*110.,vec2(110.));h=.5+(.5-a.x)*.22;col=mix(c1,c2,a.z*a.z)*(.75+.4*big);float cr=max(crack(uv,3.,.05),crack(uv+.41,9.,.05)*.8);h-=cr*.5;col=mix(col,c3*(.5+.6*fin),cr);
  float pa=ss(.62,.65,fb(uv+.52,3.,5));col*=1.-.25*pa;ro=.88;
 }else if(kind==14){ // floors under decades of dust, flaked paint and grit
  float d=ss(.32,.68,big*.6+mid*.4);col=mix(c1,c2,d)*(.8+.35*fin);h=.4+(mid-.5)*.12+(fin-.5)*.1;vec4 v=vo(uv*44.,vec2(44.)),w=vo(uv*90.,vec2(90.));
  float fr=.07+.24*v.z*v.z,fl=ss(fr,fr*.8,v.x+(fin-.5)*.16)*step(1.-p.x*.62,v.w),gr=.06+.16*w.z,gt=ss(gr,gr*.6,w.x)*step(.55,w.w);col=mix(col,mix(c3,vec3(.42,.40,.36),v.z)*(.45+.6*h21(v.zw*77.)),fl);h+=fl*.18;col=mix(col,vec3(.24,.21,.18)*(.6+.8*w.z),gt);h=mix(h,.7-w.x,gt);ro=.93;
 }else{ // plain with wear
  col*=.8+.4*big;col*=.92+.16*fin;h=.5+(mid-.5)*p.x*.6+(fin-.5)*p.x*.4;ro=p.y;me=p.z;}
 col=max(col,vec3(0));gl_FragColor=vec4(col,clamp(h,0.,1.));o1=vec4(clamp(ro,.04,1.),me,0,1);
}`;

const V = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const C = (h) => new THREE.Color(h);                       // sRGB hex in, linear out
// name: [kind, tile metres, colours, params, bump depth in metres, footstep surface]
const D = {
  concrete:[0,3,'#9a958a','#8a7a66','#6d6456',[.2,.3,0,0],.02,'c'], concreteS:[0,3,'#a5a198','#857a6c','#7b7264',[0,.1,0,0],.012,'c'], concreteD:[0,3,'#6f6b64','#7a6d5e','#5a4f42',[.16,.8,0,0],.025,'c'], concreteW:[0,3,'#c4c1b8','#8f8577','#8b7f6a',[0,.4,0,0],.014,'c'],
  brick:[1,2,'#8a4430','#5e2c22','#8d8678',[.225,.075,.4,0],.012,'c'], brickD:[1,2,'#5d3329','#3d2620','#6c665c',[.225,.075,.6,0],.012,'c'], brickY:[1,2,'#b39a6d','#8d7549','#857d6c',[.225,.075,.4,0],.012,'c'], brickW:[1,2,'#c9c4b6','#a59c88','#9a917f',[.225,.075,.8,0],.012,'c'],
  plMint:[2,3,'#9dbcaa','#c2baa8','#8a4a35',[.5,.9,0,0],.012,'c'], plCream:[2,3,'#cfc3a0','#b9b09c','#8a4a35',[.45,.9,0,0],.012,'c'], plBlue:[2,3,'#7f9db0','#bcb4a4','#8a4a35',[.55,.8,0,0],.012,'c'], plWhite:[2,3,'#cdcabf','#b1a792','#8a4a35',[.4,.7,0,0],.012,'c'], plOchre:[2,3,'#bd8f4a','#bcae92','#8a4a35',[.45,.5,0,0],.012,'c'], plPink:[2,3,'#c79a86','#c0b39d','#8a4a35',[.5,.6,0,0],.012,'c'], plGrey:[2,3,'#8f8f89','#a89f90','#7d4535',[.45,.8,0,0],.012,'c'],
  rubble:[3,3,'#8b8272','#6d665b','#7c7362',[0,.34,.8,0],.04,'c'], rubbleW:[3,3,'#b9ab8f','#9b8b6e','#a3957a',[0,.32,.4,0],.04,'c'], rubbleD:[3,3,'#5a564f','#44413c','#5d574c',[0,.36,.7,0],.04,'c'], ashlar:[3,3,'#a89c84','#8f836c','#5d5547',[1,.42,.7,0],.022,'c'], ashlarD:[3,3,'#6f6a60','#5b564e','#3f3b35',[1,.45,.8,0],.022,'c'], adobe:[0,3,'#b08a5e','#9a7650','#8a6a48',[0,.9,0,0],.03,'c'],
  wood:[4,2.4,'#8c8172','#5a5045','#000000',[.16,.5,0,0],.012,'w'], woodD:[4,2.4,'#5a4636','#33271e','#000000',[.15,.5,0,0],.012,'w'], woodP:[4,2.4,'#94897a','#5d5348','#c9c4b2',[.16,.5,1,0],.012,'w'], woodR:[4,2.4,'#86796a','#54483d','#8d3428',[.16,.42,1,0],.012,'w'], boards:[4,2.4,'#7d6248','#4b3827','#000000',[.12,.5,0,0],.008,'w'], tarWood:[4,2.4,'#352b24','#1f1915','#000000',[.28,.5,0,0],.02,'w'],
  rust:[5,2.5,'#6b5a4c','#4a3a2c','#000',[.95,0,0,0],.008,'m'], steelG:[5,2.5,'#7d8587','#6b5038','#000',[.42,0,3,0],.008,'m'], steelR:[5,2.5,'#8c3524','#5e4030','#000',[.45,0,3,0],.008,'m'], steelW:[5,2.5,'#c9c8c0','#7e5a3a','#000',[.36,0,2,0],.008,'m'], steelGn:[5,2.5,'#4f6b58','#5e4830','#000',[.42,0,0,0],.008,'m'], steelB:[5,2.5,'#40657c','#5c4732','#000',[.4,0,0,0],.008,'m'], steelY:[5,2.5,'#c0922e','#6e4a2a','#000',[.42,0,0,0],.008,'m'], hull:[5,3,'#4c4642','#54402f','#000',[.78,0,2,0],.012,'m'], alu:[5,3,'#b9bcbd','#8f8a80','#000',[.02,0,3,.8],.004,'m'], copper:[5,3,'#6fa593','#4d6a55','#000',[.12,0,4,0],.006,'m'],
  corr:[5,2.28,'#8f938f','#73563a','#000',[.5,30,0,0],.02,'m'], corrR:[5,2.28,'#7a4a36','#53382a','#000',[.9,30,0,0],.02,'m'],
  tileW:[6,1.8,'#d5d6cd','#b9c3bb','#8f8a7e',[.15,.55,0,0],.006,'c'], tileG:[6,1.8,'#9fb8a6','#8aa593','#77756b',[.15,.6,0,0],.006,'c'], tileF:[6,2.4,'#b8b09c','#5b4a40','#6b6557',[.2,.35,1,0],.005,'c'], tileB:[6,1.8,'#8fb7bf','#7da6b0','#85877f',[.15,.45,0,0],.006,'c'],
  floor:[14,3,'#847e74','#5d564b','#b5ab93',[.35,0,0,0],.012,'d'], floorB:[14,3,'#7a5a42','#554434','#a9a18d',[.3,0,0,0],.012,'d'],
  tiles:[12,2.4,'#a4583a','#7e3f2b','#6f7352',[.22,.34,1,.12],.05,'c'], slate:[12,2.4,'#565a5e','#3d4044','#6c7055',[.25,.2,0,.12],.02,'c'], shingle:[12,2.4,'#7b7163','#544b40','#5e6348',[.16,.22,0,.2],.02,'w'],
  asphalt:[13,4,'#4b4b4a','#8a8780','#4e5230',[0,0,0,0],.014,'c'], felt:[13,4,'#393836','#5c5953','#5b5f3d',[0,0,0,0],.012,'c'],
  plainBlack:[15,2,'#1d1c1b','#000','#000',[.4,.7,0,0],.004,'m'], fabric:[15,2,'#6b5a4b','#000','#000',[1,.97,0,0],.01,'d'], paper:[15,2,'#c9c2ad','#000','#000',[.5,.95,0,0],.004,'d'], brass:[15,2,'#a3803f','#000','#000',[.3,.42,.85,0],.004,'m'], porcelain:[15,2,'#d9d7cf','#000','#000',[.08,.22,0,0],.002,'c'], rubber:[15,2,'#232221','#000','#000',[.6,.9,0,0],.006,'d'], paintY:[15,2,'#d0a92f','#000','#000',[.4,.6,0,0],.004,'m'], paintR:[15,2,'#a8321f','#000','#000',[.4,.55,0,0],.004,'m'], paintB:[15,2,'#2f6a8c','#000','#000',[.4,.55,0,0],.004,'m'], paintG:[15,2,'#4d8a6a','#000','#000',[.4,.55,0,0],.004,'m'],
  bark:[11,1.4,'#6a5a4a','#3a2f26','#707a4c',[1.1,0,0,0],.03,'w'], barkB:[11,1.4,'#c9c6bc','#5a554c','#8d9080',[.7,0,0,0],.012,'w'], canvasW:[15,2,'#b9b7ab','#000','#000',[1,.95,0,0],.01,'d'],
  // ground
  gGrass:[7,4,'#5e6340','#544836','#6a5636',[.62,0,.12,0],.03,'g'], gDry:[7,4,'#968860','#7a694e','#72583a',[.55,0,.25,0],.03,'g'], gForest:[7,4,'#4a5230','#41352a','#6a4e34',[.4,.5,.1,0],.05,'g'], gMoor:[7,4,'#6c6746','#3f362d','#5e4a36',[.6,.1,.2,0],.04,'g'], gDirt:[7,4,'#6a6238','#6e5a44','#7a5a30',[.2,0,.45,0],.04,'g'], gMud:[7,4,'#4e4a30','#4b3f33','#5a4630',[.12,.1,.15,0],.05,'g'], gRed:[7,4,'#6e6a30','#8a4e2c','#7a5a30',[.32,.1,.2,0],.05,'g'],
  gSand:[8,4,'#cbb083','#b39365','#8a7a62',[13,1,.05,0],.035,'s'], gSandO:[8,4,'#cf9a62','#b47b45','#8a6a52',[11,1,.02,0],.04,'s'], gSalt:[8,4,'#d8d4c8','#c0b79f','#b0935c',[5,.4,.1,0],.03,'s'], gAsh:[8,4,'#77736d','#5b5752','#4a4642',[7,.35,.4,0],.03,'s'], gBeach:[8,4,'#a99c86','#8c7f6a','#55524c',[15,.7,.3,0],.03,'s'],
  gGravel:[9,3,'#8d867b','#6c655b','#5b5247',[16,.6,0,0],.05,'v'], gRubble:[9,4,'#9c8f80','#7d5746','#6a6054',[9,.75,0,0],.10,'v'], gBallast:[9,2.5,'#6f6962','#56504a','#453f39',[22,.9,0,0],.05,'v'],
  gSnow:[10,5,'#e9eef2','#c9d6e2','#6a5f52',[.35,0,0,0],.06,'n'], gRock:[11,6,'#8a8072','#5f574c','#7a7a52',[.8,0,0,0],.25,'c'], gRockR:[11,6,'#a8714a','#7c4c32','#8a7a58',[1,0,0,0],.25,'c'], gRockD:[11,6,'#5c5a56','#403e3b','#666a48',[.7,0,0,0],.25,'c'], gRockW:[11,6,'#c2b697','#9c8d6d','#8a8860',[1,0,0,0],.25,'c'], gAsphalt:[13,4,'#4b4b4a','#8a8780','#5b6236',[0,0,0,0],.014,'c']
};
export const SURF = (n) => (D[n] || D.concrete)[7];
export const matNames = Object.keys(D);

export class Materials {
  constructor(renderer, size, quality) {
    this.r = renderer; this.size = size; this.cache = {}; this.tex = {}; this.q = quality;
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.tmp = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, count: 2, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    this.gen = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: LIB + KIND.replace('layout(location=1) out vec4 o1;', 'layout(location=1) out vec4 o1;'), uniforms: { c1: { value: C('#fff') }, c2: { value: C('#fff') }, c3: { value: C('#fff') }, p: { value: new THREE.Vector4() }, kind: { value: 0 }, tile: { value: 3 } }, depthTest: false, depthWrite: false });
    this.gen.fragmentShader = this.gen.fragmentShader.replace(/gl_FragColor/g, 'o0').replace('layout(location=1)', 'layout(location=0) out vec4 o0;\nlayout(location=1)').replace('varying vec2 vUv;', 'in vec2 vUv;'); this.gen.glslVersion = THREE.GLSL3; this.gen.vertexShader = V.replace('varying', 'out');
    this.fin = new THREE.ShaderMaterial({ vertexShader: V, depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, mode: { value: 0 }, k: { value: 1 }, px: { value: 1 / size } }, fragmentShader: `precision highp float;varying vec2 vUv;uniform sampler2D a,b;uniform int mode;uniform float k,px;
      float H(vec2 o){return texture2D(a,vUv+o*px).a;}
      void main(){vec4 A=texture2D(a,vUv);if(mode==0){gl_FragColor=vec4(sqrt(A.rgb),A.a);}else{float dx=(H(vec2(1,0))-H(vec2(-1,0)))*.5,dy=(H(vec2(0,1))-H(vec2(0,-1)))*.5;vec2 n=-vec2(dx,dy)*k;n/=sqrt(1.+dot(n,n));vec4 B=texture2D(b,vUv);gl_FragColor=vec4(n*.5+.5,B.r,B.g);}}` });
    // shared tileable noise: R low fbm, G high fbm, B cells, A white
    const N = 256, nrt = this.rt(N, false);
    const nm = new THREE.ShaderMaterial({ vertexShader: V, depthTest: false, fragmentShader: LIB + `varying vec2 vUv;void main(){vec4 v=vo(vUv*16.,vec2(16.));gl_FragColor=vec4(ss(.2,.8,fb(vUv,4.,6)),ss(.2,.8,fb(vUv+.3,16.,4)),v.x,h21(floor(vUv*256.)));}` });
    this.draw(nm, nrt); this.noise = nrt.texture; nm.dispose();
    this.shared = { tNoise: { value: this.noise }, tPI: { value: null }, tPE: { value: null }, tPB: { value: null }, uPMin: { value: new THREE.Vector3() }, uPInv: { value: new THREE.Vector3(1, 1, 1) }, uPCell: { value: 2 }, uPOn: { value: 0 }, uCover: { value: new THREE.Vector4(0, 0, 0, 0) }, uCovC: { value: C('#555') }, uWet: { value: 0 }, uDamp: { value: .5 }, uSunC: { value: C('#fff') }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uFogH: { value: C('#99a') }, uFogS: { value: C('#fff') }, uFogP: { value: new THREE.Vector4(.0006, .02, 0, 0) }, uTime: { value: 0 }, uAge: { value: 1 }, uSeaY: { value: -999 }, uPom: { value: quality.pom ? 1 : 0 } };
  }
  rt(s, srgb) { const t = new THREE.WebGLRenderTarget(s, s, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: this.q ? this.q.aniso : 4 }); return t; }
  draw(m, rt) { const o = this.r.getRenderTarget(); this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(o); }
  textures(name) {
    if (this.tex[name]) return this.tex[name];
    const d = D[name] || D.concrete, u = this.gen.uniforms; u.kind.value = d[0]; u.tile.value = d[1]; u.c1.value.copy(C(d[2])); u.c2.value.copy(C(d[3])); u.c3.value.copy(C(d[4])); u.p.value.fromArray(d[5]);
    this.draw(this.gen, this.tmp); const A = this.rt(this.size), B = this.rt(this.size), f = this.fin.uniforms; f.a.value = this.tmp.textures[0]; f.b.value = this.tmp.textures[1]; f.mode.value = 0; this.draw(this.fin, A); f.mode.value = 1; f.k.value = d[6] * this.size / d[1]; this.draw(this.fin, B);
    return this.tex[name] = { a: A.texture, n: B.texture, tile: d[1], depth: d[6], rtA: A, rtB: B };
  }
  get(name) {
    if (name === 'fabricW') name = 'canvasW'; if (name === 'glass' || name === 'glassR') return this.glass(name); if (name === 'decal' || name === 'mesh' || name === 'puddle') return this.sheet(name);
    if (this.cache[name]) return this.cache[name];
    const t = this.textures(name); const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 1, metalness: 1 }); m.name = name;
    patch(m, this.shared, { tAlb: { value: t.a }, tNrm: { value: t.n }, uTile: { value: 1 / t.tile }, uDepth: { value: t.depth }, uIsM: { value: D[name][7] === 'm' ? 1 : 0 } }, 'solid', this.csm);
    return this.cache[name] = m;
  }
  terrain(a, b, c) {
    const A = this.textures(a), B = this.textures(b), R = this.textures(c), m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, vertexColors: true, shadowSide: THREE.DoubleSide });
    patch(m, this.shared, { tAlb: { value: A.a }, tNrm: { value: A.n }, uTile: { value: 1 / A.tile }, uDepth: { value: A.depth }, uIsM: { value: 0 }, tA2: { value: B.a }, tN2: { value: B.n }, uT2: { value: 1 / B.tile }, tA3: { value: R.a }, tN3: { value: R.n }, uT3: { value: 1 / R.tile } }, 'terrain', this.csm); return m;
  }
  plain(opts, kind = 'plain', extra = {}, ud = {}) { const m = new THREE.MeshStandardMaterial(opts); Object.assign(m.userData, ud); patch(m, this.shared, extra, kind, this.csm); return m; }
  // see-through sheets: marks on walls, chain-link, standing water
  sheet(n) { if (this.cache[n]) return this.cache[n]; let m;
    if (n === 'puddle') m = this.plain({ color: '#0b0d0c', roughness: .04, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 'plain', {}, { key: 'pud', fsMap: `{vec2 q=vMU*2.-1.;float r=length(q);float n=texture2D(tNoise,vWP.xz*.11).r*.6+texture2D(tNoise,vWP.xz*.5).g*.4;float a=smoothstep(.0,.16,1.-r-n*.75);diffuseColor.a=a*.86;diffuseColor.rgb=mix(vec3(.035,.03,.022),diffuseColor.rgb,a);if(a<.01)discard;}` });
    else { const t = n === 'mesh' ? linkTex() : markTex(); m = this.plain({ map: t, vertexColors: true, roughness: n === 'mesh' ? .5 : .93, metalness: n === 'mesh' ? .7 : 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: n === 'decal', polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5 }, 'plain', {}, { key: 'sh' + n, fsMap: '#include <map_fragment>\n diffuseColor.rgb*=1.18;' }); }
    return this.cache[n] = m; }
  glass(n) { if (this.cache[n]) return this.cache[n]; const m = this.plain({ color: n === 'glass' ? '#5d6a66' : '#8a1712', roughness: .12, metalness: 0, transparent: true, opacity: n === 'glass' ? .42 : .8, side: THREE.DoubleSide, depthWrite: false }, 'plain', {}, { key: 'gl', fsMap: `{vec4 g=texture2D(tNoise,vMU*.13),h=texture2D(tNoise,vMU*.9+.4);float d=smoothstep(.25,.85,g.r*.7+h.g*.35);diffuseColor.rgb=mix(diffuseColor.rgb*.5,vec3(.30,.28,.23),d*.85);diffuseColor.a=mix(diffuseColor.a*.45,.93,d);}` }); return this.cache[n] = m; }
}

const VS_DECL = `attribute float aExp;varying vec3 vWP;varying vec3 vWN;varying float vExp;varying vec2 vMU;uniform float uTime;\n`;
const FS_DECL = /* glsl */`
varying vec3 vWP;varying vec3 vWN;varying float vExp;varying vec2 vMU;
uniform sampler2D tNoise;uniform highp sampler3D tPI,tPE,tPB;uniform vec3 uPMin,uPInv,uSunC,uSunD,uFogH,uFogS,uCovC;uniform vec4 uCover,uFogP;uniform float uPCell,uPOn,uWet,uDamp,uTime,uAge,uSeaY,uPom;
#ifdef M_TEX
uniform sampler2D tAlb,tNrm;uniform float uTile,uDepth,uIsM;
#endif
#ifdef M_TERR
uniform sampler2D tA2,tN2,tA3,tN3;uniform float uT2,uT3;
#endif
vec4 gA,gN;vec3 gWN,vWatN;float gCov=0.,gWet=0.;
vec3 sky2(vec3 vd){float s=max(dot(vd,uSunD),0.);return mix(uFogH,uFogS,pow(s,6.)*.55+pow(s,48.)*.45);}
mat3 tbn(vec3 N,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 bp=cross(b,N),ap=cross(N,a);vec3 T=bp*c.x+ap*d.x,B=bp*c.y+ap*d.y;float m=max(dot(T,T),dot(B,B));float s=m<=0.?0.:inversesqrt(m);return mat3(T*s,B*s,N);}
vec2 amb(vec3 wp,vec3 n,float ex){ if(uPOn<.5)return vec2(mix(.12,1.,ex),0.);
 vec3 q=(wp+n*uPCell*.55-uPMin)*uPInv;vec3 e=smoothstep(vec3(0.),vec3(.04),q)*smoothstep(vec3(0.),vec3(.04),1.-q);float inn=e.x*e.y*e.z;
 vec4 s=ex>.5?texture(tPE,q):texture(tPI,q);vec2 b=texture(tPB,q).rg;float op=max(.625+.375*n.y,.25);float v=clamp((s.r+dot((s.gba*2.-1.)*s.r*2.,n))/op,0.,1.5);return vec2(mix(ex>.5?1.:.10,mix(max(v,.0035),min(1.,v*1.05+.06),ex),inn),(ex>.5?b.g:b.r)*inn);}
`;
const CHUNK = {
  map: /* glsl */`
#ifdef M_TEX
 vec2 mu=vMU*uTile;gWN=normalize(vWN)*(gl_FrontFacing?1.:-1.);vec3 vd0=normalize(vWP-cameraPosition);float dist=length(vWP-cameraPosition);
 #ifdef M_POM
 if(uPom>.5&&dist<9.){mat3 tb=tbn(gWN,vWP,mu);vec3 vt=vec3(dot(vd0,tb[0]),dot(vd0,tb[1]),dot(vd0,tb[2]));float fade=1.-smoothstep(5.,9.,dist);vec2 stp=vt.xy/max(abs(vt.z),.25)*uDepth*uTile*fade;float d=0.;vec2 c=mu;vec2 gx=dFdx(mu),gy=dFdy(mu);
  for(int i=0;i<10;i++){float hh=1.-textureGrad(tAlb,c,gx,gy).a;if(d>=hh)break;c+=stp*.1;d+=.1;}mu=c;}
 #endif
 gA=texture2D(tAlb,mu);gN=texture2D(tNrm,mu);
 #ifdef M_TERR
 { vec4 n1=texture2D(tNoise,vWP.xz*.011),n2=texture2D(tNoise,vWP.xz*.083);
  float dt=smoothstep(.36,.64,texture2D(tNoise,vWP.xz*.047+.6).r+(gA.a-.5)*.35);vec2 rv=mat2(.737,.676,-.676,.737)*mu*.83+.37;vec4 rA=texture2D(tAlb,rv),rN=texture2D(tNrm,rv);rN.rg=(mat2(.737,-.676,.676,.737)*(rN.rg*2.-1.))*.5+.5;gA=mix(gA,rA,dt);gN=mix(gN,rN,dt);vec2 far=mu*.23;float ff=smoothstep(18.,90.,dist);gA=mix(gA,texture2D(tAlb,far),ff*.6);
  float b=clamp((n1.r*.65+n2.r*.35-.5+vColor.r-.5)*7.+(gA.a-.5)*1.6+.5,0.,1.);vec2 u2=vWP.xz*uT2;vec2 r2=mat2(.6,.8,-.8,.6)*u2*.87+.21;vec4 a2=mix(texture2D(tA2,u2),texture2D(tA2,r2),dt),m2=texture2D(tN2,u2);gA=mix(gA,a2,b);gN=mix(gN,m2,b);
  float sl=1.-gWN.y;float r=smoothstep(.20,.42,sl+(n2.r-.5)*.16+(vColor.g-.5)*1.2);if(r>.01){vec3 aw=abs(gWN);vec2 u3=(aw.x>aw.z?vWP.zy:vWP.xy)*uT3;u3=mix(vWP.xz*uT3,u3,step(.45,sl));vec4 a3=texture2D(tA3,u3),b3=texture2D(tA3,u3*.21);a3.rgb*=.55+.9*b3.rgb;vec4 m3=texture2D(tN3,u3);gA=mix(gA,a3,r);gN=mix(gN,m3,r);}
  gA.rgb*=.80+.4*n1.g; }
 #endif

 #ifndef M_TERR
 { float k=smoothstep(7.,34.,dist);if(k>.01){vec3 l1=textureLod(tAlb,mu,5.).rgb,l2=textureLod(tAlb,mu.yx*.21+.37,4.).rgb;gA.rgb=mix(gA.rgb,clamp(gA.rgb*l2/max(l1,vec3(.06)),0.,1.),k*.85);} }
 #endif
 diffuseColor.rgb*=gA.rgb*gA.rgb;
 #ifndef M_TERR
 { // weathering in world space so no two walls match
  vec2 wu=abs(gWN.x)>abs(gWN.z)?vWP.zy:vWP.xy;if(abs(gWN.y)>.7)wu=vWP.xz;vec4 a=texture2D(tNoise,wu*.037),b=texture2D(tNoise,wu*.21+.3);float side=1.-smoothstep(.3,.7,abs(gWN.y));
  float macro=a.r*.65+b.r*.35;diffuseColor.rgb*=mix(1.,.62+.76*macro,uAge);
  float wx=wu.x+(b.g-.5)*.35;float st=texture2D(tNoise,vec2(wx*.13,wu.y*.021)).r*.55+texture2D(tNoise,vec2(wx*.71+.37,wu.y*.05+.3)).r*.45;st=smoothstep(.56,.92,st)*smoothstep(.35,.7,a.g*.5+b.r*.5)*side*(.35+.65*vExp);diffuseColor.rgb*=1.-st*.5*uAge;gN.b=mix(gN.b,gN.b*.92,st);
  float gr=(1.-smoothstep(0.,1.6+a.r*1.5,vWP.y))*side*vExp;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.40,.30)+vec3(.006,.008,.003),gr*.65*uDamp);
  if(uSeaY>-900.){float wl=1.-smoothstep(uSeaY+.6+b.r*1.4,uSeaY+2.4+a.r*2.,vWP.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.026,.012)+diffuseColor.rgb*.25,wl*.85);gN.b=mix(gN.b,.35,wl*.6);}
 }
 #endif
 { float up=smoothstep(.45,.85,gWN.y);vec4 a=texture2D(tNoise,vWP.xz*.09),b=texture2D(tNoise,vWP.xz*.7);float n=a.r*.6+b.g*.3+gA.a*.35;
  #ifdef M_TERR
  float am=uCover.w*step(.5,uCover.x);
  #else
  float am=uCover.w*vExp+uCover.z*(1.-vExp)*.5;
  #endif
  gCov=smoothstep(1.02-am,1.18-am,n)*up;
  #ifndef M_TERR
  float vs=smoothstep(1.25-am*.55,1.5-am*.55,n+a.g*.35)*vExp*(1.-up)*uCover.y;gCov=max(gCov,vs*.8);
  #endif
  diffuseColor.rgb=mix(diffuseColor.rgb,uCovC*(.65+.6*b.r)*(.8+.4*a.g),gCov);gN.b=mix(gN.b,.95,gCov);gN.a*=1.-gCov;
  float wet=uWet*vExp*mix(.65,1.,up);gWet=wet;float pud=smoothstep(.62,.70,a.r*.75+(1.-gA.a)*.35)*up*smoothstep(.3,.8,uWet)*vExp;diffuseColor.rgb*=1.-.45*wet;gN.b=mix(gN.b,gN.b*.45,wet);gN.b=mix(gN.b,.03,pud);gN.rg=mix(gN.rg,vec2(.5),pud);gN.a*=1.-pud;if(pud>.0)diffuseColor.rgb*=1.-.4*pud; }
#endif`,
  rough: `float roughnessFactor=roughness;
#ifdef M_TEX
 roughnessFactor*=gN.b;
#endif`,
  metal: `float metalnessFactor=metalness;
#ifdef M_TEX
 metalnessFactor*=gN.a;
#endif`,
  norm: /* glsl */`
#ifdef M_TEX
 { mat3 tb=tbn(gWN,vWP,
  #ifdef M_TERR
  vWP.xz
  #else
  vMU
  #endif
  );vec2 nn=gN.rg*2.-1.;float dd=length(vWP-cameraPosition);
  if(dd<6.){vec2 du=vMU*3.1;vec2 e=vec2(.004,0.);float h0=texture2D(tNoise,du).g,hx=texture2D(tNoise,du+e.xy).g,hy=texture2D(tNoise,du+e.yx).g;nn+=vec2(h0-hx,h0-hy)*.55*(1.-dd/6.)*(1.-uWet*.7);}
  vec3 w=normalize(tb[0]*nn.x+tb[1]*nn.y+gWN*sqrt(max(1.-dot(nn,nn),.05)));gWN=w;normal=normalize((viewMatrix*vec4(w,0.)).xyz);}
#else
 gWN=normalize((vec4(normal,0.)*viewMatrix).xyz);
 #ifdef M_LEAF
 gWN=normalize(gWN*.6+vec3(0.,.42,0.)+uSunD*.28);normal=normalize((viewMatrix*vec4(gWN,0.)).xyz);
 #endif
 #ifdef M_WATER
 gWN=vWatN;normal=normalize((viewMatrix*vec4(gWN,0.)).xyz);
 #endif
#endif`,
  ao: /* glsl */`
 { vec2 am=amb(vWP,normalize(vWN)*(gl_FrontFacing?1.:-1.)*.55+gWN*.45,vExp);reflectedLight.indirectDiffuse*=am.x;reflectedLight.indirectDiffuse+=uSunC*am.y*diffuseColor.rgb*.15;
  #ifdef STANDARD
  float sv=clamp(am.x*1.4+am.y*.25,0.,1.);reflectedLight.indirectSpecular*=sv*mix(1.,.35,(1.-vExp)*material.roughness);
  #endif
 }`,
  fog: /* glsl */`
 { vec3 d=vWP-cameraPosition;float L=length(d);d/=max(L,.001);float hy=max(cameraPosition.y,-20.);float k=uFogP.y;float fh=abs(d.y)>1e-4?(1.-exp(-L*d.y*k))/(d.y*k):L;float od=uFogP.x*exp(-hy*k)*fh;float f=1.-exp(-od);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,sky2(d),clamp(f,0.,1.)*mix(.25,1.,smoothstep(.0,60.,L))*mix(.10,1.,vExp)); }`
};
export function patch(m, shared, extra, kind, csm) {
  if (csm) csm.setupMaterial(m); const prev = m.onBeforeCompile;
  m.defines = m.defines || {}; if (kind === 'solid') { m.defines.M_TEX = 1; m.defines.M_POM = 1; } if (kind === 'terrain') { m.defines.M_TEX = 1; m.defines.M_TERR = 1; }
  if (m.userData.def) Object.assign(m.defines, m.userData.def); m.userData.kind = kind;
  m.onBeforeCompile = (s, r) => {
    if (csm) prev.call(m, s, r); Object.assign(s.uniforms, shared, extra); if (m.userData.vs) s.uniforms = Object.assign(s.uniforms, m.userData.uni || {});
    s.vertexShader = VS_DECL + (m.userData.vsDecl || '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${m.userData.vs || ''}`)
      .replace('#include <fog_vertex>', `{vec4 w=vec4(transformed,1.);vec3 on=objectNormal;\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;on=mat3(instanceMatrix)*on;\n#endif\n vWP=(modelMatrix*w).xyz;vWN=normalize(mat3(modelMatrix)*on);vExp=aExp;vMU=uv;\n${kind === 'terrain' ? 'vMU=vWP.xz;vExp=1.;' : ''}${m.userData.vsPost || ''}}`);
    if (!/attribute vec2 uv/.test(s.vertexShader)) s.vertexShader = s.vertexShader; 
    s.fragmentShader = FS_DECL + '\n' + (m.userData.fsDecl || '') + '\n' + s.fragmentShader.replace('#include <map_fragment>', (m.userData.fsMap || CHUNK.map)).replace('#include <color_fragment>', kind === 'terrain' ? '' : '#include <color_fragment>').replace('#include <roughnessmap_fragment>', CHUNK.rough).replace('#include <metalnessmap_fragment>', CHUNK.metal).replace('#include <normal_fragment_maps>', CHUNK.norm).replace('#include <aomap_fragment>', CHUNK.ao).replace('#include <fog_fragment>', CHUNK.fog).replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  };
  m.customProgramCacheKey = () => kind + (m.userData.key || '') + (csm ? 'c' : '');
}

// ---------- drawn sheets ----------
export function bleed(x, S, W = S) { // fill clear texels with the average colour so edges stay clean when shrunk
  const im = x.getImageData(0, 0, W, S), d = im.data; const n = 4, cw = W / n, ch = S / n; let G = [0, 0, 0], gw = 1e-6; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; G[0] += d[i] * a; G[1] += d[i + 1] * a; G[2] += d[i + 2] * a; gw += a; } G = G.map(v => v / gw); for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) { let r = 0, g = 0, b = 0, w = 1e-6; for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const o = ((cy * ch + j) * W + cx * cw + i) * 4, a = d[o + 3]; r += d[o] * a; g += d[o + 1] * a; b += d[o + 2] * a; w += a; } if (w < 9000) [r, g, b] = G; else { r /= w; g /= w; b /= w; } for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const o = ((cy * ch + j) * W + cx * cw + i) * 4; if (d[o + 3] < 24) { d[o] = r; d[o + 1] = g; d[o + 2] = b; } } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), W, S, THREE.RGBAFormat); const o = t.image.data, row = new Uint8Array(W * 4); for (let j = 0; j < S / 2; j++) { const a = j * W * 4, e = (S - 1 - j) * W * 4; row.set(o.subarray(a, a + W * 4)); o.copyWithin(a, e, e + W * 4); o.set(row, e); } t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
let MK; function markTex() { if (MK) return MK; const S = 1024, C = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R();
  // cells are numbered from the bottom left, as the texture is read
  const cell = (n, fn) => { x.save(); x.beginPath(); x.rect((n % 4) * C + 2, (3 - (n >> 2)) * C + 2, C - 4, C - 4); x.clip(); x.translate((n % 4) * C, (3 - (n >> 2)) * C); fn(); x.restore(); };
  const run = (n, col, len, den) => { for (let i = 0; i < n; i++) { const px = C / 2 + (R() + R() - 1) * C * .46, w = rr(1.5, 15) * den, L = C * rr(.25, 1) * len, edge = 1 - Math.pow(Math.abs(px - C / 2) / (C / 2), 2); const g = x.createLinearGradient(0, 0, 0, L); const a = rr(.10, .42) * edge; g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.5, `rgba(${col},${a * .7})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.beginPath(); let q = px; x.moveTo(px - w / 2, 0); for (let y = 0; y <= L; y += 14) { q += rr(-.8, .8); x.lineTo(q - w / 2 * (1 - y / L * .5), y); } for (let y = L; y >= 0; y -= 14) x.lineTo(px + w / 2 * (1 - y / L * .5) + rr(-.6, .6), y); x.fill(); } };
  cell(0, () => run(70, '52,46,38', 1, 1)); cell(1, () => run(60, '134,74,34', 1, .8)); cell(2, () => run(80, '74,84,48', .95, 1.1)); cell(3, () => { run(40, '196,190,176', 1, 1); run(20, '90,80,64', .8, .7); });
  cell(4, () => { for (let i = 0; i < 130; i++) { const px = rr(20, C - 20), h = C * rr(.2, 1), w = rr(8, 34), g = x.createRadialGradient(px, C, 2, px, C - h * .5, h * .6); g.addColorStop(0, 'rgba(24,22,20,.10)'); g.addColorStop(1, 'rgba(24,22,20,0)'); x.fillStyle = g; x.fillRect(px - w * 2, C - h, w * 4, h); } });
  const crk = (px, py, an, len, w, dep) => { x.lineWidth = w; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < len; i++) { an += rr(-.55, .55); px += Math.cos(an) * 5; py += Math.sin(an) * 5; x.lineTo(px, py); if (dep && R() < .10) { x.stroke(); crk(px, py, an + rr(-1.3, 1.3), len * rr(.3, .6), w * .6, dep - 1); x.lineWidth = w; x.beginPath(); x.moveTo(px, py); } } x.stroke(); };
  cell(5, () => { x.strokeStyle = 'rgba(26,22,18,.9)'; x.lineCap = 'round'; crk(C * .5, 10, 1.57, 46, 3, 3); crk(C * .5, 90, .6, 22, 1.8, 2); }); cell(6, () => { x.strokeStyle = 'rgba(26,22,18,.85)'; for (let i = 0; i < 6; i++) crk(C / 2, C / 2, i * 1.05 + rr(-.3, .3), 24, 2.4, 2); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(40,34,28,${rr(.3, .8)})`; x.beginPath(); x.ellipse(C / 2 + rr(-60, 60), C / 2 + rr(-60, 60), rr(2, 9), rr(2, 7), R() * 3, 0, 7); x.fill(); } });
  cell(7, () => { for (let i = 0; i < 420; i++) { const px = rr(4, C - 4), k = R(), py = C - k * k * C * (.45 + .5 * Math.sin(px / C * 3.14)); x.fillStyle = `rgba(${R() < .5 ? '78,88,46' : '58,56,42'},${rr(.12, .5) * (1 - k * .7) * Math.min(1, Math.min(px, C - px) / 40)})`; x.beginPath(); x.ellipse(px, py, rr(3, 17), rr(3, 11), 0, 0, 7); x.fill(); } });
  // loose paint loops, not letters
  for (const n of [8, 9]) cell(n, () => { x.lineCap = x.lineJoin = 'round'; for (let s = 0; s < 3; s++) { x.strokeStyle = `rgba(255,255,255,${rr(.75, .95)})`; x.lineWidth = rr(9, 17); x.beginPath(); let px = rr(26, 60), py = rr(90, 170); x.moveTo(px, py); for (let i = 0; i < 7; i++) { const nx = px + rr(12, 40), ny = C * .5 + rr(-74, 74); x.bezierCurveTo(px + rr(-20, 50), py + rr(-70, 70), nx + rr(-50, 10), ny + rr(-60, 60), nx, ny); px = Math.min(nx, C - 26); py = ny; } x.stroke(); } for (let i = 0; i < 12; i++) { x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = rr(1.5, 4); const px = rr(30, C - 30), py = rr(100, 190); x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + rr(15, 56)); x.stroke(); } });
  cell(10, () => { for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(48,42,36,${rr(.15, .5)})`; x.fillRect(rr(0, C), C / 2 + rr(-16, 16) * R(), rr(8, 46), rr(4, 18)); } x.fillStyle = 'rgba(30,26,22,.75)'; x.fillRect(0, C / 2 - 9, C, 14); for (let i = 0; i < 14; i++) { const px = rr(0, C); const g = x.createLinearGradient(0, C / 2, 0, C); g.addColorStop(0, 'rgba(60,52,42,.4)'); g.addColorStop(1, 'rgba(60,52,42,0)'); x.fillStyle = g; x.fillRect(px, C / 2, rr(3, 12), C / 2); } });
  cell(11, () => { for (let i = 0; i < 4; i++) { const px = C * (i + .5) / 4; x.fillStyle = 'rgba(28,24,20,.92)'; x.beginPath(); x.ellipse(px, C * .3, 3.2, 26, 0, 0, 7); x.fill(); const g = x.createLinearGradient(0, C * .3, 0, C); g.addColorStop(0, 'rgba(110,66,34,.55)'); g.addColorStop(1, 'rgba(110,66,34,0)'); x.fillStyle = g; x.fillRect(px - 2, C * .3, 4, C * .7); } });
  cell(12, () => { const p = [[24, 30], [C - 30, 20], [C - 20, C - 60], [C * .7, C - 22], [C * .5, C - 58], [30, C - 26]]; x.fillStyle = 'rgba(214,204,180,.94)'; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0] + rr(-6, 6), q[1] + rr(-6, 6)) : x.moveTo(...q)); x.fill(); x.fillStyle = 'rgba(92,40,30,.7)'; x.fillRect(48, 48, C - 104, 26); for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(70,62,52,.5)'; x.fillRect(50, 92 + i * 13, rr(70, C - 112), 5); } for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(120,98,66,${rr(.05, .3)})`; x.beginPath(); x.ellipse(rr(24, C - 24), rr(24, C - 30), rr(4, 26), rr(4, 20), 0, 0, 7); x.fill(); } });
  cell(13, () => { for (let i = 0; i < 90; i++) { const a = R() * 6.28, r = Math.pow(R(), .6) * 92, g = x.createRadialGradient(C / 2 + Math.cos(a) * r, C / 2 + Math.sin(a) * r, 1, C / 2 + Math.cos(a) * r, C / 2 + Math.sin(a) * r, rr(12, 36)); g.addColorStop(0, 'rgba(30,26,22,.24)'); g.addColorStop(1, 'rgba(30,26,22,0)'); x.fillStyle = g; x.fillRect(0, 0, C, C); } });
  cell(14, () => { x.fillStyle = 'rgba(226,176,46,.96)'; x.strokeStyle = 'rgba(30,26,22,.95)'; x.lineWidth = 15; x.lineJoin = 'round'; x.beginPath(); x.moveTo(C / 2, 26); x.lineTo(C - 24, C - 34); x.lineTo(24, C - 34); x.closePath(); x.fill(); x.stroke(); x.fillStyle = 'rgba(30,26,22,.95)'; x.beginPath(); x.moveTo(C / 2 - 13, 88); x.lineTo(C / 2 + 13, 88); x.lineTo(C / 2 + 7, 162); x.lineTo(C / 2 - 7, 162); x.fill(); x.beginPath(); x.arc(C / 2, 184, 11, 0, 7); x.fill(); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(108,62,30,${rr(.1, .5)})`; x.beginPath(); x.ellipse(rr(40, C - 40), rr(90, C - 34), rr(3, 14), rr(3, 12), 0, 0, 7); x.fill(); } });
  cell(15, () => { for (let i = 0; i < 34; i++) { const px = C / 2 + (R() + R() - 1) * 104, py = C / 2 + (R() + R() - 1) * 104, r = rr(4, 15); x.fillStyle = 'rgba(196,184,164,.6)'; x.beginPath(); x.ellipse(px, py, r * 1.6, r * 1.45, R(), 0, 7); x.fill(); x.fillStyle = 'rgba(40,34,28,.9)'; x.beginPath(); x.arc(px, py, r * .75, 0, 7); x.fill(); } });
  return MK = bleed(x, S); }
let LK; function linkTex() { if (LK) return LK; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.strokeStyle = 'rgba(150,146,138,1)'; x.lineWidth = 3.4; const n = 8, q = S / n; for (let i = -n; i < n * 2; i++) { x.beginPath(); x.moveTo(i * q, 0); x.lineTo(i * q + S, S); x.stroke(); x.beginPath(); x.moveTo(i * q + S, 0); x.lineTo(i * q, S); x.stroke(); } const t = bleed(x, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; return LK = t; }
