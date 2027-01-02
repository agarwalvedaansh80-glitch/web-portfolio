// intro screen and dot inside ring cursor
const intro=document.getElementById('intro');
if(intro){const seen=sessionStorage.getItem('intro');setTimeout(()=>intro.classList.add('off'),seen?150:1200);try{sessionStorage.setItem('intro','1')}catch{}}
if(matchMedia('(hover:hover) and (pointer:fine)').matches){
 const c=document.createElement('div');c.className='cursor';c.style.opacity=0;document.body.append(c);document.body.classList.add('cur');
 addEventListener('pointermove',e=>{const host=e.target.closest('dialog[open]')||document.body;if(c.parentNode!==host)host.append(c);
  c.style.opacity=1;c.style.transform=`translate(${e.clientX}px,${e.clientY}px)`},{passive:true});
 document.documentElement.addEventListener('pointerleave',()=>c.style.opacity=0);
}
