import {$,$$} from './common.js';
import {GROUPS,ALL,PRESETS,schedule,WA,PHONE,ADDRESS,FLOORS,FLOOR_SW,JOIN,WALLS} from './data.js';
import {layout} from './layout.js';
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const DAY=864e5,today=new Date();today.setHours(12,0,0,0);
const add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x},fmt=(d,o={day:'numeric',month:'long'})=>d.toLocaleDateString('en-GB',o);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),press=(b,on)=>b.setAttribute('aria-pressed',!!on),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const store={get(){try{return localStorage.getItem('make-plan')}catch{return null}},set(v){try{localStorage.setItem('make-plan',v);return true}catch{return false}}};

const S={size:1100,sel:new Set(PRESETS.full),floor:'oak',joinery:'#761a2c',wall:'#eee9e0',move:null,day:0};
function load(str){const q=new URLSearchParams(str);
 if(q.has('s'))S.size=Math.round(clamp(+q.get('s')||1100,400,1800)/50)*50;
 if(q.has('j'))S.sel=new Set(ALL.filter((j,i)=>q.get('j')[i]==='1').map(j=>j.id));
 if(Object.hasOwn(FLOORS,q.get('f')||''))S.floor=q.get('f');if(JOIN['#'+q.get('c')])S.joinery='#'+q.get('c');if(WALLS['#'+q.get('w')])S.wall='#'+q.get('w');
 if(/^\d{4}-\d\d-\d\d$/.test(q.get('m')||'')){const d=new Date(q.get('m')+'T12:00');if(d>today)S.move=d}}
let fromSaved=false;try{if(location.hash.length>2)load(location.hash.slice(1));else if(store.get()){load(store.get());fromSaved=true}}catch{}

let stage=null,dockH=180;const dockEl=$('.dock');let plan=schedule(S.sel),playing=false,shown=0;
const end=()=>S.move?add(S.move,-1):add(today,plan.total+10),startDate=()=>add(end(),-(plan.total-1)),dayDate=k=>add(startDate(),k-1),earliest=()=>add(today,plan.total+10);

// ---------- services
const list=$('#services');let hl=null;
const highlight=id=>{if(hl===id||!stage||view.mode!=='iso')return;hl=id;stage.focus(id?j=>j.id===id:null)};
GROUPS.forEach(([g,name,jobs])=>{
 const all=el('input',{type:'checkbox',id:'g-'+g,ariaLabel:'All of '+name}),head=el('button',{type:'button'},name,el('span',{id:'n-'+g}));head.setAttribute('aria-expanded','false');
 const items=el('div',{className:'items'}),wrap=el('div',{className:'group'},el('div',{className:'ghead'},el('label',{className:'box'},all),head),items);
 head.onclick=()=>head.setAttribute('aria-expanded',wrap.classList.toggle('open'));
 all.onchange=()=>{jobs.forEach(j=>all.checked?S.sel.add(j[0]):S.sel.delete(j[0]));changed()};
 jobs.forEach(([id,n,note,s])=>{const c=el('input',{type:'checkbox',id:'j-'+id});c.onchange=()=>{c.checked?S.sel.add(id):S.sel.delete(id);changed()};
  const row=el('div',{className:'item'},el('label',{className:'box'},c),el('label',{htmlFor:'j-'+id},n,el('small',{},note)),el('em',{id:'e-'+id}));
  if(s&&matchMedia('(hover:hover)').matches){row.onpointerenter=()=>S.sel.has(id)&&!playing&&g!=='handover'&&highlight(id);row.onpointerleave=()=>highlight(null)}items.append(row)});
 list.append(wrap)});
$$('[data-preset]').forEach(b=>b.onclick=()=>{S.sel=new Set(PRESETS[b.dataset.preset]);changed()});

// ---------- finishes
const fin=$('#finishes');
const pick=(title,map,key,job,sw)=>{const box=el('div',{});for(const [v,t] of Object.entries(map)){const i=el('i');i.style.background=sw?sw[v]:v;const b=el('button',{type:'button'},i,t);b.dataset.k=key;b.dataset.v=v;
  b.onclick=()=>{S[key]=v;if(!(job==='reception'&&(S.sel.has('pantry')||S.sel.has('reception'))))S.sel.add(job);stage&&stage.finish({[key]:v},true);changed()};box.append(b)}fin.append(el('div',{className:'fin'},el('h3',{textContent:title}),box))};
