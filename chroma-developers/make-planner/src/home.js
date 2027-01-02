import {$,$$} from './common.js';
import {ALL,GROUPS,PRESETS,FLOORS} from './data.js';
import {planSVG} from './plan.js';
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,root=document.documentElement;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),inv=(a,b,v)=>clamp((v-a)/(b-a)),ease=k=>k*k*(3-2*k);

// ---------- opening: never holds the page for the 3D for more than a moment
const intro=$('#intro');let introDone=false;const waiting=[];
const lift=()=>{if(introDone)return;introDone=true;intro.classList.add('off');waiting.forEach(f=>f());setTimeout(()=>intro.remove(),1000)};
let seen=still;try{seen=seen||sessionStorage.getItem('mk')==='1';sessionStorage.setItem('mk','1')}catch{}
if(seen||scrollY>40||location.hash){intro.style.display='none';introDone=true}else{setTimeout(lift,1750);['keydown','wheel','touchmove'].forEach(k=>addEventListener(k,lift,{once:true,passive:true}))}
intro.onclick=lift;

// ---------- size picker with a live drawn plan
const range=$('#size'),draw=()=>{const v=+range.value,{P,svg}=planSVG(v);$('#plan').innerHTML=svg;$('#sz').textContent=v.toLocaleString('en-US');range.style.setProperty('--p',(v-400)/14+'%');
 $('#sz-note').textContent=`About ${Math.round(v*.0929)} m², with room for ${P.deskCount} desks and ${P.seats} meeting seats in this layout.`;$('#sz-go').href='planner.html#s='+v;$('#sz-go').textContent=`Plan ${v.toLocaleString('en-US')} sq ft`};
let q=0;range.oninput=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;draw()})};draw();

// ---------- the stage
const track=$('#track'),chapters=$$('.ch'),day=$('#day'),onsite=$('#onsite'),bar=$('#bar'),full=new Set(PRESETS.full);
const CH=[[-1,.045],[.09,.145],[.165,.5],[.585,.64],[.67,.725],[.755,.8],[.82,.885],[.94,2]];
let stage=null,cur=0,target=0,top=0,len=1,lastDay=-1,lastCh=-1,walkBar=false,keys=[],solo=null;
const frame=$('#track .stage');let wide=innerWidth;
const measure=()=>{top=track.offsetTop;len=Math.max(1,track.offsetHeight-frame.offsetHeight);
 if(innerWidth!==wide){wide=innerWidth;if(spot>0&&spot<1)scrollTo(0,top+spot*len)} // turning the phone keeps your place in the walk
 read()};
// reduced motion: the camera does not travel, each chapter simply shows its own view
const STOPS=[[.067,0],[.155,.12],[.54,0],[.655,.615],[.74,.7],[.81,.78],[.91,.86],[2,.97]];
const snap=t=>{if(!still)return t;const i=STOPS.findIndex(s=>t<s[0]);return i===2?clamp(Math.round(t*20)/20,.2,.495):STOPS[i][1]};
let spot=0;const read=()=>{if(innerWidth===wide)spot=(scrollY-top)/len;target=snap(clamp((scrollY-top)/len));if(stage&&Math.abs(target-cur)>1e-5)stage.wake();if(!stage)text(target)};
addEventListener('scroll',read,{passive:true});addEventListener('resize',measure);

function text(t){
 let n=CH.findIndex(c=>t>=c[0]&&t<c[1]);if(n!==lastCh){lastCh=n;chapters.forEach((c,i)=>{const on=i===n;c.classList.toggle('on',on);c.inert=!on})}
 const d=dayAt(t),k=Math.round(d);if(k!==lastDay){lastDay=k;day.textContent=String(k).padStart(2,'0');
  const on=ALL.filter(j=>full.has(j.id)&&j.s&&j.s<=k&&j.e>=k);onsite.replaceChildren(...(k?on.slice(0,5):[]).map(j=>Object.assign(document.createElement('li'),{textContent:j.name})))}
 const w=t>.545&&t<.945;if(w!==walkBar){walkBar=w;$('header').classList.toggle('solid-bar',w)}
 bar.style.transform=`scaleX(${d/30})`}
const dayAt=t=>t<.16?30*(1-ease(inv(.045,.125,t))):30*inv(.16,.5,t);

function poses(){const s=stage,w=s.w,h=s.h,port=w/h<.85,mid=w<1000&&!port,tight=w<1200,el=i=>chapters[i],head=$('header').offsetHeight+6,
  band=(y0,y1,q=1)=>({pad:[q,Math.max(.13,(y1-y0)/h)],sy:1-(y0+y1)/h}), // on tall screens the model fills the gap the words leave
  a=port?band(el(0).offsetTop+el(0).offsetHeight+10,h-14,1.02):mid?{pad:[.54,.86],sx:.43}:{pad:[.58,.84],sx:.4,sy:-.03},
  c=port?band(head,Math.min(el(2).offsetTop,el(1).offsetTop)-8):{pad:[.66,.82],sx:.3},x=port?{...band(head,el(7).offsetTop-8,.98),top:7.2}:{pad:[tight?.5:.54,.94],sx:tight?.48:.42,sy:-.03,top:7.2},P=s.P,fv=port?78:64;
 const E=(x,z,yaw,pi,f=fv,y)=>s.eye(x,z,yaw,pi,f,y),sp=k=>s.spot(k,fv),fin=E(P.mx-.55,P.mz+1.15,port?.32:.62,port?-.22:-.1),door=E(P.ex-.05,P.F+(port?2.5:1.75),0,-.1);
 if(port)fin.sy=1-(head+el(6).offsetTop)/h;
 return [[0,s.isoPose(.66,port?.8:.6,a)],[.045,s.isoPose(.7,port?.8:.62,a)],[.13,s.isoPose(1.02,.82,c)],[.34,s.isoPose(.5,.66,c)],[.5,s.isoPose(.16,.46,c)],
  [.56,E(P.ex,P.F+4.2,0,-.16,50,2.4)],[.595,door],[.64,door],[.66,sp('entry')],[.68,sp('desks')],[.725,sp('desks')],[.742,E(P.mx+.62,P.mz+1,-.3,-.1)],[.76,sp('meeting')],[.8,sp('meeting')],
  [.815,E(P.mx+.62,P.mz+1,-.25,-.12)],[.835,fin],[.885,fin],[.9,E(P.ex,P.F+1.5,.08,-.08,58,1.62)],[.92,E(P.ex+1,P.F+6.5,.1,-.35,46,5)],[.945,s.isoPose(.62,.36,x)],[1,s.isoPose(.72,.4,x)]]}
