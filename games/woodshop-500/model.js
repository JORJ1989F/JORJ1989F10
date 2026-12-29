// Plan model: stock sizes, part placement, fasteners, shopping list, board layouts. No drawing code here.
export const STOCK = {
  '1x2':{t:.75,w:1.5}, '1x3':{t:.75,w:2.5}, '1x4':{t:.75,w:3.5}, '1x6':{t:.75,w:5.5}, '1x8':{t:.75,w:7.25}, '1x10':{t:.75,w:9.25}, '1x12':{t:.75,w:11.25},
  '5/4x6':{t:1,w:5.5},
  '2x2':{t:1.5,w:1.5}, '2x3':{t:1.5,w:2.5}, '2x4':{t:1.5,w:3.5}, '2x6':{t:1.5,w:5.5}, '2x8':{t:1.5,w:7.25}, '2x10':{t:1.5,w:9.25}, '2x12':{t:1.5,w:11.25},
  '4x4':{t:3.5,w:3.5}, '6x6':{t:5.5,w:5.5},
  'ply3/4':{t:.75,w:48,sheet:[96,48],label:'3/4" plywood'}, 'ply1/2':{t:.5,w:48,sheet:[96,48],label:'1/2" plywood'}, 'ply1/4':{t:.25,w:48,sheet:[96,48],label:'1/4" plywood'},
  'osb':{t:.5,w:48,sheet:[96,48],label:'1/2" OSB sheathing',wood:'osb'}, 'subfloor':{t:.75,w:48,sheet:[96,48],label:'3/4" tongue-and-groove subfloor',wood:'osb'},
  'siding':{t:.625,w:48,sheet:[96,48],label:'5/8" grooved panel siding',wood:'fir'}, 'mdf':{t:.75,w:48,sheet:[96,48],label:'3/4" MDF',wood:'mdf'},
  'panel':{t:.75,w:24,sheet:[72,24],label:'3/4" edge-glued pine panel'},
  'hw':{t:.75,w:8,bf:1,label:'4/4 hardwood'}, 'hw8':{t:1.5,w:8,bf:2,label:'8/4 hardwood'},
  'dowel':{t:1,w:1,round:1,label:'Dowel'}, 'branch':{t:3,w:3,round:1,label:'Branch or log'},
  'ply1/8':{t:.125,w:48,sheet:[96,48],label:'1/8" plywood'},
  // not lumber
  'glass':{hd:'glass'}, 'mirror':{hd:'mirror'}, 'metal':{hd:'metal'}, 'concrete':{hd:'concrete'}, 'shingle':{hd:'shingle'}, 'rope':{hd:'rope'}, 'cushion':{hd:'cushion'},
  'soil':{hd:'soil'}, 'steel':{hd:'metal'}, 'leather':{hd:'felt'}, 'gravel':{hd:'gravel'}, 'sand':{hd:'sand'}, 'poly':{hd:'poly'}, 'mesh':{hd:'mesh'}, 'black':{hd:'black'}, 'white':{hd:'white'}, 'drywall':{hd:'drywall'}, 'leaf':{hd:'leaf'}, 'glow':{hd:'glow',t:.5,w:.5}, 'gold':{hd:'gold'}, 'felt':{hd:'felt'}, 'green':{hd:'green'}, 'color':{hd:'color'}, 'snow':{hd:'snow'}, 'store':{hd:'store',t:1.5,w:3.5},
};
const LENS = {'1':[72,96,120,144], '2':[96,120,144,192], '4':[96,120,144], '6':[96,120,144,192], '5':[96,120,144,192]};
const AX = {x:[1,0,0], y:[0,1,0], z:[0,0,1]}, AI = {x:0,y:1,z:2};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(...a), mul=(a,s)=>a.map(v=>v*s), add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), nrm=a=>mul(a,1/len(a));
const rad=d=>d*Math.PI/180;

/* ---------- outlines (length along x, width along y, centered) ---------- */
const arc=(cx,cy,r,a0,a1,n=24)=>Array.from({length:n+1},(_,i)=>{const a=rad(a0+(a1-a0)*i/n);return[cx+r*Math.cos(a),cy+r*Math.sin(a)]});
export const SHAPES = {
  rect:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]]}),
  round:(L,W)=>({p:Array.from({length:72},(_,i)=>{const a=i/72*Math.PI*2;return[L/2*Math.cos(a),W/2*Math.sin(a)]})}),
  rr:(L,W,r=1)=>({p:[...arc(L/2-r,W/2-r,r,0,90,10),...arc(-L/2+r,W/2-r,r,90,180,10),...arc(-L/2+r,-W/2+r,r,180,270,10),...arc(L/2-r,-W/2+r,r,270,360,10)]}),
  rend:(L,W)=>({p:[[-L/2,-W/2],...arc(L/2-W/2,0,W/2,-90,90,24),[-L/2,W/2]]}),                 // one rounded end (+x)
  rend2:(L,W)=>({p:[...arc(L/2-W/2,0,W/2,-90,90,24),...arc(-L/2+W/2,0,W/2,90,270,24)]}),
  holes:(L,W,list)=>({p:SHAPES.rect(L,W).p,h:list.map(([x,y,r])=>arc(x,y,r,0,360,40).slice(0,-1).reverse())}),
  slots:(L,W,list)=>({p:SHAPES.rect(L,W).p,h:list.map(([x,y,w,h])=>[[x-w/2,y-h/2],[x-w/2,y+h/2],[x+w/2,y+h/2],[x+w/2,y-h/2]])}),
  taper:(L,W,w2)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-W/2+w2],[-L/2,W/2]]}),                      // one tapered edge
  taper2:(L,W,w2)=>({p:[[-L/2,-W/2],[L/2,-w2/2],[L/2,w2/2],[-L/2,W/2]]}),
  scoop:(L,W,d,m=.12)=>{const n=28,x0=-L/2+L*m,x1=L/2-L*m,p=[[-L/2,-W/2]];for(let i=0;i<=n;i++){const t=i/n;p.push([x0+(x1-x0)*t,-W/2+d*Math.sin(Math.PI*t)])}p.push([L/2,-W/2],[L/2,W/2],[-L/2,W/2]);return{p}},
  foot:(L,W,d,m=.2)=>{const n=20,p=[];const y0=W/2-W*m,y1=-W/2+W*m;p.push([-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]);for(let i=0;i<=n;i++){const t=i/n;p.push([-L/2+d*Math.sin(Math.PI*t),y0+(y1-y0)*t])}return{p}},
  crown:(L,W,d)=>{const n=28,p=[[-L/2,-W/2],[L/2,-W/2]];for(let i=0;i<=n;i++){const t=i/n;p.push([L/2-L*t,W/2-d+d*Math.sin(Math.PI*t)])}return{p}},
  gable:(L,W,eave)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-W/2+eave],[0,W/2],[-L/2,-W/2+eave]]}),
  gableh:(L,W,eave,list)=>({p:SHAPES.gable(L,W,eave).p,h:list.map(([x,y,r])=>arc(x,y,r,0,360,40).slice(0,-1).reverse())}),
  slope:(L,W,w2)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-W/2+w2],[-L/2,W/2]]}),
  tri:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[0,W/2]]}),
  rtri:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[-L/2,W/2]]}),
  picket:(L,W)=>({p:[[-L/2,-W/2],[L/2-W/2,-W/2],[L/2,0],[L/2-W/2,W/2],[-L/2,W/2]]}),
  dogear:(L,W,c=1.25)=>({p:[[-L/2,-W/2],[L/2-c,-W/2],[L/2,-W/2+c],[L/2,W/2-c],[L/2-c,W/2],[-L/2,W/2]]}),
  hex:(L,W)=>({p:Array.from({length:6},(_,i)=>{const a=rad(60*i);return[L/2*Math.cos(a),L/2*Math.sin(a)]})}),
  paddle:(L,W,hl,hw,hr=.6)=>{const r=1.2,b=L/2-hl;return{p:[[-L/2+r,-W/2],...arc(b-2,-W/2+2,2,-90,0,8),...arc(b+1,-hw/2-.8,.8,180,90,6),...arc(L/2-hw/2,0,hw/2,-90,90,20),...arc(b+1,hw/2+.8,.8,270,180,6),...arc(b-2,W/2-2,2,0,90,8),[-L/2+r,W/2],...arc(-L/2+r,W/2-r,r,90,180,8),...arc(-L/2+r,-W/2+r,r,180,270,8)],h:[arc(L/2-hw/2,0,hr,0,360,30).slice(0,-1).reverse()]}},
  heart:(L,W)=>{const p=[];for(let i=0;i<72;i++){const t=i/72*Math.PI*2;p.push([L/34*(16*Math.sin(t)**3),W/29*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)+2.4)])}return{p:p.reverse()}},
  star:(L,W)=>({p:Array.from({length:10},(_,i)=>{const a=rad(90+36*i),r=i%2?L*.2:L*.5;return[r*Math.cos(a),r*Math.sin(a)]})}),
  tree:(L,W)=>({p:[[-L/2,-W*.1],[-L/2,W*.1],[-L*.36,W*.1],[-L*.36,W*.5],[-L*.06,W*.24],[-L*.06,W*.36],[L*.2,W*.14],[L*.2,W*.24],[L/2,0],[L*.2,-W*.24],[L*.2,-W*.14],[-L*.06,-W*.36],[-L*.06,-W*.24],[-L*.36,-W*.5],[-L*.36,-W*.1]].reverse()}),
  adleg:(L,W)=>({p:[[-L/2,-W/2],[L*.1,-W/2],[L/2,-W/2+1.2],[L/2,W/2-.4],[L*.38,W/2],[-L/2,W/2]]}),
  rocker:(L,W,sag=3)=>{const n=30,top=[],bot=[];const h=W-sag;for(let i=0;i<=n;i++){const t=i/n*2-1,y=sag*t*t;bot.push([L/2*t,-W/2+y]);top.push([L/2*t*.985,-W/2+y+h])}return{p:[...bot,...top.reverse()]}},
  stringer:(L,W,rise,run,n)=>{ // stair stringer drawn level: x = run direction, y = up
    const p=[[-L/2,-W/2]];let x=-L/2,y=-W/2+rise;p.push([-L/2+4,-W/2]);y=W/2-rise*(n-1);const back=[];for(let i=0;i<n;i++){back.push([x,y]);x+=run;back.push([x,y]);y+=rise}
    const ex=x,ey=y-rise;p.push([ex,ey-10]);p.push(...back.reverse());return{p}},
  notch:(L,W,a,b)=>({p:[[-L/2,-W/2],[L/2-a,-W/2],[L/2-a,-W/2+b],[L/2,-W/2+b],[L/2,W/2],[-L/2,W/2]]}),
  rtriR:(L,W)=>({p:[[-L/2,-W/2],[L/2,W/2],[-L/2,W/2]]}),
  slopeR:(L,W,w2)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-W/2+w2],[-L/2,W/2]]}),
  halfround:(L,W)=>({p:[...arc(0,-W/2,1,0,180,32).map(([x,y])=>[x*L/2,-W/2+(y+W/2)*W])]}),
  wedge:(L,W,k)=>({p:[[-L/2,-W/2*k],[L/2,-W/2],[L/2,W/2],[-L/2,W/2*k]]}),
  peakend:(L,W,flat,top)=>({p:[[-L/2,-W/2],[-L/2+flat+.6,-W/2],[L/2,-top/2],[L/2,top/2],[-L/2+flat+.6,W/2],[-L/2,W/2]]}),
  cups:(L,W,n,r,d)=>{const p=[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2]],s=L/n;for(let i=n-1;i>=0;i--){const cx=-L/2+s*(i+.5);for(let k=0;k<=14;k++){const a=Math.PI*k/14;p.push([cx+r*Math.cos(a),W/2-d*Math.sin(a)])}}p.push([-L/2,W/2]);return{p}},
  archb:(L,W,rise)=>{const n=36,top=[],bot=[],h=W-rise;for(let i=0;i<=n;i++){const t=i/n*2-1,y=rise*(1-t*t);bot.push([L/2*t,-W/2+y]);top.push([L/2*t,-W/2+y+h])}return{p:[...bot,...top.reverse()]}},
  beamend:(L,W,c)=>({p:[[-L/2+c*1.6,-W/2],[L/2-c*1.6,-W/2],[L/2,-W/2+c],[L/2,W/2],[-L/2,W/2],[-L/2,-W/2+c]]}),
  gabled:(L,W,eave,dw,dh)=>{const y=-W/2,r=dw/2;return{p:[[-L/2,y],[-r,y],...arc(0,y+dh-r,r,180,0,20),[r,y],[L/2,y],[L/2,y+eave],[0,W/2],[-L/2,y+eave]]}},
  slopeUp:(L,W,w1)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,-W/2+w1]]}),
  slopeCurve:(L,W)=>{const p=[[L/2,-W/2],[L/2,W/2]];for(let i=0;i<=20;i++){const a=i/20*Math.PI/2;p.push([L/2-(L-1)*Math.sin(a)*1-.0,W/2-(W-1)*(1-Math.cos(a))])}p.push([-L/2,-W/2+1],[-L/2,-W/2]);return{p:p.filter((q,i)=>i<2||q[0]>-L/2-.01)}},
  kblock:(L,W)=>({p:[[-L/2,-W/2],[-L/2+5.49,-W/2],[L/2,-W/2+4.79],[-L/2+5.16,W/2]]}),
  arrow:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]]}),
};

