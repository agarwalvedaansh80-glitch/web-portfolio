import {GROUPS,ALL,PRESETS,schedule,WA,PHONE,ADDRESS} from './data.js';
import {makeOffice} from './office.js';
const $=s=>document.querySelector(s), el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const DAY=864e5, today=new Date();today.setHours(12,0,0,0);
const add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const fmt=(d,o={day:'numeric',month:'long'})=>d.toLocaleDateString('en-GB',o);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const FLOORS={oak:'Oak vinyl',carpet:'Carpet tiles',porcelain:'Porcelain'};
const JOIN={'#761a2c':'Make red','#1f3a4d':'Deep blue','#2f4a3a':'Forest green','#2b2827':'Charcoal'};
const WALLS={'#eee6d8':'Warm white','#dfe3e2':'Soft grey','#e6d5c3':'Sand','#cfdac8':'Sage'};

const S={size:1100,sel:new Set(PRESETS.full),floor:'oak',joinery:'#761a2c',wall:'#eee6d8',move:null,day:null};
try{const q=new URLSearchParams(location.hash.slice(1));
 if(q.has('s'))S.size=Math.min(1800,Math.max(400,+q.get('s')||1100));
 if(q.has('j'))S.sel=new Set(ALL.filter((j,i)=>q.get('j')[i]==='1').map(j=>j.id));
 if(FLOORS[q.get('f')])S.floor=q.get('f');if(JOIN['#'+q.get('c')])S.joinery='#'+q.get('c');if(WALLS['#'+q.get('w')])S.wall='#'+q.get('w');
 if(/^\d{4}-\d\d-\d\d$/.test(q.get('m')||'')){const d=new Date(q.get('m')+'T12:00');if(d>today)S.move=d}
}catch{}

const office=makeOffice($('#c'));let plan=schedule(S.sel),timer=0;
const end=()=>S.move?add(S.move,-1):add(today,45);
const startDate=()=>add(end(),-(plan.total-1));
const dayDate=k=>add(startDate(),k-1);
const earliest=()=>add(today,plan.total+10);

// ---------- service list ----------
const list=$('#services'), open=new Set();
GROUPS.forEach(([g,name,jobs])=>{
 const all=el('input',{type:'checkbox',id:'g-'+g,ariaLabel:'All of '+name});
 const head=el('button',{type:'button'},name,el('span',{id:'n-'+g}));head.setAttribute('aria-expanded','false');
 const items=el('div',{className:'items'}), wrap=el('div',{className:'group'},el('div',{className:'ghead'},el('label',{className:'box'},all),head),items);
 head.onclick=()=>{const o=wrap.classList.toggle('open');head.setAttribute('aria-expanded',o)};
 all.onchange=()=>{jobs.forEach(j=>all.checked?S.sel.add(j[0]):S.sel.delete(j[0]));changed()};
 jobs.forEach(([id,n,note])=>{
  const c=el('input',{type:'checkbox',id:'j-'+id});c.onchange=()=>{c.checked?S.sel.add(id):S.sel.delete(id);changed()};
  items.append(el('div',{className:'item'},el('label',{className:'box'},c),el('label',{htmlFor:'j-'+id},n,el('small',{id:'s-'+id},note)),el('em',{id:'e-'+id})));
  const pick=(map,key,swatch)=>{const row=el('div',{className:'sub'});for(const [v,t] of Object.entries(map)){
     const b=el('button',{type:'button',className:swatch?'sw':'btn',textContent:swatch?'':t,title:t,ariaLabel:t});b.dataset.k=key;b.dataset.v=v;if(swatch)b.style.background=v;
     b.onclick=()=>{S[key]=v;S.sel.add(id);changed()};row.append(b)}items.append(row)};
  if(id==='floor')pick(FLOORS,'floor');if(id==='paint')pick(WALLS,'wall',true);if(id==='reception')pick(JOIN,'joinery',true);
 });
 list.append(wrap);
});
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{S.sel=new Set(PRESETS[b.dataset.preset]);changed()});