pick('Floor',FLOORS,'floor','floor',FLOOR_SW);pick('Walls',WALLS,'wall','paint');pick('Joinery',JOIN,'joinery','reception');

// ---------- size
const range=$('#range'),num=$('#num');let sq=0;
const setSize=v=>{S.size=Math.round(clamp(v,400,1800)/50)*50;sizeText();if(!sq)sq=setTimeout(()=>{sq=0;changed(false)},70)};
range.oninput=()=>setSize(+range.value);num.onchange=()=>{const v=parseFloat(num.value.replace(/,/g,''));setSize(Number.isFinite(v)?v:S.size)};num.onkeydown=e=>{if(e.key==='Enter')num.blur()};num.onfocus=()=>num.select();
function sizeText(){const P=layout(S.size);range.value=S.size;range.style.setProperty('--p',(S.size-400)/14+'%');num.value=S.size.toLocaleString('en-US');
 $('#st-m2').textContent=Math.round(S.size*.0929);$('#st-desks').textContent=S.sel.has('desks')?P.deskCount:0;$('#st-seats').textContent=S.sel.has('meeting')?P.seats:0;$('#dims').textContent=`${P.W.toFixed(1)} m wide, ${P.D.toFixed(1)} m deep`}

// ---------- calendar: cells are kept and only their class changes as days play
let page=0,moved=false,dropped=false;const pageOf=d=>Math.max(0,Math.floor((Math.round((d-today)/DAY)+(today.getDay()+6)%7)/28));const cells=[];{const cal=$('#cal');cal.append(...['Mo','Tu','We','Th','Fr','Sa','Su'].map(d=>el('span',{textContent:d})));
 for(let i=0;i<42;i++){const b=el('button',{type:'button'});b.onclick=()=>{const d=b._d;stopPlay();if(b._w){S.day=Math.round((d-startDate())/DAY)+1;refresh()}else{S.move=d;S.day=plan.total;dropped=false;moved=true;changed(false)}};cells.push(b);cal.append(b)}}
$('#up').onclick=()=>{moved=true;page--;drawCal()};$('#down').onclick=()=>{moved=true;page++;drawCal()};
$('#clear-day').onclick=()=>{S.move=null;moved=dropped=false;changed()};
function drawCal(){const g=add(today,-((today.getDay()+6)%7)+page*28);const z=add(g,41);$('#months').textContent=`${fmt(g,g.getFullYear()===z.getFullYear()?{month:'long'}:{month:'long',year:'numeric'})} to ${fmt(add(g,41),{month:'long',year:'numeric'})}`;$('#up').disabled=page<=0;$('#down').disabled=page>=11;
 const from=S.move&&plan.total?iso(startDate()):'',to=from?iso(end()):'',cur=from&&S.day>0?iso(dayDate(Math.max(1,S.day))):'',min=earliest(),mv=S.move?iso(S.move):'';
 cells.forEach((b,i)=>{const d=add(g,i),k=iso(d),w=!!from&&k>=from&&k<=to,t=String(d.getDate()===1?fmt(d,{month:'short'}):d.getDate());b._d=d;b._w=w;if(b.textContent!==t)b.textContent=t;
  b.ariaLabel=fmt(d,{day:'numeric',month:'long',year:'numeric'})+(w?', on site':k===mv?', move-in day':'');b.disabled=!w&&d<min;b.className=k===mv?'move':w?(k===cur?'now':k<cur?'wk':'later'):''})}