/* ---------- holiday cut-outs, drawn upright: x across, y up, in units of the part's width and height ---------- */
const cr=(P,n=5)=>{ const o=[],N=P.length; for(let i=0;i<N;i++){ const a=P[i],b=P[(i+1)%N]; if(a[2]&&b[2]){ o.push([a[0],a[1]]); continue; } const p=a[2]?a:P[(i+N-1)%N],q=b[2]?b:P[(i+2)%N]; for(let k=0;k<n;k++){ const t=k/n,t2=t*t,t3=t2*t; o.push([0,1].map(d=>.5*((2*a[d])+(-p[d]+b[d])*t+(2*p[d]-5*a[d]+4*b[d]-q[d])*t2+(-p[d]+3*a[d]-3*b[d]+q[d])*t3))); } } return o; };
const fit=(P,L,W)=>({p:cr(P).map(q=>[q[0]*L,q[1]*W])}); const sym=R=>[...R,...R.filter(q=>Math.abs(q[0])>1e-6).reverse().map(q=>[-q[0],q[1],q[2]])];
const rect2=(x,y,w,h)=>[[x-w/2,y-h/2],[x-w/2,y+h/2],[x+w/2,y+h/2],[x+w/2,y-h/2]], hole=(x,y,r)=>arc(x,y,r,0,360,28).slice(0,-1).reverse();
const stroke=(path,w)=>{ const l=[],r=[]; path.forEach((p,i)=>{ const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/d*w/2,ny=(b[0]-a[0])/d*w/2; l.push([p[0]+nx,p[1]+ny]); r.push([p[0]-nx,p[1]-ny]); }); return{p:[...r,...l.reverse()]}; };
Object.assign(SHAPES,{
  xtree:(L,W)=>fit(sym([[.07,-.5,1],[.07,-.38,1],[.5,-.38,1],[.22,-.08,1],[.38,-.08,1],[.13,.2,1],[.25,.2,1],[0,.5,1]]),L,W),
  xtri:(L,W,f=0)=>({p:[[-L/2,-W/2],[L/2,-W/2],[f*L/2,W/2],[-f*L/2,W/2]]}),
  bell:(L,W)=>fit(sym([[0,-.5],[.1,-.46],[.13,-.37,1],[.5,-.37,1],[.46,-.26],[.33,-.08],[.29,.18],[.2,.38],[.07,.45,1],[.07,.5,1]]),L,W),
  bauble:(L,W)=>{ const r=L/2,cy=-W/2+r; return{p:[...arc(0,cy,r,-90,78,30),[r*.21,W/2],[-r*.21,W/2],...arc(0,cy,r,102,270,30).slice(0,-1)]}; },
  stocking:(L,W)=>fit([[-.36,.5,1],[.16,.5,1],[.16,.02],[.2,-.12],[.4,-.2],[.5,-.34],[.4,-.48],[.1,-.5],[-.18,-.44],[-.3,-.25],[-.34,0]],L,W),
  mitten:(L,W)=>fit([[-.36,-.5,1],[.2,-.5,1],[.22,-.14],[.34,-.08],[.47,.06],[.49,.2],[.38,.23],[.25,.1],[.24,.26],[.13,.45],[-.07,.5],[-.28,.42],[-.38,.2],[-.38,-.12]],L,W),
  cane:(L,W,w)=>{ const R=(L-w)/2,cy=W/2-w/2-R,P=[[R,-W/2],[R,-W/4],[R,cy*.4]]; for(let i=0;i<=22;i++){ const a=i/22*Math.PI; P.push([R*Math.cos(a),cy+R*Math.sin(a)]); } P.push([-R,cy-R*.45]); return stroke(P,w); },
  ginger:(L,W)=>fit(sym([[0,-.16],[.07,-.38],[.17,-.5],[.32,-.46],[.31,-.27],[.2,-.02],[.34,0],[.48,-.03],[.5,.1],[.38,.17],[.15,.17,1],[.25,.3],[.17,.45],[0,.5]]),L,W),
  flake:(L,W,v=0)=>{ const A=[[[.09,.05],[.2,.045],[.3,.15],[.35,.10],[.28,.045],[.37,.045],[.44,.10],[.47,.055],[.44,.03],[.5,0]],[[.09,.05],[.16,.05],[.25,.17],[.3,.13],[.25,.05],[.42,.04],[.5,0]],[[.12,.06],[.24,.03],[.3,.09],[.36,.09],[.4,.03],[.43,.07],[.5,0]]][v%3],p=[]; for(let i=0;i<6;i++){ const a=rad(30+60*i),c=Math.cos(a),s=Math.sin(a),put=(r,t)=>p.push([(c*r-s*t)*L,(s*r+c*t)*L]); A.forEach(q=>put(q[0],-q[1])); [...A].reverse().slice(1).forEach(q=>put(q[0],q[1])); } return{p}; },
  deerhead:(L,W)=>fit(sym([[0,-.5],[.12,-.46],[.15,-.34],[.17,-.16],[.3,-.12],[.36,-.02],[.19,-.01],[.13,.08,1],[.17,.18,1],[.3,.2,1],[.43,.22],[.5,.36,1],[.44,.37,1],[.39,.28],[.31,.28,1],[.37,.46,1],[.31,.5,1],[.24,.3,1],[.1,.23],[.06,.11,1],[0,.1,1]]),L,W),
  deer:(L,W)=>fit([[-.34,-.5,1],[-.25,-.5,1],[-.22,-.3],[-.13,-.13],[.06,-.14],[.1,-.3],[.09,-.5,1],[.18,-.5,1],[.21,-.2],[.25,0],[.31,.12],[.44,.1],[.5,.16],[.46,.23],[.37,.28,1],[.41,.37,1],[.5,.42,1],[.47,.46,1],[.37,.42,1],[.35,.5,1],[.29,.5,1],[.29,.4,1],[.18,.46,1],[.15,.42,1],[.27,.32,1],[.2,.22],[.1,.09],[-.1,.07],[-.3,.08],[-.39,.13],[-.43,.05],[-.37,-.04],[-.37,-.2],[-.35,-.36]],L,W),
  deerlie:(L,W)=>fit([[-.42,-.5,1],[.36,-.5,1],[.42,-.42],[.3,-.36],[.24,-.2],[.28,.06],[.42,.04],[.5,.12],[.44,.2],[.34,.24,1],[.4,.36,1],[.48,.46,1],[.42,.48,1],[.34,.38,1],[.3,.5,1],[.25,.49,1],[.26,.36,1],[.14,.44,1],[.12,.39,1],[.24,.27,1],[.16,.12],[.04,-.08],[-.2,-.1],[-.42,-.12],[-.5,-.28]],L,W),
  angel:(L,W)=>fit(sym([[0,-.5,1],[.36,-.5,1],[.2,-.06,1],[.42,-.16],[.5,.06],[.42,.28],[.2,.2],[.09,.16,1],[.13,.28],[.1,.42],[0,.47]]),L,W),
  dove:(L,W)=>fit([[.5,.02,1],[.38,.13],[.26,.1],[.14,.02],[.06,.26],[-.1,.5],[-.18,.3],[-.13,.02],[-.3,-.04],[-.5,.08],[-.47,-.12],[-.3,-.24],[-.05,-.4],[.2,-.32],[.36,-.1]],L,W),
  robe:(L,W)=>fit(sym([[0,-.5,1],[.5,-.5,1],[.4,-.12],[.32,.12],[.19,.2],[.21,.35],[.13,.47],[0,.5]]),L,W),
  kneel:(L,W)=>fit([[-.5,-.5,1],[.42,-.5,1],[.46,-.36],[.3,-.24],[.34,-.04],[.24,.1],[.16,.14],[.22,.3],[.12,.46],[-.02,.5],[-.14,.4],[-.12,.2],[-.26,.02],[-.36,-.2]],L,W),
  camel:(L,W)=>fit([[-.36,-.5,1],[-.27,-.5,1],[-.25,-.22],[-.15,-.12],[.05,-.13],[.09,-.27],[.09,-.5,1],[.18,-.5,1],[.2,-.17],[.25,.02],[.31,.2],[.37,.31],[.5,.29],[.5,.4],[.38,.47],[.27,.41],[.21,.21],[.14,.1],[.07,.24],[-.04,.31],[-.15,.23],[-.23,.1],[-.36,.06],[-.43,-.08],[-.38,-.3]],L,W),
  sheep:(L,W)=>fit([[-.33,-.5,1],[-.21,-.5,1],[-.19,-.28],[.08,-.28],[.1,-.5,1],[.22,-.5,1],[.24,-.2],[.36,-.05],[.5,.0],[.5,.17],[.37,.27],[.24,.31],[.1,.43],[-.1,.47],[-.32,.4],[-.46,.2],[-.44,-.05],[-.35,-.22]],L,W),
  sleigh:(L,W)=>fit([[-.42,-.34],[-.5,.05],[-.47,.5,1],[-.3,.5,1],[-.23,.16],[-.04,.0],[.16,.02],[.28,.2],[.38,.42],[.48,.4],[.5,.18],[.44,-.1],[.3,-.4],[.05,-.5],[-.22,-.49]],L,W),
  runner:(L,W,w)=>{ const P=[],r=(W-w)/2,x=L/2-w/2-r; P.push([-L/2,-W/2+w/2]); for(let i=1;i<9;i++) P.push([-L/2+(x+L/2)*i/9,-W/2+w/2]); for(let i=0;i<=26;i++){ const a=rad(-90+i/26*235),q=r*(1-.12*i/26); P.push([x+q*Math.cos(a),q*Math.sin(a)]); } return stroke(P,w); },
  snowman:(L,W)=>fit(sym([[0,-.5],[.3,-.49],[.49,-.36],[.46,-.18],[.3,-.07],[.38,.04],[.33,.16],[.2,.2],[.26,.29],[.2,.38,1],[.32,.38,1],[.32,.41,1],[.18,.41,1],[.18,.5,1]]),L,W),
  gring:(L,W,t)=>({p:arc(0,0,L/2,0,360,64).slice(0,-1),h:[arc(0,0,L/2-t,0,360,56).slice(0,-1).reverse()]}),
  hoop:(L,W,t)=>{ const r=L/2,cy=W/2-r; return{p:[[r-t,-W/2],[r,-W/2],...arc(0,cy,r,0,180,40),[-r,-W/2],[-r+t,-W/2],...arc(0,cy,r-t,180,0,40)]}; },
  dome:(L,W,list=[])=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-W/2+W*.12],...cr([[L/2,-W*.38,1],[L*.36,W*.12],[0,W/2],[-L*.36,W*.12],[-L/2,-W*.38,1]].slice(0,5),8).slice(0,32)],h:list}),
  cross:(L,W,w)=>({p:[[-w/2,-W/2],[w/2,-W/2],[w/2,-w/2],[L/2,-w/2],[L/2,w/2],[w/2,w/2],[w/2,W/2],[-w/2,W/2],[-w/2,w/2],[-L/2,w/2],[-L/2,-w/2],[-w/2,-w/2]]}),
  treecut:(L,W,i,n,tot)=>{ const x0=-tot/2+i*W,x1=x0+W,f=x=>-L/2+Math.max(.3,(1-Math.abs(x)/(tot/2+.6))*L); const P=[[-L/2,-W/2],[f(x0),-W/2]]; if(x0<0&&x1>0) P.push([L/2,-x0-W/2]); P.push([f(x1),W/2],[-L/2,W/2]); return{p:P}; },
  scal:(L,W,n)=>{ const p=[[-L/2,W/2]]; for(let i=0;i<n;i++) p.push(...arc(-L/2+L/n*(i+.5),-W/2+Math.min(L/n/2,W*.6),L/n/2,180,360,8).map(q=>[q[0],Math.max(-W/2,q[1])])); p.push([L/2,W/2]); return{p:p.reverse()}; },
  tines:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[L/4,-W*.05],[0,W/2],[-L/4,-W*.05],[-L/2,W/2]]}),
  notchleg:(L,W,f)=>({p:[[-L/2,-W/2],[-L/2+f*.6,-W/2],[-L*.16,W*.12],[L*.16,W*.12],[L/2-f*.6,-W/2],[L/2,-W/2],[L*.3,W/2],[-L*.3,W/2]]}),
  moosebody:(L,W)=>fit([[-.42,-.42,1],[-.36,-.5,1],[-.2,-.44],[.1,-.46],[.24,-.38,1],[.3,-.1],[.36,.06],[.46,-.04],[.5,.06],[.49,.2],[.4,.34],[.32,.46],[.24,.42],[.16,.3],[.0,.26],[-.2,.22],[-.4,.18],[-.48,.0],[-.46,-.25]],L,W),
  antlers:(L,W)=>fit(sym([[0,-.5],[.06,-.46],[.1,-.2],[.2,-.18],[.34,-.3],[.42,-.2],[.4,-.06],[.5,-.02],[.49,.12],[.42,.14],[.46,.34],[.4,.4],[.33,.22],[.3,.46],[.24,.5],[.21,.22],[.14,.36],[.1,.32],[.08,.0],[0,-.1]]),L,W),
  picketends:(L,W)=>({p:[[-L/2+W/2,-W/2],[L/2-W/2,-W/2],[L/2,0],[L/2-W/2,W/2],[-L/2+W/2,W/2],[-L/2,0]]}),
  arcseg:(L,W,R,t)=>{ const f=Math.asin(L/2/R)*180/Math.PI,o=R-W/2; return{p:[...arc(0,-o,R,90-f,90+f,14),...arc(0,-o,R-t,90+f,90-f,14)]}; },
  treehole:(L,W,w,h)=>({p:SHAPES.rr(L,W,1).p,h:[[[-w/2,-h/2],[0,h/2],[w/2,-h/2]]]}),
  comb:(L,W,n,d,gap=.45)=>{ const p=[[-L/2,-W/2]],s=L/n; for(let i=0;i<n;i++){ const x=-L/2+i*s,g=s*gap/2; if(i) p.push([x+g,-W/2+d]); p.push([x+(i?g:0),-W/2],[x+s-(i<n-1?g:0),-W/2]); if(i<n-1) p.push([x+s-g,-W/2+d]); } p.shift(); p.push([L/2,W/2-.4],[L/2-.4,W/2],[-L/2+.4,W/2],[-L/2,W/2-.4]); return{p}; },
  grip:(L,W,w2)=>fit([[-.5,-.5,1],[-.42,-.5],[-.3,-.36],[-.12,-.4],[.05,-w2/2],[.5,-w2/2,1],[.5,w2/2,1],[.05,w2/2],[-.12,.4],[-.3,.36],[-.42,.5],[-.5,.5,1]],L,W),
  spoon:(L,W,h)=>{ const c=L/2-W/2; return{p:[...arc(c,0,W/2,-118,118,26),[c-W*.38,W*.35],[c-W*.55,W*.25],[c-W*.76,h*.66],[c-W*1.05,h*.52],[-L/2+h*.62,h*.62],...arc(-L/2+h*.62,0,h*.62,96,264,10),[-L/2+h*.62,-h*.62],[c-W*1.05,-h*.52],[c-W*.76,-h*.66],[c-W*.55,-W*.25],[c-W*.38,-W*.35]]}; },
  paddle2:(L,W,b,h)=>({p:[...arc(-L/2+h/2,0,h/2,90,270,12),[L/2-b-.6,-h/2],[L/2-b,-W/2+.2],[L/2-b+.3,-W/2],[L/2-.3,-W/2],[L/2,-W/2+.3],[L/2,W/2-.3],[L/2-.3,W/2],[L/2-b+.3,W/2],[L/2-b,W/2-.2],[L/2-b-.6,h/2]]}),
  shuttle:(L,W)=>({p:[[-L/2,-W/2],[-L/2+1.6,-W*.18],[-L/2+1.6,W*.18],[-L/2,W/2],[L/2,W/2],[L/2-1.6,W*.18],[L/2-1.6,-W*.18],[L/2,-W/2]].map(q=>q)}),
  tote:(L,W)=>({p:fit([[-.38,-.5,1],[.4,-.5,1],[.32,-.2],[.2,.08],[.3,.3],[.5,.42],[.44,.5],[.12,.48],[-.14,.4],[-.2,.1],[-.34,-.2]],L,W).p}),
  pushstick:(L,W)=>fit([[.5,-.18,1],[.22,-.18,1],[.22,-.5,1],[.12,-.5],[-.08,-.16],[-.38,-.12],[-.5,.14],[-.44,.44],[-.24,.5],[.06,.3],[.5,.12,1]],L,W),
  hooktip:(L,W)=>fit([[-.5,-.4,1],[-.5,.4,1],[-.15,.36],[.18,.44],[.42,.3],[.5,.0],[.4,-.34],[.2,-.5],[.06,-.42],[.14,-.1],[-.02,.02],[-.2,-.3]],L,W),
  vee:(L,W,d)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[d,W/2],[0,W/2-d],[-d,W/2],[-L/2,W/2]]}),
  birds:(L,W,o,d)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-o/2],[L/2-d,0],[L/2,o/2],[L/2,W/2],[-L/2,W/2]]}),
  rtri2:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L*.08,W/2],[-L*.06,W/2]]}),
  qround:(L,W)=>({p:[[-L/2,-W/2],...arc(-L/2,-W/2,1,0,90,24).map(([x,y])=>[-L/2+(x+L/2)*L,-W/2+(y+W/2)*W])]}),
  slopeCurve2:(L,W)=>({p:[[-L/2,-W/2],[L*.3,-W/2],[L*.42,-W*.2],[L/2,W*.2],[L/2,W/2],[-L/2,W/2]]}),
  scoop:(L,W,w,d)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[w/2+.6,W/2],[w/2,W/2-d*.4],[w/2-.8,W/2-d],[-w/2+.8,W/2-d],[-w/2,W/2-d*.4],[-w/2-.6,W/2],[-L/2,W/2]]}),
  halfround2:(L,W)=>({p:[...arc(0,W/2,1,180,360,32).map(([x,y])=>[x*L/2,W/2+(y-W/2)*W])]}),
  halfround3:(L,W)=>({p:[...arc(0,0,1,200,340,28).map(([x,y])=>[x/Math.cos(rad(20))*L/2,-W/2+(y+1)*W/(1-Math.sin(rad(20)))*.72]),[L/2,W/2],[-L/2,W/2]]}),
  poly:(L,W,P)=>({p:P.map(q=>[q[0]*L,q[1]*W])}),
  polyc:(L,W,P,H=[])=>({p:fit(P,L,W).p,h:H.map(q=>hole(q[0]*L,q[1]*W,q[2]))}),
  gear:(L,W,n,hr=.2,ph=0)=>{ const R=L/2,d=Math.min(.55,R*.22),p=[]; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2+ph,s=Math.PI*2/n; for(const [f,r] of [[-.27,R-d],[-.15,R],[.15,R],[.27,R-d]]) p.push([r*Math.cos(a+f*s),r*Math.sin(a+f*s)]); } const k=R>2?[0,1,2,3].map(i=>{ const a=i*Math.PI/2+.78; return hole(R*.52*Math.cos(a),R*.52*Math.sin(a),R*.19); }):[]; return{p,h:[hole(0,0,hr),...k]}; },
  cresc:(L,W,k=.9)=>{ const c=.5-Math.sqrt(k*k-.75),a=Math.atan2(.866,.5-c)*180/Math.PI; return{p:[...arc(0,0,1,60,300,44),...arc(c,0,k,360-a,a,40).slice(1,-1)].map(([x,y])=>[x*L/2,y*W/2])}; },
  polyh:(L,W,P,H=[])=>({p:P.map(q=>[q[0]*L,q[1]*W]),h:H.map(q=>hole(q[0],q[1],q[2]))}),
  taper2b:(L,W,w2)=>({p:[[-L/2,-w2/2],[L/2,-W/2],[L/2,W/2],[-L/2,w2/2]]}),
  gbody:(L,W,u,w)=>{ const t=[[.5,.09],[.485,u*.3],[.4,u*.48],[.31,u/2],[.2,u*.46+w*.03],[.1,w/2],[0,w*.5+.012],[-.1,.45],[-.2,.497],[-.27,.5],[-.36,.46],[-.45,.32],[-.495,.13]]; return fit([...t,...t.map(q=>[q[0],-q[1]]).reverse()].map(q=>[-q[0],...q.slice(1)]),L,W); },
  tear:(L,W)=>{ const t=[[.5,.07],[.4,.13],[.25,.26],[.08,.41],[-.08,.49],[-.2,.5],[-.33,.44],[-.44,.28],[-.495,.1]]; return fit([...t,...t.map(q=>[q[0],-q[1]]).reverse()].map(q=>[-q[0],q[1]]),L,W); },
  rim:(L,W,sh,t,side)=>{ let P=SHAPES[sh[0]](L,W,...sh.slice(1)).p; const A=P.reduce((a,p,i)=>{ const n=P[(i+1)%P.length]; return a+p[0]*n[1]-n[0]*p[1]; },0); if(A<0) P=[...P].reverse(); const N=P.length,nr=i=>{ const a=P[(i+N-1)%N],b=P[(i+1)%N],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1; return[(b[1]-a[1])/d,-(b[0]-a[0])/d]; }; const ok=i=>P[i][1]*side>=-1e-3; let s=0; for(let i=0;i<N;i++) if(ok(i)&&!ok((i+N-1)%N)){ s=i; break; } const o=[],q=[]; for(let k=0;k<N&&ok((s+k)%N);k++){ const i=(s+k)%N,n=nr(i); o.push(P[i]); q.push([P[i][0]-n[0]*t,P[i][1]-n[1]*t]); } return{p:[...o,...q.reverse()]}; },
  headst:(L,W,k=.55)=>fit([[.5,-k/2,1],[.5,k/2,1],[.3,.46],[-.3,.5],[-.46,.42],[-.4,.1],[-.5,0],[-.4,-.1],[-.46,-.42],[-.3,-.5],[.3,-.46]],L,W),
  ebody:(L,W)=>fit([[.24,.12,1],[.24,-.12,1],[.36,-.2],[.44,-.3],[.4,-.4],[.24,-.42],[.06,-.36],[-.1,-.42],[-.3,-.5],[-.46,-.38],[-.5,-.06],[-.47,.3],[-.32,.48],[-.12,.44],[.04,.36],[.2,.42],[.36,.46],[.5,.38],[.46,.26],[.32,.18]].map(q=>[-q[0],...q.slice(1)]),L,W),
  lyre:(L,W)=>fit([[-.5,-.3],[-.5,.3],[-.3,.44],[-.02,.42],[.24,.46],[.44,.5],[.5,.44],[.44,.38],[.2,.3],[.02,.2],[-.02,0],[.02,-.2],[.2,-.3],[.44,-.38],[.5,-.44],[.44,-.5],[.24,-.46],[-.02,-.42],[-.3,-.44]],L,W),
  harpneck:(L,W)=>fit([[-.5,-.5,1],[-.5,-.05,1],[-.34,.2],[-.12,.06],[.12,-.02],[.32,.24],[.5,.5,1],[.5,.08,1],[.34,-.18],[.12,-.42],[-.12,-.36],[-.32,-.22]],L,W),
  cog:(L,W,n)=>{ const p=[]; for(let i=0;i<n;i++){ const a=i/n*6.28319,b=(i+.95)/n*6.28319; p.push([L*.36*Math.cos(a),L*.36*Math.sin(a)],[L*.5*Math.cos(b),L*.5*Math.sin(b)]); } return{p}; },
  frog:(L,W)=>fit([[-.5,-.4,1],[-.5,-.1],[-.38,.1],[-.2,.3],[-.05,.18],[.08,.34],[.2,.2],[.32,.42],[.44,.4],[.5,.2],[.48,-.05],[.36,-.2],[.4,-.5,1],[.2,-.5,1],[.16,-.32],[-.14,-.32],[-.2,-.5,1],[-.42,-.5,1]],L,W),
  lucet:(L,W)=>fit(sym([[0,-.5],[.14,-.46],[.13,-.2],[.2,.02],[.44,.16],[.5,.34],[.38,.5],[.28,.42],[.3,.26],[.16,.14],[0,.1]]),L,W),
  kidney:(L,W)=>fit([[-.5,.0],[-.42,.34],[-.15,.5],[.2,.48],[.44,.28],[.5,-.05],[.38,-.36],[.2,-.42],[.0,-.2],[-.2,-.42],[-.4,-.34]],L,W),
  fingers:(L,W,n)=>{ const p=[[-L/2,-W/2],[-L/2,W/2]],s=W/n; for(let i=n-1;i>=0;i--){ const y=-W/2+i*s; const e=L/2-(n-1-i)*s*.55; p.push([e-s*.5,y+s-.06],[e,y+.08]); if(i) p.push([-L*.1,y+.05],[-L*.1,y-.06+.0]); } return{p:p.reverse()}; },
  shoot:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]]}),
  diamond:(L,W)=>({p:[[-L/2,0],[0,-W/2],[L/2,0],[0,W/2]]}),
  slimcone:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W*.06],[L/2,W*.06],[-L/2,W/2]]}),
  hat:(L,W)=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-W*.34],[L*.28,-W*.34],[L*.28,W/2],[-L*.28,W/2],[-L*.28,-W*.34],[-L/2,-W*.34]]}),
  arrowsign:(L,W)=>({p:[[-L/2,-W/2],[L/2-W*.55,-W/2],[L/2,0],[L/2-W*.55,W/2],[-L/2,W/2],[-L/2+W*.35,0]]}),
  cab:(L,W)=>fit([[-.5,-.5,1],[.5,-.5,1],[.5,-.1],[.42,.02],[.18,.05,1],[.1,.42],[.02,.5],[-.42,.5],[-.5,.42]],L,W),
  rideneck:(L,W)=>fit([[-.44,-.5,1],[.1,-.5,1],[.14,-.2],[.2,-.02],[.4,-.0],[.5,.1],[.48,.24],[.3,.36],[.14,.48],[-.04,.5],[-.18,.4],[-.24,.1]],L,W),
  rideneck2:(L,W)=>fit([[.1,-.5,1],[.64-.0,-.5,1],[.6,-.28],[.62,-.14],[.84,-.2],[.98,-.1],[.96,.06],[.72,.3],[.52,.48],[.36,.5],[.22,.36],[.12,.05]].map(q=>[q[0]-.52,q[1],q[2]]),L,W),
  antler1:(L,W)=>fit([[.3,-.5,1],[.46,-.5,1],[.4,-.2],[.34,.0],[.5,.2],[.46,.28],[.28,.12],[.16,.26],[.22,.46],[.14,.5],[.04,.3],[-.16,.3],[-.3,.46],[-.38,.42],[-.26,.2],[-.46,.16],[-.5,.06],[-.1,.12],[.14,-.02],[.24,-.2]],L,W),
  flame:(L,W)=>fit(sym([[0,-.5],[.42,-.34],[.44,-.06],[.18,.22],[0,.5,1]]),L,W),
  hollyleaf:(L,W)=>fit(sym([[0,-.5,1],[.18,-.36],[.46,-.38,1],[.26,-.16],[.5,-.05,1],[.28,.08],[.4,.27,1],[.14,.28],[0,.5,1]]),L,W),
  beard:(L,W)=>fit(sym([[0,-.5],[.2,-.3],[.4,.0],[.5,.36],[.42,.5,1],[.2,.42],[0,.46]]),L,W),
  church:(L,W,list=[])=>({p:[[-L/2,-W/2],[L/2,-W/2],[L/2,-W*.06],[L*.2,W*.1],[L*.2,W*.2],[0,W/2],[-L*.2,W*.2],[-L*.2,W*.1],[-L/2,-W*.06]],h:list}),
  house:(L,W,eave,list=[])=>({p:SHAPES.gable(L,W,eave).p,h:list.map(q=>rect2(...q))}),
  letter:(L,W,ch,t)=>{ const l=-L/2,r=L/2,b=-W/2,u=W/2; const P={ L:[[l,b],[r,b],[r,b+t],[l+t,b+t],[l+t,u],[l,u]], E:[[l,b],[r,b],[r,b+t],[l+t,b+t],[l+t,-t/2],[r*.7,-t/2],[r*.7,t/2],[l+t,t/2],[l+t,u-t],[r,u-t],[r,u],[l,u]], H:[[l,b],[l+t,b],[l+t,-t/2],[r-t,-t/2],[r-t,b],[r,b],[r,u],[r-t,u],[r-t,t/2],[l+t,t/2],[l+t,u],[l,u]], N:[[l,b],[l+t,b],[l+t,u-t*1.9],[r-t,b],[r,b],[r,u],[r-t,u],[r-t,b+t*1.9],[l+t,u],[l,u]], Y:[[-t/2,b],[t/2,b],[t/2,-W*.04],[r,u],[r-t*1.15,u],[0,W*.12],[l+t*1.15,u],[l,u],[-t/2,-W*.04]], J:[[l,b+t*1.5],[l+t*.4,b+t*.4],[l+t*1.3,b],[r-t*1.3,b],[r-t*.35,b+t*.4],[r,b+t*1.4],[r,u],[r-t,u],[r-t,b+t*1.5],[r-t*1.5,b+t],[l+t*1.5,b+t],[l+t,b+t*1.6]] }[ch]; if(ch==='1') return{p:[[-t/2,b],[t/2,b],[t/2,u],[-t*.2,u],[-t*1.6,u-t*1.3],[-t*1.6,u-t*2.2],[-t/2,u-t*1.4]]}; if(P) return{p:P}; return{p:SHAPES.rend2(W,L).p.map(q=>[-q[1],q[0]]),h:[SHAPES.rend2(W-2*t,L-2*t).p.map(q=>[-q[1],q[0]]).reverse()]}; },
});
SHAPES.holed=(L,W,n,list,...a)=>{ const o=SHAPES[n](L,W,...a); return{p:o.p,h:[...(o.h||[]),...list.map(q=>q.length>3?rect2(...q):hole(...q))]}; };

