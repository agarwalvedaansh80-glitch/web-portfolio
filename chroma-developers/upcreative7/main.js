(function () {
  var d = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasG = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- split helpers ---------- */
  $$('.chars').forEach(function (el) {
    var out = document.createDocumentFragment();
    Array.prototype.slice.call(el.childNodes).forEach(function (n) {
      var text = n.textContent, wrapEm = n.nodeType === 1 ? n.cloneNode(false) : null;
      var target = wrapEm || out;
      text.split(/(\s+)/).forEach(function (w) {
        if (!w) return;
        if (/^\s+$/.test(w)) { target.appendChild(document.createTextNode(' ')); return; }
        var word = document.createElement('span'); word.style.display = 'inline-block'; word.style.whiteSpace = 'nowrap';
        for (var i = 0; i < w.length; i++) { var c = document.createElement('span'); c.className = 'ch'; c.textContent = w[i]; word.appendChild(c); }
        target.appendChild(word);
      });
      if (wrapEm) out.appendChild(wrapEm);
    });
    el.textContent = ''; el.appendChild(out);
  });
  $$('.split, .mf-statement').forEach(function (el) {
    (function walk(node) {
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
    })(el);
  });

  /* ---------- cursor ---------- */
  var cur = $('#cursor'), peek = $('#peek'), peekImg = $('#peekImg');
  var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, px = mx, py = my, raf = 0, peekOn = false;
  if (fine) {
    d.classList.add('has-cursor');
    var ring = $('.c-ring', cur), dot = $('.c-dot', cur);
    addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (!cur.classList.contains('on')) { rx = px = mx; ry = py = my; cur.classList.add('on'); }
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener('pointerover', function (e) {
      cur.classList.toggle('hov', !!e.target.closest('a,button,input,select,textarea,label'));
    });
  }
  function loop() {
    rx += (mx - rx) * 0.28; ry += (my - ry) * 0.28;
    ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
    var moving = Math.abs(mx - rx) > 0.2 || Math.abs(my - ry) > 0.2;
    if (peekOn) {
      px += (mx - px) * 0.16; py += (my - py) * 0.16;
      peek.style.transform = 'translate3d(' + (px + 28) + 'px,' + (py - peek.offsetHeight / 2) + 'px,0)';
      moving = moving || Math.abs(mx - px) > 0.3 || Math.abs(my - py) > 0.3;
    }
    raf = moving ? requestAnimationFrame(loop) : 0;
  }

  /* ---------- service hover preview ---------- */
  if (fine) {
    $$('.svc').forEach(function (li) {
      var h = $('.svc-h', li);
      h.addEventListener('pointerenter', function () {
        if (peekImg.getAttribute('src') !== li.dataset.peek) peekImg.src = li.dataset.peek;
        peekImg.style.aspectRatio = li.dataset.ar;
        if (!peekOn) { px = mx; py = my; }
        peekOn = true; peek.classList.add('on');
        if (!raf) raf = requestAnimationFrame(loop);
      });
      h.addEventListener('pointerleave', function () { peekOn = false; peek.classList.remove('on'); });
    });
  }

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduce) {
    $$('.magnetic').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
        b.style.transform = 'translate(' + (x * 10).toFixed(1) + 'px,' + (y * 8).toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)'; b.style.transform = ''; setTimeout(function () { b.style.transition = ''; }, 500); });
    });
  }

  /* ---------- nav + menu ---------- */
  var nav = $('#nav'), burger = $('#burger'), menu = $('#menu'), lenis = null;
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
    d.classList.toggle('fab-on', y > innerHeight * 0.7);
    if (!d.classList.contains('menu-open')) {
      if (y > 600 && y > lastY + 2) nav.classList.add('hide');
      else if (y < lastY - 2 || y < 600) nav.classList.remove('hide');
    }
    lastY = y;
  }

  /* ---------- Lenis ---------- */
  if (!reduce && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on('scroll', function (e) { onScroll(e.scroll); if (hasG) ScrollTrigger.update(); });
    if (hasG) { gsap.ticker.add(function (t) { lenis.raf(t * 1000); }); gsap.ticker.lagSmoothing(0); }
    else (function r(t) { lenis.raf(t); requestAnimationFrame(r); })(performance.now());
  } else addEventListener('scroll', function () { onScroll(scrollY); }, { passive: true });
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href'), t = id === '#top' ? null : $(id);
      if (id !== '#top' && !t) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(t || 0, { duration: 1.4 });
      else t ? t.scrollIntoView() : scrollTo(0, 0);
    });
  });

  /* ---------- intro after opening ---------- */
  var introDone = false;
  function intro() {
    if (introDone) return; introDone = true;
    var parts = '.hero .eyebrow,.hero-index,.hero-side,.hero-foot';
    if (!hasG || reduce) {
      $$('.hero-title .ch').forEach(function (c) { c.style.transform = 'none'; });
      $$(parts).forEach(function (w) { w.style.opacity = 1; });
      return;
    }
    var tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.fromTo('.hero-title .ch', { yPercent: 110, y: 0, rotate: 6 }, { yPercent: 0, y: 0, rotate: 0, duration: 1.4, stagger: 0.022 }, 0.1)
      .to(parts, { opacity: 1, duration: 1, stagger: 0.08 }, 0.5);
  }
  if (d.classList.contains('op-done')) intro(); else addEventListener('opdone', intro);
  setTimeout(intro, 3000);

  /* ---------- scroll choreography ---------- */
  var rt = 0;
  function refresh() { clearTimeout(rt); rt = setTimeout(function () { if (hasG) ScrollTrigger.refresh(); }, 250); }
  if (hasG && !reduce) {
    gsap.registerPlugin(ScrollTrigger);

    gsap.utils.toArray('.split').forEach(function (el) {
      gsap.from(el.querySelectorAll('.wd'), { yPercent: 70, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.045, scrollTrigger: { trigger: el, start: 'top 86%' } });
    });

    // contact title chars
    gsap.fromTo('.ct-title .ch', { yPercent: 110, y: 0 }, { yPercent: 0, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.025, scrollTrigger: { trigger: '.ct-title', start: 'top 85%' } });

    // hero parallax out (no zoom)
    gsap.to('.hero-main', { yPercent: -10, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    // manifesto word highlight
    var words = $$('.mf-statement .wd');
    ScrollTrigger.create({ trigger: '.mf-statement', start: 'top 80%', end: 'bottom 40%', scrub: true, onUpdate: function (st) {
      var n = Math.round(st.progress * words.length);
      words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
    } });

    // counters
    $$('.count').forEach(function (el) {
      var to = +el.dataset.to, o = { v: 0 }; el.textContent = '0';
      ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: function () {
        gsap.to(o, { v: to, duration: 1.8, ease: 'power3.out', onUpdate: function () { el.textContent = Math.round(o.v); } });
      } });
    });

    gsap.utils.toArray('.value,.j-item,.c-block,.logos li').forEach(function (el, i) {
      gsap.from(el, { y: 36, opacity: 0, duration: 1, ease: 'power3.out', delay: (i % 6) * 0.04, scrollTrigger: { trigger: el, start: 'top 92%' } });
    });

    // clip reveals (max scale 1.08)
    gsap.utils.toArray('.reveal-clip').forEach(function (el) {
      var im = el.querySelector('img');
      var tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 88%', end: 'top 35%', scrub: 0.8 } });
      tl.to(el, { clipPath: 'inset(0% 0% 0% 0% round 10px)', ease: 'none' }, 0);
      if (im) tl.to(im, { scale: 1, ease: 'none' }, 0);
    });

    var mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (min-height: 600px)', function () {
      // horizontal reel
      var track = $('#reelTrack'), now = $('#reelNow'), bar = $('#reelBar'), slides = $$('.slide', track);
      var dist = function () { return Math.max(0, track.scrollWidth - innerWidth); };
      var tw = gsap.to(track, { x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: { trigger: '#reelPin', start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 0.7, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: function (st) { bar.style.transform = 'scaleX(' + st.progress + ')'; var i = Math.min(slides.length, 1 + Math.floor(st.progress * slides.length)); now.textContent = (i < 10 ? '0' : '') + i; } } });
      // process pinned steps
      var steps = $$('.step'), dots = $$('.proc-dots i');
      function setStep(i) { steps.forEach(function (s, k) { s.classList.toggle('on', k === i); }); dots.forEach(function (s, k) { s.classList.toggle('on', k <= i); }); }
      setStep(0);
      var pst = ScrollTrigger.create({ trigger: '#procPin', start: 'top top', end: '+=' + (steps.length * 55) + '%', pin: true, anticipatePin: 1,
        onUpdate: function (st) { setStep(Math.min(steps.length - 1, Math.floor(st.progress * steps.length))); } });
      return function () { tw.kill(); pst.kill(); gsap.set(track, { clearProps: 'transform' }); steps.forEach(function (s) { s.classList.remove('on'); }); };
    });
    mm.add('(max-width: 1023.98px), (max-height: 599.98px)', function () {
      gsap.utils.toArray('.slide,.step').forEach(function (el) {
        gsap.from(el, { y: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
      });
    });

    addEventListener('load', refresh);
    $$('img[loading="lazy"]').forEach(function (im) { if (!im.complete) im.addEventListener('load', refresh, { once: true }); });
  } else {
    $$('.step').forEach(function (s) { s.classList.add('on'); });
  }

  /* ---------- services accordion ---------- */
  $$('.svc-h').forEach(function (b, i) {
    var li = b.parentNode;
    if (i === 0) { li.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
    b.addEventListener('click', function () {
      var open = !li.classList.contains('open');
      li.classList.toggle('open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      setTimeout(refresh, 650);
    });
  });

  /* ---------- archive filter ---------- */
  var fbtns = $$('.f'), tiles = $$('.tile');
  fbtns.forEach(function (b) {
    b.addEventListener('click', function () {
      fbtns.forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      tiles.forEach(function (t) { t.classList.toggle('off', b.dataset.f !== 'all' && t.dataset.cat !== b.dataset.f); });
      refresh();
    });
  });

  /* ---------- lightbox ---------- */
  var lb = $('#lb'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  $$('.tile-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      lbImg.src = b.dataset.full; lbImg.alt = b.dataset.cap; lbCap.textContent = b.dataset.cap;
      if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
      if (lenis) lenis.stop();
    });
  });
  function closeLb() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
  $('#lbX').addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  lb.addEventListener('close', function () { if (lenis) lenis.start(); });

  /* ---------- contact form ---------- */
  var form = $('#cForm'), err = $('#fErr'), via = 'wa';
  $$('button[type=submit]', form).forEach(function (b) { b.addEventListener('click', function () { via = b.dataset.via; }); });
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