// ---------- programme
const scrub=$('#scrub'),play=$('#play');
const stopPlay=()=>{if(!playing)return;playing=false;play.classList.remove('on');play.ariaLabel='Play the programme'};
const startPlay=()=>{if(!plan.total)return;highlight(null);if(S.day>=plan.total){S.day=0;shown=0}else shown=Math.max(0,S.day-1);playing=true;play.classList.add('on');play.ariaLabel='Pause the programme';refresh();if(stage)stage.wake();else tickNo3d()};
const tickNo3d=()=>{if(!playing)return;S.day++;if(S.day>=plan.total){S.day=plan.total;stopPlay()}refresh();setTimeout(tickNo3d,600)};
play.onclick=()=>playing?stopPlay():startPlay();
scrub.oninput=()=>{stopPlay();S.day=+scrub.value;refresh()};
const prog=(j,day)=>{if(!S.sel.has(j.id))return 0;const p=plan.jobs.get(j.id);return p?clamp((day-p.from+1)/(p.to-p.from+1)):1};
const push=direct=>{if(!stage)return;const d=playing?shown:S.day;stage.inProgress=d>0&&d<plan.total;stage.setJobs(j=>prog(j,d),direct)};
let pinFor='';
function refresh(){const N=plan.total,day=S.day;push(playing);
 const on=[...plan.jobs.values()].filter(j=>j.from<=day&&j.to>=day),done=[...plan.jobs.values()].filter(j=>day===N?true:j.to<day).length;
 $('#dtitle').textContent=!N?'No site work picked':day===0?'Before day 1':day===N?`Day ${N}, ready`:`Day ${day} of ${N}`;
 $('#ddate').textContent=!N?'Pick services and the office builds up here.':!S.move?'Choose a move-in day':day===0?`Work starts ${fmt(startDate())}`:fmt(dayDate(day),{weekday:'long',day:'numeric',month:'long'});
 $('#done').textContent=`${N?done:0} of ${plan.jobs.size}`;
 $('#onsite').replaceChildren(...(!N?[]:day===0?['Shell and core. Design approved, permits in.']:[el('b',{textContent:'On site: '}),on.map(j=>j.name).join(', ')]));
 scrub.max=N||1;scrub.value=day;scrub.disabled=!N;scrub.style.setProperty('--p',(N?day/N*100:0)+'%');scrub.setAttribute('aria-valuetext',`Day ${day} of ${N}`);play.disabled=!N;
 drawCal();ALL.forEach(j=>{const e=$('#e-'+j.id),p=plan.jobs.get(j.id);let t,c='';if(!S.sel.has(j.id))t='Not included';else if(!p)t='Before site';else if(day===N||p.to<day)t='Done';else{t=p.from===p.to?`Day ${p.from}`:`Days ${p.from} to ${p.to}`;c='on'}if(e.textContent!==t)e.textContent=t;if(e.className!==c)e.className=c});
 $$('.gr').forEach(r=>{const at=+r.dataset.a<=day&&+r.dataset.b>=day;if(r.classList.contains('at')!==at)r.classList.toggle('at',at)});
 const want=day>0&&day<N?on.slice(stage&&stage.h<560?-2:-3).map(j=>j.id):[];if(want.join()!==pinFor){pinFor=want.join();const box=$('#pins');box.replaceChildren(...want.map(id=>{const s=el('span',{},el('b',{textContent:ALL.find(j=>j.id===id).name}));s._id=id;return s}));placePins()}}
function changed(reset=true){const was=S.day>=plan.total;plan=schedule(S.sel);if(reset||was)S.day=plan.total;S.day=Math.min(S.day,plan.total);if(reset)stopPlay();
 if(S.move&&S.move<earliest()){S.move=null;dropped=true;moved=false}if(!moved)page=pageOf(S.move?startDate():earliest());
 if(stage){const k=stage.P&&stage.P.size;stage.setSize(S.size);if(k!==S.size)view.apply()}
 sizeText();$('#picked').textContent=`${S.sel.size} of 36 picked`;
 $$('[data-preset]').forEach(b=>{const p=PRESETS[b.dataset.preset];press(b,p.length===S.sel.size&&p.every(i=>S.sel.has(i)))});
 GROUPS.forEach(([g,,jobs])=>{const n=jobs.filter(j=>S.sel.has(j[0])).length,a=$('#g-'+g);a.checked=n===jobs.length;a.indeterminate=n>0&&n<jobs.length;$('#n-'+g).textContent=`${n} of ${jobs.length}`});
 ALL.forEach(j=>{$('#j-'+j.id).checked=S.sel.has(j.id)});$$('#finishes button').forEach(b=>press(b,S[b.dataset.k]===b.dataset.v));
 $('#mtitle').textContent=S.move?fmt(S.move,{day:'numeric',month:'long',year:'numeric'}):'Pick a day';
 $('#mhead').textContent=!plan.total?'Pick some site work first.':S.move?`Work starts by ${fmt(startDate())}.`:`We count ${plan.total} days back from your day.`;
 $('#mnote').textContent=S.move&&plan.total?`${plan.total} days on site, once the design is approved and the permits are in. Tap a coloured day to see the office on that day.`:dropped?`Your earlier day is now too soon for this work. The first possible day is ${fmt(earliest())}.`:'Tap the day you want to move in.';
 $('#clear-day').hidden=!S.move;gantt();refresh();clearTimeout(changed.h);changed.h=setTimeout(()=>history.replaceState(null,'','#'+query()),250)}