export class Build {
  constructor(meta){ this.meta=meta; this.wood=meta.wood||'pine'; this.parts=[]; this.steps=[]; this.hard=[]; }
  /* start a step. f: screw | nail | brad | pocket | glue | bolt | dowel | none, add +g for glue */
  s(title,text,f='screw',o={}){ this.steps.push({title,text,f:f.replace('+g',''),glue:/\+g/.test(f)||f==='glue',parts:[],fast:[],...o}); return this; }
  hw(...l){ this.hard.push(...l); return this; }
  _push(p){ if(!this.steps.length) this.s('Start',''); p.k=this.steps.length-1; p.i=this.parts.length; this.parts.push(p); this.steps[p.k].parts.push(p.i); return p; }
  _base(name,stock,o){ const S=STOCK[stock]; if(!S) throw Error('stock '+stock+' in '+this.meta.name);
    return {n:name,s:stock,W:o.w??S.w??1,T:o.t??S.t??1,hd:o.hd||S.hd||null,rip:o.w!=null&&!S.sheet&&!S.bf&&!S.round&&!S.hd&&Math.abs(o.w-S.w)>.06,sh:o.sh?[].concat(o.sh):(S.round?['cyl']:null),g:o.g||0,wood:o.wood||S.wood||this.wood,col:o.col||({gold:'#d2a53c'})[S.hd]||(stock==='leather'?'#8a5a34':null)||null,glow:o.glow,rough:o.rough,met:o.met,lap:!!o.lap,made:!!o.made,tag:o.tag||null,cut:o.cut||null,nf:!!o.nf,fs:o.fs,slack:!!o.slack}; }
  /* axis aligned part. o: length axis + width axis, x,y,z = min corner of its box */
  a(name,stock,L,o,x,y,z,opt={}){
    const p=this._base(name,stock,opt); const el=AX[o[0]],ew=AX[o[1]],et=cross(el,ew);
    const size=[0,0,0]; size[AI[o[0]]]=L; size[AI[o[1]]]=p.W; size[3-AI[o[0]]-AI[o[1]]]=p.T;
    let c=opt.c?[x,y,z]:[x+size[0]/2,y+size[1]/2,z+size[2]/2];
    let C=L,e=[[0,0],[0,0]];
    if(opt.m){ const [a0,a1]=opt.m.map(v=>v||0), t0=Math.tan(rad(a0)),t1=Math.tan(rad(a1)); C=L-(Math.abs(t0)+Math.abs(t1))*p.W/2; e=[[-t0,0],[t1,0]]; c=add(c,mul(el,-L/2+C/2+Math.abs(t0)*p.W/2)); }
    if(opt.bv){ const [a0,a1]=opt.bv.map(v=>v||0), t0=Math.tan(rad(a0)),t1=Math.tan(rad(a1)); C=L-(Math.abs(t0)+Math.abs(t1))*p.T/2; e=[[0,-t0],[0,t1]]; c=add(c,mul(el,-L/2+C/2+Math.abs(t0)*p.T/2)); }
    Object.assign(p,{L:C,Lc:L,e,c,b:[el,ew,et],o,ax:1,min:sub(c,mul(size,.5)),max:add(c,mul(size,.5)),size});
    if(opt.m||opt.bv){ const bc=opt.c?[x,y,z]:[x+size[0]/2,y+size[1]/2,z+size[2]/2]; p.min=sub(bc,mul(size,.5)); p.max=add(bc,mul(size,.5)); }
    if(opt.r){ // rotate about center (degrees), or about opt.pv
      const R=([v0,v1,v2])=>{let v=[v0,v1,v2];const [rx,ry,rz]=opt.r.map(d=>rad(d||0));let[a,b,d]=v;[b,d]=[b*Math.cos(rx)-d*Math.sin(rx),b*Math.sin(rx)+d*Math.cos(rx)];[a,d]=[a*Math.cos(ry)+d*Math.sin(ry),-a*Math.sin(ry)+d*Math.cos(ry)];[a,b]=[a*Math.cos(rz)-b*Math.sin(rz),a*Math.sin(rz)+b*Math.cos(rz)];return[a,b,d]};
      p.b=p.b.map(R); if(opt.pv) p.c=add(opt.pv,R(sub(p.c,opt.pv))); p.ax=0; this._aabb(p);
    }
    p.box=!p.sh||(p.T<=1.6&&p.sh[0]==='round')||['cyl','turn','ball','cone','bough','wreath','round','hex','star','heart','tri','rtri','rocker'].indexOf(p.sh[0])<0;
    return this._push(p);
  }
  /* member between two centerline points. wd = direction its width faces. e = [axis|null,axis|null] end faces cut square to that world axis */
  m(name,stock,p1,p2,wd,opt={}){
    const p=this._base(name,stock,opt); const d=sub(p2,p1),C=len(d),el=nrm(d); const w0=typeof wd==='string'?AX[wd]:wd; const ew=nrm(sub(w0,mul(el,dot(w0,el)))),et=cross(el,ew);
    const ends=(opt.e||[null,null]).map(n=>{ if(!n) return[0,0]; const v=typeof n==='string'?AX[n]:nrm(n); const nx=dot(v,el),ny=dot(v,ew),nz=dot(v,et); return Math.abs(nx)<.08?[0,0]:[-ny/nx,-nz/nx]; });
    let Lc=C+Math.abs(ends[1][0]-ends[0][0])*p.W/2+Math.abs(ends[1][1]-ends[0][1])*p.T/2;
    Object.assign(p,{L:C,Lc,e:ends,c:mul(add(p1,p2),.5),b:[el,ew,et],ax:0,mem:1,box:false}); this._aabb(p);
    if(opt.cl){p.Lc=opt.cl;p.Wc=STOCK[stock].w;p.rip=false}
    return this._push(p);
  }
  _aabb(p){ const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9]; for(const k of [0,1]) for(const y of [-p.W/2,p.W/2]) for(const z of [-p.T/2,p.T/2]){ const x=(k?p.L/2:-p.L/2)+p.e[k][0]*y+p.e[k][1]*z; for(let i=0;i<3;i++){ const v=p.c[i]+p.b[0][i]*x+p.b[1][i]*y+p.b[2][i]*z; mn[i]=Math.min(mn[i],v); mx[i]=Math.max(mx[i],v); } } p.min=mn; p.max=mx; p.size=sub(mx,mn); }

  done(){
    const R0=this.meta.cat==='Buildings'||/Partition|closet/i.test(this.meta.name); for(const p of this.parts) p.raw=p.wood==='osb'||p.s==='branch'||(R0&&!(p.s==='siding'||p.s[0]==='1'||p.s==='5/4x6'||/Porch|Door|Window|Step|step|A-frame/.test(p.n)))||(this.meta.name==='Backyard greenhouse'&&false);
    const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
    for(const p of this.parts) for(let i=0;i<3;i++){ mn[i]=Math.min(mn[i],p.min[i]); mx[i]=Math.max(mx[i],p.max[i]); }
    this.min=mn; this.max=mx; this.dim=sub(mx,mn);
    this._fasten(); this._group(); return this;
  }
  _fasten(){
    const SL=[.75,1,1.25,1.625,2,2.5,3,3.5,4,6];
    for(let k=0;k<this.steps.length;k++){ const st=this.steps[k]; if(st.f==='none'||st.f==='glue') { if(st.f==='glue') this._joints(k,st,true); continue; } this._joints(k,st,false); }
    for(const st of this.steps) if((st.glue||st.f==='glue')&&!st.fast.length) for(const i of st.parts){ const p=this.parts[i]; if(!p.hd) st.fast.push({t:'clamp',p:p.c,d:mul(p.b[2],-1),l:0,a:i,b:-1}); }
    if(this.meta.set==='room') for(const st of this.steps) if(/screw|nail|brad/.test(st.f)&&!st.fast.length) for(const i of st.parts){ const p=this.parts[i]; if(p.hd||!p.ax||p.min[2]>.1) continue; const a=p.size[0]>=p.size[1]?0:1,L=p.size[a],n=Math.max(2,Math.round(L/16)); for(let j=0;j<n;j++){ const c=[...p.c]; c[a]=p.min[a]+1.2+(L-2.4)*j/(n-1); c[2]=p.max[2]; st.fast.push({t:st.f,p:c,d:[0,0,-1],l:st.f==='screw'?3:2,a:i,b:-1}); } }
    const tot={};
    for(const st of this.steps) for(const f of st.fast){ const n=fname(f); if(n) tot[n]=(tot[n]||0)+1; }
    this.fasteners=tot;
    function pick(max){ let r=SL[0]; for(const s of SL) if(s<=max+1e-6) r=s; return r; }
    this._pick=pick;
  }
  _joints(k,st,glueOnly){
    const SL=[.75,1,1.25,1.625,2,2.5,3,3.5,4,6]; const pick=m=>{let r=SL[0];for(const s of SL)if(s<=m+1e-6)r=s;return r};
    const news=st.parts.map(i=>this.parts[i]);
    for(const A of news){
      if(A.hd||A.nf) continue;
      if(A.mem&&!glueOnly){ // angled member: fasteners through its face near each end
        const t=A.T, inset=Math.min(1.75,A.L*.12), l=st.f==='bolt'?pick(t*2+.75):st.f==='brad'?1.25:pick(Math.min(t+1.5,t<1?1.625:3));
        for(const s of [-1,1]) for(const v of (A.W>2.6?[-1,1]:[0])){ const sg=A.fs||1; const pos=add(add(A.c,mul(A.b[0],s*(A.L/2-inset-(v*s>0?.4:0)))),add(mul(A.b[1],v*A.W*.24),mul(A.b[2],sg*t/2))); st.fast.push({t:st.f,p:pos,d:mul(A.b[2],-sg),l,a:A.i,b:-1}); }
        continue;
      }
      if(!A.ax||!A.box) continue;
      for(const B of this.parts){
        if(B.i===A.i||B.k>k||(B.k===k&&B.i>A.i)||B.hd||!B.ax||!B.box||B.nf) continue;
        for(let i=0;i<3;i++){
          if(/^Drawer face/.test(A.n)&&!/^Drawer front/.test(B.n)) break; const ft=/^Drawer face/.test(A.n)?'screw':(A.T<=.26||B.T<=.26)&&/screw|pocket|nail/.test(st.f)?'brad':st.f; let dir=0; if(Math.abs(A.max[i]-B.min[i])<.05) dir=1; else if(Math.abs(B.max[i]-A.min[i])<.05) dir=-1; if(!dir) continue;
          const u=(i+1)%3,v=(i+2)%3; const ov=[u,v].map(a=>[Math.max(A.min[a],B.min[a]),Math.min(A.max[a],B.max[a])]); const du=ov[0][1]-ov[0][0],dv=ov[1][1]-ov[1][0]; if(du<.4||dv<.4) continue;
          const plane=dir>0?A.max[i]:A.min[i];
          if(glueOnly){ st.fast.push({t:'clamp',p:pt(i,plane,u,(ov[0][0]+ov[0][1])/2,v,(ov[1][0]+ov[1][1])/2),j:pt(i,plane,u,(ov[0][0]+ov[0][1])/2,v,(ov[1][0]+ov[1][1])/2),d:AXV(i,dir),l:0,a:A.i,b:B.i}); break; }
          let E=A,F=B,sd=dir; if(B.size[i]<A.size[i]-.01){E=B;F=A;sd=-dir;} // screw enters E, travels toward F
          const lng=du>=dv?0:1, DL=[du,dv][lng],DS=[du,dv][1-lng];
          if(E.size[i]>3.6||ft==='pocket'){ // butt joint: pocket screw or toe fastener from the part whose end meets the joint
            const q=[A,B].find(p=>AI[p.o?.[0]]===i)||E; const other=q===A?B:A; const side=q===A?dir:-dir; const wi=AI[q.o[1]],ti=3-i-wi; const n=DL>6?3:2;
            const wov=wi===u?ov[0]:ov[1]; const back=(q.min[ti]+q.max[ti])/2>(this._mid?.[ti]??1e9)?-1:-1;
            for(let j=0;j<n;j++){ const c=[0,0,0]; c[i]=plane-side*1.6; const jp=[0,0,0]; jp[i]=plane; c[wi]=wov[0]+(wov[1]-wov[0])*((j+.5)/n); c[ti]=(ti===1?q.min[ti]:q.min[ti]); jp[wi]=c[wi]; jp[ti]=(q.min[ti]+q.max[ti])/2; const d=[0,0,0]; d[i]=side*Math.cos(rad(ft==='pocket'?15:35)); d[ti]=Math.sin(rad(ft==='pocket'?15:35)); st.fast.push({t:ft==='pocket'?'pocket':ft==='nail'?'toenail':ft==='brad'?'brad':'toe',p:c,d,l:ft==='pocket'?(q.T<1?1.25:2.5):(ft==='brad'?2:(q.T<1?1.625:2.5)),j:jp,a:A.i,b:B.i}); }
            break;
          }
          const thr=E.size[i],into=F.size[i]; let l=pick(Math.min(thr+Math.min(into-.15,thr<1?1.25:1.75),ft==='bolt'?9:4)); if(l<=thr) l=pick(thr+into-.05); if(ft==='brad') l=Math.min(l,thr<.6?1.25:2); if(ft==='nail') l=thr<.7?2:thr<1?2:3.25;
          const n=ft==='bolt'?(DL>4?2:1):DL<=2.6?1:DL<=9?2:Math.floor(DL/(ft==='brad'?8:DL>60?16:12))+1; const rows=DS>9?2:1; const L0=ov[lng],S0=ov[1-lng]; const ed=Math.min(1,DL*.22);
          for(let j=0;j<n;j++) for(let r=0;r<rows;r++){ const c=[0,0,0]; const a1=lng?v:u,a2=lng?u:v; c[a1]=n===1?(L0[0]+L0[1])/2:L0[0]+ed+(DL-2*ed)*j/(n-1); c[a2]=rows===1?(S0[0]+S0[1])/2+((n===2&&DS>2.4)?(j?-1:1)*DS*.2:0):S0[0]+DS*(r?.8:.2); const jp=[...c]; jp[i]=plane; c[i]=sd>0?E.min[i]:E.max[i]; st.fast.push({t:ft,p:c,d:AXV(i,sd),l,j:jp,a:A.i,b:B.i}); }
          break;
        }
      }
    }
    function pt(i,a,u,b,v,c){const r=[0,0,0];r[i]=a;r[u]=b;r[v]=c;return r} function AXV(i,s){const r=[0,0,0];r[i]=s;return r}
  }
  _group(){ // unique cuts
    const m=new Map();
    for(const p of this.parts){ if(p.hd) continue; if(p.made){ p.cid=''; continue; } const Q=p.cut,cT=Q?Q[2]:p.T,cS=Q?(Q[3]||null):p.sh; if(Q){ p.Lc=Q[0]; p.Wc=Q[1]; } const key=[p.s,p.n,p.tag||'',r16(p.Lc),r16(p.Wc||p.W),r16(cT),cS?JSON.stringify(cS):'',p.e.flat().map(v=>Math.round(Math.abs(Math.atan(v))*180/Math.PI)).join()].join('|'); let g=m.get(key); if(!g){ const an=v=>Math.round(Math.abs(Math.atan(v))*180/Math.PI*2)/2; g={key,n:p.n,s:p.s,L:p.Lc,W:p.Wc||p.W,T:cT,sh:cS,tag:p.tag,rip:p.rip,wood:p.wood,mi:[an(p.e[0][0]),an(p.e[1][0])],be:[an(p.e[0][1]),an(p.e[1][1])],par:p.e[0][0]*p.e[1][0]>0||p.e[0][1]*p.e[1][1]>0,parts:[]}; m.set(key,g); } g.parts.push(p.i); p.gk=key; }
    this.cuts=[...m.values()]; this.cuts.forEach((g,i)=>{g.id=String.fromCharCode(65+i%26)+(i>=26?Math.floor(i/26):''); for(const pi of g.parts) this.parts[pi].cid=g.id});
    const h=new Map(); for(const p of this.parts) if(p.hd&&!/^(saw slot|saw line|hollow|spoon hollow|finger groove|groove line|burned ring|depth ring|wing nut ears|clamp handle|curved blade tip|painted line|caster plate|wheel plate|knot|tap spout|burner|hub|cup hollow|edge groove|number mark|letter mark|domino dot|domino line|string tip|tuner tip|tub rim|key cover end|strum hollow|sound slot|wheel slot|painted (dot|number|letter|door)|saw cut|slot|tube hole|carved crater|glowing line|speaker cone|woofer ring|tweeter dome|joystick ball|opener lip|tube opening|outline thread|sail stripe|kite stripe|lift arm|pin cap|.*hook tip|(cup|tray|wheel) center)$/i.test(p.n)){ const k=p.n; h.set(k,(h.get(k)||0)+1); } const sz=n=>{ if(this.meta.cat==='Useful things'){ if(/sisal/i.test(n)) return ', 3/8" thick, about 100 feet'; if(/^half log/i.test(n)) return ', 60" long and 14" wide'; if(/^caster$/i.test(n)) return ', '+frac(this.parts.find(p=>p.n===n).W)+'" with a flat plate'; if(/^wheel$/i.test(n)) return ', '+frac(this.parts.find(p=>p.n===n).W)+'" across'; } if(!/^(Craft tools|Useful things|Cool things|Instruments)$/.test(this.meta.cat)||/^(led|bright led|tuner|string$|tuning pin|pickup|jack plate|disc pickup|fret|nut$|nail|thread|arcade button|joystick|woofer|tweeter|climbing hold|lift hinge|drawer slide|telescope|eyepiece|glass jar|jar lid|sun$|brass bell|eye bolt|tire bumper|game screen|magnet|mirror|snare|guitar string|caster|hinge|strap hinge|handle|wheel|hook|key hook|leash hook|necklace hook|slide bolt|bottle opener|stove knob|rod holder|lid support|tap|grow light|half log seat)/i.test(n)||/yours|toggle|clamp handle|knob|thumb|yarn|hook$|tip$|end nut/i.test(n)) return ''; const p=this.parts.find(p=>p.n===n); if(/wing nut/i.test(n)) return ', to fit the bolts'; if(/^(Cool things|Instruments)$/.test(this.meta.cat)){ const l=this.parts.filter(q=>q.n===n).map(q=>q.L),a=Math.min(...l),z=Math.max(...l); if(z-a>.3&&!/string|cord|rope|chain/i.test(n)) return `, ${frac(p.W)}" ${p.sh?.[0]==='cyl'?'across':'wide'}, from ${frac(a)}" to ${frac(z)}" long`; } if(/steel shot/i.test(n)) return ', about a cup'; if(/brass screw/i.test(n)) return ', #8 by 1"'; if(/warp/i.test(n)) return ''; const f=v=>frac(v)+'"'; if(/^(soil|sand$|sand in|white sand)/i.test(n)){ const v=this.parts.filter(p=>p.n===n).reduce((a,p)=>a+p.L*p.W*p.T,0)/1728; const c=Math.ceil(v); return `, about ${c} cubic ${c===1?'foot':'feet'}`; } return /string|cord|^rope|sisal|chain/i.test(n)?', about '+Math.ceil(this.parts.filter(p=>p.n===n).reduce((a,p)=>a+p.L,0)/12+2)+' feet in all':['cyl','round','ball'].includes(p.sh?.[0])?`, ${f(p.W)} across, ${f(p.sh[0]==='round'?p.T:p.L)} ${p.sh[0]==='round'?'thick':'long'}`:`, ${f(p.L)} × ${f(p.W)}`; }; this.extra=[...h].map(([n,q])=>({n:/^warp yarn/i.test(n)?'Ball of strong cotton yarn':/^led strip/i.test(n)&&this.meta.cat==='Cool things'?'LED strip, about '+Math.ceil(this.parts.filter(p=>p.n===n).reduce((a,p)=>a+p.L,0)/12+1)+' feet':/^led light$/i.test(n)&&this.meta.cat==='Cool things'?'LED string light or strip':/^nail$/i.test(n)?'Small brass nails':/^thread$/i.test(n)?'Spool of strong thread':/^guitar string/i.test(n)?'Set of guitar strings':/^snare/i.test(n)?'Snare wires or old guitar strings':/^fret$/i.test(n)?'Fret wire, 2 feet':n+sz(n),q:/string|cord|warp yarn|^rope|sisal|chain/i.test(n)&&/^(Craft|Useful|Cool)/.test(this.meta.cat)?1:/^game disc/i.test(n)?42:/half log|^led (strip|light)|^thread$|^guitar string|^snare|^fret$/i.test(n)&&this.meta.cat!=='Christmas'&&/^(Useful|Cool)/.test(this.meta.cat)?1:q}));
  }
  /* shopping list + board layouts */
  shop(){
    if(this._shop) return this._shop; const K=.125, boards=[],sheets=[],bf=[],dow=[];
    const by=new Map(); for(const g of this.cuts){ const k=g.s+'|'+(STOCK[g.s].bf||STOCK[g.s].sheet?g.wood:g.wood)+(STOCK[g.s].round?'|'+(g.sh?.[0]==='turn'?upDia(g.W):g.W):''); if(!by.has(k)) by.set(k,[]); by.get(k).push(g); }
    for(const [k,gs] of by){ const [s,wood,dia]=k.split('|'); const S=STOCK[s];
      if(S.bf){ let v=0; for(const g of gs) v+=g.parts.length*g.L*g.W*(g.T<=.8?1:Math.ceil(g.T/.25+1)*.25)/144; bf.push({s,wood,bf:Math.ceil(v*1.2*2)/2,label:S.label}); continue; }
      if(S.sheet){ const [SL,SW]=S.sheet; const it=[]; for(const g of gs) for(const pi of g.parts){ let l=g.L,w=g.W; if(l<w&&w<=SL&&l<=SW)[l,w]=[w,l]; if(w>SW&&l<=SW)[l,w]=[w,l]; it.push({id:g.id,n:g.n,l,w,bad:l>SL+.02||w>SW+.02}); }
        it.sort((a,b)=>b.w-a.w||b.l-a.l); const sh=[]; for(const q of it){ let ok=false; for(const b of sh){ let best=null; for(const r of b.rows) if(q.w<=r.h+.01&&r.x+q.l<=SL+.02&&(!best||r.h<best.h)) best=r; if(best){ b.it.push({...q,x:best.x,y:best.y}); best.x+=q.l+K; ok=true;break;} if(b.y+q.w<=SW+.02){ const r={y:b.y,h:q.w,x:q.l+K}; b.rows.push(r); b.it.push({...q,x:0,y:b.y}); b.y+=q.w+K; ok=true;break; } } if(!ok) sh.push({rows:[{y:0,h:q.w,x:q.l+K}],y:q.w+K,it:[{...q,x:0,y:0}]}); }
        sheets.push({s,wood,label:S.label,L:SL,W:SW,list:sh.map(b=>b.it),bad:it.some(q=>q.bad)}); continue; }
      const items=[]; for(const g of gs){ if(g.rip){ const nest=Math.max(1,Math.floor((S.w+K)/(g.W+K))); let n=g.parts.length; while(n>0){ const c=Math.min(nest,n); items.push({id:g.id,n:g.n,l:g.L,c,w:g.W}); n-=c; } } else for(let i=0;i<g.parts.length;i++) items.push({id:g.id,n:g.n,l:g.L,c:1}); }
      items.sort((a,b)=>b.l-a.l); const lens=S.round?(+dia>=1.2?[72]:[36,48]):LENS[s[0]]; let best=null;
      for(const cap of lens){ if(items[0].l>cap) continue; const bins=[]; for(const q of items){ let b=bins.find(b=>b.u+q.l<=cap+.01); if(!b){b={u:0,it:[]};bins.push(b)} b.it.push({...q,x:b.u}); b.u+=q.l+K; } let tot=0; for(const b of bins){ b.L=lens.find(l=>b.u-K<=l+.01)||cap; tot+=b.L; } if(!best||tot<best.tot-.1) best={tot,bins}; }
      const o={s,wood,dia:dia?+dia:0,W:S.round?+dia:S.w,bins:best?best.bins:[],bad:!best,tot:best?best.tot:0}; (S.round?dow:boards).push(o);
    }
    return this._shop={boards,sheets,bf,dow};
  }
  /* sanity checks used before publishing */
  check(){
    const e=[]; const sh=this.shop(); for(const b of sh.boards) if(b.bad) e.push('board too long '+b.s+' '+Math.max(...this.cuts.filter(c=>c.s===b.s).map(c=>c.L))); for(const b of sh.sheets) if(b.bad) e.push('sheet too big '+b.s+' '+this.cuts.filter(c=>c.s===b.s).map(c=>c.n+' '+c.L+'x'+c.W).join('; '));
    for(const b of sh.dow) if(b.bad) e.push('dowel long');
    const P=this.parts; for(let i=0;i<P.length;i++){ const a=P[i]; if([...a.min,...a.max,a.L].some(v=>!isFinite(v))||a.L<=0) e.push('NaN '+a.n); if(!a.ax) continue;
      for(let j=i+1;j<P.length;j++){ const b=P[j]; if(!b.ax||a.lap||b.lap||(a.sh?.[0]==='gear'&&b.sh?.[0]==='gear')||/yours/.test(a.n+b.n)||(a.hd&&b.hd)||[a,b].some(q=>/soil|sand|leaf|store|concrete|glow|green|felt|snow|rope|color|gold/.test(q.hd))||a.e.flat().some(v=>v)||b.e.flat().some(v=>v)) continue; const o=[0,1,2].map(q=>Math.min(a.max[q],b.max[q])-Math.max(a.min[q],b.min[q])); if(o.every(v=>v>.13)&&a.box&&b.box) e.push(`overlap ${a.n}#${i} / ${b.n}#${j} ${o.map(v=>v.toFixed(2))}`); }
      const touch=P.some(b=>b!==a&&[0,1,2].every(q=>Math.min(a.max[q],b.max[q])-Math.max(a.min[q],b.min[q])>-.07)); if(!touch&&P.length>1&&!(this.meta.set==='room'&&a.min[2]<.05)&&a.min[1]>this.min[1]+.1&&!a.hd) e.push(`floating ${a.n}#${i} at ${a.min.map(v=>v.toFixed(2))}`); }
    // each part of a step must touch something placed already or the floor
    for(const st of this.steps) if(st.f!=='none'&&st.parts.length&&!st.fast.length) e.push('no fasteners in "'+st.title+'"');
    if(this.min[1]<-60) e.push('below ground'); return e;
  }
}
export const r16=v=>Math.round(v*16)/16;
export const fname=f=>({screw:`${frac(f.l)}" screws`,toe:`${frac(f.l)}" screws`,pocket:`${frac(f.l)}" pocket screws`,nail:f.l>3?'3-1/4" framing nails':'2" finish or siding nails',toenail:'3" nails for toenailing',brad:`${frac(f.l)}" brad nails`,bolt:`3/8" × ${frac(f.l)}" carriage bolts with washers and nuts`,dowel:'3/8" dowel pins',clamp:null})[f.t];
export function frac(v,den=16){ v=Math.round(v*den)/den; const w=Math.floor(v+1e-9); let n=Math.round((v-w)*den),d=den; if(!n) return ''+w; while(n%2===0){n/=2;d/=2} return (w?w+'-':'')+n+'/'+d; }
export function fmt(v,u='in'){ if(u==='mm') return Math.round(v*25.4)+' mm'; const s=v<0?'-':''; v=Math.abs(v); return s+frac(v)+'"'; }
export function big(v,u='in'){ if(u==='mm') return v*25.4>=1000?(v*.0254).toFixed(2)+' m':Math.round(v*25.4)+' mm'; if(v<48) return frac(v,4)+'"'; let ft=Math.floor(v/12+1e-6),i=Math.round(v-ft*12); if(i===12){ft++;i=0} return ft+"'"+(i?' '+i+'"':''); }
export const stockName=(s,W,wood)=>{ const S=STOCK[s]; if(S.round) return frac(W)+(s==='branch'?'" thick branch or log':'" dowel'); return S.label||s; };

/* the next dowel size a shop sells */
export const upDia=w=>[.25,.3125,.375,.5,.625,.75,.875,1,1.125,1.25,1.375,1.5,1.75,2,2.5,3].find(d=>d>=w-.01)||w;

export const outlineLen=(sh,L,W)=>{ const P=SHAPES[sh[0]](L,W,...sh.slice(1)).p; return P.reduce((a,p,i)=>{ const n=P[(i+1)%P.length]; return a+Math.hypot(n[0]-p[0],n[1]-p[1]); },0); };
