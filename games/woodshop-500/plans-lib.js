// Helpers shared by the 100 plans. All sizes in inches. x = left to right, y = up, z = back to front.
import {STOCK,Build} from './model.js';
export const LIST=[];
/* ids saved before the spelling changed stay the same, so nobody loses their ticks */
const OLD={'center-finder':'centre-finder','jeweler-s-bench-pin':'jeweller-s-bench-pin','miter-box':'mitre-box','scratch-stock-molding-tool':'scratch-stock-moulding-tool','papermaking-mold-and-deckle':'papermaking-mould-and-deckle','clay-modeling-tool-set':'clay-modelling-tool-set'};
const sid=n=>{ const i=n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); return OLD[i]||i; };
export const pr=(name,cat,meta,fn)=>LIST.push({id:sid(name),name,cat,...meta,fn});
export function make(p){ if(p._b) return p._b; const b=new Build(p); p.fn(b); return p._b=b.done(); }
export const R=(n,f)=>{for(let i=0;i<n;i++)f(i)};
export const T=s=>STOCK[s].t, WD=s=>STOCK[s].w;

/* four legs, apron, slab top */
export function table(b,{L,D,H,top='1x6',n,leg='4x4',ap='1x4',oh=1.5,ins=.5,tg=0,lg=0,topw,noTop}){
  const lt=T(leg), tt=T(top), y=H-tt, aw=WD(ap), at=T(ap), xs=[oh,L-oh-lt], zs=[oh,D-oh-lt];
  b.s('Join the legs in pairs',`Lay two legs flat and parallel. Stand a short apron between them, flush with the leg tops, and check the pair with a square before you drive anything. Make two matching pairs.`,'pocket+g');
  for(const x of xs){ for(const z of zs) b.a('Leg',leg,y,'yx',x,0,z,{g:lg}); b.a('Short apron',ap,D-2*oh-2*lt,'zy',x===xs[0]?x+ins:x+lt-ins-at,y-aw,oh+lt,{g:lg}); }
  b.s('Connect the pairs',`Stand both leg pairs up and join them with the long aprons. Measure corner to corner both ways. When the two diagonals match, the base is square.`,'pocket+g');
  for(const z of [zs[0]+ins,zs[1]+lt-ins-at]) b.a('Long apron',ap,L-2*oh-2*lt,'xy',oh+lt,y-aw,z,{g:lg});
  if(!noTop){ b.s('Fit the top',`Lay the top boards face down on a flat floor, edges tight, and center the base on them. Fasten from underneath so nothing shows. Solid wood moves across its width, so leave the screw holes in the aprons slightly oversize.`,'screw');
    const w=topw||WD(top); R(n,i=>b.a('Top board',top,L,'xz',0,y,(D-n*w)/2+i*w,{g:tg,w})); }
  return{y,xs,zs,lt,aw,at};
}
/* open box: two sides, top and bottom between them */
export function box(b,{x=0,y=0,z=0,W,H,D,s='ply3/4',g=0,over=false}){ const t=T(s),o=STOCK[s].sheet?{w:D,g}:(Math.abs(WD(s)-D)<.01?{g}:{w:D,g});
  if(over){ b.a('Side',s,H-t,'yz',x,y,z,o); b.a('Side',s,H-t,'yz',x+W-t,y,z,o); b.a('Top',s,W,'xz',x,y+H-t,z,o); }
  else{ b.a('Side',s,H,'yz',x,y,z,o); b.a('Side',s,H,'yz',x+W-t,y,z,o); b.a('Top',s,W-2*t,'xz',x+t,y+H-t,z,o); }
  b.a('Bottom',s,W-2*t,'xz',x+t,y,z,o); }
