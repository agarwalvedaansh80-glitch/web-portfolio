// Floor plan rules, shared by the 3D model and the drawn plan. Metres, origin at the middle of the room.
const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
export function layout(size){
 const A=size*.0929,W=Math.sqrt(A*1.45),D=A/W,H=2.9,L=-W/2,R=W/2,B=-D/2,F=D/2;
 const mw=cl(W*.29,2.5,4.4),md=cl(D*.5,2.6,4.8),mx=R-mw,mz=B+md;
 const pw=cl(W*.2,1.5,3);
 const lw=cl(W*.2,1.4,2.7),ld=cl(D*.24,1.3,2.2);
 const ex=R-lw-.8;
 const rw=cl(W*.15,1.2,1.9),rx=ex-.85-rw/2,rz=F-1.05;
 const pantry={x0:mx-pw-.08,x1:mx-.08,z0:B,z1:B+.62};
 const block=[{x0:pantry.x0-.1,x1:mx,z0:B,z1:B+1.45},{x0:mx-.45,x1:R,z0:B,z1:F},{x0:rx-rw/2-.25,x1:R,z0:F-2.15,z1:F}];
 // benches of two facing desks, packed wherever they do not touch a room or a walkway
 const cw=1.42,cd=2.5,desks=[];const rows=Math.max(1,Math.floor((D-.5)/cd)),rz0=(D-rows*cd)/2;
 for(let r=0;r<rows;r++){let x=L+.75,n=0;const z=B+rz0*.6+cd*(r+.5);
  while(x+cw<R){const c={x0:x,x1:x+cw,z0:z-cd/2,z1:z+cd/2};
   if(!block.some(b=>c.x0<b.x1&&c.x1>b.x0&&c.z0+.12<b.z1&&c.z1-.12>b.z0)){desks.push({x:x+cw/2,z,r});n++;x+=cw;if(n%3===0)x+=.95}else x+=.1}}
 const seats=2*cl(Math.floor((md-.95)/.72),2,5);
 return {size,W,D,H,L,R,B,F,mw,md,mx,mz,pw,pantry,lw,ld,ex,rw,rx,rz,desks,deskCount:desks.length*2,seats,
  spots:{entry:[ex,F-.25,0,-.05],reception:[rx+.9,F-.35,.62,-.16],desks:[mx-.5,cl(mz+.9,B+2,F-2.3),1.25,-.13],meeting:[mx+.45,mz-.35,-.62,-.17],pantry:[pantry.x0-.9,B+2.7,-.62,-.12],lounge:[R-lw-.7,F-ld-1.05,-2.35,-.3]}};
}
