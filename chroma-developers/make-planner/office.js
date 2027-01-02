import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const phone=matchMedia('(max-width:900px), (pointer:coarse)').matches;
const RED=0x761a2c;
const cv=(w,h,draw,rx=1,ry=1)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;return t};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

const TEX={
 oak:()=>cv(512,512,(x)=>{for(let r=0;r<16;r++){let p=-rnd()*200;while(p<512){const w=120+rnd()*180;x.fillStyle=`hsl(${30+rnd()*6},${48+rnd()*10}%,${49+rnd()*13}%)`;x.fillRect(p,r*32,w-2,31);p+=w}}}),
 carpet:()=>cv(256,256,(x)=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=(i+j)%2?'#77726f':'#8b8582';x.fillRect(i*64,j*64,63,63)}}),
 porcelain:()=>cv(256,256,(x)=>{x.fillStyle='#c9c4bc';x.fillRect(0,0,256,256);x.fillStyle='#e6e2da';x.fillRect(2,2,252,252);for(let i=0;i<60;i++){x.fillStyle='rgba(150,140,130,.08)';x.beginPath();x.arc(rnd()*256,rnd()*256,8+rnd()*30,0,7);x.fill()}}),
 concrete:(a)=>cv(256,256,(x)=>{x.fillStyle=a;x.fillRect(0,0,256,256);for(let i=0;i<300;i++){x.fillStyle=rnd()>.5?'rgba(255,248,236,.08)':'rgba(90,80,70,.07)';x.beginPath();x.arc(rnd()*256,rnd()*256,3+rnd()*18,0,7);x.fill()}}),
};
const logoTex=()=>cv(512,192,(x)=>{x.fillStyle='#761a2c';x.fillRect(0,0,512,192);x.fillStyle='#fff';x.font='700 80px Montserrat,Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('Your logo',256,100)});

// same planner, without the picture, on devices that cannot draw 3D
export function makeOffice(canvas,opts){
 try{return new Office(canvas,opts)}catch(e){
  canvas.replaceWith(Object.assign(document.createElement('p'),{className:'note no3d',textContent:'The 3D view is not available on this device. Your plan, dates and message still work.'}));
  const n=()=>{};return {canvas,desks:0,seats:0,logo:{map:{dispose:n}},build:n,draw:n,tick:n,redrawLogo:n,zoom:n,reset:n,mode:n,goto:n,night:n,snapshot:()=>''}}
}
export class Office{
 constructor(canvas,{interactive=true,spin=false}={}){
  this.canvas=canvas;this.spin=spin;
  const r=this.r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  r.setPixelRatio(Math.min(devicePixelRatio,phone?1.5:2));
  r.shadowMap.enabled=!phone;r.shadowMap.type=THREE.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
  this.scene=new THREE.Scene();this.cam=new THREE.PerspectiveCamera(28,1,.1,200);
  this.hemi=new THREE.HemisphereLight(0xfff6ea,0x8a7a6c,1.9);this.sun=new THREE.DirectionalLight(0xfff1de,1.7);
  this.sun.position.set(6,12,7);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);
  Object.assign(this.sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12});this.sun.shadow.bias=-.0004;
  this.sun.shadow.normalBias=.03;
  this.scene.add(this.hemi,this.sun);
  const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.8,...o});
  this.tex={oak:TEX.oak(),carpet:TEX.carpet(),porcelain:TEX.porcelain(),slab:TEX.concrete('#c9bfb2'),screed:TEX.concrete('#b9b3aa')};
  this.m={raw:M(0xb2a698),paint:M(0xeee6d8),joinery:M(RED,{roughness:.55}),cap:M(0x241a18),white:M(0xf4f1ec),
   wood:M(0xd2a56a),walnut:M(0x7a4526),leather:M(0x6b2a1c,{roughness:.5}),black:M(0x1c1a1a,{roughness:.5}),chair:M(0x453a34),
   steel:M(0xa9adb0,{metalness:.7,roughness:.35}),red:M(0xb3202e),blue:M(0x2f6f9f),orange:M(0xd9772b),cyan:M(0x2c8f8f),
   green:M(0x2f6b3a),leaf:M(0x3d8247),pot:M(0xeeeae4),board:M(0xbfb8ae),protect:M(0x3f79a8),tile:M(0x8d837a),tile2:M(0xeae6df),
   glass:new THREE.MeshStandardMaterial({color:0xbfd8e2,transparent:true,opacity:.24,roughness:.08,metalness:.2,depthWrite:false}),
   win:M(0xbcd3dd,{emissive:0x8fb4c4,emissiveIntensity:.35}),glow:M(0xffe9c2,{emissive:0xffd48a,emissiveIntensity:.9}),
   screen:M(0x10131a,{emissive:0x2a3a55,emissiveIntensity:.5}),fabric:M(0x9a8f84),blind:M(0xe7e0d2)};
  this.logo=new THREE.MeshBasicMaterial({map:logoTex()});
  this.redrawLogo=()=>{this.logo.map.dispose();this.logo.map=logoTex();this.draw()};
  this.root=new THREE.Group();this.scene.add(this.root);
  this.view={az:.62,el:.72,zoom:1,mode:'iso',yaw:0,pitch:-.08,pos:new THREE.Vector3(0,1.6,0)};
  this.shown=new Set();this.anim=new Map();this.size=1100;
  if(interactive)this.controls();
  new ResizeObserver(()=>this.resize()).observe(canvas.parentElement);
  this.visible=true;new IntersectionObserver(e=>{this.visible=e[0].isIntersecting;if(this.visible)this.draw()}).observe(canvas);
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>this.build(this.state));
  this.resize();
 }
 // ---------- geometry helpers: parts are merged per material, so each job costs a few draw calls ----------
 box(g,m,x,y,z,w,h,d,ry=0){const q=new THREE.BoxGeometry(w,h,d);if(ry)q.rotateY(ry);q.translate(x,y,z);this.push(g,m,q)}
 cyl(g,m,x,y,z,r,h,seg=12,axis='y',r2=r){const q=new THREE.CylinderGeometry(r,r2,h,seg);if(axis==='x')q.rotateZ(Math.PI/2);if(axis==='z')q.rotateX(Math.PI/2);q.translate(x,y,z);this.push(g,m,q)}
 ball(g,m,x,y,z,r){const q=new THREE.IcosahedronGeometry(r,1);q.translate(x,y,z);this.push(g,m,q)}
 push(g,m,q){if(!this.parts.has(g))this.parts.set(g,new Map());const t=this.parts.get(g);if(!t.has(m))t.set(m,[]);t.get(m).push(q.index?q.toNonIndexed():q)}
 chair(g,x,z,face=0,m=this.m.chair){const c=Math.cos(face),s=Math.sin(face),P=(dx,dz)=>[x+dx*c+dz*s,z-dx*s+dz*c];
  this.box(g,m,x,.47,z,.46,.07,.46,face);let p=P(0,.22);this.box(g,m,p[0],.78,p[1],.42,.5,.07,face);
  this.cyl(g,this.m.black,x,.26,z,.035,.4,6);for(let i=0;i<5;i++){const a=i*1.2566;this.box(g,this.m.black,x+Math.cos(a)*.14,.07,z+Math.sin(a)*.14,.28,.035,.045,-a)}}
 plant(g,x,z,s=1){this.cyl(g,this.m.pot,x,.2*s,z,.17*s,.4*s,14,'y',.12*s);this.cyl(g,this.m.walnut,x,.62*s,z,.02*s,.6*s,6);
  for(let i=0;i<22;i++){const a=i*2.4,rr=.08+((i*37)%17)/80;this.ball(g,i%2?this.m.green:this.m.leaf,x+Math.cos(a)*rr*s,(.8+((i*13)%11)/18)*s,z+Math.sin(a)*rr*s,.1*s)}}

 build(state){
  this.state=state;if(!state)return;
  const {size,jobs,floor='oak',joinery='#761a2c',wall='#eee6d8'}=state;
  this.root.traverse(o=>{if(o.geometry)o.geometry.dispose()});this.root.clear();this.parts=new Map();seed=11;
  const m=this.m;m.joinery.color.set(joinery);m.paint.color.set(wall);
  const A=size*.0929,W=Math.sqrt(A*1.5),D=A/W;this.W=W;this.D=D;this.size=size;
  const L=-W/2,R=W/2,B=-D/2,F=D/2,H=2.7;const has=id=>jobs.has(id);
  const mw=Math.max(2.5,Math.min(W*.27,4.2)),mx=R-mw,md=Math.max(2.9,Math.min(D*.55,4.6)),mz=B+md;
  this.rooms={meeting:[mx+mw/2,B+md/2],mx,mz,L,R,B,F};
  const wm=has('paint')?m.paint:m.raw;
  // floor and shell
  const fl=new THREE.MeshStandardMaterial({roughness:.75});
  const t=has('floor')?this.tex[floor]:has('screed')?this.tex.screed:this.tex.slab;
  t.repeat.set(W/(floor==='oak'&&has('floor')?3.2:2.4),D/(floor==='oak'&&has('floor')?3.2:2.4));fl.map=t;fl.roughness=floor==='porcelain'&&has('floor')?.3:.75;
  const slab=new THREE.Mesh(new THREE.BoxGeometry(W,.18,D),[m.raw,m.raw,fl,m.raw,m.raw,m.raw]);slab.position.y=-.09;slab.receiveShadow=true;this.root.add(slab);
  this.box('shell',m.joinery,0,-.02,F+.012,W,.035,.02);this.box('shell',m.joinery,R+.012,-.02,0,.02,.035,D);
  this.box('shell',wm,L-.07,H/2,0,.14,H,D+.28);this.box('shell',wm,0,H/2,B-.07,W,H,.14);
  this.box('shell',m.cap,L-.07,H+.025,0,.16,.05,D+.3);this.box('shell',m.cap,0,H+.025,B-.07,W,.05,.16);
  const wz=.55,ww=Math.min(D*.36,2.6);
  this.box('shell',m.win,L+.01,1.55,wz,.02,1.15,ww);for(const z of [wz-ww/2,wz,wz+ww/2])this.box('shell',m.black,L+.03,1.55,z,.03,1.2,.05);
  for(const y of [.97,2.13])this.box('shell',m.black,L+.03,y,wz,.03,.05,ww+.05);
  if(has('protect')&&!has('floor')){for(let x=L+.6;x<R;x+=1.2)this.box('protect',m.red,x,.004,0,.012,.008,D);for(let z=B+.6;z<F;z+=1.2)this.box('protect',m.red,0,.004,z,W,.008,.012);}
  if(has('water')&&!has('floor'))this.box('water',m.protect,L+.5,.006,B+D*.22,1,.012,D*.44);
  if(has('raised')&&!has('floor'))for(let x=L+.45;x<mx;x+=.6)for(let z=B+.45;z<F;z+=.6)this.box('raised',m.steel,x,.03,z,.08,.06,.08);
  // services on floor, then hidden by the finish
  if(!has('floor')){
   if(has('power'))for(let z=B+1;z<F-.3;z+=1.1)this.box('power',m.orange,0,.02,z,W-.5,.025,.035);
   if(has('data'))for(let x=L+1.3;x<mx;x+=1.5)this.box('data',m.cyan,x,.035,.2,.03,.025,D-.8);
  }
  if(has('power')&&!has('paint'))for(let x=L+1;x<R;x+=1.6){this.box('power',m.orange,x,1.2,B+.012,.025,1.9,.02);this.box('power',m.black,x,.35,B+.02,.14,.1,.03)}
  if(has('plumb'))for(const [x,mm] of [[L+.12,m.blue],[L+.22,m.red]]){this.box('plumb',mm,x,.55,B+.03,.04,1.1,.04);this.box('plumb',mm,(L+x)/2,1.08,B+.03,x-L,.04,.04)}
  // partitions
  const wallM=wm, dz=B+md*.55;
  if(has('gypsum')){this.box('gypsum',wallM,mx,H*.48,(B+mz)/2-.0,.12,H*.96,md);}
  if(has('glass')){const gy=1.2,door=.95,x0=mx+door;
   this.box('glass',m.glass,(x0+R)/2,gy,mz,R-x0,2.35,.025);
   for(let x=x0;x<=R+.01;x+=(R-x0)/3)this.box('glass',m.black,Math.min(x,R-.02),gy,mz,.045,2.4,.06);
   for(const y of [.03,.85,1.65,2.38])this.box('glass',m.black,(mx+R)/2,y,mz,mw,.05,.06);this.box('glass',m.black,mx+.02,gy,mz,.05,2.4,.07);}
  if(has('doors')){const a=-1.15,dw=.9;this.box('doors',m.wood,mx+Math.cos(a)*dw/2+.03,1.07,mz-Math.sin(a)*dw/2,dw,2.12,.05,a);this.box('doors',m.black,mx+Math.cos(a)*(dw-.12)+.08,1.02,mz-Math.sin(a)*(dw-.12),.04,.3,.06,a);}
  const slatW=mx-L-3.1;
  if(has('acoustic')){this.box('acoustic',m.walnut,mx-slatW/2-.15,1.35,B+.015,slatW,2.5,.03);for(let x=mx-slatW-.12;x<mx-.18;x+=.13)this.box('acoustic',m.wood,x,1.35,B+.05,.06,2.5,.05)}
  if(has('signage'))this.box('signage',this.logo,mx-slatW/2-.15,1.78,B+.1,Math.min(1.5,slatW*.6),.55,.03);
  // ceiling work (open cutaway: perimeter bulkheads and cove light)
  if(has('ceiling')){this.box('ceiling',m.paint,(mx+R)/2,2.52,B+.2,mw,.24,.4);this.box('ceiling',m.glow,(mx+R)/2,2.39,B+.36,mw-.1,.025,.05);
   this.box('ceiling',m.paint,L+.17,2.52,0,.34,.24,D);this.box('ceiling',m.glow,L+.31,2.39,0,.05,.025,D-.1);}
  if(has('ac')){const z=B+.62;this.cyl('ac',m.steel,(L+mx)/2,2.56,z,.15,mx-L-.4,14,'x');this.cyl('ac',m.steel,(mx+R)/2+.1,2.56,B+D*.24,.15,mw-.5,14,'x');
   for(let x=L+.9;x<mx-.4;x+=1.1){this.cyl('ac',m.cap,x,2.56,z,.158,.04,14,'x');this.box('ac',m.black,x+.5,2.41,z,.3,.06,.16)}}
  if(has('fire')){for(const z of [B+1,B+D*.62])this.cyl('fire',m.red,0,2.62,z,.022,W-.3,6,'x');this.cyl('fire',m.red,L+.5,2.62,0,.022,D-.3,6,'z');
   for(let x=L+1.1;x<R;x+=1.7)for(const z of [B+1,B+D*.62]){this.cyl('fire',m.red,x,2.54,z,.012,.16,5);this.cyl('fire',m.steel,x,2.46,z,.035,.03,8)}}
  // desks
  const pantryW=Math.min(D*.5,3.2);
  const cols=Math.max(1,Math.min(Math.round(size/370),Math.floor((mx-L-2.6)/1.25))),rows=size>=1500?3:2;
  const dx0=L+1.55+((mx-L-2.4)-cols*1.25)/2+.5,dzs=[B+1.8,B+4,B+6.2].slice(0,rows).filter((z,i)=>!i||z+.9<F-1.5);
  this.seats=Math.max(4,Math.min(10,2*Math.floor((md-1)/.75)));
  for(const z of dzs){
   for(let i=0;i<cols;i++){const x=dx0+i*1.25;
    if(has('desks')){for(const s of [-1,1]){const zz=z+s*.34;this.box('desks',m.wood,x,.74,zz,1.2,.04,.64);
       for(const px of [-.56,.56])this.box('desks',m.white,x+px,.36,zz+s*.27,.05,.72,.05);
       this.box('desks',m.black,x,1.08,z+s*.13,.56,.33,.03);this.box('desks',m.screen,x,1.08,z+s*.149,.52,.29,.008);this.box('desks',m.black,x,.85,z+s*.13,.05,.16,.04);
       this.box('desks',m.black,x,.775,z+s*.47,.42,.018,.14);this.chair('desks',x,z+s*.95,s>0?0:Math.PI)}
      this.box('desks',m.joinery,x,.93,z,1.2,.36,.035)}
    if(has('lights')){this.box('lights',m.black,x,2.25,z,1.22,.055,.09);this.box('lights',m.glow,x,2.217,z,1.18,.012,.065);if(i%2===0)this.box('lights',m.black,x,2.52,z,.012,.5,.012)}
   }}
  this.desks=cols*dzs.length*2;
  if(has('lights'))for(const x of [mx+mw*.33,mx+mw*.67]){this.box('lights',m.black,x,2.45,B+md/2,.01,.55,.01);this.ball('lights',m.glow,x,2.1,B+md/2,.13)}
  // pantry along the left wall, back corner
  const pz=B+pantryW/2+.15;
  if(has('pantry')){this.box('pantry',m.joinery,L+.33,.44,pz,.6,.88,pantryW);this.box('pantry',m.white,L+.34,.91,pz,.66,.05,pantryW+.04);
   for(let z=pz-pantryW/2+.6;z<pz+pantryW/2;z+=.6)this.box('pantry',m.steel,L+.64,.6,z-.3,.015,.18,.03);
   this.box('pantry',m.steel,L+.32,.945,pz+.3,.4,.012,.45);this.cyl('pantry',m.steel,L+.16,1.08,pz+.3,.018,.26,6);this.box('pantry',m.black,L+.25,1.09,pz-pantryW/2+.35,.28,.32,.26);
   const fx=L+1.4;this.box('pantry',m.black,fx,1,B+.34,.68,2,.62);for(let y=.35;y<1.8;y+=.28)this.box('pantry',m.steel,fx,y,B+.66,.5,.025,.012);}
  if(has('shelves')){for(const y of [1.55,1.95]){this.box('shelves',m.wood,L+.18,y,pz,.32,.04,pantryW-.2);
     for(let z=pz-pantryW/2+.25;z<pz+pantryW/2-.2;z+=.16)if(rnd()>.4){const h=.14+rnd()*.16;this.box('shelves',[m.joinery,m.white,m.black,m.fabric][(rnd()*4)|0],L+.18,y+.02+h/2,z,.2,h,.09)}}}
  // reception
  const rx=L+W*.56,rz=F-1.15;
  if(has('reception')){this.box('reception',m.joinery,rx,.52,rz,1.7,1.04,.16);this.box('reception',m.joinery,rx+.79,.52,rz-.38,.14,1.04,.6);this.box('reception',m.wood,rx-.79,.52,rz-.38,.14,1.04,.6);
   for(let x=rx-.72;x<=rx+.72;x+=.14)this.box('reception',m.wood,x,.52,rz+.1,.055,.98,.04);this.box('reception',m.white,rx,1.08,rz+.02,1.82,.06,.34);
   this.box('reception',m.wood,rx,.74,rz-.34,1.44,.04,.52);this.chair('reception',rx,rz-.75,Math.PI)}
  // meeting room
  const cx=mx+mw/2,cz=B+md*.52,tl=Math.min(md-1.2,2.6);
  if(has('meeting')){this.box('meeting',m.wood,cx,.75,cz,.95,.05,tl);this.box('meeting',m.white,cx,.38,cz,.12,.7,tl*.6);
   const n=this.seats/2;for(let i=0;i<n;i++){const z=cz-tl/2+(i+.5)*tl/n;this.chair('meeting',cx-.78,z,-Math.PI/2,m.fabric);this.chair('meeting',cx+.78,z,Math.PI/2,m.fabric)}}
  if(has('screen')){this.box('screen',m.black,R-.05-.9,1.45,B+.05,1.35,.78,.05);this.box('screen',m.screen,R-.95,1.45,B+.079,1.29,.72,.006)}
  if(has('cctv')){for(const [x,z] of [[L+.2,B+.2],[mx-.15,B+.2]]){this.box('cctv',m.white,x,2.3,z,.16,.12,.16);this.ball('cctv',m.black,x,2.22,z,.06)}this.box('cctv',m.black,mx-.09,1.15,mz+.02,.05,.22,.14)}
  if(has('data')){this.box('data',m.black,L+.2,2.05,F-.6,.18,.4,.5);this.box('data',m.cyan,L+.3,2.1,F-.6,.01,.03,.4)}
  if(has('blinds')){this.box('blinds',m.blind,L+.06,1.9,wz,.03,.55,ww+.1);this.box('blinds',m.white,L+.07,2.2,wz,.09,.09,ww+.14)}
  if(has('lounge')){const gx=R-1.25,gz=F-1.15;for(let i=0;i<6;i++)for(let j=0;j<5;j++)this.box('lounge',(i+j)%2?m.tile:m.tile2,gx-.9+i*.36,.006,gz-.72+j*.36,.36,.012,.36);
   for(const [x,z,a] of [[gx-.45,gz-.15,-.55],[gx+.5,gz-.15,.65]]){this.box('lounge',m.leather,x,.42,z,.6,.16,.6,a);this.box('lounge',m.leather,x+Math.sin(a)*-.3,.82,z-Math.cos(a)*.3,.56,.7,.13,a);
    for(const s of [-1,1])this.box('lounge',m.wood,x+Math.cos(a)*.33*s,.57,z-Math.sin(a)*.33*s,.07,.07,.62,a);this.cyl('lounge',m.black,x,.2,z,.05,.3,6);this.box('lounge',m.black,x,.04,z,.55,.05,.07,a+.78);this.box('lounge',m.black,x,.04,z,.55,.05,.07,a-.78)}
   this.cyl('lounge',m.wood,gx+.03,.4,gz+.5,.26,.05,20);this.cyl('lounge',m.black,gx+.03,.2,gz+.5,.08,.36,10)}
  if(has('plants')){this.plant('plants',L+.35,F-.45);this.plant('plants',R-.35,mz+.35);this.plant('plants',R-.4,B+.4,1.05);this.ball('plants',m.leaf,L+.35,1.02,pz-.35,.09)}
  // site kit shows while work is in progress
  if(state.inProgress){this.box('kit',m.board,L+.9,.09,F-.7,1.2,.16,.6,.25);this.box('kit',m.orange,L+2,.18,F-.55,.45,.34,.3);
   for(const s of [-.25,.25])this.box('kit',m.steel,L+2.7+s,.55,F-.8,.05,1.1,.05);for(let y=.25;y<1.1;y+=.25)this.box('kit',m.steel,L+2.7,y,F-.8,.5,.04,.12)}
  // merge
  const fresh=[],names=new Set(this.parts.keys());
  if(phone){const all=new Map();for(const [g,mats] of this.parts)if(g!=='kit'&&g!=='shell'&&(this.shown.has(g)||!this.ready)){for(const [k,l] of mats){if(!all.has(k))all.set(k,[]);all.get(k).push(...l)}this.parts.delete(g)}
   const sh=this.parts.get('shell');for(const [k,l] of sh){if(!all.has(k))all.set(k,[]);all.get(k).push(...l)}this.parts.delete('shell');this.parts.set('settled',all)}
  for(const [g,mats] of this.parts){const grp=new THREE.Group();grp.name=g;
   for(const [mat,list] of mats){const mesh=new THREE.Mesh(mergeGeometries(list),mat);mesh.castShadow=mat!==m.glass&&g!=='shell'&&g!=='ceiling';mesh.receiveShadow=mat!==m.glow;grp.add(mesh);list.forEach(q=>q.dispose())}
   this.root.add(grp);if(!this.shown.has(g)&&this.ready&&g!=='kit'&&g!=='settled')fresh.push(grp)}
  this.shown=names;this.ready=true;
  const now=performance.now();this.anim.clear();fresh.forEach(g=>{g.position.y=.6;this.anim.set(g,now)});
  // walls shown only when walking inside
  this.extra=new THREE.Group();const e1=new THREE.Mesh(new THREE.BoxGeometry(W,H,.1),wm),e2=new THREE.Mesh(new THREE.BoxGeometry(.1,H,D),wm),
   c=new THREE.Mesh(new THREE.PlaneGeometry(W,D),m.white);e1.position.set(0,H/2,F+.05);e2.position.set(R+.05,H/2,0);c.rotation.x=Math.PI/2;c.position.y=2.72;
  this.extra.add(e1,e2,c);this.extra.visible=this.view.mode==='walk';this.root.add(this.extra);
  this.r.shadowMap.needsUpdate=true;this.draw();
 }
 night(on){this.hemi.intensity=on?.9:1.9;this.sun.intensity=on?.25:1.7;this.sun.color.set(on?0x9db4ff:0xfff1de);
  this.m.glow.emissiveIntensity=on?2.2:.9;this.m.win.emissive.set(on?0x16213d:0x8fb4c4);this.m.win.color.set(on?0x1b2744:0xbcd3dd);this.m.screen.emissiveIntensity=on?1.4:.5;this.draw()}
 mode(k){const v=this.view;v.mode=k;v.zoom=1;if(k==='iso'){v.az=.62;v.el=.72}if(k==='plan'){v.az=0;v.el=1.5697}
  if(this.extra)this.extra.visible=k==='walk';if(k==='walk')this.goto('entry',true);this.r.shadowMap.needsUpdate=true;this.cam.fov=k==='walk'?70:k==='plan'?8:28;this.resize()}
 goto(spot,jump){const q=this.rooms,v=this.view;const S={entry:[q.R-1.6,q.F-.35,.62],reception:[q.L+this.W*.56+.3,q.F-.25,.05],desks:[q.L+1.2,q.F-1.2,-.75],
   meeting:[q.mx+.35,q.mz-.3,-.45],pantry:[q.L+2.6,q.B+2.6,.85],lounge:[q.R-1.9,q.F-3.3,-2.86,-.4]}[spot];
  const to=new THREE.Vector3(S[0],1.6,S[1]);if(jump){v.pos.copy(to);v.yaw=S[2];v.pitch=S[3]||-.12;this.fly=null;this.draw();return}
  this.fly={t:performance.now(),p:v.pos.clone(),y:v.yaw,to,ty:S[2],x:v.pitch,tx:S[3]||-.12};this.tick()}
 zoom(k){this.view.zoom=Math.max(.6,Math.min(2.4,this.view.zoom*k));this.draw()}
 reset(){this.mode(this.view.mode)}
 controls(){const c=this.canvas,pts=new Map();let pinch=0;
  c.addEventListener('pointerdown',e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture(e.pointerId)});
  const up=e=>{pts.delete(e.pointerId);pinch=0};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
  c.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;const v=this.view;
   if(pts.size===2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)this.zoom(d/pinch);pinch=d;return}
   if(v.mode==='walk'){v.yaw+=dx*.005;v.pitch=Math.max(-.7,Math.min(.5,v.pitch+dy*.004));this.fly=null}
   else{v.az=Math.max(-.3,Math.min(1.45,v.az-dx*.006));v.el=Math.max(.35,Math.min(1.5697,v.el+dy*.004))}this.draw()});
 }
 resize(){const p=this.canvas.parentElement,w=p.clientWidth,h=p.clientHeight;if(!w||!h)return;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.draw()}
 draw(){if(!this.pending){this.pending=true;requestAnimationFrame(()=>{this.pending=false;this.render()})}}
 tick(){if(this.looping)return;this.looping=true;const f=()=>{const busy=this.anim.size||this.fly||(this.spin&&this.visible&&!document.hidden);this.render();if(busy)requestAnimationFrame(f);else this.looping=false};requestAnimationFrame(f)}
 render(){if(!this.visible||!this.W)return;const now=performance.now(),v=this.view;
  if(this.anim.size){for(const [g,t] of this.anim){const k=Math.min(1,(now-t)/420);g.position.y=.6*Math.pow(1-k,3);if(k===1)this.anim.delete(g)}this.r.shadowMap.needsUpdate=true;this.tick()}
  if(v.mode==='walk'){if(this.fly){const f=this.fly,k=Math.min(1,(now-f.t)/1400),s=k*k*(3-2*k);v.pos.lerpVectors(f.p,f.to,s);v.yaw=f.y+(f.ty-f.y)*s;v.pitch=f.x+(f.tx-f.x)*s;if(k===1)this.fly=null}
   this.cam.position.copy(v.pos);this.cam.rotation.set(v.pitch,v.yaw,0,'YXZ')}
  else{const az=v.az+(this.spin?Math.sin(now/9000)*.28:0),el=v.el,ty=v.mode==='plan'?0:.75,t=Math.tan(this.cam.fov*Math.PI/360),asp=this.cam.aspect;
   const d=new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),r=new THREE.Vector3(Math.cos(az),0,-Math.sin(az)),u=new THREE.Vector3().crossVectors(d,r),p=new THREE.Vector3();
   let dist=0;for(let i=0;i<8;i++){p.set((i&1?.5:-.5)*this.W+(i&1?.05:-.15),(i&2?2.75:-.18)-ty,(i&4?.5:-.5)*this.D+(i&4?.05:-.15));dist=Math.max(dist,p.dot(d)+Math.max(Math.abs(p.dot(r))/(t*asp),Math.abs(p.dot(u))/t))}
   dist*=1.04/v.zoom;this.cam.position.copy(d).multiplyScalar(dist);this.cam.position.y+=ty;this.cam.lookAt(0,ty,0)}
  this.r.render(this.scene,this.cam)}
 snapshot(){const v=this.visible;this.visible=true;this.render();this.visible=v;return this.canvas.toDataURL('image/png')}
}
