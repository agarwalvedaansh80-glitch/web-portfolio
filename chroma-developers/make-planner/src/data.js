export const PHONE='+971 50 782 2509', WA='971507822509', EMAIL='ae.makestudio@gmail.com';
export const ADDRESS='Make Studio Interiors L.L.C, Floor 7, Building 4, Emaar Business Park, Dubai Hills';
// [id, name, note, start, end]  start 0 = done before site work
export const GROUPS=[
 ['design','Design and approvals',[
  ['layout','Space planning and layout','Desks, rooms and walkways on plan',0,0],
  ['views','3D views and material board','See it before you approve it',0,0],
  ['drawings','Detailed drawings','Partitions, ceiling, power and joinery',0,0],
  ['boq','BOQ and programme','Every item and date in writing',0,0],
  ['permits','Approvals support','Landlord and authority submissions',0,0]]],
 ['shell','Shell and floor preparation',[
  ['protect','Site protection and setting out','Lifts and common areas covered, walls marked',1,1],
  ['screed','Floor screed and levelling','A flat base for the finish',1,4],
  ['water','Waterproofing','Pantry and wet areas',3,4],
  ['raised','Raised access floor','Cables run under the floor',2,5]]],
 ['partitions','Partitions and ceilings',[
  ['gypsum','Gypsum partitions','Stud frame, insulation and boards',2,7],
  ['ceiling','Gypsum ceiling and bulkheads','With cove light',10,16],
  ['glass','Glass partitions','Black framed meeting room front',18,21],
  ['doors','Doors and ironmongery','Frames, leaves, handles, closers',20,23],
  ['acoustic','Acoustic wall panels','Timber slats on the main wall',21,24]]],
 ['mep','AC, power and plumbing',[
  ['power','Electrical wiring and power','Circuits, sockets and floor boxes',5,12],
  ['ac','Air conditioning and ducting','Ducts, diffusers and controls',6,14],
  ['fire','Fire alarm and sprinklers','Pipework, heads and detectors',7,14],
  ['plumb','Plumbing and drainage','Supply and waste for the pantry',3,8],
  ['data','Data and Wi-Fi','Cabling, rack and access points',12,16],
  ['lights','Lighting','Linear pendants over the desks',20,24],
  ['cctv','CCTV and access control','Cameras and a door reader',22,25]]],
 ['finishes','Finishes',[
  ['paint','Painting','Filler, primer and two coats',14,19],
  ['floor','Flooring and skirting','Oak vinyl',17,22],
  ['blinds','Window blinds','Roller blinds',24,26],
  ['signage','Signage and wall graphics','Your logo on the main wall',25,26]]],
 ['joinery','Joinery and furniture',[
  ['pantry','Pantry','Cabinets, counter and sink',22,26],
  ['reception','Reception desk','Slatted front, stone top',23,26],
  ['shelves','Shelving and storage','Open shelves and cupboards',23,26],
  ['desks','Workstations and chairs','Desks, screens and task chairs',24,27],
  ['meeting','Meeting table and chairs','For the meeting room',25,27],
  ['lounge','Lounge seating','Armchairs, rug and side table',26,28],
  ['plants','Plants and accessories','Planters and desk details',27,29],
  ['screen','Meeting room screen','Wall mounted display and cabling',26,28]]],
 ['handover','Clean handover',[
  ['testing','Testing and commissioning','Power, AC, data and fire checks',28,29],
  ['clean','Deep clean','Every surface, glass and floor',29,30],
  ['snag','Snagging and handover','Final list closed, keys to you',30,30]]],
];
export const ALL=GROUPS.flatMap(g=>g[2].map(j=>({id:j[0],name:j[1],note:j[2],s:j[3],e:j[4],g:g[0]})));
const off=['raised','cctv','screen'];
export const PRESETS={
 full:ALL.filter(j=>!off.includes(j.id)).map(j=>j.id),
 base:ALL.filter(j=>['design','shell','partitions','mep'].includes(j.g)&&!off.includes(j.id)).map(j=>j.id),
 interiors:ALL.filter(j=>['design','finishes','joinery','handover'].includes(j.g)&&!off.includes(j.id)).map(j=>j.id),
 clear:[]};
// compress the 30 day programme to only the days that have selected work
export function schedule(sel){
 const site=ALL.filter(j=>sel.has(j.id)&&j.s), used=new Set();
 site.forEach(j=>{for(let d=j.s;d<=j.e;d++)used.add(d)});
 const days=[...used].sort((a,b)=>a-b), map=new Map(days.map((d,i)=>[d,i+1]));
 return {total:days.length, jobs:new Map(site.map(j=>[j.id,{...j,from:map.get(j.s),to:map.get(j.e)}]))};
}

export const FLOORS={oak:'Oak vinyl',walnut:'Walnut vinyl',carpet:'Carpet tiles',porcelain:'Porcelain'};
export const FLOOR_SW={oak:'#c99a63',walnut:'#7b4c2e',carpet:'#6f6c6b',porcelain:'#dcd7cd'};
export const JOIN={'#761a2c':'Make red','#1f3a4d':'Deep blue','#2f4a3a':'Forest green','#2b2827':'Charcoal','#8a6a4a':'Bronze oak'};
export const WALLS={'#eee9e0':'Warm white','#dfe3e2':'Soft grey','#dcc8b4':'Sand','#c2cfbb':'Sage'};
