(function(){
  'use strict';
  var doc=document.documentElement;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* smooth scroll */
  var lenis=null;
  if(window.Lenis && !reduce){
    try{
      lenis=new Lenis({duration:1.1,smoothWheel:true});
      if(window.gsap && window.ScrollTrigger){
        gsap.registerPlugin(ScrollTrigger);
        lenis.on('scroll',ScrollTrigger.update);
        gsap.ticker.add(function(t){lenis.raf(t*1000)});
        gsap.ticker.lagSmoothing(0);
      }else{
        (function raf(t){lenis.raf(t);requestAnimationFrame(raf)})(performance.now());
      }
    }catch(e){lenis=null}
  }
  function go(target){
    var el=typeof target==='string'?document.querySelector(target):target;
    if(!el)return;
    if(lenis)lenis.scrollTo(el,{offset:-70});else el.scrollIntoView({behavior:reduce?'auto':'smooth'});
  }


  /* hero: keep every word off the yacht; stack the photo above the copy when the screen shape needs it */
  var heroEl=document.getElementById('hero');
  function heroLayout(){
    heroEl.classList.remove('stack');
    var W=heroEl.clientWidth,H=heroEl.clientHeight;
    var stack=H<520||W/H<1.05;
    if(!stack){
      var sc=Math.max(W/1600,H/1063),iw=1600*sc,ih=1063*sc,ox=(W-iw)*.5,oy=(H-ih)*.3;
      var yl=ox+.15*iw,yr=ox+.89*iw,yt=oy+.26*ih,yb=oy+.62*ih;
      var copy=heroEl.querySelector('.hero-copy'),hr=heroEl.getBoundingClientRect(),cr=copy.getBoundingClientRect();
      var els=copy.querySelectorAll('.eyebrow,.ln,.hero-sub,.hero-actions .btn');
      for(var i=0;i<els.length;i++){
        var el=els[i],x=cr.left-hr.left,y=cr.top-hr.top,n=el;
        while(n&&n!==copy){x+=n.offsetLeft;y+=n.offsetTop;n=n.offsetParent}
        if(x<yr+8&&x+el.offsetWidth>yl-8&&y<yb+14&&y+el.offsetHeight>yt-8){stack=true;break}
      }
    }
    heroEl.classList.toggle('stack',stack);
  }
  heroLayout();
  window.addEventListener('resize',heroLayout,{passive:true});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(heroLayout);

  /* menu */
  var mbtn=document.querySelector('.menu-btn'),mnav=document.getElementById('mnav');
  function closeMenu(){mnav.hidden=true;mbtn.setAttribute('aria-expanded','false');mbtn.setAttribute('aria-label','Open menu');if(lenis)lenis.start();document.body.style.overflow=''}
  mbtn.addEventListener('click',function(){
    var open=mnav.hidden;
    if(open){mnav.hidden=false;mbtn.setAttribute('aria-expanded','true');mbtn.setAttribute('aria-label','Close menu');if(lenis)lenis.stop();document.body.style.overflow='hidden';hdr.classList.remove('hide')}
    else closeMenu();
  });

  /* anchors */
  document.querySelectorAll('a[href^="#"]').forEach(function(a){
    a.addEventListener('click',function(e){
      var id=a.getAttribute('href');if(id.length<2)return;
      var el=document.querySelector(id);if(!el)return;
      e.preventDefault();
      if(!mnav.hidden)closeMenu();
      var y=a.getAttribute('data-yacht');
      if(y){var r=document.querySelector('input[name="yacht"][value="'+y+'"]');if(r){r.checked=true;r.dispatchEvent(new Event('change',{bubbles:true}))}}
      go(el);
    });
  });

  /* header state */
  var hdr=document.getElementById('hdr'),wa=document.querySelector('.wa-float'),lastY=0,heroH=window.innerHeight;
  function onScroll(){
    var y=window.scrollY||window.pageYOffset;
    hdr.classList.toggle('solid',y>heroH-80);
    if(mnav.hidden)hdr.classList.toggle('hide',y>lastY+4&&y>heroH);
    if(y<lastY-4)hdr.classList.remove('hide');
    wa.classList.toggle('show',y>heroH*.6);
    var vb=y+window.innerHeight-90,away=false;
    for(var i=0;i<awayEls.length;i++){var r=awayEls[i];if(vb>r.top&&y+90<r.bottom){away=true;break}}
    wa.classList.toggle('away',away);
    lastY=y;
  }
  var awayEls=[];
  function measureAway(){awayEls=['book','visit'].map(function(id){var el=document.getElementById(id);var r=el.getBoundingClientRect(),sy=window.scrollY||0;return{top:r.top+sy,bottom:r.bottom+sy+2000}})}
  measureAway();window.addEventListener('load',measureAway);
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',function(){heroH=window.innerHeight;measureAway()},{passive:true});
  onScroll();

  /* reveals */
  var els=document.querySelectorAll('.reveal,.reveal-img');
  if('IntersectionObserver' in window && !reduce){
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{rootMargin:'0px 0px -8% 0px',threshold:.08});
    els.forEach(function(el){io.observe(el)});
  }else els.forEach(function(el){el.classList.add('in')});

  /* fleet tabs highlight */
  var tabs=document.querySelectorAll('.ft');
  if('IntersectionObserver' in window){
    var to=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){tabs.forEach(function(t){t.classList.toggle('on',t.getAttribute('href')==='#'+x.target.id)})}})},{rootMargin:'-45% 0px -45% 0px'});
    document.querySelectorAll('.yacht').forEach(function(y){to.observe(y)});
  }

  /* experiences image swap */
  var frame=document.querySelector('.exp-frame'),cap=document.getElementById('expCap');
  var items=document.querySelectorAll('.pk li');
  function show(li){
    var k=li.getAttribute('data-k');
    frame.querySelectorAll('img').forEach(function(im){im.classList.toggle('on',im.getAttribute('data-k')===k)});
    items.forEach(function(x){x.classList.toggle('on',x===li)});
    cap.textContent=li.getAttribute('data-cap');
  }
  items.forEach(function(li){
    li.addEventListener('mouseenter',function(){show(li)});
    li.addEventListener('click',function(){show(li)});
  });
  if('IntersectionObserver' in window){
    var po=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting)show(x.target)})},{rootMargin:'-40% 0px -50% 0px'});
    items.forEach(function(li){po.observe(li)});
  }

  /* galleries: arrows, drag, wheel */
  document.querySelectorAll('.y-gal').forEach(function(wrap){
    var g=wrap.querySelector('.y-gallery'),prev=wrap.querySelector('.prev'),next=wrap.querySelector('.next');
    function step(){var f=g.querySelector('figure');return f?f.getBoundingClientRect().width+16:300}
    function state(){var max=g.scrollWidth-g.clientWidth;wrap.classList.toggle('static',max<4);prev.disabled=g.scrollLeft<4;next.disabled=g.scrollLeft>max-4}
    prev.addEventListener('click',function(){g.scrollBy({left:-step(),behavior:'smooth'})});
    next.addEventListener('click',function(){g.scrollBy({left:step(),behavior:'smooth'})});
    g.addEventListener('scroll',state,{passive:true});window.addEventListener('resize',state);window.addEventListener('load',state);state();
    g.addEventListener('wheel',function(e){
      if(Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
      var max=g.scrollWidth-g.clientWidth,d=e.deltaY;
      if(max<4||(d<0&&g.scrollLeft<=1)||(d>0&&g.scrollLeft>=max-1))return;
      e.preventDefault();e.stopPropagation();
      var now=performance.now();if(now<lock)return;
      acc+=e.deltaMode===1?d*16:d;
      if(Math.abs(acc)>=30){g.scrollBy({left:(acc>0?1:-1)*step(),behavior:'smooth'});acc=0;lock=now+420}
    },{passive:false});
    var acc=0,lock=0;
    var down=false,sx=0,sl=0,moved=false;
    g.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0)return;down=true;moved=false;sx=e.clientX;sl=g.scrollLeft});
    window.addEventListener('pointermove',function(e){if(!down)return;var dx=e.clientX-sx;if(Math.abs(dx)>4&&!moved){moved=true;g.classList.add('drag')}if(moved)g.scrollLeft=sl-dx});
    window.addEventListener('pointerup',function(){if(!down)return;down=false;if(moved){var w=step(),target=Math.round(g.scrollLeft/w)*w;g.classList.remove('drag');g.scrollTo({left:target,behavior:'smooth'})}});
    g.addEventListener('keydown',function(e){if(e.key==='ArrowRight'){e.preventDefault();next.click()}else if(e.key==='ArrowLeft'){e.preventDefault();prev.click()}});
  });

  /* booking */
  var PRICES={'45':{2:1190,3:2100,4:2800,cap:12},'50':{2:1600,3:2400,4:3200,cap:20},'75':{2:1990,3:2985,4:3980,cap:30}};
  var form=document.getElementById('bform'),est=document.getElementById('est'),estUsd=document.getElementById('estUsd'),err=document.getElementById('ferr');
  var fdate=document.getElementById('fdate'),fh=document.getElementById('fhours'),fg=document.getElementById('fguests');
  var today=new Date();today.setMinutes(today.getMinutes()-today.getTimezoneOffset());fdate.min=today.toISOString().slice(0,10);
  function fmt(n){return n.toLocaleString('en-US')}
  function yacht(){return form.querySelector('input[name="yacht"]:checked').value}
  var hint=document.getElementById('fhint'),requested=+fg.value||1,lastSet=-1;
  function update(){
    var y=yacht(),p=PRICES[y],h=fh.value,n=requested;
    fg.max=p.cap;
    var show=Math.min(n,p.cap);
    if(+fg.value!==show){fg.value=show;lastSet=show}
    if(n>p.cap){
      var msg='The '+y+' ft yacht takes up to '+p.cap+' guests, so we set it to '+p.cap+'.';
      if(n<=30){msg+=' For '+n+' guests, choose the '+(n<=20?'50':'75')+' ft.'}
      else{msg+=(y==='75'?'':' Our largest yacht, the 75 ft, takes up to 30.')+' For a group of '+n+', message us on WhatsApp and we will plan it with you.'}
      hint.textContent=msg;
    }else hint.textContent='';
    if(h==='more'){est.textContent='On request';estUsd.textContent='longer charters are quoted on WhatsApp'}
    else{var a=p[h];est.textContent='AED '+fmt(a);estUsd.textContent='about US$'+fmt(Math.round(a/3.6725))+', VAT included'}
  }
  function take(){var v=parseInt(fg.value,10);if(v>0&&!(v===lastSet&&requested>v))requested=v;if(v!==lastSet)lastSet=-1}
  form.addEventListener('change',function(e){if(e.target===fg)take();update()});
  fg.addEventListener('input',function(){err.textContent='';lastSet=-1;take()});
  update();
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var y=yacht(),p=PRICES[y],g=parseInt(fg.value,10);
    if(!fdate.value){err.textContent='Please choose a date.';fdate.focus();return}
    if(!g||g<1){err.textContent='Please add the number of guests.';fg.focus();return}
    if(g>p.cap){err.textContent='The '+y+' ft yacht takes up to '+p.cap+' guests.';fg.focus();return}
    err.textContent='';
    var d=new Date(fdate.value+'T12:00:00');
    var ds=d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric'});
    var F=form.elements,name=(F['name'].value||'').trim();
    var lines=['Hello Amwaj Yachts, I would like to book a yacht.','','Yacht: Amwaj '+y+' ft','Date: '+ds,'Start: '+F['time'].value,'Duration: '+(fh.value==='more'?'More than 4 hours':fh.value+' hours'),'Guests: '+g,'Occasion: '+F['occ'].value];
    if(name)lines.push('Name: '+name);
    window.open('https://wa.me/971544948989?text='+encodeURIComponent(lines.join('\n')),'_blank','noopener');
  });

  /* cursor */
  if(fine){
    doc.classList.add('has-cursor');
    var cur=document.querySelector('.cursor'),ring=cur.querySelector('.c-ring'),dot=cur.querySelector('.c-dot');
    var mx=-100,my=-100,rx=-100,ry=-100,raf=0;
    function tick(){
      rx+=(mx-rx)*.22;ry+=(my-ry)*.22;
      ring.style.transform='translate3d('+rx+'px,'+ry+'px,0)';
      dot.style.transform='translate3d('+mx+'px,'+my+'px,0)';
      raf=(Math.abs(mx-rx)>.1||Math.abs(my-ry)>.1)?requestAnimationFrame(tick):0;
    }
    window.addEventListener('pointermove',function(e){if(e.pointerType!=='mouse')return;mx=e.clientX;my=e.clientY;if(rx<-50){rx=mx;ry=my}cur.classList.add('live');if(!raf)raf=requestAnimationFrame(tick)},{passive:true});
    document.addEventListener('mouseover',function(e){cur.classList.toggle('big',!!e.target.closest('a,button,label,select,input,.pk li'))});
    document.addEventListener('mouseleave',function(){mx=my=-100;if(!raf)raf=requestAnimationFrame(tick)});
  }
})();
