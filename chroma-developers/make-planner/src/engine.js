// One 3D office for the whole site.
// Geometry is built once per room size. Everything that moves (days, services, finishes, evening, layers)
// is a handful of numbers sent to the graphics card, so scrolling never rebuilds or re-uploads the scene.
import {WebGLRenderer,Scene,PerspectiveCamera,HemisphereLight,DirectionalLight,Color,Vector3,Vector4,BufferGeometry,BufferAttribute,
 MeshStandardMaterial,MeshBasicMaterial,MeshDepthMaterial,Mesh,BoxGeometry,CylinderGeometry,OctahedronGeometry,PlaneGeometry,SphereGeometry,CanvasTexture,
 PMREMGenerator,ShaderChunk,SRGBColorSpace,NeutralToneMapping,BasicShadowMap,RGBADepthPacking,FrontSide,DoubleSide,Group} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {ALL} from './data.js';
import {layout} from './layout.js';

export const IDX=Object.fromEntries(ALL.map((j,i)=>[j.id,i+1]));
const WALL=37,KIT=38,N=40;
const GROUP_OF={};ALL.forEach((j,i)=>GROUP_OF[i+1]=j.g);
const LIFT={design:-1.1,shell:0,finishes:1.5,joinery:3.1,partitions:5.2,mep:7.3,handover:0};
// soft: the browser has no working graphics card and paints 3D on the processor
const soft=(()=>{if(window.__fullQuality)return false;try{const g=document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:true});if(!g)return true;g.getExtension('WEBGL_lose_context')?.loseContext();return false}catch{return true}})();
const coarse=soft||matchMedia('(pointer:coarse), (max-width:900px)').matches;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const col=h=>{const c=new Color(h);return [c.r,c.g,c.b]};

// a light four tap shadow filter, far cheaper than the built in soft filters
{const k='shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );',c=ShaderChunk.shadowmap_pars_fragment;
 if(c.includes(k))ShaderChunk.shadowmap_pars_fragment=c.replace(k,'vec2 o=.8/shadowMapSize;shadow=.25*(texture2DCompare(shadowMap,shadowCoord.xy+vec2(o.x,o.y*.4),shadowCoord.z)+texture2DCompare(shadowMap,shadowCoord.xy+vec2(-o.x*.4,o.y),shadowCoord.z)+texture2DCompare(shadowMap,shadowCoord.xy+vec2(-o.x,-o.y*.4),shadowCoord.z)+texture2DCompare(shadowMap,shadowCoord.xy+vec2(o.x*.4,-o.y),shadowCoord.z));')}
// ---------------------------------------------------------------- geometry
const TPL=new Map();
const tpl=(k,make)=>{let t=TPL.get(k);if(!t){let g=make();if(!g.index)g=mergeVertices(g);t={p:g.attributes.position.array,n:g.attributes.normal.array,i:g.index.array};TPL.set(k,t)}return t};
const BOX=()=>tpl('box',()=>new BoxGeometry(1,1,1));
const CYL=s=>tpl('cyl'+s,()=>new CylinderGeometry(1,1,1,s));
const CONE=s=>tpl('cone'+s,()=>new CylinderGeometry(1,.72,1,s));
const LEAF=()=>tpl('leaf',()=>{const g=new OctahedronGeometry(1,0);g.translate(0,1,0);return g});
const PLANE=()=>tpl('plane',()=>new PlaneGeometry(1,1));
const ROUND=(w,h,d,r)=>tpl(`r${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)}`,()=>new RoundedBoxGeometry(w,h,d,1,r));

class Buf{
 constructor(n){this.n=0;this.k=0;this.cap=n;this.pos=new Float32Array(n*3);this.nor=new Float32Array(n*3);this.col=new Float32Array(n*3);this.a=new Float32Array(n*4);this.b=new Float32Array(n*4);this.s=new Float32Array(n*3);this.idx=new Uint32Array(n*3);this.cent=new Map();this.pc=[0,0,0,0];this.pb=[0,0,0,0]}
 // piece: job number, order inside the job 0..1, motion (0 rise, 1 drop in, 2 lay flat, 3 hang from above), pivot, job that covers it
 piece(job,seq,mode,x,y,z,hide=0){this.pc=[job,clamp(seq),mode,0];this.pb=[x,y,z,hide];const c=this.cent.get(job)||[0,0,0,0];c[0]+=x;c[1]+=y;c[2]+=z;c[3]++;this.cent.set(job,c);return this}
 grow(){const n=this.cap*2;for(const k of ['pos','nor','col','a','b','s','idx']){const o=this[k],w=new o.constructor(o.length*2);w.set(o);this[k]=w}this.cap=n}
 add(t,st,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){
  const nv=t.p.length/3;while(this.n+nv>this.cap||this.k+t.i.length>this.idx.length)this.grow();
  const cy=Math.cos(ry),s1=Math.sin(ry),cx=Math.cos(rx),s2=Math.sin(rx),cz=Math.cos(rz),s3=Math.sin(rz),o=this.n,P=t.p,Q=t.n;
  const ix=1/(sx||1),iy=1/(sy||1),iz=1/(sz||1);
  for(let i=0;i<nv;i++){
   let a=P[i*3]*sx,b=P[i*3+1]*sy,c=P[i*3+2]*sz,d=Q[i*3]*ix,e=Q[i*3+1]*iy,f=Q[i*3+2]*iz,u;
   if(rz){u=a*cz-b*s3;b=a*s3+b*cz;a=u;u=d*cz-e*s3;e=d*s3+e*cz;d=u}
   if(rx){u=b*cx-c*s2;c=b*s2+c*cx;b=u;u=e*cx-f*s2;f=e*s2+f*cx;e=u}
   if(ry){u=a*cy+c*s1;c=-a*s1+c*cy;a=u;u=d*cy+f*s1;f=-d*s1+f*cy;d=u}
   const l=1/Math.hypot(d,e,f),j=(o+i)*3,q=(o+i)*4;
   this.pos[j]=a+x;this.pos[j+1]=b+y;this.pos[j+2]=c+z;this.nor[j]=d*l;this.nor[j+1]=e*l;this.nor[j+2]=f*l;
   this.col[j]=st.c[0];this.col[j+1]=st.c[1];this.col[j+2]=st.c[2];this.s[j]=st.r;this.s[j+1]=st.m;this.s[j+2]=st.e;
   this.a[q]=this.pc[0];this.a[q+1]=this.pc[1];this.a[q+2]=this.pc[2];this.a[q+3]=st.t;
   this.b[q]=this.pb[0];this.b[q+1]=this.pb[1];this.b[q+2]=this.pb[2];this.b[q+3]=this.pb[3]}
  for(let i=0;i<t.i.length;i++)this.idx[this.k++]=t.i[i]+o;this.n+=nv;return this}
 box(st,x,y,z,w,h,d,ry=0,rx=0,rz=0){return this.add(BOX(),st,x,y,z,w,h,d,ry,rx,rz)}
 rbox(st,x,y,z,w,h,d,r=.03,ry=0,rx=0){return this.add(ROUND(w,h,d,r),st,x,y,z,1,1,1,ry,rx)}
 cyl(st,x,y,z,r,h,seg=12,rx=0,rz=0){return this.add(CYL(seg),st,x,y,z,r,h,r,0,rx,rz)}
 geo(){const g=new BufferGeometry(),n=this.n,A=(a,k)=>new BufferAttribute(a.slice(0,n*k),k);
  g.setAttribute('position',A(this.pos,3));g.setAttribute('normal',A(this.nor,3));g.setAttribute('color',A(this.col,3));
  g.setAttribute('aA',A(this.a,4));g.setAttribute('aB',A(this.b,4));g.setAttribute('aC',A(this.s,3));g.setIndex(new BufferAttribute(this.idx.slice(0,this.k),1));return g}
}
// style: colour, roughness, metal, glow, tint (1 wall paint, 2 joinery, 3 timber floor, 4 slab, 5 window, 6 ceiling, 7 chalk, 8 timber)
const st=(c,r=.8,m=0,e=0,t=0)=>({c:col(c),r,m,e,t});
const K={wall:st('#eee9e0',.9,0,0,1),join:st('#761a2c',.45,0,0,2),slab:st('#a5a19b',.92,0,0,4),edge:st('#8f8b86',.9),cap:st('#2a2022',.7),
 black:st('#1d1b1c',.45,.1),steel:st('#b9bdc0',.3,.85),duct:st('#c9cdd0',.38,.7),white:st('#f3f1ec',.5),stone:st('#efece6',.28),
 wood:st('#b98f62',.55,0,0,8),walnut:st('#6e4128',.5,0,0,8),oak:st('#b8946b',.5,0,0,3),leather:st('#7a3a22',.5),chair:st('#3b3738',.85),fabric:st('#8c8580',.95),
 leaf:st('#3f7a45',.7),leaf2:st('#2c5f38',.7),pot:st('#e6e1d8',.8),soil:st('#3a2b22',1),glow:st('#ffe2b0',.6,0,1),screen:st('#16202e',.25,0,.35),ui:st('#7fb2e6',.4,0,.6),ui2:st('#f0d9a8',.4,0,.6),
 red:st('#8e1f2a',.5,.2),blue:st('#2e6c9c',.5,.2),orange:st('#e08a2e',.55),cyan:st('#2b8f93',.55),green:st('#4e8f5a',.6),board:st('#c9c2b6',.9),film:st('#4b87b4',.35),
 chalk:st('#ffd9a0',.9,0,.9,7),hazard:st('#ffb255',.7),carpetA:st('#6f6c6b',1),carpetB:st('#82807e',1),tile:st('#ddd8ce',.22),tile2:st('#d3cec3',.24),
 rug:st('#b9aea2',1),rug2:st('#8d3040',1),win:st('#cfe2ec',.15,0,.55,5),frame:st('#2b2829',.5,.4),ceil:st('#f2efe9',.95,0,0,6),paper:st('#f8f6f1',.9),book:st('#31485a',.8)};