/* drawer filling an opening x,y,w,h whose front plane is z=zf, box depth d */
export function drawer(b,x,y,zf,w,h,d,{g=0,face='ply3/4',fg=g,pull='knob'}={}){
  const bx=x+.5,bw=w-1,bh=h-1.5,z0=zf-.75-d,t=.5,by=y+.75;
  b.a('Drawer side','ply1/2',d,'zy',bx,by,z0,{w:bh}); b.a('Drawer side','ply1/2',d,'zy',bx+bw-t,by,z0,{w:bh});
  b.a('Drawer front and back','ply1/2',bw-2*t,'xy',bx+t,by,z0,{w:bh}); b.a('Drawer front and back','ply1/2',bw-2*t,'xy',bx+t,by,zf-.75-t,{w:bh});
  b.a('Drawer bottom','ply1/4',bw,'xz',bx,by-.25,z0,{w:d});
  b.a('Drawer face',face,w-.25,'xy',x+.125,y+.125,zf-.75,{w:h-.25,g:fg});
  for(const q of [x,x+w-.5]) b.a('Drawer slide','metal',d-1,'zy',q,y+h/2-.9,z0+.5,{w:1.75,t:.5});
  const kn=w>22?[.27,.73]:[.5]; for(const k of kn) b.a(pull==='cup'?'Cup pull':'Knob','black',pull==='cup'?3:1.1,'xy',x+w*k,y+h/2,zf+.5,{c:1,w:1.1,t:1,sh:pull==='cup'?null:'round'});
}
/* frame-and-panel door filling an opening */
export function door(b,x,y,zf,w,h,{g=0,hinge='l',st='1x3',pan='ply1/4'}={}){ const s=WD(st),gp=.125,X=x+gp,Y=y+gp,W=w-2*gp,H=h-2*gp;
  b.a('Door stile',st,H,'yx',X,Y,zf-.75,{g}); b.a('Door stile',st,H,'yx',X+W-s,Y,zf-.75,{g}); b.a('Door rail',st,W-2*s,'xy',X+s,Y,zf-.75,{g}); b.a('Door rail',st,W-2*s,'xy',X+s,Y+H-s,zf-.75,{g});
  if(pan) b.a('Door panel',pan,H-2*s+1,'yx',X+s-.5,Y+s-.5,zf-.75-T(pan),{w:W-2*s+1,g});
  const hx=hinge==='l'?x:x+w; for(const q of [.14,.86]) b.a('Hinge','metal',2.5,'yx',hx,Y+H*q,zf+.03,{c:1,w:1.2,t:.12});
  b.a('Knob','black',1.1,'xy',hinge==='l'?X+W-s/2:X+s/2,Y+H*.55,zf+.5,{c:1,w:1.1,t:1,sh:'round'}); }

/* stud wall. dir 'x' or 'z'; (x,y,z) = low corner; opens: [{at,w,h,sill}] rough openings */
export function wall(b,{dir='x',x=0,y=0,z=0,L,H,oc=16,opens=[],s='2x4',tops=2,name='',skipPlate}){
  const X=dir==='x',d=WD(s); const put=(n,l,vert,al,up,o)=>{ if(!vert&&l>192){ const h=Math.round(l/32)*16; put1(n,h,0,al,up,o); put1(n,l-h,0,al+h,up,o); } else put1(n,l,vert,al,up,o); };
  const put1=(n,l,vert,al,up,o={})=>vert?b.a(n,s,l,X?'yz':'yx',X?x+al:x,y+up,X?z:z+al,o):b.a(n,s,l,X?'xz':'zx',X?x+al:x,y+up,X?z:z+al,o);
  const hs=H-1.5-1.5*tops; const doors=opens.filter(o=>!o.sill);
  let c=0; for(const o of [...doors].sort((a,b)=>a.at-b.at)){ if(o.at>c) put('Bottom plate',o.at-c,0,c,0); c=o.at+o.w; } if(c<L) put('Bottom plate',L-c,0,c,0);
  const blocked=a=>opens.some(o=>a>o.at-3.1&&a<o.at+o.w+1.6+.0);
  const pos=new Set([0,L-1.5]); for(let a=oc-.75;a<L-2.4;a+=oc) if(!blocked(a)) pos.add(a);
  for(const o of opens){ for(const q of [o.at-3,o.at+o.w+1.5]) { for(const p of [...pos]) if(p!==0&&p!==L-1.5&&Math.abs(p-q)<1.5) pos.delete(p); if(q>=0&&q<=L-1.5&&![...pos].some(p=>Math.abs(p-q)<1.5)) pos.add(q); } }
  for(const a of [...pos].sort((p,q)=>p-q)) put('Stud',hs,1,a,1.5);
  for(const o of opens){ const hy=(o.sill||0)+o.h; const hd=o.w>60?'2x8':'2x6',hh=WD(hd);
    const jk=hy-1.5; put('Jack stud',jk,1,o.at-1.5,1.5); put('Jack stud',jk,1,o.at+o.w,1.5);
    for(const q of [0,d-1.5]) b.a('Header',hd,o.w+3,X?'xy':'zy',X?x+o.at-1.5:x+q,y+hy,X?z+q:z+o.at-1.5);
    const cr=H-1.5*tops-hy-hh; if(cr>1.6) for(let a=o.at+oc/2-1.5;a<o.at+o.w;a+=oc) put('Cripple stud',cr,1,Math.min(a,o.at+o.w),hy+hh);
    if(o.sill){ put('Sill',o.w,0,o.at,o.sill-1.5); for(let a=o.at+oc/2-1.5;a<o.at+o.w-1;a+=oc) put('Cripple stud below',o.sill-3,1,a,1.5); } }
  for(let t=0;t<tops;t++) put('Top plate',L-(t&&!skipPlate?0:0),0,0,H-1.5*(tops-t));
}
/* rows of sheets on a slope that runs in the y-z plane, from eave (ye,ze) to ridge (yr,zr); surface line given, panel sits t/2 above it */
export function slope(b,name,stock,x0,x1,[ye,ze],[yr,zr],opt={}){ const dy=yr-ye,dz=zr-ze,S=Math.hypot(dy,dz),u=[0,dy/S,dz/S]; let nn=[0,Math.abs(u[2]),-u[1]*Math.sign(u[2])]; const t=opt.t||T(stock)||.5,off=(opt.off||0)+t/2;
  const maxW=opt.whole?1e9:48,maxL=opt.whole?1e9:96; const rows=Math.max(1,Math.ceil(S/maxW-1e-6)),cols=Math.max(1,Math.ceil((x1-x0)/maxL-1e-6));
  let s0=0; R(rows,r=>{ const w=Math.min(maxW,S-s0),sc=s0+w/2; let a=x0; R(cols,c=>{ const l=Math.min(maxL,x1-a); const cy=ye+u[1]*sc+nn[1]*off,cz=ze+u[2]*sc+nn[2]*off; b.m(name,stock,[a,cy,cz],[a+l,cy,cz],u,{w,t,...opt}); a+=l; }); s0+=w; }); }
