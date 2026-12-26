// Three speed-ups worked into any copy of three.js, minified or not. Safe to run twice.
//  warm   the first time a scene is drawn, every shader needed for what the camera sees is started at once, so the graphics driver builds them side by side instead of one after another
//  quiet  shader logs are not read back (each read makes the page wait for the graphics card)
//  power  asks a laptop for its faster graphics chip
export function patchThree(s){const did=[];if(/\/\*sp:warm\*\/|\.__sp=1/.test(s)){s=patchOnce(s,did);return{s,did}}
 const at=s.indexOf('WebGLRenderer.render: camera is not');
 if(at>0){const rx=/this\.render\s*=\s*function\s*\(\s*([\w$]+)\s*,\s*([\w$]+)\s*(?:,[^)]*)?\)\s*\{/g;let m,last=null;const from=Math.max(0,at-3000);rx.lastIndex=from;while((m=rx.exec(s))&&m.index<at)last=m;
  if(last&&/this\.compileAsync\s*=\s*(?:async )?function/.test(s)){const[a,b]=[last[1],last[2]],p=last.index+last[0].length;
   const code=`/*sp:warm*/if(${a}.isScene&&!${a}.__sp&&${a}.children.length>1){${a}.__sp=1;try{${a}.updateMatrixWorld();${b}.parent||${b}.updateMatrixWorld();const p=${b}.projectionMatrix.elements,v=${b}.matrixWorldInverse.elements,m=[],P=[];for(let c=0;c<4;c++)for(let r=0;r<4;r++)m[c*4+r]=p[r]*v[c*4]+p[r+4]*v[c*4+1]+p[r+8]*v[c*4+2]+p[r+12]*v[c*4+3];for(let i=0;i<6;i++){const k=i>>1,s=i&1?-1:1,a=m[3]+s*m[k],b=m[7]+s*m[k+4],c=m[11]+s*m[k+8],d=m[15]+s*m[k+12],l=Math.sqrt(a*a+b*b+c*c)||1;P.push([a/l,b/l,c/l,d/l])}const see=o=>{if(!o.layers.test(${b}.layers))return!1;if(!o.frustumCulled||o.isSprite)return!0;const g=o.geometry;if(!g)return!1;let s=o.boundingSphere;if(s===void 0){g.boundingSphere||g.computeBoundingSphere();s=g.boundingSphere}else if(s===null){o.computeBoundingSphere();s=o.boundingSphere}const e=o.matrixWorld.elements,q=s.center,x=e[0]*q.x+e[4]*q.y+e[8]*q.z+e[12],y=e[1]*q.x+e[5]*q.y+e[9]*q.z+e[13],z=e[2]*q.x+e[6]*q.y+e[10]*q.z+e[14],R=s.radius*Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));for(const n of P)if(n[0]*x+n[1]*y+n[2]*z+n[3]<-R)return!1;return!0};${a}.traverse=f=>${a}.traverseVisible(o=>{o.material&&see(o)&&f(o)});this.compile(${a},${b})}catch(_){}delete ${a}.traverse}`;
   s=s.slice(0,p)+code+s.slice(p);did.push('warm')}}

 s=s.replace(/!1\s*===\s*([\w$]+)\.getShaderParameter\(\s*([\w$]+)\s*,\s*35713\s*\)\s*&&\s*console\.error/g,(m)=>{did.push('quiet');return '!1&&console.error'});
 s=s.replace(/checkShaderErrors(\s*):(\s*)(!0|true)/g,(m,x,y)=>{did.push('quiet');return `checkShaderErrors${x}:${y}${m.endsWith('true')?'false':'!1'}`});
 s=s.replace(/(powerPreference\s*:\s*[\w$]+\s*=\s*)(["'`])default\2/g,(m,x,q)=>{did.push('power');return x+q+'high-performance'+q});
 s=patchOnce(s,did);
 return{s,did}}
//  once   a game that builds its shaders ahead of time used to build them for the screen, although it draws into a picture first, so every one was built twice.
//         On pages that say so (window.__spTarget) they are built for the picture straight away
export function patchOnce(s,did){if(s.includes('sp:once')||s.includes('.__spTarget'))return s;const at=s.indexOf('WebGLRenderer.render: camera is not');if(at<0)return s;
 return s.replace(/(this\.compile\s*=\s*function\s*\(\s*([\w$]+)\s*,\s*([\w$]+)\s*,\s*([\w$]+)\s*=\s*null\s*\)\s*\{)/,(m,h,a,b,c)=>{did.push('once');return h+`/*sp:once*/if(globalThis.__spTarget&&this.getRenderTarget()===null){const g=this.getRenderTarget;this.getRenderTarget=()=>({isXRRenderTarget:!1,isWebGLRenderTarget:!0,textures:[],texture:{}});try{return this.compile(${a},${b},${c})}finally{this.getRenderTarget=g}}`})}
//  decode pictures become graphics-card textures without stopping the page: the browser unpacks them on other processor cores first
const HELP=`
/*sp:tex2*/var __spN=0,__spOk=typeof createImageBitmap==="function"&&typeof navigator!=="undefined"&&/Chrome\\//.test(navigator.userAgent);
/* the game keeps its ordinary picture. Only the hand-over to the graphics card uses the copy that is already unpacked, and only when it was unpacked for the very settings in use */
(function(){if(!__spOk||typeof WebGL2RenderingContext==="undefined"||WebGL2RenderingContext.prototype.__sp)return;for(const C of [WebGL2RenderingContext,globalThis.WebGLRenderingContext])if(C){const P=C.prototype;P.__sp=1;for(const k of ["texImage2D","texSubImage2D"]){const f=P[k];P[k]=function(){const n=arguments.length,i=arguments[n-1],b=i&&i.__spB;if(b){i.__spB=null;if(this.getParameter(37440)===b.f&&this.getParameter(37441)===b.p){const a=Array.prototype.slice.call(arguments);a[n-1]=b.b;const r=f.apply(this,a);b.b.close();return r}}return f.apply(this,arguments)}}}})();
function __spTex(i,t,m,d){const p=()=>{t.image=i;t.needsUpdate=true;d()},u=i&&(i.currentSrc||i.src);if(!__spOk||!m||!(i.naturalWidth*i.naturalHeight>=2e5)||!/^https?:/.test(u)||/\\.svg/i.test(u))return p();const k="sp"+ ++__spN;m.itemStart(k);fetch(u,{cache:"force-cache",credentials:"same-origin"}).then(r=>r.ok?r.blob():Promise.reject()).then(b=>b.slice(0,8192).text().then(h=>/ICC_PROFILE|ICCP|iCCP/.test(h)&&!/sRGB/.test(h)?Promise.reject():b)).then(b=>{const f=!!t.flipY,q=!!t.premultiplyAlpha;return createImageBitmap(b,{imageOrientation:f?"flipY":"none",premultiplyAlpha:q?"premultiply":"none",colorSpaceConversion:"none"}).then(b=>{i.__spB={b,f,p:q}})}).then(p,p).finally(()=>m.itemEnd(k))}
`;
export function patchTex(s){const o=s.indexOf('\n/*sp:tex*/');if(o>0){const e=s.indexOf('finally(()=>m.itemEnd(k))}\n',o);if(e>0)return{s:s.slice(0,o)+HELP+s.slice(e+27),did:['decode']}}
 if(s.includes('__spTex')||/^\s*<!doctype/i.test(s)||/<\/script>\s*<\/body>/i.test(s.slice(-400)))return{s,did:[]};let n=0;
 // new X(this.manager) ... .load(url, function(img){ T.image=img, T.needsUpdate=!0, cb!==void 0 && cb(T) }, ...)
 const rx=/(new [\w$]+\(\s*this\.manager\s*\)(?:(?!new )[\s\S]){0,330}?\.load\(\s*[\w$]+\s*,\s*)(\(?function\s*\(\s*([\w$]+)\s*\)\s*\{\s*([\w$]+)\.image\s*=\s*\3\s*[,;]\s*\4\.needsUpdate\s*=\s*(?:!0|true)\s*[,;]?\s*((?:[\w$]+\s*!==\s*(?:void 0|undefined)\s*&&\s*|void 0\s*!==\s*[\w$]+\s*&&\s*|if\s*\(\s*[\w$]+\s*!==\s*undefined\s*\)\s*\{\s*|[\w$]+\s*&&\s*)([\w$]+)\s*\(\s*\4\s*\))\s*;?\s*\}?\s*\}\)?)/g;
 s=s.replace(rx,(m,a,fn,img,T,cbx,cb)=>{n++;return `${a}((m,t,d)=>i=>__spTex(i,t,m,d))(this.manager,${T},()=>{${cb}&&${cb}(${T})})`});
 if(n)s+=HELP;return{s,did:n?['decode']:[]}}