let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

function chair(b,x,z,face,body=K.chair){const c=Math.cos(face),s=Math.sin(face),P=(dx,dz)=>[x+dx*c+dz*s,z-dx*s+dz*c];
 b.rbox(body,x,.47,z,.48,.08,.47,.035,face);const q=P(0,.235);b.rbox(body,q[0],.79,q[1],.44,.5,.06,.028,face,.12);
 for(const k of [-.27,.27]){const a=P(k,.02);b.rbox(K.black,a[0],.66,a[1],.05,.035,.28,.014,face);b.box(K.black,a[0],.56,a[1],.025,.18,.04,face)}
 b.cyl(K.steel,x,.27,z,.028,.34,8);for(let i=0;i<5;i++){const a=i*1.2566+face;b.box(K.black,x+Math.cos(a)*.14,.075,z+Math.sin(a)*.14,.28,.03,.04,-a);b.cyl(K.black,x+Math.cos(a)*.27,.045,z+Math.sin(a)*.27,.028,.03,8,Math.PI/2)}}
function plant(b,x,z,s=1,tall=1){b.add(CONE(18),K.pot,x,.2*s,z,.2*s,.4*s,.2*s);b.cyl(K.soil,x,.395*s,z,.18*s,.02,14);
 for(let i=0;i<26;i++){const a=i*2.4,t=.22+(i%7)*.13,l=(.2+((i*5)%7)*.022)*s;b.add(LEAF(),i%3?K.leaf:K.leaf2,x+Math.cos(a)*.03,(.4+(i%5)*.11*tall)*s,z+Math.sin(a)*.03,.055*s,l*tall,.014*s,-a+Math.PI/2,t)}}
function lamp(b,x,z,len,ry,top){b.box(K.black,x,2.18,z,len,.06,.08,ry);b.box(K.glow,x,2.146,z,len-.05,.012,.055,ry);
 for(const k of [-.4,.4])b.cyl(K.black,x+k*len*Math.cos(ry),(2.2+top)/2,z-k*len*Math.sin(ry),.006,top-2.2,4)}

