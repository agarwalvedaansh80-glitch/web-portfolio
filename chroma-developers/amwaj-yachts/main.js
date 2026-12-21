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
    heroEl.querySelector('.hero-copy').style.transform='';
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
    queue();
  }
  heroLayout();
  window.addEventListener('resize',heroLayout,{passive:true});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(heroLayout);

  /* deep links (/#fleet): the opening screen is skipped, then we land on the target once fonts, images and the 3D route have settled */
  var hashT=null,userMoved=false;
  if(location.hash.length>1){try{hashT=document.querySelector(decodeURIComponent(location.hash))}catch(e){hashT=null}}
  if(hashT){
    if('scrollRestoration' in history)history.scrollRestoration='manual';
    ['wheel','touchstart','keydown','pointerdown'].forEach(function(e){window.addEventListener(e,function(){userMoved=true},{once:true,passive:true})});
  }
  function toHash(){
    if(!hashT||userMoved)return;
    var top=hashT.getBoundingClientRect().top+(window.scrollY||0)-70;
    if(lenis)lenis.scrollTo(top,{immediate:true,force:true});else window.scrollTo(0,top);
  }
  window.__toHash=toHash;
  if(hashT){toHash();requestAnimationFrame(toHash);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(toHash);window.addEventListener('load',function(){toHash();setTimeout(toHash,250);setTimeout(toHash,900)});setTimeout(function(){hashT=null},4000)}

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
    var hm=y+36,dk=false;for(var d=0;d<darkBoxes.length;d++){if(hm>darkBoxes[d].top&&hm<darkBoxes[d].bottom){dk=true;break}}
    hdr.classList.toggle('dk',dk);
    if(mnav.hidden)hdr.classList.toggle('hide',y>lastY+4&&y>heroH);
    if(y<lastY-4)hdr.classList.remove('hide');
    wa.classList.toggle('show',y>heroH*.6);
    var vb=y+window.innerHeight-90,away=false;
    for(var i=0;i<awayEls.length;i++){var r=awayEls[i];if(vb>r.top&&y+90<r.bottom){away=true;break}}
    wa.classList.toggle('away',away);
    lastY=y;
  }
  /* over the dark sections (and the night route) the header turns dark too */
  var awayEls=[],darkBoxes=[];
  function measureAway(){var sy=window.scrollY||0;darkBoxes=[];['experiences','visit','route'].forEach(function(id){var el=document.getElementById(id);if(!el||(id==='route'&&!document.documentElement.classList.contains('rgl')))return;var b=el.getBoundingClientRect();darkBoxes.push({top:b.top+sy,bottom:b.bottom+sy})});var ft=document.querySelector('.ftr');if(ft){var fb=ft.getBoundingClientRect();darkBoxes.push({top:fb.top+sy,bottom:fb.bottom+sy+400})}awayEls=['book','visit'].map(function(id){var el=document.getElementById(id);var r=el.getBoundingClientRect(),sy=window.scrollY||0;return{top:r.top+sy,bottom:r.bottom+sy+2000}});onScroll()}
  measureAway();window.addEventListener('load',measureAway);
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',function(){heroH=window.innerHeight;measureAway()},{passive:true});
  onScroll();

  /* kinetic headings: wrap every word in a mask, keeping italic runs intact */
  if(!reduce){
    document.querySelectorAll('.h2.reveal').forEach(function(h){
      var n=0;
      (function wrap(node){
        Array.from(node.childNodes).forEach(function(c){
          if(c.nodeType===3){
            var parts=c.textContent.split(/(\s+)/),frag=document.createDocumentFragment();
            parts.forEach(function(t){
              if(!t)return;
              if(/^\s+$/.test(t)){frag.appendChild(document.createTextNode(' '));return}
              var w=document.createElement('span');w.className='w';
              var i=document.createElement('span');i.textContent=t;i.style.setProperty('--i',n++);
              w.appendChild(i);frag.appendChild(w);
            });
            node.replaceChild(frag,c);
          }else if(c.nodeType===1)wrap(c);
        });
      })(h);
      h.classList.add('split');
    });
    document.querySelectorAll('.facts,.addons ul,.rate-table tbody').forEach(function(l){
      l.classList.add('stagger','reveal');
      Array.from(l.children).forEach(function(c,i){c.style.setProperty('--i',i)});
    });
    var fw=document.querySelector('.ftr-word');
    if(fw){var t=fw.textContent;fw.textContent='';t.split('').forEach(function(ch,i){var l=document.createElement('span');l.className='l';l.textContent=ch;l.style.setProperty('--i',i);fw.appendChild(l)});fw.classList.add('reveal-l')}
    document.querySelectorAll('.intro-fig,.y-hero,.why-fig,.route-fig').forEach(function(f){f.classList.add('px')});
  }

  /* reveals */
  var els=document.querySelectorAll('.reveal,.reveal-img,.reveal-l');
  if('IntersectionObserver' in window && !reduce){
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target);var cs=x.target.querySelectorAll('[data-count]');for(var k=0;k<cs.length;k++)count(cs[k])}})},{rootMargin:'0px 0px -8% 0px',threshold:.08});
    els.forEach(function(el){io.observe(el)});
  }else els.forEach(function(el){el.classList.add('in')});

  /* numbers ease up once, when the facts row comes into view */
  function count(el){
    if(el.__c)return;el.__c=1;
    var to=parseFloat(el.getAttribute('data-count')),dec=+(el.getAttribute('data-dec')||0),suf=el.getAttribute('data-suffix')||'',t0=performance.now(),D=1600;
    function f(n){return dec?n.toFixed(dec):Math.round(n).toLocaleString('en-US')}
    (function step(now){var p=Math.max(0,Math.min(1,(now-t0)/D)),e=1-Math.pow(1-p,4);el.textContent=f(to*e)+suf;if(p<1)requestAnimationFrame(step)})(t0);
  }

  /* scroll driven motion: progress line, hero copy drift, photo parallax, route line. One read pass, one write pass per frame */
  var bar=document.querySelector('.progress i'),heroCopy=heroEl.querySelector('.hero-copy');
  var pxEls=reduce?[]:Array.from(document.querySelectorAll('.px')).map(function(f){return{f:f,img:f.querySelector('img'),on:false}});
  var stops=document.querySelector('.stops'),stopLis=stops?stops.querySelectorAll('li'):[];
  function routeGL(){return doc.classList.contains('rgl')}
  var band=document.querySelector('.band'),bandRow=band?band.querySelector('.band-row'):null,bandTop=0,bandH=0;
  function measureBand(){if(!band)return;var r=band.getBoundingClientRect();bandTop=r.top+(window.scrollY||0);bandH=r.height}
  measureBand();window.addEventListener('load',measureBand);window.addEventListener('resize',measureBand,{passive:true});
  if('IntersectionObserver' in window&&pxEls.length){
    var pio=new IntersectionObserver(function(en){en.forEach(function(x){for(var i=0;i<pxEls.length;i++)if(pxEls[i].f===x.target)pxEls[i].on=x.isIntersecting});queue()},{rootMargin:'10% 0px 10% 0px'});
    pxEls.forEach(function(o){pio.observe(o.f)});
  }
  function lineEnd(){if(!stops||!stopLis.length||routeGL())return;var last=stopLis[stopLis.length-1];stops.style.setProperty('--le',(stops.offsetHeight-last.offsetTop-36)+'px')}
  lineEnd();window.addEventListener('load',lineEnd);window.addEventListener('resize',lineEnd,{passive:true});
  var mq=0;
  function queue(){if(!mq)mq=requestAnimationFrame(frame)}
  function frame(){
    mq=0;
    var y=window.scrollY||window.pageYOffset,vh=window.innerHeight,max=document.documentElement.scrollHeight-vh;
    var stacked=heroEl.classList.contains('stack'),hh=heroEl.offsetHeight;
    var reads=[];
    for(var i=0;i<pxEls.length;i++){var o=pxEls[i];if(!o.on)continue;var r=o.f.getBoundingClientRect();reads.push([o.img,r.top,r.height])}
    var sr=(stops&&!routeGL())?stops.getBoundingClientRect():null,dots=[];
    if(sr&&sr.top<vh&&sr.bottom>0){for(var k=0;k<stopLis.length;k++)dots.push(stopLis[k].getBoundingClientRect().top+36)}
    /* writes */
    bar.style.transform='scaleX('+(max>0?Math.min(1,y/max):0)+')';
    if(bandRow&&!reduce&&y+vh>bandTop-200&&y<bandTop+bandH+200){bandRow.style.transform='translate3d('+(-(y+vh-bandTop)*.32).toFixed(1)+'px,0,0)'}
    if(!reduce&&!stacked&&y<hh){heroCopy.style.transform='translate3d(0,'+(y*.18).toFixed(1)+'px,0)';heroCopy.style.opacity=Math.max(0,1-y/(hh*.75)).toFixed(3)}
    else if(!reduce&&!stacked){heroCopy.style.opacity='0'}
    else if(stacked&&heroCopy.style.opacity){heroCopy.style.transform='';heroCopy.style.opacity=''}
    for(var j=0;j<reads.length;j++){var a=reads[j],c=(a[1]+a[2]/2-vh/2)/(vh/2+a[2]/2);c=Math.max(-1,Math.min(1,c));a[0].style.translate='0 '+(-c*a[2]*.03).toFixed(1)+'px'}
    if(sr&&dots.length){
      var mark=vh*.62,rp=(mark-(sr.top+36))/Math.max(1,sr.height-72);
      stops.style.setProperty('--rp',Math.max(0,Math.min(1,rp)).toFixed(4));
      for(var m=0;m<dots.length;m++)stopLis[m].classList.toggle('on',dots[m]<mark);
    }
  }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue,{passive:true});
  queue();

  window.addEventListener('route:off',function(){lineEnd();measureAway();measureBand();toHash();queue()});

  /* fleet tabs highlight */
  var tabs=document.querySelectorAll('.ft');
  if('IntersectionObserver' in window){
    var to=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){tabs.forEach(function(t){t.classList.toggle('on',t.getAttribute('href')==='#'+x.target.id)})}})},{rootMargin:'-45% 0px -45% 0px'});
    document.querySelectorAll('.yacht').forEach(function(y){to.observe(y)});
  }

  /* experiences image swap */
  var expFrame=document.querySelector('.exp-frame'),cap=document.getElementById('expCap');
  var items=document.querySelectorAll('.pk li');
  function show(li){
    var k=li.getAttribute('data-k');
    expFrame.querySelectorAll('img').forEach(function(im){im.classList.toggle('on',im.getAttribute('data-k')===k)});
    items.forEach(function(x){x.classList.toggle('on',x===li)});
    cap.textContent=li.getAttribute('data-cap');
    if(expFrame.__k!==k){expFrame.__k=k;expFrame.dispatchEvent(new CustomEvent('exp:show',{detail:{k:k}}))}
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
    /* sideways trackpad swipes scroll the gallery natively; vertical wheel always scrolls the page, never trapped here */
    g.addEventListener('wheel',function(e){if(Math.abs(e.deltaX)>Math.abs(e.deltaY))e.stopPropagation()},{passive:true});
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
    else{var a=p[h];est.textContent='AED '+fmt(a);estUsd.textContent='(US$'+fmt(Math.floor(a/3.6725))+'), VAT included'}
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
    if(g>p.cap){lastSet=-1;take();update();fg.focus();return}
    err.textContent='';
    var d=new Date(fdate.value+'T12:00:00');
    var ds=d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric'});
    var F=form.elements,name=(F['name'].value||'').trim();
    var lines=['Hello Amwaj Yachts, I would like to book a yacht.','','Yacht: Amwaj '+y+' ft','Date: '+ds,'Start: '+F['time'].value,'Duration: '+(fh.value==='more'?'More than 4 hours':fh.value+' hours'),'Guests: '+g,'Occasion: '+F['occ'].value];
    if(name)lines.push('Name: '+name);
    lines.push('Estimate shown: '+(fh.value==='more'?'on request':'AED '+fmt(p[fh.value])+', VAT included'));
    var notes=(F['notes'].value||'').trim();
    if(notes)lines.push('','Notes: '+notes);
    var url='https://wa.me/971544948989?text='+encodeURIComponent(lines.join('\n'));
    var w=window.open(url,'_blank');
    if(w){try{w.opener=null}catch(_){}}else location.href=url;
  });

  /* cursor: a dot inside a ring, fine pointers only */
  if(fine){
    var cur=document.querySelector('.cursor'),ring=cur.querySelector('.c-ring'),dot=cur.querySelector('.c-dot');
    var mx=-100,my=-100,rx=-100,ry=-100,raf=0,shown=false;
    function tick(){
      rx+=(mx-rx)*.3;ry+=(my-ry)*.3;
      ring.style.transform='translate3d('+rx.toFixed(1)+'px,'+ry.toFixed(1)+'px,0)';
      raf=(Math.abs(mx-rx)+Math.abs(my-ry)>.2)?requestAnimationFrame(tick):0;
    }
    window.addEventListener('pointermove',function(e){
      if(e.pointerType!=='mouse')return;
      mx=e.clientX;my=e.clientY;
      if(!shown){shown=true;rx=mx;ry=my;doc.classList.add('has-cursor');cur.classList.add('live')}
      dot.style.transform='translate3d('+mx+'px,'+my+'px,0)';
      if(!raf)raf=requestAnimationFrame(tick);
    },{passive:true});
    document.addEventListener('pointerover',function(e){cur.classList.toggle('big',!!(e.target.closest&&e.target.closest('a,button,label,select,input,textarea,.pk li,.y-gallery')))});
    document.documentElement.addEventListener('pointerleave',function(){shown=false;doc.classList.remove('has-cursor');cur.classList.remove('live')});
  }
})();