// ---------- size ----------
const range=$('#range'), num=$('#num');
const setSize=v=>{S.size=Math.round(Math.min(1800,Math.max(400,v))/50)*50;changed()};
range.oninput=()=>setSize(+range.value);
num.onchange=()=>setSize(+num.value.replace(/\D/g,'')||1100);

// ---------- calendar ----------
let page=0;const gridStart=()=>{const d=add(today,-((today.getDay()+6)%7));return add(d,page*28)};
$('#up').onclick=()=>{page--;drawCal()};$('#down').onclick=()=>{page++;drawCal()};
$('#clear-day').onclick=()=>{S.move=null;stop();S.day=null;changed()};
function drawCal(){
 const g=gridStart(),cal=$('#cal');cal.replaceChildren(...['Mo','Tu','We','Th','Fr','Sa','Su'].map(d=>el('span',{textContent:d})));
 $('#months').textContent=`${fmt(g,{month:'long'})} to ${fmt(add(g,55),{month:'long',year:'numeric'})}`;
 $('#up').disabled=page<=0;$('#down').disabled=page>=10;
 const from=S.move?iso(startDate()):'', to=S.move?iso(end()):'', cur=S.day>0?iso(dayDate(S.day)):'';
 for(let i=0;i<56;i++){const d=add(g,i),k=iso(d),work=S.move&&plan.total&&k>=from&&k<=to;
  const b=el('button',{type:'button',textContent:d.getDate()===1?fmt(d,{month:'short'}):d.getDate(),ariaLabel:fmt(d,{day:'numeric',month:'long',year:'numeric'})});
  b.disabled=!work&&d<earliest();
  if(work){b.className=k<=cur?'work':'later';if(k===cur)b.className='now'}
  if(S.move&&k===iso(S.move))b.className='move';
  b.onclick=()=>{stop();if(work){S.day=Math.round((d-startDate())/DAY)+1}else{S.move=d;S.day=plan.total}changed(false)};
  cal.append(b)}
}

// ---------- timeline ----------
const play=$('#play');
function stop(){clearInterval(timer);timer=0;play.textContent='\u25B6';play.ariaLabel='Play the programme'}
play.onclick=()=>{if(timer)return stop();if(!plan.total)return;if(S.day===plan.total)S.day=0;
 play.textContent='\u275A\u275A';play.ariaLabel='Pause';
 timer=setInterval(()=>{S.day++;if(S.day>=plan.total){S.day=plan.total;stop()}refresh()},650)};

const doneCount=()=>[...plan.jobs.values()].filter(j=>j.to<=S.day).length;
function refresh(){
 const N=plan.total,day=S.day,jobs=new Set();
 plan.jobs.forEach(j=>{if(j.from<=day)jobs.add(j.id)});
 office.build({size:S.size,jobs,floor:S.floor,joinery:S.joinery,wall:S.wall,inProgress:day>0&&day<N});
 const on=[...plan.jobs.values()].filter(j=>j.from<=day&&j.to>=day).map(j=>j.name);
 $('#dtitle').textContent=!N?'No site work picked':day===0?'Before day 1':`Day ${day} of ${N}${day===N?', ready':''}`;
 $('#ddate').textContent=!N?'Pick services and the office builds up here.':day===0?`Work starts ${fmt(startDate(),{day:'numeric',month:'long'})}`:fmt(dayDate(day),{weekday:'long',day:'numeric',month:'long'});
 $('#done').textContent=`${N?doneCount():0} of ${plan.jobs.size}`;
 $('#onsite').replaceChildren(...(N?[el('b',{textContent:'On site: '}),day===0?'Shell and core. Design approved, permits in.':on.join(', ')]:[]));
 const line=$('#line');
 if(line.children.length!==N){line.replaceChildren(...Array.from({length:N},(_,i)=>{const b=el('button',{type:'button',ariaLabel:'Day '+(i+1)});b.onclick=()=>{stop();S.day=i+1;refresh()};return b}))}
 [...line.children].forEach((b,i)=>b.className=i+1===day?'at':i+1<day?'past':'');
 $('#st-desks').textContent=`${S.sel.has('desks')?office.desks:0} desks`;
 $('#st-seats').textContent=`${S.sel.has('meeting')?office.seats:0} meeting seats`;
 $('#st-m2').textContent=`${Math.round(S.size*.0929)} m\u00B2`;
 drawCal();
}