function buildOffice(P){
 const {W,D,H,L,R,B,F,mw,md,mx,mz,pantry,lw,ld,ex,rw,rx,rz,desks,seats}=P,J=IDX,b=new Buf(70000);seed=11;
 const sx=x=>(x-L)/W;
 // slab and shell
 b.piece(0,0,0,0,0,0);b.box(K.slab,0,-.1,0,W+.3,.2,D+.3);
 b.box(K.join,0,-.23,0,W+.31,.06,D+.31);
 b.piece(WALL,0,0,0,0,B);b.box(K.wall,.0,H/2,B-.075,W+.3,H,.15);b.box(K.cap,0,H+.02,B-.075,W+.3,.04,.15);
 b.piece(WALL,0,0,L,0,0);b.box(K.wall,L-.075,.2,0,.15,.4,D);b.box(K.wall,L-.075,H-.15,0,.15,.3,D);b.box(K.cap,L-.075,H+.02,0,.15,.04,D);
 const wn=Math.max(3,Math.round(D/1.5)),wh=H-.7;
 for(let i=0;i<=wn;i++)b.box(K.frame,L-.06,.4+wh/2,B+D*i/wn,.09,wh,.055);
 b.box(K.frame,L-.06,.42,0,.1,.05,D);b.box(K.frame,L-.06,.4+wh*.72,0,.07,.04,D);b.box(K.win,L-.1,.4+wh/2,0,.02,wh,D);
 // setting out: the plan drawn on the slab
 const ln=(x0,z0,x1,z1,q)=>{const len=Math.hypot(x1-x0,z1-z0),h=Math.abs(x1-x0)>Math.abs(z1-z0);b.piece(J.layout,q,2,x0,0,z0,J.floor);b.box(K.chalk,(x0+x1)/2,.006,(z0+z1)/2,h?len:.035,.008,h?.035:len)};
 const rect=(x0,z0,x1,z1,q)=>{ln(x0,z0,x1,z0,q);ln(x1,z0,x1,z1,q+.04);ln(x1,z1,x0,z1,q+.08);ln(x0,z1,x0,z0,q+.12)};
 rect(L+.12,B+.12,R-.12,F-.12,0);ln(mx,B+.12,mx,mz,.2);ln(mx,mz,R-.12,mz,.25);rect(pantry.x0,B+.16,pantry.x1,B+.64,.35);rect(rx-rw/2,rz-.35,rx+rw/2,rz+.35,.5);
 rect(R-lw-.1,F-ld-.05,R-.25,F-.25,.6);desks.forEach((d,i)=>rect(d.x-.68,d.z-.68,d.x+.68,d.z+.68,.3+.5*i/desks.length));
 // shell preparation
 for(let i=0;i<4;i++){const px=L+.5+i*.9;b.piece(J.protect,i/4,1,px,0,F-.15,J.floor);b.cyl(K.hazard,px,.33,F+.0,.02,.66,8);b.box(K.hazard,px+.45,.56,F,.9,.07,.014);b.box(K.hazard,px+.45,.36,F,.9,.07,.014)}
 b.piece(J.protect,.6,2,mx-.6,0,F,J.floor);b.box(K.film,(mx+R)/2-.3,.012,F-1,mw*.9,.006,1.7);
 b.piece(J.water,.2,2,pantry.x0,0,B,J.floor);b.box(K.film,(pantry.x0+pantry.x1)/2,.014,B+.7,P.pw,.012,1.35);b.box(K.film,(pantry.x0+pantry.x1)/2,.1,B+.012,P.pw,.2,.014);
 {let n=0;const nx=Math.floor((mx-L-.3)/.6),nz=Math.floor((D-.5)/.6);for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const x=L+.45+i*.6,z=B+.4+k*.6;if(n++%5===0)b.piece(J.raised,i/nx,0,x,0,z,J.floor);b.box(K.steel,x,.016,z,.1,.032,.1)}}
 // services under the floor
 {const zs=[];for(let z=B+1;z<F-.4;z+=1.15)zs.push(z);zs.forEach((z,i)=>{b.piece(J.power,i/zs.length*.6,2,L+.3,0,z,J.floor);b.box(K.orange,0,.022,z,W-.6,.02,.03);b.box(K.orange,0,.022,z+.07,W-.6,.02,.03)})}
 for(let x=L+.9,i=0;x<R-.4;x+=1.5,i++){b.piece(J.power,.5+.05*i,0,x,0,B,J.paint);b.box(K.orange,x,1.3,B+.014,.025,2.5,.02);b.piece(J.power,.5+.05*i,1,x,.35,B);b.box(K.white,x,.36,B+.012,.15,.09,.02);b.box(K.black,x,.36,B+.023,.1,.045,.004)}
 for(let x=L+1.2,i=0;x<mx;x+=1.5,i++){b.piece(J.data,i*.12,2,x,0,F-.6,J.floor);b.box(K.cyan,x,.03,-.1,.03,.014,D-1)}
 b.piece(J.data,.7,1,mx-.2,1.8,B+.2);b.box(K.black,pantry.x0-.35,2.25,B+.17,.55,.5,.32);for(let i=0;i<4;i++)b.box(K.ui,pantry.x0-.35,2.08+i*.11,B+.333,.42,.014,.006);
 for(const x of [L+W*.25,mx+mw/2]){b.piece(J.data,.9,3,x,H-.3,0);b.cyl(K.white,x,2.62,.2,.11,.035,20)}
 [[0,K.blue],[.1,K.red]].forEach(([o,m],i)=>{b.piece(J.plumb,i*.4,0,pantry.x1-.35-o,0,B);b.box(m,pantry.x1-.35-o,.5,B+.03,.035,1,.035);b.piece(J.plumb,.3+i*.3,2,mx,0,B,J.paint);b.box(m,(pantry.x0+pantry.x1)/2,.32+o,B+.03,P.pw,.035,.035)});
 // partitions
 {const n=Math.max(4,Math.round(md/.6));for(let i=0;i<=n;i++){const z=B+.03+(md-.06)*i/n;b.piece(J.gypsum,i/n*.35,0,mx,0,z,0);b.box(K.steel,mx,H*.48,z,.05,H*.95,.04)}
  for(let i=0;i<Math.ceil(n/2);i++){const q=Math.ceil(n/2),z=B+md*(i+.5)/q;b.piece(J.gypsum,.45+.5*i/q,0,mx,0,z);b.box(K.wall,mx,H*.49,z,.12,H*.98,md/q)}}
 {const n=Math.max(6,Math.round(W/1.2));for(let i=0;i<n;i++){const w=W/n,x=L+w*(i+.5);b.piece(J.ceiling,i/n*.7,3,x,H,B);b.box(K.ceil,x,H-.15,B+.22,w,.3,.44);b.box(K.glow,x,H-.305,B+.4,w,.014,.05)}
  const k=Math.max(4,Math.round(D/1.2));for(let i=0;i<k;i++){const d=D/k,z=B+d*(i+.5);if(z<B+.45)continue;b.piece(J.ceiling,.3+.7*i/k,3,L,H,z);b.box(K.ceil,L+.2,H-.15,z,.4,.3,d);b.box(K.glow,L+.37,H-.305,z,.05,.014,d)}}
 const door=.95,gx0=mx+door+.06,gn=Math.max(2,Math.round((R-gx0)/.9)),gw=(R-gx0)/gn;
 for(let i=0;i<=gn;i++){b.piece(J.glass,i/gn*.6,0,gx0,0,mz);b.box(K.black,Math.min(gx0+gw*i,R-.02),1.22,mz,.045,2.44,.06)}
 for(const [y,q] of [[.03,0],[.82,.3],[1.63,.35],[2.44,.5]]){b.piece(J.glass,q,2,mx,y,mz);b.box(K.black,y>.1&&y<2?(gx0+R)/2:(mx+R)/2,y,mz,y>.1&&y<2?R-gx0:mw,.045,.06)}
 b.piece(J.glass,0,0,mx,0,mz);b.box(K.black,mx+.03,1.22,mz,.06,2.44,.07);b.piece(J.glass,.9,3,mx,H,mz);b.box(K.wall,(mx+R)/2,(2.46+H)/2,mz,mw,H-2.46,.09);
 {const a=1.2,cx=mx+.07+Math.cos(a)*.44,cz=mz-Math.sin(a)*.44;b.piece(J.doors,0,1,cx,0,cz);b.box(K.wood,cx,1.17,cz,.88,2.3,.045,a);const hx=mx+.07+Math.cos(a)*.78,hz=mz-Math.sin(a)*.78;b.cyl(K.steel,hx+.05,1.1,hz+.03,.014,.5,8);b.cyl(K.steel,hx-.05,1.1,hz-.02,.014,.5,8);
  b.piece(J.doors,.5,0,ex,0,F);for(const s of [-1,1])b.box(K.black,ex+s*.6,1.2,F-.02,.06,2.4,.1);b.box(K.black,ex,2.42,F-.02,1.26,.06,.1)}
 // main wall
 const ax0=L+.12,ax1=pantry.x0-.75,aw=ax1-ax0;
 if(aw>.6){b.piece(J.acoustic,0,0,ax0,0,B);b.box(K.cap,(ax0+ax1)/2,1.3,B+.012,aw,2.56,.02);const n=Math.floor(aw/.105);for(let i=0;i<n;i++){const x=ax0+.05+i*aw/n;b.piece(J.acoustic,.1+.9*i/n,0,x,0,B);b.box(K.wood,x,1.3,B+.05,.055,2.56,.055)}}
 const sgw=Math.min(2.1,Math.max(1.2,aw*.62));P.sign={x:(ax0+ax1)/2,y:1.72,z:B+.155,w:sgw,h:sgw*.42};
 b.piece(J.signage,0,1,P.sign.x,1.7,B);b.rbox(K.join,P.sign.x,P.sign.y,B+.11,sgw+.14,sgw*.42+.14,.06,.02);
 // overhead services
 {const z=B+.95,x1=mx-.15,n=Math.max(4,Math.round((x1-L-.5)/1.05)),d=(x1-L-.5)/n;for(let i=0;i<n;i++){const x=L+.5+d*(i+.5);b.piece(J.ac,i/n*.75,3,x,H,z);b.cyl(K.duct,x,2.55,z,.17,d-.03,20,0,Math.PI/2);b.cyl(K.steel,x+d/2,2.55,z,.182,.035,20,0,Math.PI/2);b.box(K.black,x,2.375,z,.42,.02,.13);b.box(K.steel,x,2.82,z,.02,.2,.02)}
  b.piece(J.ac,.85,3,(mx+R)/2,H,B+md*.3);b.rbox(K.white,(mx+R)/2,2.62,B+md*.36,1.1,.2,.7,.03);b.box(K.black,(mx+R)/2,2.515,B+md*.36,.84,.01,.5)}
 {const zs=[B+1.55,B+D*.66];zs.forEach((z,k)=>{b.piece(J.fire,k*.25,2,L+.3,2.7,z);b.cyl(K.red,0,2.72,z,.016,W-.6,8,0,Math.PI/2)});b.piece(J.fire,.3,2,L+.6,2.7,B);b.cyl(K.red,L+.6,2.72,0,.022,D-.5,8,Math.PI/2);
  for(let x=L+1.2,i=0;x<R-.3;x+=1.7,i++)for(const z of zs){b.piece(J.fire,.5+.06*i,3,x,2.7,z);b.cyl(K.red,x,2.65,z,.011,.14,6);b.cyl(K.steel,x,2.575,z,.032,.022,10)}}
 // desks
 desks.forEach((d,i)=>{const q=i/desks.length;
  b.piece(J.desks,q*.7,1,d.x,0,d.z);
  for(const s of [-1,1]){const z=d.z+s*.36;b.rbox(K.wood,d.x,.735,z,1.38,.035,.68,.012);
   for(const px of [-.63,.63]){b.box(K.white,d.x+px,.36,z+s*.28,.045,.72,.045);b.box(K.white,d.x+px,.7,z,.045,.03,.6)}
   b.rbox(K.black,d.x,1.1,z-s*.16,.62,.36,.028,.01);b.box(K.screen,d.x,1.1,z-s*.144,.59,.33,.004);
   for(let k=0;k<4;k++)b.box(k%2?K.ui:K.ui2,d.x-.2+((i*3+k*5)%4)*.03,1.2-k*.06,z-s*.1405,.12+((i+k*3)%4)*.05,.018,.003);b.box(K.ui,d.x+.19,1.1,z-s*.1405,.12,.22,.003);
   b.box(K.steel,d.x,.84,z-s*.17,.04,.19,.03);b.rbox(K.steel,d.x,.757,z-s*.15,.22,.01,.16,.004);b.rbox(K.black,d.x,.763,z+s*.1,.42,.016,.13,.006);b.rbox(K.black,d.x+.3,.765,z+s*.1,.06,.022,.1,.008);
   if((i+(s>0?1:0))%3===0)b.box(K.paper,d.x-.46,.757,z+s*.08,.21,.006,.29,.15);if((i+(s>0?1:0))%3===1){b.cyl(K.white,d.x-.5,.8,z,.038,.09,12)}
   b.rbox(K.white,d.x+.42,.33,z+s*.06,.38,.56,.5,.02)}
  b.rbox(K.join,d.x,.98,d.z,1.36,.42,.03,.012);
  for(const s of [-1,1]){b.piece(J.desks,.15+q*.8,1,d.x,0,d.z+s);chair(b,d.x-.05*(i%3-1),d.z+s*.95,s>0?0:Math.PI)}
  b.piece(J.lights,q*.8,3,d.x,H,d.z);lamp(b,d.x,d.z,1.32,0,H)});
 for(const k of [-.28,0,.28]){const x=mx+mw/2+k*Math.min(mw,2.6)*.0,z=B+md*.55+k*Math.min(md-1,3);b.piece(J.lights,.9,3,x,H,z);b.cyl(K.black,x,2.5,z,.006,H-2.1,5);b.add(CONE(20),K.join,x,2.06,z,.17,.2,.17,0,Math.PI);b.cyl(K.glow,x,1.965,z,.15,.012,20)}
 b.piece(J.lights,.95,3,rx,H,rz);lamp(b,rx,rz-.05,rw,0,H);b.piece(J.lights,1,3,R-lw/2,H,F-ld/2);b.cyl(K.black,R-lw/2-.1,2.5,F-ld/2-.1,.006,.8,5);b.add(tpl('sph',()=>new SphereGeometry(1,20,12)),K.glow,R-lw/2-.1,1.98,F-ld/2-.1,.19,.19,.19);
 // cameras, door reader
 for(const [x,z] of [[L+.55,F-.5],[mx-.2,B+.6]]){b.piece(J.cctv,.3,3,x,H,z);b.cyl(K.white,x,H-.06,z,.07,.06,16);b.add(tpl('sph',()=>new SphereGeometry(1,20,12)),K.black,x,H-.1,z,.05,.05,.05)}
 b.piece(J.cctv,.8,1,mx,1.2,mz);b.rbox(K.black,mx,1.2,mz+.075,.08,.2,.03,.01);b.box(K.ui,mx,1.24,mz+.092,.05,.05,.004);
 // skirting belongs to the floor job
 b.piece(J.floor,.9,2,L,0,B);b.box(K.white,(L+mx)/2,.05,B+.014,mx-L,.1,.02);b.piece(J.floor,.95,2,mx,0,B);b.box(K.white,(mx+R)/2+.06,.05,B+.014,mw-.12,.1,.02);b.piece(J.floor,1,2,mx,0,mz);b.box(K.white,mx-.07,.05,B+md/2,.014,.1,md);
 // blinds
 for(let i=0;i<wn;i++){const z=B+D*(i+.5)/wn,h=.35+.22*((i*3)%4);b.piece(J.blinds,i/wn,3,L,H-.3,z);b.box(K.paper,L+.02,H-.34-h/2,z,.012,h,D/wn-.08);b.box(K.steel,L+.02,H-.34-h,z,.02,.025,D/wn-.08)}
 // pantry
 {const px=(pantry.x0+pantry.x1)/2,w=P.pw,n=Math.max(2,Math.round(w/.6)),u=w/n;for(let i=0;i<n;i++){const x=pantry.x0+u*(i+.5);b.piece(J.pantry,i/n*.5,1,x,0,B);b.box(K.join,x,.47,B+.3,u-.008,.8,.56);b.box(K.black,x,.04,B+.28,u,.08,.5);b.box(K.steel,x,.8,B+.585,u*.5,.014,.014)}
  b.piece(J.pantry,.6,1,px,.9,B);b.rbox(K.stone,px,.9,B+.31,w+.03,.04,.63,.01);b.box(K.stone,px,1.15,B+.012,w,.46,.016);
  b.piece(J.pantry,.75,1,px,1,B);b.box(K.steel,px+w*.2,.915,B+.3,.46,.01,.36);b.box(K.black,px+w*.2,.921,B+.3,.4,.004,.3);b.cyl(K.steel,px+w*.2,1.06,B+.1,.014,.28,8);b.cyl(K.steel,px+w*.2,1.2,B+.19,.012,.18,8,Math.PI/2);
  b.rbox(K.black,px-w*.28,1.1,B+.28,.27,.36,.34,.02);b.box(K.ui2,px-w*.28,1.2,B+.452,.1,.03,.004);for(let i=0;i<3;i++)b.cyl(K.white,px-w*.06+i*.09,.96,B+.28,.034,.08,12);
  for(const [y,q] of [[1.6,0],[1.98,.5]]){b.piece(J.shelves,q,1,px,y,B);b.box(K.wood,px,y,B+.15,w,.035,.28);
   for(let x=pantry.x0+.12;x<pantry.x1-.1;x+=.11)if(rnd()>.34){const k=(rnd()*5)|0,h=.14+rnd()*.14;if(k<4)b.box([K.join,K.paper,K.book,K.fabric][k],x,y+.018+h/2,B+.15,.07,h,.18);else b.cyl(K.white,x,y+.07,B+.16,.045,.1,12)}}}
 // reception
 {b.piece(J.reception,0,1,rx,0,rz);b.rbox(K.join,rx,.52,rz+.02,rw,1.04,.14,.02);b.rbox(K.join,rx-rw/2+.07,.52,rz-.3,.14,1.04,.62,.02);b.rbox(K.join,rx+rw/2-.07,.52,rz-.3,.14,1.04,.62,.02);b.box(K.glow,rx,.03,rz+.02,rw-.06,.02,.16);
  const n=Math.round(rw/.1);for(let i=0;i<n;i++){const x=rx-rw/2+.05+(rw-.1)*i/(n-1);b.piece(J.reception,.2+.6*i/n,0,x,.06,rz);b.box(K.wood,x,.55,rz+.105,.05,.94,.035)}
  b.piece(J.reception,.9,1,rx,1.05,rz);b.rbox(K.stone,rx,1.065,rz+.0,rw+.1,.05,.36,.014);b.box(K.wood,rx,.73,rz-.32,rw-.28,.035,.52);b.rbox(K.black,rx,1,rz-.25,.5,.3,.025,.01);b.box(K.screen,rx,1,rz-.264,.47,.27,.004);b.box(K.steel,rx,.8,rz-.25,.04,.14,.03);
  b.piece(J.reception,1,1,rx,0,rz-.8);chair(b,rx,rz-.82,Math.PI)}
 // meeting room
 {const cx=mx+mw/2+.05,cz=B+md*.53,tl=Math.min(md-1,3.4),n=seats/2;P.table={cx,cz,tl};b.piece(J.meeting,0,1,cx,0,cz);b.rbox(K.walnut,cx,.74,cz,1.02,.045,tl,.02);for(const s of [-1,1])b.rbox(K.black,cx,.36,cz+s*tl*.3,.5,.7,.06,.02);b.box(K.black,cx,.765,cz,.12,.008,.4);
  for(let i=0;i<n;i++){const z=cz-tl/2+(i+.5)*tl/n;for(const s of [-1,1]){b.piece(J.meeting,.25+.7*i/n,1,cx+s,0,z);chair(b,cx+s*.78,z,s*Math.PI/2,K.fabric);if((i+(s+1)/2)%2===0)b.box(K.paper,cx+s*.3,.766,z,.3,.006,.21)}}
  b.piece(J.screen,0,1,cx,1.5,B);b.rbox(K.black,cx,1.5,B+.05,1.62,.94,.05,.014);b.box(K.screen,cx,1.5,B+.077,1.56,.88,.004);b.box(K.ui,cx-.35,1.72,B+.08,.6,.05,.003);for(let i=0;i<5;i++)b.box(i%2?K.ui:K.ui2,cx-.5+i*.24,1.18+(.16+.08*((i*2)%5))/2,B+.08,.13,.16+.08*((i*2)%5),.003)}
 // lounge
 {const gx=R-lw/2-.15,gz=F-ld/2-.15;b.piece(J.lounge,0,2,gx-lw/2,0,gz);b.rbox(K.rug,gx,.052,gz,lw-.05,.018,ld-.1,.008);b.box(K.rug2,gx,.0625,gz,lw-.22,.004,.05);b.box(K.rug2,gx,.0625,gz+.3,lw-.22,.004,.02);
  const ch=(x,z,a,q)=>{b.piece(J.lounge,q,1,x,0,z);const c=Math.cos(a),s=Math.sin(a);b.rbox(K.leather,x,.38,z,.62,.17,.6,.06,a);b.rbox(K.leather,x+s*.28,.68,z+c*.28,.62,.56,.14,.055,a,.18);for(const k of [-.33,.33])b.rbox(K.leather,x+k*c,.5,z-k*s,.1,.26,.58,.04,a);for(const u of [-.24,.24])for(const v of [-.22,.22])b.cyl(K.walnut,x+u*c+v*s,.16,z-u*s+v*c,.018,.24,8)};
  ch(gx+lw*.24,gz+ld*.12,.95,.35);if(lw>1.9)ch(gx-lw*.2,gz+ld*.2,-.35,.6);b.piece(J.lounge,.85,1,gx,0,gz);b.cyl(K.stone,gx,.38,gz-ld*.18,.3,.03,28);b.cyl(K.black,gx,.2,gz-ld*.18,.025,.34,10);b.cyl(K.black,gx,.07,gz-ld*.18,.17,.02,24);b.box(K.book,gx+.04,.41,gz-ld*.18,.2,.03,.14,.4)}
 [[L+.45,F-.45,1.25,1.5],[R-.38,mz+.45,1.1,1.5],[R-.38,B+.4,1,1.3],[ex-.95-rw,F-.35,.9,1.2]].forEach(([x,z,s,t],i)=>{b.piece(J.plants,i/4,1,x,0,z);plant(b,x,z,s,t)});
 desks.forEach((d,i)=>{if(i%2===0){b.piece(J.plants,.5+.5*i/desks.length,1,d.x,.75,d.z);b.add(CONE(12),K.pot,d.x+.58,.8,d.z+.14,.05,.09,.05);for(let k=0;k<9;k++)b.add(LEAF(),K.leaf,d.x+.58,.83,d.z+.14,.018,.07,.006,k*.7,.5+.1*(k%3))}});
 // site kit, only while work is under way
 {const x=L+W*.42,z=F-D*.28;b.piece(KIT,0,1,x,0,z);for(const a of [-.6,.6])for(const c of [-.35,.35])b.cyl(K.orange,x+a,.95,z+c,.022,1.9,8);for(const y of [.35,1.1,1.85]){for(const c of [-.35,.35])b.cyl(K.orange,x,y,z+c,.018,1.2,8,0,Math.PI/2);for(const a of [-.6,.6])b.cyl(K.orange,x+a,y,z,.018,.7,8,Math.PI/2)}b.box(K.wood,x,1.13,z,1.16,.04,.62);b.cyl(K.white,x+.25,1.27,z,.13,.24,16);
  for(let i=0;i<6;i++){b.piece(KIT,.3+i*.08,1,mx-.2,0,F-.8);b.box(K.board,mx-.5,.05+i*.045,F-1,1.3,.035,.75,.1+i*.02)}b.piece(KIT,.9,1,L+1.5,0,F-.7);b.box(K.red,L+1.5,.15,F-.8,.5,.28,.26,.3);b.box(K.black,L+1.5,.31,F-.8,.3,.04,.05,.3)}
 return b}