const query=()=>new URLSearchParams({s:S.size,j:ALL.map(j=>S.sel.has(j.id)?1:0).join(''),f:S.floor,c:S.joinery.slice(1),w:S.wall.slice(1),...(S.move?{m:iso(S.move)}:{})}).toString();
const link=()=>location.href.split('#')[0]+'#'+query();
let gk='';function gantt(){const rows=[...plan.jobs.values()].sort((a,b)=>a.from-b.from||a.to-b.to),k=rows.map(r=>r.id+r.from+r.to).join();if(k===gk)return;gk=k;
 $('#gantt').replaceChildren(...(rows.length?[]:[el('p',{className:'lead',textContent:'Pick some site work in the planner and every day shows up here.'})]),...rows.map(j=>{const u=el('u');u.style.left=(j.from-1)/plan.total*100+'%';u.style.width=(j.to-j.from+1)/plan.total*100+'%';const b=el('button',{type:'button',className:'gr'},el('span',{textContent:j.name}),el('i',{},u),el('em',{textContent:j.from===j.to?`Day ${j.from}`:`${j.from} to ${j.to}`}));b.dataset.a=j.from;b.dataset.b=j.to;
  b.onclick=()=>{stopPlay();S.day=j.from;refresh();scrollTo({top:0,behavior:still?'auto':'smooth'})};return b}))}

// ---------- message, save, share, print, calendar file
function message(){const L=['Hello Make, I would like a free site visit.',`Office size: ${S.size.toLocaleString('en-US')} sq ft`];
 if(S.move)L.push(`Move-in day: ${fmt(S.move,{day:'numeric',month:'long',year:'numeric'})}`);if(S.move&&plan.total)L.push(`Work starts by: ${fmt(startDate())} (${plan.total} days on site)`);
 L.push('','Services:');GROUPS.forEach(([,name,jobs])=>{const on=jobs.filter(j=>S.sel.has(j[0]));if(on.length)L.push(`${name}: ${on.length===jobs.length?'all':on.map(j=>j[1]).join(', ')}`)});if(!S.sel.size)L.push('To be discussed');
 const f=[];if(S.sel.has('floor'))f.push(FLOORS[S.floor]+' floor');if(S.sel.has('paint'))f.push(WALLS[S.wall]+' walls');if(S.sel.has('reception')||S.sel.has('pantry'))f.push(JOIN[S.joinery]+' joinery');if(f.length)L.push('','Finishes: '+f.join(', '));
 L.push('',`My plan: ${link()}`);return L.join('\n')}
const dlg=$('#dlg'),book=()=>{const m=message();$('#msg').textContent=m;$('#wa').href=`https://wa.me/${WA}?text=${encodeURIComponent(m)}`;dlg.showModal()};
$$('[data-book]').forEach(b=>b.onclick=e=>{e.preventDefault();book()});$('#change').onclick=()=>dlg.close();dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
const flash=(b,t)=>{const o=b.dataset.t||(b.dataset.t=b.textContent);b.textContent=t;clearTimeout(b._h);b._h=setTimeout(()=>b.textContent=o,1900)};
const copy=async(text,b)=>{try{await navigator.clipboard.writeText(text);flash(b,'Copied')}catch{const a=el('textarea',{value:text});(dlg.open?dlg:document.body).append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();flash(b,ok?'Copied':'Could not copy')}};
$('#copy').onclick=e=>copy($('#msg').textContent,e.currentTarget);
$('#share').onclick=async e=>{const b=e.currentTarget,url=link();if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:'My office plan, Make Interiors',url});return}catch(x){if(x.name==='AbortError')return}}copy(url,b)};
const note=t=>{const n=$('#saved');n.hidden=false;n.textContent=t};
$('#save').onclick=e=>{const ok=store.set(query());flash(e.currentTarget,ok?'Saved':'Could not save');note(ok?'Saved. Open this page again on this device and your plan will be here.':'This browser does not allow saving. Use Share link instead.')};if(fromSaved)note('This is the plan you saved on this device.');
$('#pdf').onclick=async()=>{const k=[];if(stage){const im=el('img',{alt:'3D view of the planned office',src:stage.snapshot()});try{await im.decode()}catch{}k.push(im)}
 const mk=$('header .mk').cloneNode(true);$('#print').replaceChildren(mk,...k,el('pre',{textContent:message().replace('Hello Make, I would like a free site visit.','Office plan').replace(/\n\nMy plan:.*$/,'')}),el('p',{textContent:`${PHONE}. ${ADDRESS}`}));print()};
