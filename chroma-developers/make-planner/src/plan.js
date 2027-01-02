import {layout} from './layout.js';
// drawn floor plan as SVG, same rules as the 3D model
export function planSVG(size){const P=layout(size),f=n=>+(n*100).toFixed(1),R=(x,z,w,d,c,r=6)=>`<rect x="${f(x)}" y="${f(z)}" width="${f(w)}" height="${f(d)}" rx="${r}" class="${c}"/>`;
 let s='';const t=.14;s+=`<path class="w" d="M${f(P.ex-.6)} ${f(P.F)}H${f(P.L)}V${f(P.B)}H${f(P.R)}V${f(P.F)}H${f(P.ex+.6)}"/><path class="w" d="M${f(P.mx)} ${f(P.B)}V${f(P.mz)}"/><path class="g" d="M${f(P.mx+1)} ${f(P.mz)}H${f(P.R)}"/>`;
 const arc=(x,z,r,a)=>`<path class="l" d="${a}"/>`;s+=`<path class="l" d="M${f(P.mx)} ${f(P.mz)}V${f(P.mz+.95)}A95 95 0 0 0 ${f(P.mx+.95)} ${f(P.mz)}M${f(P.ex-.6)} ${f(P.F)}V${f(P.F-1.2)}A120 120 0 0 1 ${f(P.ex+.6)} ${f(P.F)}"/>`;
 for(const d of P.desks){s+=R(d.x-.68,d.z-.68,1.36,.66,'d')+R(d.x-.68,d.z+.02,1.36,.66,'d');for(const k of [-1,1])s+=`<circle class="c" cx="${f(d.x)}" cy="${f(d.z+k*.98)}" r="21"/>`}
 const cx=P.mx+P.mw/2+.05,cz=P.B+P.md*.53,tl=Math.min(P.md-1,3.4),n=P.seats/2;s+=R(cx-.5,cz-tl/2,1,tl,'d',14);for(let i=0;i<n;i++)for(const k of [-1,1])s+=`<circle class="c" cx="${f(cx+k*.78)}" cy="${f(cz-tl/2+(i+.5)*tl/n)}" r="20"/>`;
 s+=R(P.pantry.x0,P.B+.05,P.pw,.6,'j',3)+R(P.rx-P.rw/2,P.rz-.1,P.rw,.3,'j',3);const gx=P.R-P.lw/2-.15,gz=P.F-P.ld/2-.15;s+=R(gx-P.lw/2+.05,gz-P.ld/2+.05,P.lw-.1,P.ld-.1,'l',4)+`<circle class="d" cx="${f(gx)}" cy="${f(gz)}" r="30"/>`;
 return {P,svg:`<svg viewBox="${f(-7.9)} ${f(-5.5)} ${f(15.8)} ${f(11)}" aria-hidden="true">${s}</svg>`}}