function buildFloor(P,kind){const {W,D,L,B,R,F}=P,b=new Buf(9000);seed=3;const y=.04,put=(s,x0,z0,w,d,q)=>{x0=Math.max(L,x0);if(x0+w>R)w=R-x0;if(z0+d>F)d=F-z0;if(w<.03||d<.03)return;b.piece(IDX.floor,q,2,x0,0,z0);b.box(s,x0+w/2,y/2+.018,z0+d/2,w-.006,y-.018,d-.006)};
 if(kind==='wood'){const d=.19,n=Math.ceil(D/d);for(let r=0;r<n;r++){let x=L-rnd()*1.2;while(x<R){const w=1.3,c=.84+rnd()*.28,s={...K.oak,c:K.oak.c.map(v=>v*c)};if(x+w>L)put(s,x,B+r*d,x<L?w-(L-x):w,d,r/n*.75+.2*(x-L)/W);x+=w}}}
 else{const d=kind==='carpet'?.5:.8,nx=Math.ceil(W/d),nz=Math.ceil(D/d);for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const c=.95+rnd()*.1,base=kind==='carpet'?((i+k)%2?K.carpetA:K.carpetB):(rnd()>.5?K.tile:K.tile2);put({...base,c:base.c.map(v=>Math.min(1,v*c))},L+i*d,B+k*d,d,d,(i/nx+k/nz)/2)}}
 return b}

