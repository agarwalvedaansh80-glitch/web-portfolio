// dot inside ring cursor (mouse only), header tone, phone menu
export const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
if(matchMedia('(hover:hover) and (pointer:fine)').matches){
 const c=document.createElement('div');c.className='cursor';c.innerHTML='<i></i>';c.style.opacity=0;document.body.append(c);document.documentElement.classList.add('cur');
 let x=0,y=0,q=0,hot=false;const draw=()=>{q=0;c.style.transform=`translate3d(${x}px,${y}px,0)`};
 addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;x=e.clientX;y=e.clientY;c.style.opacity=1;if(!q)q=requestAnimationFrame(draw)},{passive:true});
 addEventListener('pointerover',e=>{const t=e.target,h=t.closest&&t.closest('dialog[open]')||document.body;if(c.parentNode!==h)h.append(c);const k=!!(t.closest&&t.closest('a,button,label,summary,input'));if(k!==hot)c.classList.toggle('hot',hot=k)},{passive:true});
 document.documentElement.addEventListener('pointerleave',()=>c.style.opacity=0);
}
const head=$('header');
if(head&&head.dataset.auto!==undefined){
 const io=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting)head.dataset.tone=e.target.dataset.tone}),{rootMargin:`-34px 0px -${Math.max(0,innerHeight-38)}px 0px`});$$('[data-tone]:not(header)').forEach(s=>io.observe(s));}
const menu=$('#menu');if(menu){$('#open-menu').onclick=()=>menu.showModal();menu.addEventListener('click',e=>{if(e.target.closest('a,button')||e.target===menu)menu.close()})}
const rev=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');rev.unobserve(e.target)}}),{rootMargin:'0px 0px -12% 0px'});$$('.rv').forEach(e=>rev.observe(e));