let mix,from=null,now=null,glide=1;
function apply(t){
 const d=dayAt(t),ex=ease(inv(.905,.945,t)),extra=inv(.89,.93,t);
 stage.inProgress=d>.5&&d<29.6&&t>.1;
 stage.setJobs(j=>full.has(j.id)?(j.s?clamp((d-j.s+1)/(j.e-j.s+1)):1):extra,true);
 stage.evening(ease(inv(.805,.835,t))*(1-ease(inv(.89,.93,t))),true);
 if(stage.lift!==ex)stage.explode(ex);if(t<.93&&solo)pickGroup(null);
 let i=keys.findIndex(k=>k[0]>=t);if(i<1)i=i<0?keys.length:1;const A=keys[i-1],B=keys[Math.min(i,keys.length-1)];let po=mix(A[1],B[1],A===B?0:ease(inv(A[0],B[0],t)));if(glide<1)po=mix(from,po,ease(glide));now=po;stage.view(po);
 text(t)}
function pickGroup(g){solo=g;requestAnimationFrame(()=>{if(stage.w/stage.h>=.85||target<.93)return;from=now;glide=still?1:0;keys=poses();stage.wake()}); // opening a group moves the words, so the model moves with them
 stage.focus(!g||g==='handover'?null:j=>j.g===g);$$('#groups button').forEach(b=>{const on=b.dataset.g===g;b.setAttribute('aria-expanded',on)});}

const gl=$('#groups');GROUPS.forEach(([g,name,jobs])=>{const li=document.createElement('li'),b=document.createElement('button'),p=document.createElement('p');b.dataset.g=g;b.setAttribute('aria-expanded','false');b.innerHTML=`<span>${name}</span><b>${jobs.length}</b>`;p.textContent=jobs.map(j=>j[1]).join(', ')+'.';
 b.onclick=()=>{const k=solo===g?null:g;if(stage)pickGroup(k);else{solo=k;$$('#groups button').forEach(x=>x.setAttribute('aria-expanded',x.dataset.g===k))}};li.append(b,p);gl.append(li)});
$$('[data-floor]').forEach(b=>b.onclick=()=>{$$('[data-floor]').forEach(x=>x.setAttribute('aria-pressed',x===b));stage&&stage.finish({floor:b.dataset.floor})});
$$('[data-join]').forEach(b=>b.onclick=()=>{$$('[data-join]').forEach(x=>x.setAttribute('aria-pressed',x===b));stage&&stage.finish({joinery:b.dataset.join})});

measure();text(target);
import('./engine.js').then(({Stage,mixPose})=>{mix=mixPose;
 const svg=$('#logo-fill');stage=new Stage($('#c'),{logoPaths:{fill:[...svg.querySelectorAll('path')].map(p=>p.getAttribute('d')),stroke:$('#logo-line path').getAttribute('d')}});
 stage.setSize(1100);const re=()=>{keys=poses();apply(cur)};stage.onresize=()=>{measure();re()};cur=target;keys=poses();
 let t0=0;const play=()=>{t0=performance.now();stage.wake()};
 const opening=!introDone&&target<.01;if(opening){waiting.push(play);stage.setJobs(j=>j.s?0:1,true)}
 let first=true;
 stage.onframe=(dt,now)=>{
  if(opening&&target<.01&&cur<.01&&(!t0||now-t0<2300)){ // the office builds itself once behind the opening
   const k=t0?clamp((now-t0)/2200):0,e=1-Math.pow(1-k,2),d=30*e;stage.setJobs(j=>full.has(j.id)?(j.s?clamp((d-j.s+1)/(j.e-j.s+1)):1):0,true);stage.view(keys[0][1]);first=true;return !!t0}
  const dlt=target-cur,g=glide<1;if(g)glide=Math.min(1,glide+dt*2.6);if(!dlt&&!first&&!g)return false;first=false;if(still||Math.abs(dlt)<.00004)cur=target;else cur+=dlt*(1-Math.exp(-dt*9));apply(cur);return cur!==target||glide<1};
 stage.view(keys[0][1]);stage.step(0);stage.draw(true);$('#c').classList.add('ready');root.classList.add('has3d');window.__stage=stage;stage.wake();
}).catch(e=>{console.warn('3D view unavailable:',e.message);root.classList.add('no3d')});