function buildLid(P){ // planes that face into the room: solid from inside, not there from outside
 const {W,D,H,L,R,B,F,ex,mx,mw,md}=P,b=new Buf(3000);b.piece(0,0,0,0,0,0);const Q=(s,x,y,z,w,h,ry,rx=0)=>b.add(PLANE(),s,x,y,z,w,h,1,ry,rx);
 Q(K.ceil,0,H,0,W,D,0,Math.PI/2);Q(K.wall,R,H/2,0,D,H,-Math.PI/2);
 const a=ex-.63,c=ex+.63;Q(K.wall,(L+a)/2,H/2,F,a-L,H,Math.PI);Q(K.wall,(c+R)/2,H/2,F,R-c,H,Math.PI);Q(K.wall,ex,(2.45+H)/2,F,1.26,H-2.45,Math.PI);
 return b}
function buildGlass(P){const {mx,mw,mz,R,ex,F}=P,b=new Buf(400);b.piece(IDX.glass,.6,0,mx,0,mz);b.box(K.win,(mx+1+R)/2,1.23,mz,R-mx-1,2.4,.014);return b}
function buildShade(P){ // soft contact shadows
 const {W,D,desks,rx,rz,rw,R,F,lw,ld,pantry,pw,L,mz,B,table}=P,b=new Buf(600),J=IDX,y=.046,q=(job,s,x,z,w,d,o=.5)=>{b.piece(job,s,2,x,y,z);b.add(PLANE(),{c:[0,0,0],r:o,m:0,e:0,t:0},x,y+b.n*.000012,z,w,d,1,0,-Math.PI/2)};
 desks.forEach((d,i)=>{const s=i/desks.length*.7;q(J.desks,s,d.x,d.z,1.9,2.1,.5);for(const k of [-1,1])q(J.desks,s+.15,d.x,d.z+k*.95,.85,.85,.5)});
 q(J.reception,0,rx,rz-.12,rw+.6,1.3,.6);q(J.meeting,0,table.cx,table.cz,2.5,table.tl+.9,.55);q(J.pantry,0,(pantry.x0+pantry.x1)/2,B+.5,pw+.4,1.2,.5);q(J.lounge,.3,R-lw/2-.15,F-ld/2-.15,lw+.2,ld+.2,.4);
 [[L+.45,F-.45],[R-.38,mz+.45],[R-.38,B+.4],[P.ex-.95-rw,F-.35]].forEach(([x,z],i)=>q(J.plants,i/4,x,z,.95,.95,.6));return b}