/* deck frame and boards. top of deck at y=h. */
export function deck(b,{x=0,z=0,L,W,h,js='2x8',oc=16,board='5/4x6',posts=true,g=0,ledger}){ const jw=WD(js),bt=T(board),yj=h-bt-jw;
  if(posts){ b.s('Set the footings and posts',`Mark the post spots with string lines and make the layout square with the 3-4-5 method. Set each pier on compacted gravel below your local frost depth, then stand the posts and trim them to the same height with a level line.`,'none');
    const py=yj-9.25; const nx=Math.max(2,Math.ceil((L-20)/84)+1); for(const zz of [z+12,z+W-12-3.5]) R(nx,i=>{ const px=x+8+i*(L-16-3.5)/(nx-1); b.a('Concrete pier','concrete',11,'xz',px-3.75,-2,zz-3.75,{w:11,t:4}); if(py>2.5) b.a('Post','4x4',py-2,'yx',px,2,zz); });
    b.s('Bolt on the beams','Double up the beam boards and set them on the posts with metal post caps. Sight along the top edge first and put any curve facing up.','bolt'); for(const zz of [z+12+.25,z+W-12-3.5+.25]) R(2,i=>b.a('Beam board','2x10',L-3,'xy',x+1.5,py,zz+i*1.5)); }
  b.s('Frame the deck',`Nail the rim joists into a rectangle, square it, then hang the inner joists every ${oc} inches with joist hangers. Keep the crown, the slight upward bow, on top.`,'nail');
  b.a('Rim joist',js,L,'xy',x,yj,z); b.a('Rim joist',js,L,'xy',x,yj,z+W-1.5); let n=Math.ceil((L-1.5)/oc); R(n+1,i=>b.a(i===0||i===n?'End joist':'Joist',js,W-3,'zy',Math.min(x+i*oc,x+L-1.5),yj,z+1.5));
  b.s('Lay the deck boards',`Start with a full board along the front edge. Leave an eighth of an inch between boards for drainage, using a nail as the spacer, and drive two screws at every joist.`,'screw'); const p=WD(board)+.125,m=Math.floor((W+1+.125)/p); const used=m*p-.125,z1=z+(W-used)/2; R(m,i=>b.a('Deck board',board,L+1,'xz',x-.5,h-bt,z1+i*p,{g})); }