$('#ics').onclick=e=>{const b=e.currentTarget;if(!S.move){flash(b,'Pick a move-in day first');$('#when').scrollIntoView({block:'center',behavior:still?'auto':'smooth'});return}
 const d=x=>iso(x).replace(/-/g,''),ev=(x,t,i)=>`BEGIN:VEVENT\r\nUID:${d(x)}-${i}@makeinteriors\r\nDTSTAMP:${d(today)}T000000Z\r\nDTSTART;VALUE=DATE:${d(x)}\r\nDTEND;VALUE=DATE:${d(add(x,1))}\r\nSUMMARY:${t}\r\nEND:VEVENT\r\n`;
 const url=URL.createObjectURL(new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Make Interiors//Planner//EN\r\n${plan.total?ev(startDate(),'Office fit out starts (Make Interiors)',1):''}${ev(S.move,'Move-in day',2)}END:VCALENDAR\r\n`],{type:'text/calendar'})),a=el('a',{download:'make-office-plan.ics',href:url});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);flash(b,'Calendar file ready')};

// ---------- 3D view
const view={mode:'iso',az:.66,el:.68,zoom:1,yaw:0,pitch:0,at:null,gaz:.66,gel:.68,gzoom:1,fly:null,now:null,flat:0,
 // frame the model in the free space between the top buttons and the day bar
 iso(){const s=stage,k=this.flat,top=(s.h<560?(s.w>s.h?100:112):148)+30*k,d=dockH,free=Math.max(.3,(s.h-d-top)/s.h);return s.isoPose(this.az,this.el,{pad:[.93,free*(1.14-.24*k)],sy:(d-top)/s.h+.05*(1-k),fov:30-22*k,zoom:this.zoom})},
 fov(){return stage.w/stage.h<.9?80:stage.w/stage.h<1.25?72:62},
 eye(){const e=stage.eye(this.at[0],this.at[1],this.yaw,this.pitch,this.fov());e.sy=.1;return e},
 to(pose,ms=1100){this.fly=still?null:{a:this.now||pose,b:pose,t:0,ms};if(still)this.show(pose);stage.wake()},show(p){this.now=p;const b=this.mode==='walk'||this.zoom>1.08;if(b!==this.bar){this.bar=b;$('header').classList.toggle('solid-bar',b)}stage.view(p)},
 apply(){if(!stage)return;if(this.mode==='walk'){this.spot(this.room||'entry',true)}else{this.fly=null;this.show(this.iso())}},
 set(m){if(m===this.mode)return;highlight(null);const old=this.mode;this.mode=m;$('#view').classList.toggle('walking',m==='walk');$('#dims').hidden=m!=='plan';$$('[data-view]').forEach(b=>press(b,b.dataset.view===m));if(!stage)return;this.zoom=this.gzoom=1;if(m==='walk'){this.spot('entry')}else{this.gflat=m==='plan'?1:0;this.gaz=m==='plan'?0:.66;this.gel=m==='plan'?1.5697:.68;if(old==='walk'||still){this.flat=this.gflat;this.az=this.gaz;this.el=this.gel;this.to(this.iso())}else{this.turning=true;stage.wake()}}},
 spot(k,jump){this.room=k;$$('[data-spot]').forEach(b=>press(b,b.dataset.spot===k));if(!stage)return;const s=stage.P.spots[k];this.at=[s[0],s[1]];this.yaw=s[2];this.pitch=s[3];jump?(this.fly=null,this.show(this.eye())):this.to(this.eye(),1400)}};
$$('[data-view]').forEach(b=>b.onclick=()=>view.set(b.dataset.view));$$('[data-spot]').forEach(b=>b.onclick=()=>view.spot(b.dataset.spot));
const zoom=k=>{view.gzoom=clamp(view.gzoom*k,.7,2.6);stage&&stage.wake()};$('#zin').onclick=()=>zoom(1.25);$('#zout').onclick=()=>zoom(.8);
$('#reset').onclick=()=>{view.gzoom=1;if(view.mode==='iso'){view.gaz=.66;view.gel=.68}stage&&stage.wake()};
$('#night').onclick=e=>{const b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true';press(b,on);stage&&stage.evening(on?1:0)};
function controls(c){const pts=new Map();let pinch=0;
 c.addEventListener('pointerdown',e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);try{c.setPointerCapture(e.pointerId)}catch{}});
 const up=e=>{pts.delete(e.pointerId);pinch=0};['pointerup','pointercancel','lostpointercapture'].forEach(k=>c.addEventListener(k,up));
 c.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;
  if(pts.size===2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch&&view.mode!=='walk')zoom(d/pinch);pinch=d;return}
  if(view.mode==='walk'){if(view.fly)return;view.yaw+=dx*.0045;view.pitch=clamp(view.pitch+dy*.003,-.7,.45);view.dirty=true}
  else if(view.mode==='iso'){view.turning=false;view.gflat=0;view.gaz=clamp(view.gaz-dx*.006,-.15,1.55);view.gel=clamp(view.gel+dy*.004,.3,1.35)}stage.wake()})}