// ---------------------------------------------------------------- shaders
const VERT=(d)=>`attribute vec4 aA;attribute vec4 aB;attribute vec3 aC;uniform vec4 uJ[${N}];varying vec3 vP;varying vec3 vN;varying vec4 vS;varying float vDim;varying vec2 vQ;
vec3 place(vec3 p){int j=int(aA.x+.5);vec4 q=uJ[j];float l=clamp(q.x*2.4-aA.y*1.4,0.,1.);int h=int(aB.w+.5);if(h>0&&abs(uJ[h].y)<.01){float c=clamp(uJ[h].x*2.4-aA.y*1.4,0.,1.);l*=1.-smoothstep(.75,1.,c);}
 if(l<=.0005${d?'||int(aA.w+.5)==5':''})return vec3(0.,-60.,0.);float e=1.-pow(1.-l,3.);int m=int(aA.z+.5);
 if(m==0||m==3)p.y=mix(aB.y,p.y,e);else if(m==1){p=aB.xyz+(p-aB.xyz)*(.72+.28*e);p.y+=(1.-e)*1.3;}else p.xz=mix(aB.xz,p.xz,e);
 return p;}
`;
const FRAG=`varying vec3 vP;varying vec3 vN;varying vec4 vS;varying float vDim;uniform vec3 uRaw;uniform vec3 uWall;uniform vec3 uJoin;uniform vec3 uFloor;uniform vec3 uBg;uniform vec4 uRoom;uniform vec4 uStage;uniform vec4 uLamp[4];uniform vec2 uLaser;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
`;
function patch(mat,U,shade,depth){mat.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
  s.vertexShader=VERT(depth)+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=place(position);vP=transformed;transformed.y+=uJ[int(aA.x+.5)].y;vN=normal;vS=vec4(aC,aA.w);vDim=uJ[int(aA.x+.5)].z;vQ=uv_();')
   .replace('void main() {','vec2 uv_(){return position.xz;}\nvoid main() {');
  if(!shade)return;
  s.fragmentShader=FRAG+s.fragmentShader
  .replace('#include <color_fragment>',`int tint=int(vS.w+.5);vec3 cc=vColor;float u=clamp((vP.x-uRoom.x)/uRoom.z,0.,1.),rough=vS.x;
   if(tint==1){if(uStage.x>=1.)cc=uWall;else{float f=step(u*.96+.02+.012*vn(vP.xy*9.),uStage.x);cc=mix(uRaw*(.93+.1*vn(vP.xy*3.+vP.z*3.)),uWall,f);}}
   else if(tint==2)cc=uJoin;
   else if(tint==3||tint==8){float d=length(vViewPosition),k=1.-smoothstep(3.,9.,d);vec2 g=abs(vN.y)>.5?vec2(vP.x*2.2,vP.z*64.):vec2(vP.y*2.2,(vP.x+vP.z)*64.);cc*=tint==3?uFloor:vec3(1.);if(k>0.)cc*=1.+k*(.2*vn(g)-.1);}
   else if(tint==4){float f=step((vP.z-uRoom.y)/uRoom.w,uStage.y*1.04-.02);float n=vn(vP.xz*2.3)*.6+vn(vP.xz*11.)*.4;cc=mix(cc*(.82+.3*n),vec3(.52,.5,.47)*(.95+.08*n),f);}
   else if(tint==6)cc=mix(uRaw*.9,cc,uStage.z);
   diffuseColor.rgb=cc;`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vS.y*'+(coarse?'.15':'1.')+';')
  .replace('#include <emissivemap_fragment>',`float ev=uStage.w;
   if(tint==5){vec3 day=mix(vec3(.80,.88,.93),vec3(.50,.68,.84),clamp((vP.y-.4)/2.2,0.,1.)),dusk=mix(vec3(.62,.26,.16),vec3(.07,.07,.17),clamp((vP.y-.4)/1.7,0.,1.));diffuseColor.rgb*=.15;totalEmissiveRadiance=mix(day*.95,dusk*.7,ev);}
   else if(vS.z>0.)totalEmissiveRadiance=diffuseColor.rgb*vS.z*(tint==7?1.1:mix(1.,1.9,ev));
   float ld=abs(vP.y-uLaser.y);if(uLaser.x>.01&&vP.y>.05)totalEmissiveRadiance+=uLaser.x*vec3(1.,.5,.16)*(smoothstep(.009,.004,ld)*2.2+exp(-ld*26.)*.2);`)
  .replace('#include <aomap_fragment>',`float ao=1.;vec3 an=abs(vN);if(an.x<.5)ao*=mix(.62,1.,smoothstep(0.,1.1,vP.x-uRoom.x));if(an.z<.5)ao*=mix(.66,1.,smoothstep(0.,1.1,vP.z-uRoom.y));if(an.y<.5)ao*=mix(.66,1.,smoothstep(0.,.55,vP.y));
   reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao;
   if(ev>.01){vec3 w=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLamp[i].xyz-vP;float r=dot(d,d)+.35;w+=max(.22,dot(normalize(vN),d/sqrt(r)))*uLamp[i].w/r;}reflectedLight.directDiffuse+=diffuseColor.rgb*w*ev*vec3(1.,.70,.42)*ao;}`)
  .replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,uBg,vDim);\n#include <opaque_fragment>')};
 mat.customProgramCacheKey=()=>'mk'+(shade?1:0)+(depth?1:0)+mat.type;return mat}