/* wall skin cut around openings. outward face plane at p.  dir x: panels stand on z=p; dir z: on x=p */
export function skin(b,name,stock,{dir='x',a0,a1,y0,H,p,opens=[],o={}}){ const t=T(stock)||o.t||.5; const add=(a,y,w,h)=>{ let c=a; const n=Math.ceil(w/48-1e-6); let left=w; R(n,()=>{ const q=Math.min(48,left); left-=q; dir==='x'?b.a(name,stock,h,'yx',c,y,p,{w:q,...o}):b.a(name,stock,h,'yz',p,y,c,{w:q,...o}); c+=q; }); };
  let c=a0; for(const q of [...opens].sort((u,v)=>u.at-v.at)){ if(q.at>c+.1) add(c,y0,q.at-c,H); const top=(q.sill||0)+q.h; if(H-top>.6) add(q.at,y0+top,q.w,H-top); if(q.sill) add(q.at,y0,q.w,q.sill); c=q.at+q.w; } if(a1>c+.1) add(c,y0,a1-c,H); }
export function boardDoor(b,{dir='x',a,y,w,h,p,s=1,g=1,n='Door',win}){ // s = outward direction
  const X=dir==='x'; const k=Math.ceil((w-.5)/5.5),bw=(w-.5)/k; R(k,i=>X?b.a(n+' board','1x6',h-.5,'yx',a+.25+i*bw,y+.25,p,{w:bw,g}):b.a(n+' board','1x6',h-.5,'yz',p,y+.25,a+.25+i*bw,{w:bw,g}));
  const q=s>0?p+.75:p-.75; for(const f of [.1,.5,.82]) X?b.a(n+' batten','1x6',w-1.5,'xy',a+.75,y+h*f,q,{g}):b.a(n+' batten','1x6',w-1.5,'zy',q,y+h*f,a+.75,{g});
  const kp=s>0?p+2.2:p-1.4; b.a('Handle','black',5,X?'yx':'yz',X?a+w-3:kp,y+h*.5,X?kp:a+w-3,{c:1,w:.7,t:.9}); for(const f of [.14,.86]) b.a('Strap hinge','black',Math.min(10,w*.4),X?'xy':'zy',X?a+w*.2:kp-s*.6,y+h*f,X?kp-s*.6:a+w*.2,{c:1,w:1.4,t:.15}); }
export function win(b,{dir='x',a,y,w,h,p,s=1,g=1}){ const X=dir==='x',q=s>0?p:p-.75; const f=(n,l,o,A,Y,wd)=>X?b.a(n,'1x4',l,o==='h'?'xy':'yx',A,Y,q,{g,nf:0}):b.a(n,'1x4',l,o==='h'?'zy':'yz',q,Y,A,{g});
  f('Window trim',w+7,'h',a-3.5,y+h); f('Window trim',w+7,'h',a-3.5,y-3.5); f('Window trim',h,'v',a-3.5,y); f('Window trim',h,'v',a+w,y);
  const gp=s>0?p-1.4:p+1.2; X?b.a('Window glass','glass',w,'xy',a,y,gp,{w:h,t:.2}):b.a('Window glass','glass',w,'zy',gp,y,a,{w:h,t:.2}); for(const v of [0,1]) X?b.a('Window sash bar','white',v?w:h,v?'xy':'yx',a+w/2,y+h/2,gp+.1,{c:1,w:1.1,t:.8}):b.a('Window sash bar','white',v?w:h,v?'zy':'yz',gp+.1,y+h/2,a+w/2,{c:1,w:1.1,t:.8}); }