function changed(resetDay=true){
 plan=schedule(S.sel);if(resetDay){stop();S.day=plan.total}
 if(S.move&&S.move<earliest()){S.move=null}
 range.value=S.size;range.style.setProperty('--p',(S.size-400)/14+'%');num.value=S.size.toLocaleString('en-US');
 $('#m2').textContent=Math.round(S.size*.0929);
 $('#picked').textContent=S.sel.size+' picked';
 document.querySelectorAll('[data-preset]').forEach(b=>{const p=PRESETS[b.dataset.preset];b.classList.toggle('on',p.length>0&&p.length===S.sel.size&&p.every(i=>S.sel.has(i)))});
 GROUPS.forEach(([g,,jobs])=>{const n=jobs.filter(j=>S.sel.has(j[0])).length,a=$('#g-'+g);a.checked=n===jobs.length;a.indeterminate=n>0&&n<jobs.length;$('#n-'+g).textContent=`${n} of ${jobs.length}`});
 ALL.forEach(j=>{$('#j-'+j.id).checked=S.sel.has(j.id);const e=$('#e-'+j.id),p=plan.jobs.get(j.id);e.className='';
  if(!S.sel.has(j.id))e.textContent='Not included';else if(!p)e.textContent='Before site';else if(p.to<=S.day)e.textContent='Done';else{e.textContent=p.from===p.to?`Day ${p.from}`:`Days ${p.from} to ${p.to}`;e.className='on'}});
 $('#s-floor').textContent=FLOORS[S.floor];$('#s-paint').textContent='Filler, primer and two coats, '+WALLS[S.wall].toLowerCase();
 document.querySelectorAll('.sub button').forEach(b=>{const on=S[b.dataset.k]===b.dataset.v;b.setAttribute('aria-pressed',on);if(b.classList.contains('btn'))b.classList.toggle('on',on)});
 $('#mtitle').textContent=S.move?fmt(S.move):'Pick a day';
 $('#mhead').textContent=!plan.total?'Pick some site work first.':S.move?`Work starts by ${fmt(startDate())}.`:`We count ${plan.total} days back from your day.`;
 $('#mnote').textContent=S.move?`${plan.total} days on site, once the design is approved and the permits are in. Tap a coloured day to see the office on that day.`:'Tap the day you want to move in.';
 $('#clear-day').hidden=!S.move;
 refresh();gantt();
 history.replaceState(null,'','#'+new URLSearchParams({s:S.size,j:ALL.map(j=>S.sel.has(j.id)?1:0).join(''),f:S.floor,c:S.joinery.slice(1),w:S.wall.slice(1),...(S.move?{m:iso(S.move)}:{})}));
}
function gantt(){
 $('#gantt').replaceChildren(...[...plan.jobs.values()].sort((a,b)=>a.from-b.from||a.to-b.to).map(j=>{
  const u=el('u');u.style.left=(j.from-1)/plan.total*100+'%';u.style.width=(j.to-j.from+1)/plan.total*100+'%';
  return el('div',{className:'gr',title:`Day ${j.from} to ${j.to}`},el('span',{textContent:j.name}),el('i',{},u))}));
}