// ---------------------------------------------------------------- stage
export class Stage{
 constructor(canvas,{bg='#4a0f1c',sign='Your logo',onframe,logoPaths}={}){this.fast=this.bad=0;this.need=50;
  this.canvas=canvas;this.onframe=onframe;this.sign=sign;this.logoPaths=logoPaths;
  const r=this.r=new WebGLRenderer({canvas,antialias:!soft,alpha:false,powerPreference:'high-performance'});
  this.setBase();r.setPixelRatio(this.base);
  r.toneMapping=NeutralToneMapping;r.toneMappingExposure=.94;r.shadowMap.enabled=!coarse;r.shadowMap.type=BasicShadowMap;r.shadowMap.autoUpdate=false;
  this.scene=new Scene();this.cam=new PerspectiveCamera(30,1,.06,700);this.bg=new Color(bg);r.setClearColor(this.bg,1);
  this.env=()=>{if(coarse)return;const pm=new PMREMGenerator(r);this.scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose()};this.env();
  this.hemi=new HemisphereLight(0xfff8f0,coarse?0xd3c5ba:0x8c7468,1);this.sun=new DirectionalLight(0xfff0dc,2.6);this.sun.position.set(-9,9.5,4.2);
  if(!coarse){this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:34});this.sun.shadow.bias=-.0005;this.sun.shadow.normalBias=.025;this.sun.shadow.radius=3}
  this.scene.add(this.hemi,this.sun);
  this.J=Array.from({length:N},()=>new Vector4(0,0,0,0));this.J[0].x=1;this.J[WALL].x=1;
  this.goal=new Float32Array(N);this.goal[0]=this.goal[WALL]=1;this.dim=new Float32Array(N);
  this.U={uJ:{value:this.J},uRaw:{value:new Color('#a29a90')},uWall:{value:new Color('#eee9e0')},uJoin:{value:new Color('#761a2c')},uFloor:{value:new Color(1,1,1)},uBg:{value:this.bg},uRoom:{value:new Vector4()},uStage:{value:new Vector4()},uLamp:{value:[0,1,2,3].map(()=>new Vector4())},uLaser:{value:{x:0,y:1.1}}};
  const S=new MeshStandardMaterial({vertexColors:true,envMapIntensity:.55});this.mat=patch(S,this.U,true);
  const dm=patch(new MeshDepthMaterial({depthPacking:RGBADepthPacking}),this.U,false,true);this.dm=dm;
  this.glassMat=patch(new MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.2,depthWrite:false,side:DoubleSide,envMapIntensity:1.6}),this.U,false);this.glassMat.roughness=.05;this.glassMat.metalness=.1;
  this.shadeMat=new MeshBasicMaterial({color:0x120508,transparent:true,depthWrite:false});this.shadeMat.onBeforeCompile=s=>{Object.assign(s.uniforms,this.U);
   s.vertexShader='attribute vec2 uv2_;varying vec2 vU;varying float vO;'+VERT()+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=place(position);transformed.y+=uJ[int(aA.x+.5)].y;vU=uv2_;vO=aC.x*(1.-uJ[int(aA.x+.5)].z);');
   s.fragmentShader='varying vec2 vU;varying float vO;'+s.fragmentShader.replace('#include <color_fragment>','vec2 q=abs(vU)*2.-1.;q=abs(vU);float a=(1.-smoothstep(.35,1.,q.x))*(1.-smoothstep(.35,1.,q.y));diffuseColor.a=a*a*vO;')};
  this.root=new Group();this.scene.add(this.root);this.mesh={};
  // soft ground under the model
  const gc=document.createElement('canvas');gc.width=gc.height=256;const x=gc.getContext('2d'),g=x.createRadialGradient(128,128,10,128,128,128);g.addColorStop(0,'rgba(20,3,8,.75)');g.addColorStop(.55,'rgba(20,3,8,.5)');g.addColorStop(1,'rgba(20,3,8,0)');x.fillStyle=g;x.fillRect(0,0,256,256);
  this.ground=new Mesh(new PlaneGeometry(1,1),new MeshBasicMaterial({map:new CanvasTexture(gc),transparent:true,depthWrite:false}));this.ground.rotation.x=-Math.PI/2;this.ground.position.y=-.27;this.scene.add(this.ground);
  this.pose={p:new Vector3(10,9,12),t:new Vector3(),fov:30,sx:0,sy:0};this.eve=0;this.eveGoal=0;this.lift=0;this.liftGoal=0;this.laser=0;this.inProgress=false;this.floor='oak';this.look={floor:'oak',joinery:'#761a2c',wall:'#eee9e0'};
  this.active=true;this.run=false;this.last=0;this.slow=0;this.settle=0;this.frames=0;this.stats={frames:0};
  this.loop=this.loop.bind(this);
  new ResizeObserver(()=>this.resize()).observe(canvas.parentElement);
  new IntersectionObserver(e=>{this.active=e[e.length-1].isIntersecting;if(this.active)this.wake()},{rootMargin:'80px'}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.wake()});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
  canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;r.setClearColor(this.bg,1);this.env();r.shadowMap.needsUpdate=true;this.wake()});
  this.resize();
 }
 setBase(){const p=this.canvas.parentElement,a=Math.max(1,p.clientWidth*p.clientHeight);this.base=Math.max(.9,Math.min(devicePixelRatio||1,soft?1:coarse?1.5:2,Math.sqrt((coarse?1.1e6:3.4e6)/a)));this.scale=Math.min(this.scale||(soft?.5:9),this.base)}
 // ---- room
 setSize(size){if(this.P&&this.P.size===size)return;const P=this.P=layout(size);
  for(const k in this.mesh){this.root.remove(this.mesh[k]);this.mesh[k].geometry.dispose()}
  const add=(k,b,mat,shadow,order=0)=>{const m=new Mesh(b.geo(),mat);m.frustumCulled=false;m.receiveShadow=shadow>0;m.castShadow=shadow>1;if(shadow>1)m.customDepthMaterial=this.dm;m.renderOrder=order;this.root.add(m);this.mesh[k]=m;return m};
  const o=buildOffice(P);this.cent=o.cent;add('office',o,this.mat,2);add('lid',buildLid(P),this.mat,0);this.kind='';this.setFloor();add('glass',buildGlass(P),this.glassMat,0,3);
  const sh=add('shade',buildShade(P),this.shadeMat,0,1),n=sh.geometry.attributes.position.count,uv=new Float32Array(n*2);for(let i=0;i<n;i+=4)uv.set([-1,1,1,1,-1,-1,1,-1],i*2);sh.geometry.setAttribute('uv2_',new BufferAttribute(uv,2));
  if(!this.signMat)this.makeSign();const s=new Mesh(new PlaneGeometry(P.sign.w,P.sign.h),this.signMat);s.position.set(P.sign.x,P.sign.y,P.sign.z);this.root.add(s);this.mesh.sign=s;
  this.U.uRoom.value.set(P.L,P.B,P.W,P.D);const Lp=this.U.uLamp.value,mid=P.desks.reduce((a,d)=>[a[0]+d.x/P.desks.length,a[1]+d.z/P.desks.length],[0,0]);
  Lp[0].set(mid[0]-P.W*.12,2.1,mid[1]-P.D*.18,3.2);Lp[1].set(mid[0]+P.W*.12,2.1,mid[1]+P.D*.18,3.2);Lp[2].set(P.table.cx,1.95,P.table.cz,2.4);Lp[3].set((P.rx+P.R-P.lw/2)/2,2.1,P.F-1.1,3);
  this.ground.scale.set(P.W*1.75,P.D*1.9,1);this.r.shadowMap.needsUpdate=true;this.wake();return P}
 setFloor(){const f=this.look.floor,kind=f==='oak'||f==='walnut'?'wood':f;this.U.uFloor.value.set(...(f==='walnut'?[.42,.31,.26]:[1,1,1]));
  if(kind!==this.kind){if(this.mesh.floor){this.root.remove(this.mesh.floor);this.mesh.floor.geometry.dispose()}const m=new Mesh(buildFloor(this.P,kind).geo(),this.mat);m.frustumCulled=false;m.receiveShadow=true;this.root.add(m);this.mesh.floor=m;this.kind=kind}}
 finish(o,replay){const f=this.look.floor;Object.assign(this.look,o);this.U.uWall.value.set(this.look.wall);this.U.uJoin.value.set(this.look.joinery);if(this.P&&f!==this.look.floor){this.setFloor();if(replay)this.J[IDX.floor].x=.05}this.wake()}
 makeSign(){const c=document.createElement('canvas');c.width=1024;c.height=430;const x=c.getContext('2d');this.signTex=new CanvasTexture(c);this.signTex.colorSpace=SRGBColorSpace;this.signTex.anisotropy=8;this.signMat=new MeshBasicMaterial({map:this.signTex,transparent:true});
  this.drawSign=()=>{x.clearRect(0,0,1024,430);x.fillStyle=x.strokeStyle='#fff';if(this.logoPaths){x.save();x.translate(140,60);x.scale(.435,.435);for(const d of this.logoPaths.fill)x.fill(new Path2D(d),'evenodd');x.lineWidth=42;x.lineCap=x.lineJoin='round';x.stroke(new Path2D(this.logoPaths.stroke));x.restore()}
   else{x.font='700 150px Archivo,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(this.sign,512,222)}this.signTex.needsUpdate=true;this.wake()};this.drawSign()}
 // ---- state
 // progress 0..1 for each job id; direct skips easing (scroll is already eased)
 setJobs(fn,direct){ALL.forEach((j,i)=>{this.goal[i+1]=fn(j)});this.goal[KIT]=this.inProgress?1:0;if(direct)for(let i=1;i<N;i++)if(i!==WALL&&this.J[i].x!==this.goal[i]){this.J[i].x=this.goal[i];this.shadowDirty=true}this.wake()}
 evening(k,direct){this.eveGoal=k;if(direct)this.eve=k;this.wake()}
 explode(k){this.liftGoal=k;this.lift=k;this.applyLift();this.wake()}
 applyLift(){const k=this.lift;for(let i=1;i<37;i++)this.J[i].y=LIFT[GROUP_OF[i]]*k;this.J[WALL].x=this.goal[WALL]=1-.9*k;this.shadowDirty=true}
 focus(test){for(let i=0;i<N;i++){const id=i>0&&i<37?ALL[i-1]:null;this.dim[i]=!test?0:id?(test(id)?0:.84):.72}this.wake()}
 // ---- camera
 isoPose(az,el,{zoom=1,pad=[1,1],top=0,sx=0,sy=0,fov=30}={}){const {W,D,H}=this.P,t=Math.tan(fov*Math.PI/360),asp=this.cam.aspect,y0=top?-1.6:-.25,y1=H+top,ty=(y0+y1)/2;
  const d=new Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),r=new Vector3(Math.cos(az),0,-Math.sin(az)),u=new Vector3().crossVectors(d,r),p=new Vector3();let dist=0;
  for(let i=0;i<8;i++){p.set((i&1?.5:-.5)*W,(i&2?y1:y0)-ty,(i&4?.5:-.5)*D);dist=Math.max(dist,p.dot(d)+Math.max(Math.abs(p.dot(r))/(t*asp*pad[0]),Math.abs(p.dot(u))/(t*pad[1])))}
  dist*=1.05/zoom;return {p:d.multiplyScalar(dist).add(new Vector3(0,ty,0)),t:new Vector3(0,ty,0),fov,sx,sy}}
 eye(x,z,yaw,pitch,fov=66,y=1.58){return {p:new Vector3(x,y,z),t:new Vector3(x-Math.sin(yaw)*Math.cos(pitch)*3,y+Math.sin(pitch)*3,z-Math.cos(yaw)*Math.cos(pitch)*3),fov,sx:0,sy:0}}
 spot(k,fov){const s=this.P.spots[k];return this.eye(s[0],s[1],s[2],s[3],fov)}
 view(p){this.pose=p;this.wake()}
 project(v,out){const q=this._v||(this._v=new Vector3());q.copy(v).project(this.cam);out.x=(q.x*.5+.5)*this.w;out.y=(-q.y*.5+.5)*this.h;out.ok=q.z<1&&Math.abs(q.x)<.96&&Math.abs(q.y)<.96;return out}
 anchor(id){const c=this.cent.get(IDX[id]);if(!c){const P=this.P;return new Vector3(P.L+P.W*.3,1,0)}return new Vector3(c[0]/c[3],Math.max(.5,c[1]/c[3])+.35,c[2]/c[3])}
 resize(){const p=this.canvas.parentElement,w=p.clientWidth,h=p.clientHeight;if(!w||!h||(w===this.w&&h===this.h))return;this.w=w;this.h=h;this.setBase();this.r.setPixelRatio(this.base);this.r.setSize(w,h,false);this.cam.aspect=w/h;this.onresize&&this.onresize();this.drawNow()}
 // ---- loop: runs only while something is changing
 wake(){this.still=0;if(!this.run&&this.active&&!document.hidden){this.run=true;this.last=0;requestAnimationFrame(this.loop)}}
 loop(now){if(!this.active||document.hidden||this.lost){this.run=false;return}
  const raw=this.last?now-this.last:16.7,dt=Math.min(.05,raw/1000);this.last=now;let busy=this.onframe?this.onframe(dt,now):false;
  busy=this.step(dt)||busy;
  const low=soft?.4:.6;if(raw<19){if(++this.fast>this.need&&this.scale<this.base){this.scale=Math.min(this.base,this.scale*1.2);this.r.setPixelRatio(this.scale);this.fast=0;this.up=true}}else{this.fast=0;if(raw<30)this.bad=0}
  const less=k=>{this.scale=Math.max(low,this.scale*k);this.r.setPixelRatio(this.scale);this.slow=this.bad=0;if(this.up){this.need=Math.min(600,this.need*2);this.up=false}};
  if(raw>45&&this.frames>2&&this.scale>low&&!this.noAdapt){if(++this.bad>1)less(.72)}
  else if(raw>21&&this.frames>6){if(++this.slow>10&&this.scale>.8&&!this.noAdapt)less(.8)}else this.slow=Math.max(0,this.slow-.5);
  this.frames++;
  if(busy)this.still=0;else this.still++;
  if(this.still>1){ // at rest: one clean full resolution frame, then sleep
   if(this.scale<this.base){this.r.setPixelRatio(this.base);this.draw(true);this.r.setPixelRatio&&(this.sharp=true)}else this.draw(true);this.run=false;this.frames=0;return}
  if(this.sharp){this.sharp=false;this.r.setPixelRatio(this.scale)}
  this.draw();requestAnimationFrame(this.loop)}
 step(dt){let busy=false;const k=1-Math.exp(-dt*7),J=this.J;
  for(let i=1;i<N;i++){const q=J[i],d=this.goal[i]-q.x;if(d){if(Math.abs(d)<.003)q.x=this.goal[i];else{q.x+=Math.sign(d)*Math.min(Math.abs(d),Math.max(Math.abs(d)*k,dt*.35));busy=true}this.shadowDirty=true}const e=this.dim[i]-q.z;if(e){if(Math.abs(e)<.01)q.z=this.dim[i];else{q.z+=e*k;busy=true}}}
  J[0].z+=(this.dim[0]-J[0].z)*k;if(Math.abs(this.dim[0]-J[0].z)>.01)busy=true;else J[0].z=this.dim[0];
  const e=this.eveGoal-this.eve;if(e){if(Math.abs(e)<.004)this.eve=this.eveGoal;else{this.eve+=e*(1-Math.exp(-dt*4));busy=true}}
  const lg=this.inProgress&&!this.lift?1:0;if(Math.abs(lg-this.laser)>.01){this.laser+=(lg-this.laser)*k;busy=true}else this.laser=lg;return busy}
 draw(final){const U=this.U,J=this.J,v=this.eve,p=this.pose,c=this.cam;
  U.uStage.value.set(J[IDX.paint].x*1.02,J[IDX.screed].x,J[IDX.ceiling].x,v);U.uLaser.value.x=this.laser;
  this.hemi.intensity=(coarse?2.55*(1-.58*v):1.02*(1-.79*v));this.sun.intensity=2.15-2.05*v;this.scene.environmentIntensity=1-.72*v;
  const s=this.mesh.sign;if(s){const q=J[IDX.signage];s.visible=q.x>.6&&q.z<.5;s.position.y=this.P.sign.y+q.y;this.signMat.opacity=clamp((q.x-.6)*2.5)}
  this.mesh.lid.visible=this.lift<.02;
  const near=p.p.y>8?p.p.y*.2:.06;if(c.near!==near||c.fov!==p.fov||this.asp!==c.aspect||this.sx!==p.sx||this.sy!==p.sy){c.near=near;c.fov=p.fov;this.asp=c.aspect;this.sx=p.sx;this.sy=p.sy;c.updateProjectionMatrix();c.projectionMatrix.elements[8]=-p.sx;c.projectionMatrix.elements[9]=-p.sy;c.projectionMatrixInverse.copy(c.projectionMatrix).invert()}
  c.position.copy(p.p);c.lookAt(p.t);
  if(this.shadowDirty&&(final||this.frames%3===0)){this.r.shadowMap.needsUpdate=true;this.shadowDirty=false}
  this.r.render(this.scene,c);this.stats.frames++;this.stats.info=this.r.info.render;this.onafter&&this.onafter()}
 drawNow(){if(this.P&&!this.lost){this.draw(true);this.wake()}}
 snapshot(){this.drawNow();return this.canvas.toDataURL('image/jpeg',.92)}
}
export const mixPose=(a,b,k)=>({p:a.p.clone().lerp(b.p,k),t:a.t.clone().lerp(b.t,k),fov:a.fov+(b.fov-a.fov)*k,sx:a.sx+(b.sx-a.sx)*k,sy:a.sy+(b.sy-a.sy)*k});