/* complete gable building. ridge along x */
export function shell(b,{W,D,H,rise,oh=8,base=0,op={},jo='2x6',raf='2x6',oc=16,rs=16,sid='siding',floor=true,roof='Asphalt shingles',lid=true,floorText}){
  const jw=WD(jo),fy=floor?base+jw+.75:base,run=D/2,th=Math.atan2(rise,run-.75),rw=WD(raf);
  if(floor){ b.s('Level the base',floorText||'Scrape off the turf, lay compacted gravel, and set the skids on it. Check level along each skid and across all of them. Time spent here saves trouble at every later step.','none'); const n=D>120?4:3; const seg=W>144?2:1; R(n,i=>R(seg,j=>b.a('Skid','4x4',W/seg,'xz',j*W/seg,base-3.5,i*(D-3.5)/(n-1))));
    b.s('Frame the floor','Nail the rim joists to the end joists, square the frame by matching the diagonals, then fill in the joists.','nail'); for(const z of [0,D-1.5]) R(W>192?2:1,j=>b.a('Rim joist',jo,W/(W>192?2:1),'xy',j*W/2,base,z)); const m=Math.ceil((W-1.5)/16); R(m+1,i=>b.a('Floor joist',jo,D-3,'zy',Math.min(i*16,W-1.5),base,1.5));
    b.s('Lay the subfloor','Run a bead of construction adhesive on each joist and screw the sheets down with their seams staggered. Leave an eighth of an inch between sheets.','screw+g'); let z=0,r=0; while(z<D-.1){ const w=Math.min(48,D-z); let x=0,first=r%2?48:96; while(x<W-.1){ const l=Math.min(first,W-x); b.a('Floor sheet','subfloor',l,'xz',x,base+jw,z,{w}); x+=l; first=96; } z+=48; r++; } }
  b.s('Frame the front and back walls','Build each wall flat on the floor. Square it, brace it with a diagonal board, then tilt it up with a helper and nail it down.','nail'); wall(b,{dir:'x',x:0,y:fy,z:0,L:W,H,opens:op.back||[]}); wall(b,{dir:'x',x:0,y:fy,z:D-3.5,L:W,H,opens:op.front||[]});
  b.s('Frame the side walls','These fit between the long walls. Nail the corners together and check each one for plumb before you take the braces off.','nail'); for(const x of [0,W-3.5]) wall(b,{dir:'z',x,y:fy,z:3.5,L:D-7,H,opens:(x?op.right:op.left)||[]});
  const wy=fy+H, tl=rw/2/Math.cos(th)-1, yAt=z=>wy+tl+(z<=run?z:D-z)*Math.tan(th), ry=yAt(run);
  b.s('Raise the ridge and rafters',`Cut one rafter, test it, and use it as the pattern for the rest. The birdsmouth notch sits on the wall plate. Set the ridge on temporary posts, then nail rafters in opposite pairs.`,'nail'); const rh=raf==='2x4'?'2x6':raf==='2x6'?'2x8':'2x10'; R(W>192?2:1,j=>b.a('Ridge board',rh,W/(W>192?2:1),'xy',j*W/2,ry+rw/2/Math.cos(th)-WD(rh)-.1,run-.75));
  const k=Math.ceil((W-1.5)/rs); R(k+1,i=>{ const x=Math.min(i*rs,W-1.5)+.75; b.m('Rafter',raf,[x,yAt(-oh),-oh],[x,yAt(run-.75),run-.75],'y',{e:['z','z']}); b.m('Rafter',raf,[x,yAt(-oh),D+oh],[x,yAt(run-.75),run+.75],'y',{e:['z','z']}); });
  for(const x of [1.75,W-1.75]) for(let z=16;z<D-8;z+=24){ const h=yAt(z)-wy-tl-1.2; if(h>5&&Math.abs(z-run)>1) b.m('Gable stud','2x4',[x,wy,z],[x,wy+h,z],'x',{e:['y',[0,Math.cos(th),z<run?-Math.sin(th):Math.sin(th)]]}); }
  b.s('Sheath the roof','Start at the eaves, keep the first row dead straight, and stagger the seams. Wear a harness or work from staging once you are off the ground.','nail'); const topE=z=>yAt(z)+rw/2/Math.cos(th); slope(b,'Roof sheet','osb',-4,W+4,[topE(-oh),-oh],[topE(run),run],{nf:0}); slope(b,'Roof sheet','osb',-4,W+4,[topE(-oh),D+oh],[topE(run),run]);
  b.s('Fit the siding','Hang the panels plumb, with each edge landing on the middle of a stud. Leave a small gap over the doors and windows for flashing.','nail'); const st=T(sid); skin(b,'Siding panel',sid,{dir:'x',a0:0,a1:W,y0:fy,H,p:D,opens:op.front}); skin(b,'Siding panel',sid,{dir:'x',a0:0,a1:W,y0:fy,H,p:-st,opens:op.back}); for(const [x,o] of [[-st,op.left],[W,op.right]]) { skin(b,'Siding panel',sid,{dir:'z',a0:0,a1:D,y0:fy,H,p:x,opens:o?.map(q=>({...q,at:q.at+3.5}))}); 
    const gh=run*Math.tan(th); b.m('Gable siding',sid,[x+st/2,wy+gh/2+.2,run],[x+st/2,wy+gh/2+.2,0],'y',{sh:['rtri'],w:gh,nf:1}); b.m('Gable siding',sid,[x+st/2,wy+gh/2+.2,run],[x+st/2,wy+gh/2+.2,D],'y',{sh:['rtri'],w:gh,nf:1}); }
  b.s('Roof it','Staple down roofing felt from the bottom up, add the drip edge, then lay the shingles from the eaves to the ridge. Finish with the ridge caps.','none'); slope(b,roof,'shingle',-5,W+5,[topE(-oh-1),-oh-1],[topE(run),run],{t:.5,off:.5,whole:1}); slope(b,roof,'shingle',-5,W+5,[topE(-oh-1),D+oh+1],[topE(run),run],{t:.5,off:.5,whole:1});
  b.s('Hang the doors, windows and trim','Flash the window openings, set the units plumb and level with shims, then cover the gaps with trim and caulk.','nail'); for(const [x,z] of [[-st-.75,D+st],[W-2.75+st,D+st],[-st-.75,-st-.75],[W-2.75+st,-st-.75]]) b.a('Corner trim','1x4',H,'yx',x,fy,z,{g:1}); for(const x of [-st-.75,W+st]) for(const z of [-st,D+st-3.5]) b.a('Corner trim','1x4',H,'yz',x,fy,z,{g:1});
  const each=(o,dir,p,s,off)=>o?.forEach(q=>{ if(q.sill) win(b,{dir,a:q.at+off,y:fy+q.sill,w:q.w,h:q.h,p,s}); else if(!q.bare){ const half=q.w>44?2:1; R(half,i=>boardDoor(b,{dir,a:q.at+off+i*q.w/half,y:fy,w:q.w/half,h:q.h,p:s>0?p-st+.0:p+st-.75,s})); } });
  each(op.front,'x',D+st,1,0); each(op.back,'x',-st,-1,0); each(op.left,'z',-st,-1,3.5); each(op.right,'z',W+st,1,3.5);
  return{fy,wy,ry,th,yAt,topE}; }