const scr={x:0,y:0,ok:false};function placePins(){if(!stage)return;const hide=view.mode!=='iso',used=[];$$('#pins span').forEach((s,i)=>{if(hide){s.className='';return}stage.project(stage.anchor(s._id),scr);const m=(s._w||(s._w=s.firstChild.offsetWidth))/2+8,x=Math.min(stage.w-m,Math.max(m,scr.x));let y=Math.max(stage.h<560?172:192,scr.y);for(let n=0;n<4;n++)if(used.some(u=>Math.abs(u[0]-x)<200&&Math.abs(u[1]-y)<32))y+=34;used.push([x,y]);s.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;s.className=scr.ok?'on':''})}

const dock=()=>{const h=dockEl.offsetHeight;if(h===dockH)return;dockH=h;$('#view').style.setProperty('--dock',h+'px');if(stage&&view.mode!=='walk'&&!view.fly)view.show(view.iso())};
$$('a[href="planner.html"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();scrollTo({top:0,behavior:still?'auto':'smooth'})}));
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h===query()||!/(^|&)[sj]=/.test(h))return;S.move=null;load(h);moved=dropped=false;stage&&stage.finish({floor:S.floor,joinery:S.joinery,wall:S.wall},true);changed()});
{const q=new URLSearchParams(location.hash.slice(1)).get('m')||'';dropped=/^\d{4}-\d\d-\d\d$/.test(q)&&!S.move}
changed();dock();new ResizeObserver(dock).observe(dockEl);
import('./engine.js').then(({Stage,mixPose})=>{
 stage=new Stage($('#c'));stage.finish({floor:S.floor,joinery:S.joinery,wall:S.wall});stage.setSize(S.size);push(true);view.show(view.iso());controls($('#c'));window.__stage=stage;
 stage.onresize=()=>view.apply();stage.onafter=placePins;
 stage.onframe=dt=>{let busy=false;
  if(playing){shown=Math.min(plan.total,shown+dt*1.9);const d=Math.max(1,Math.ceil(shown-.0001));if(shown>=plan.total){S.day=plan.total;stopPlay();refresh()}else if(d!==S.day){S.day=d;refresh()}else push(true);busy=true}
  if(view.fly){const f=view.fly;f.t+=dt*1000;const k=Math.min(1,f.t/f.ms),e=k*k*(3-2*k);view.show(mixPose(f.a,f.b,e));if(k===1)view.fly=null;busy=true}
  else if(view.mode!=='walk'){const k=1-Math.exp(-dt*13),a=view.gaz-view.az,b=view.gel-view.el,c=view.gzoom-view.zoom,g=(view.gflat||0)-view.flat;if(Math.abs(a)+Math.abs(b)+Math.abs(c)+Math.abs(g)>.0008){const q=view.turning?1-Math.exp(-dt*5):k;view.az+=a*q;view.el+=b*q;view.zoom+=c*k;view.flat+=g*q;view.show(view.iso());busy=true}else if(view.turning){view.turning=false;view.az=view.gaz;view.el=view.gel;view.flat=view.gflat;view.show(view.iso());busy=true}}
  else if(view.dirty){view.dirty=false;view.show(view.eye());busy=true}return busy};
 document.fonts&&document.fonts.load('700 40px Archivo').then(()=>stage.drawSign());stage.wake();
}).catch(e=>{console.warn('3D view unavailable:',e.message);$('#c').replaceWith(el('p',{className:'no3d-note',textContent:'The 3D view is not available on this device. Your plan, dates and message still work.'}));['.vt','.zoom'].forEach(s=>$(s).hidden=true)});
