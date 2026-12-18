(function () {
  var d = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasG = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  /* ---------- cursor: dot inside ring, desktop only ---------- */
  if (fine) {
    d.classList.add('has-cursor');
    var cur = document.getElementById('cursor');
    var ring = cur.querySelector('.c-ring'), dot = cur.querySelector('.c-dot');
    var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, raf = 0;
    addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (!cur.classList.contains('on')) { rx = mx; ry = my; cur.classList.add('on'); }
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    function loop() {
      rx += (mx - rx) * 0.3; ry += (my - ry) * 0.3;
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      if (Math.abs(mx - rx) > 0.2 || Math.abs(my - ry) > 0.2) raf = requestAnimationFrame(loop); else raf = 0;
    }
    document.addEventListener('pointerover', function (e) {
      cur.classList.toggle('hov', !!e.target.closest('a,button,input,select,textarea,label'));
    });
  }

  /* ---------- nav + menu ---------- */
  var nav = document.getElementById('nav'), burger = document.getElementById('burger'), menu = document.getElementById('menu');
  function setMenu(open) {
    d.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  burger.addEventListener('click', function () { setMenu(!d.classList.contains('menu-open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.classList.contains('menu-open')) setMenu(false); });

  var lastY = 0;
  function onScroll(y) {
    nav.classList.toggle('solid', y > 40);
    d.classList.toggle('fab-on', y > innerHeight * 0.6);
    if (!d.classList.contains('menu-open')) nav.classList.toggle('hide', y > 500 && y > lastY + 2);
    if (y < lastY - 2 || y < 500) nav.classList.remove('hide');
    lastY = y;
  }

  /* ---------- Lenis ---------- */
  var lenis = null;
  if (!reduce && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', function (e) { onScroll(e.scroll); if (hasG) ScrollTrigger.update(); });
    if (hasG) {
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      (function r(t) { lenis.raf(t); requestAnimationFrame(r); })(performance.now());
    }
  } else {
    addEventListener('scroll', function () { onScroll(scrollY); }, { passive: true });
  }
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      var t = id === '#top' ? document.body : document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(id === '#top' ? 0 : t, { offset: id === '#top' ? 0 : -10, duration: 1.3 });
      else (id === '#top' ? scrollTo(0, 0) : t.scrollIntoView());
    });
  });

  /* ---------- split words for kinetic titles ---------- */
  document.querySelectorAll('.split').forEach(function (el) {
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
            var s = document.createElement('span'); s.className = 'wd'; s.textContent = w; frag.appendChild(s);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  });

  /* ---------- hero intro (runs after opening page) ---------- */
  function intro() {
    if (!hasG || reduce) {
      document.querySelectorAll('.hero-title .w').forEach(function (w) { w.style.transform = 'none'; });
      document.querySelectorAll('.hero .eyebrow,.hero-foot,.hero-meta').forEach(function (w) { w.style.opacity = 1; });
      return;
    }
    var tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.fromTo('.hero-title .w', { yPercent: 105, y: 0 }, { yPercent: 0, duration: 1.3, stagger: 0.09 }, 0.05)
      .to('.hero .eyebrow', { opacity: 1, duration: 0.8 }, 0.2)
      .to('.hero-foot', { opacity: 1, duration: 0.9 }, 0.55)
      .to('.hero-meta', { opacity: 1, duration: 0.9 }, 0.7);
  }
  var introDone = false;
  function startIntro() { if (introDone) return; introDone = true; intro(); }
  if (d.classList.contains('op-done')) startIntro(); else addEventListener('opdone', startIntro);
  setTimeout(startIntro, 3200);

  /* ---------- scroll animations ---------- */
  if (hasG && !reduce) {
    gsap.registerPlugin(ScrollTrigger);

    gsap.utils.toArray('.split').forEach(function (el) {
      gsap.from(el.querySelectorAll('.wd'), {
        yPercent: 60, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.04,
        scrollTrigger: { trigger: el, start: 'top 85%' }
      });
    });

    // hero headline drifts sideways on scroll (kinetic, no zoom)
    if (innerWidth >= 900) gsap.to('.hero-title .ln:nth-child(odd)', { xPercent: -4, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    if (innerWidth >= 900) gsap.to('.hero-title .ln:nth-child(even)', { xPercent: 4, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    // counters
    document.querySelectorAll('.count').forEach(function (el) {
      var to = +el.dataset.to, o = { v: 0 };
      el.textContent = '0';
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: function () {
        gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', onUpdate: function () { el.textContent = Math.round(o.v); } });
      } });
    });

    gsap.utils.toArray('.value,.step,.j-item,.c-block').forEach(function (el) {
      gsap.from(el, { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
    });

    // horizontal case showcase
    var mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (min-height: 600px)', function () {
      var track = document.getElementById('hzTrack');
      var dist = function () { return Math.max(0, track.scrollWidth - innerWidth); };
      var tw = gsap.to(track, {
        x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: { trigger: '#hz', start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 }
      });
      return function () { tw.kill(); gsap.set(track, { clearProps: 'transform' }); };
    });
    mm.add('(max-width: 1023.98px), (max-height: 599.98px)', function () {
      gsap.utils.toArray('.case').forEach(function (el) {
        gsap.from(el, { y: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
      });
    });

    // process progress
    gsap.to('#procBar', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.proc-steps', start: 'top 60%', end: 'bottom 60%', scrub: true } });

    // clients light up as they pass
    gsap.utils.toArray('.cl-wall li').forEach(function (li) {
      ScrollTrigger.create({ trigger: li, start: 'top 70%', end: 'bottom 30%', toggleClass: 'lit' });
    });

    addEventListener('load', function () { ScrollTrigger.refresh(); });
    document.querySelectorAll('img[loading="lazy"]').forEach(function (im) {
      if (!im.complete) im.addEventListener('load', debounceRefresh, { once: true });
    });
  }
  var rt = 0;
  function debounceRefresh() { clearTimeout(rt); rt = setTimeout(function () { if (hasG) ScrollTrigger.refresh(); }, 250); }

  /* ---------- services accordion ---------- */
  document.querySelectorAll('.svc-h').forEach(function (b, i) {
    var li = b.parentNode;
    if (i === 0) { li.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
    b.addEventListener('click', function () {
      var open = !li.classList.contains('open');
      li.classList.toggle('open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      setTimeout(debounceRefresh, 600);
    });
  });

  /* ---------- archive filter ---------- */
  var fbtns = document.querySelectorAll('.f'), tiles = document.querySelectorAll('.tile');
  fbtns.forEach(function (b) {
    b.addEventListener('click', function () {
      fbtns.forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      var f = b.dataset.f;
      tiles.forEach(function (t) { t.classList.toggle('off', f !== 'all' && t.dataset.cat !== f); });
      debounceRefresh();
    });
  });

  /* ---------- lightbox ---------- */
  var lb = document.getElementById('lb'), lbImg = document.getElementById('lbImg'), lbCap = document.getElementById('lbCap');
  document.querySelectorAll('.tile-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      lbImg.src = b.dataset.full; lbImg.alt = b.dataset.cap; lbCap.textContent = b.dataset.cap;
      if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
      if (lenis) lenis.stop();
    });
  });
  function closeLb() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
  document.getElementById('lbX').addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  lb.addEventListener('close', function () { if (lenis) lenis.start(); });

  /* ---------- contact form: WhatsApp or email ---------- */
  var form = document.getElementById('cForm'), err = document.getElementById('fErr'), via = 'wa';
  form.querySelectorAll('button[type=submit]').forEach(function (b) { b.addEventListener('click', function () { via = b.dataset.via; }); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form.elements;
    if (!f.name.value.trim() || !f.reach.value.trim()) { err.textContent = 'Please add your name and an email or phone number.'; return; }
    err.textContent = '';
    var body = 'Hello Up Creative 7,\n\nName: ' + f.name.value.trim() + (f.company.value.trim() ? '\nCompany: ' + f.company.value.trim() : '') +
      '\nContact: ' + f.reach.value.trim() + '\nService: ' + f.service.value + (f.msg.value.trim() ? '\n\n' + f.msg.value.trim() : '');
    if (via === 'mail') location.href = 'mailto:hello@upcreative7.com?subject=' + encodeURIComponent('New project: ' + f.service.value) + '&body=' + encodeURIComponent(body);
    else window.open('https://wa.me/971504295277?text=' + encodeURIComponent(body), '_blank', 'noopener');
  });
})();