// ---------- message, share, print, calendar file ----------
function message(){
 const L=['Hello Make, I would like a free site visit.',`Office size: ${S.size.toLocaleString('en-US')} sq ft`];
 if(S.move)L.push(`Move-in day: ${fmt(S.move,{day:'numeric',month:'long',year:'numeric'})}`);if(S.move&&plan.total)L.push(`Work starts by: ${fmt(startDate())} (${plan.total} days)`);
 L.push('','Services:');
 GROUPS.forEach(([,name,jobs])=>{const on=jobs.filter(j=>S.sel.has(j[0]));if(on.length)L.push(`${name}: ${on.length===jobs.length?'all':on.map(j=>j[1]).join(', ')}`)});
 if(!S.sel.size)L.push('To be discussed');
 const f=[];if(S.sel.has('floor'))f.push(FLOORS[S.floor]+' floor');if(S.sel.has('paint'))f.push(WALLS[S.wall]+' walls');if(S.sel.has('reception'))f.push(JOIN[S.joinery]+' joinery');
 if(f.length)L.push('','Finishes: '+f.join(', '));
 L.push('',`My plan: ${location.href}`);return L.join('\n');
}
const dlg=$('#dlg');
const book=()=>{const m=message();$('#msg').textContent=m;$('#wa').href=`https://wa.me/${WA}?text=${encodeURIComponent(m)}`;dlg.showModal()};
document.querySelectorAll('[data-book]').forEach(b=>b.onclick=e=>{e.preventDefault();book()});
$('#change').onclick=()=>dlg.close();
const copy=async(text,b)=>{const old=b.dataset.t||(b.dataset.t=b.textContent);try{await navigator.clipboard.writeText(text);b.textContent='Copied'}catch{b.textContent='Select and copy'}setTimeout(()=>b.textContent=old,1800)};
$('#copy').onclick=e=>copy($('#msg').textContent,e.target);
$('#share').onclick=e=>copy(location.href,e.target);
$('#pdf').onclick=()=>{$('#print').replaceChildren(el('h2',{textContent:'Make Interiors: your office plan'}),...(office.snapshot()?[el('img',{src:office.snapshot(),alt:'3D view of the planned office'})]:[]),el('pre',{textContent:message().replace(/\nMy plan:.*$/,'')}),el('p',{textContent:`${PHONE}. ${ADDRESS}`}));
 setTimeout(()=>print(),150)};
$('#ics').onclick=e=>{if(!S.move){const b=e.target;b.textContent='Pick a move-in day first';setTimeout(()=>b.textContent='Add dates to calendar',2000);return}
 const d=x=>iso(x).replace(/-/g,''),ev=(x,t)=>`BEGIN:VEVENT\r\nUID:${d(x)}-${t.length}@makeinteriors\r\nDTSTAMP:${d(today)}T000000Z\r\nDTSTART;VALUE=DATE:${d(x)}\r\nSUMMARY:${t}\r\nEND:VEVENT\r\n`;
 const a=el('a',{download:'make-office-plan.ics',href:URL.createObjectURL(new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Make Interiors//Planner//EN\r\n${plan.total?ev(startDate(),'Office fit out starts (Make Interiors)'):''}${ev(S.move,'Move-in day')}END:VCALENDAR\r\n`],{type:'text/calendar'}))});document.body.append(a);a.click();a.remove()};

// ---------- 3D controls ----------
$('#zin').onclick=()=>office.zoom(1.2);$('#zout').onclick=()=>office.zoom(1/1.2);$('#reset').onclick=()=>office.reset();
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('on',x===b));
 $('#view').classList.toggle('walking',b.dataset.view==='walk');office.mode(b.dataset.view)});
document.querySelectorAll('[data-spot]').forEach(b=>b.onclick=()=>office.goto(b.dataset.spot));
let night=false;$('#night').onclick=e=>{night=!night;e.target.classList.toggle('on',night);e.target.setAttribute('aria-pressed',night);office.night(night)};
changed();
if(document.querySelector('.no3d'))['#st-desks','#st-seats'].forEach(i=>$(i).hidden=true);
document.fonts?.ready.then(()=>{office.redrawLogo()});