/* ---- holiday helpers ---- */
export const sil=(b,n,st,sh,L,W,x,y,z,o={})=>b.a(n,st,L,'xy',x,y,z,{w:W,sh,nf:1,...o});                       // upright cut-out, x,y,z = low corner
export const flat=(b,n,st,sh,L,W,cx,y,cz,o={})=>{ const t=o.t||T(st)||.25; return b.m(n,st,[cx-L/2,y+t/2,cz],[cx+L/2,y+t/2,cz],[0,0,-1],{w:W,sh,nf:1,...o}); }; // cut-out lying on the bench, top away from you
export const disc=(b,n,st,d,cx,cy,cz,o={})=>b.a(n,st,d,'xy',cx,cy,cz,{c:1,w:d,sh:'round',nf:1,...o});
export const dow=(b,n,len,ax,cx,cy,cz,d,o={})=>b.a(n,'dowel',len,ax==='x'?'xy':ax==='y'?'yx':'zx',cx,cy,cz,{c:1,w:d,t:d,nf:1,...o});
export const log=(b,n,len,ax,cx,cy,cz,d,o={})=>b.a(n,'branch',len,ax==='x'?'xy':ax==='y'?'yx':'zx',cx,cy,cz,{c:1,w:d,t:d,nf:1,...o});
export const ball=(b,n,st,d,cx,cy,cz,col,o={})=>b.a(n,st,d,'xy',cx,cy,cz,{c:1,w:d,t:d,sh:'ball',col,nf:1,...o});
export const bulbs=(b,P,o={})=>P.forEach((p,i)=>ball(b,o.n||'LED light',"glow",o.d||.55,p[0],p[1],p[2],o.cols?o.cols[i%o.cols.length]:'#ffc46b',{glow:o.g||3.2}));
export const loop=(b,cx,y,cz,flatOn=1)=>flatOn?flat(b,'Twine loop','rope',['gring',.07],.9,.9,cx,y,cz,{t:.07}):sil(b,'Twine loop','rope',['gring',.07],.9,.9,cx-.45,y,cz,{t:.07});
export const xm=(name,sub,meta,fn)=>pr(name,'Christmas',{sub,look:meta.set==='yard'?'snow':'xmas',...meta},fn);

