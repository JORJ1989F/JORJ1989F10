// Tuning math. Everything is in inches, seconds and pounds unless a name says otherwise.
const SEMI={C:0,D:2,E:4,F:5,G:7,A:9,B:11}, NAMES=['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B'];
export const midi=n=>{ const m=n.match(/^([A-G])([#b]?)(-?\d)$/); if(!m) throw Error('note '+n); return SEMI[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)+12*(+m[3]+1); };
export const name=k=>NAMES[((k%12)+12)%12]+(Math.floor(k/12)-1);
export const hz=n=>440*2**(((typeof n==='number'?n:midi(n))-69)/12);
export const run=(from,steps)=>{ let k=midi(from); const o=[name(k)]; for(const s of steps){ k+=s; o.push(name(k)); } return o; };
export const MAJ=[2,2,1,2,2,2,1], PEN=[2,2,3,2,3], CHR=n=>Array(n).fill(1);
export const SOUND=13552;                                     // speed of sound at 70 F, in/s (344.2 m/s)
export const fret=(S,n)=>S*(1-2**(-n/12));                    // distance from the nut
/* speed of sound along the material, in/s: sqrt(E/density) */
export const MAT={steel:198700,aluminum:198900,copper:138200,brass:146200,maple:161400,cherry:157500,spring:201000};
export const bar=(f,h,c)=>Math.sqrt(1.0279*h*c/f);            // free bar, constant thickness h
export const tube=(f,od,id,c)=>Math.sqrt(3.5608*Math.hypot(od,id)/4*c/f); // free tube, first mode
export const tine=(f,h,c)=>Math.sqrt(.16154*h*c/f);           // tongue clamped at one end
export const NODE=.2242;                                      // where a free bar stands still
export const stopped=(f,d)=>SOUND/(4*f)-.3*d;                 // tube closed at one end, inside diameter d
export const open=(f,d)=>SOUND/(2*f)-.6*d;                    // tube open at both ends
export const tension=(f,L,d,rho=7850)=>{ const A=Math.PI*(d*.0254)**2/4; return rho*A*(2*L*.0254*f)**2/4.4482; }; // pounds
/* ring of n staves: outside width of each stave, and the angle to tilt the saw */
export const stave=(D,n)=>({w:D*Math.tan(Math.PI/n),a:180/n});
/* finger holes, after Benade: works from the foot of the tube up. emb = diameter of the mouth hole. All positions from the center of the mouth hole */
export function holes({D,t,emb,notes,dia,mouth}){ const f=notes.map(n=>hz(n)),hf=f.map(x=>SOUND/(2*x)); const Ce=mouth??(D/emb)**2*10.84*t*emb/(D+2*t)*1, N=dia.length; const cc=d=>.25*t*(d/D)**2; const closed=i=>dia.slice(i).reduce((a,d)=>a+cc(d),0);
  const end=hf[0]-Ce-.3067*D-closed(0); const X=[]; let below=end;
  for(let i=0;i<N;i++){ const d=dia[i],te=t+.75*d,k=(D/d)**2; let x=below-1; for(let it=0;it<60;it++){ const gapE=i===0?below+.3067*D-x:(X[i-1]-x); const co=i===0?te/(1/k+te/Math.max(.05,gapE)):gapE/2*(Math.sqrt(1+2*te/(gapE/2)*k)-1); x=hf[i+1]-Ce-co-closed(i+1); } X.push(x); below=x; } return{end,X,Ce}; }