/* ---- craft-tool helpers. bx: a block by its low corner, length along x, width along z, thickness up ---- */
export const ct=(name,sub,meta,fn)=>pr(name,'Craft tools',{sub,set:'bench',wood:'maple',fin:['oil','oil'],...meta},fn);
export const bx=(b,n,st,L,W,H,x,y,z,o={})=>b.a(n,st,L,'xz',x,y,z,{w:W,t:H,...o});
export const turn=(b,n,L,ax,cx,cy,cz,d,pf,o={})=>b.a(n,o.st||'dowel',L,ax==='x'?'xy':ax==='y'?'yx':'zx',cx,cy,cz,{c:1,w:d,t:d,nf:1,...o,sh:['turn',pf,o.sharp?1:0]});
export const bolt=(b,L,ax,cx,cy,cz,d=.375,n='Bolt')=>b.a(n,'steel',L,ax==='x'?'xy':ax==='y'?'yx':'zx',cx,cy,cz,{c:1,w:d,t:d,sh:'cyl'});
export const wing=(b,cx,cy,cz,ax='y')=>{ b.a('Wing nut','gold',.35,ax==='x'?'xy':ax==='y'?'yx':'zx',cx,cy,cz,{c:1,w:.75,t:.75,sh:'cyl'}); b.a('Wing nut ears','gold',1.5,ax==='x'?'zy':'xy',cx,cy+(ax==='y'?.25:0),cz,{c:1,w:ax==='y'?.5:.5,t:.12,sh:['rr',.2]}); };
export const HAN=[[0,.62],[.06,.92],[.2,1],[.42,.82],[.62,.9],[.8,.7],[1,.66]];

/* ---- useful-things helpers. Short names: v/vz upright (width along x / z), hx/hz flat (length along x / z), ex/ez on edge (length along x / z) ---- */
for(const [k,o] of Object.entries({v:'yx',vz:'yz',hx:'xz',hz:'zx',ex:'xy',ez:'zy'})) Build.prototype[k]=function(n,st,L,x,y,z,opt={}){ return this.a(n,st,L,o,x,y,z,opt); };
export const ut=(name,sub,meta,fn)=>pr(name,'Useful things',{sub,set:'floor',wood:'pine',fin:['oil','oil'],...meta},fn);
export const cast=(b,P,d=2.5)=>{ for(const [x,z] of P){ b.a('Caster','black',d,'yz',x,d/2,z,{c:1,w:d,t:1,sh:'round'}); b.a('Caster plate','metal',2.4,'xz',x,d+.35,z,{c:1,w:2.4,t:.7}); } return d+.7; };
export const grab=(b,L,ax,x,y,z,n='Handle')=>b.a(n,'black',L,ax==='x'?'xy':ax==='y'?'yx':'zy',x,y,z,{c:1,w:.6,t:.9});
export const hooks=(b,P,n='Hook')=>{ for(const [x,y,z] of P){ b.a(n,'black',2.2,'zy',x,y,z+1.1,{c:1,w:.4,t:.4}); b.a(n+' tip','black',1.1,'yx',x,y+.5,z+2.1,{c:1,w:.4,t:.4}); } };
export const slab=(b,n,st,x0,x1,p,q,o={})=>slope(b,n,st,x0,x1,p,q,{whole:1,...o});

export const co=(name,sub,meta,fn)=>pr(name,'Cool things',{sub,set:'bench',wood:'birch',fin:['oil','oil'],...meta},fn);
export const led=(b,L,ax,x,y,z,o={})=>b.a('LED strip','glow',L,ax==='x'?'xy':ax==='y'?'yx':'zy',x,y,z,{c:1,w:.35,t:.2,glow:3,col:'#ffc46b',...o});
export const line=(b,n,p,q,o={})=>b.m(n,'rope',p,q,Math.abs(q[2]-p[2])>Math.max(Math.abs(q[0]-p[0]),Math.abs(q[1]-p[1]))?'x':'z',{w:.09,t:.09,sh:'cyl',...o});
