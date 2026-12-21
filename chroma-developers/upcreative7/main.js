(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.from((c || document).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var vh = innerHeight, vw = innerWidth;

  /* make sure the opening screen ends even if the inline script was blocked */
  if (!root.classList.contains('go')) setTimeout(function () { if (window.__opEnd) window.__opEnd(false); else { root.classList.remove('op'); root.classList.add('go'); } }, 2600);

  /* ---------- smooth scroll ---------- */
  var lenis = null;
  if (window.Lenis && !reduce) {
    try { lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 }); } catch (e) { lenis = null; }
  }
  var scrollY = function () { return lenis ? lenis.scroll : window.pageYOffset; };
  function goTo(target) {
    var el = typeof target === 'string' ? (target === '#top' ? document.body : $(target)) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el === document.body ? 0 : el, { duration: 1.4 });
    else if (el === document.body) window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }

  /* ---------- word timing for split headings ---------- */
  $$('.h1, .ct-title').forEach(function (h) { $$('.w > i', h).forEach(function (i, n) { i.style.setProperty('--d', n * 70); }); });

  /* ---------- statement: words light up with scroll ---------- */
  var st = $('#statement'), words = [];
  if (st) {
    var txt = st.textContent.trim().split(/\s+/);
    st.setAttribute('aria-label', st.textContent.trim());
    st.innerHTML = txt.map(function (w) { return '<span class="sw" aria-hidden="true">' + w + '</span>'; }).join(' ');
    words = $$('.sw', st);
  }
  var lit = -1;
  function statementTick() {
    if (!st) return;
    var r = st.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) return;
    var p = (vh * 0.86 - r.top) / (r.height + vh * 0.3);
    p = Math.max(0, Math.min(1, p));
    var n = reduce ? words.length : Math.round(p * words.length);
    if (n === lit) return;
    for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
    lit = n;
  }

  /* ---------- hero wall: columns drift at different speeds ---------- */
  var hero = $('#hero'), wall = $('#wall'), cols = $$('.wcol'), colH = [], wallH = 0, heroH = 0;
  var colPlan = [[0, -0.85], [-0.9, -0.1], [-0.25, -1]]; /* start and end as share of the spare height */
  function measureWall() {
    heroEnd = hero ? Math.max(40, hero.offsetHeight - 80) : 40;
    if (!wall) return;
    wallH = wall.clientHeight; heroH = hero.offsetHeight;
    colH = cols.map(function (c) { return c.scrollHeight; });
  }
  var lastWallP = -1;
  function wallTick(y) {
    if (!wall || y > heroH + 50 || wall.classList.contains('gl')) return;
    var p = reduce ? 0 : Math.max(0, Math.min(1, y / Math.max(1, heroH)));
    if (Math.abs(p - lastWallP) < 0.0005) return;
    lastWallP = p;
    for (var i = 0; i < cols.length; i++) {
      var spare = Math.max(0, colH[i] - wallH);
      var a = colPlan[i % 3][0], b = colPlan[i % 3][1];
      var t = (a + (b - a) * p) * spare;
      cols[i].style.transform = 'translate3d(0,' + t.toFixed(1) + 'px,0)';
    }
  }

  /* ---------- parallax inside case images ---------- */
  var pzs = $$('.pz'), pzOn = new Set();
  if ('IntersectionObserver' in window && !reduce) {
    var pio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) pzOn.add(e.target); else pzOn.delete(e.target); }); }, { rootMargin: '10% 0px' });
    pzs.forEach(function (p) { pio.observe(p.parentNode); p.parentNode.__pz = p; });
  }
  function pzTick() {
    if (!pzOn.size) return;
    var reads = [];
    pzOn.forEach(function (m) { var r = m.getBoundingClientRect(); reads.push([m.__pz, (r.top + r.height / 2 - vh / 2) / (vh + r.height)]); });
    for (var i = 0; i < reads.length; i++) reads[i][0].style.transform = 'translate3d(0,' + (reads[i][1] * -4).toFixed(2) + '%,0)';
  }

  /* ---------- nav, cue, whatsapp ---------- */
  var nav = $('#nav'), cue = $('.cue'), fab = $('#waFab'), lastY = 0, menuOpen = false;
  var heroEnd = 0;
  function chromeTick(y) {
    nav.classList.toggle('solid', y > 40);
    /* past the hero the header always carries a solid ink bar, so it never sits on section text */
    nav.classList.toggle('past', y > heroEnd);
    var down = y > lastY + 2, up = y < lastY - 2;
    if (!menuOpen) { if (down && y > vh * 0.7) nav.classList.add('hide'); else if (up || y < vh * 0.7) nav.classList.remove('hide'); }
    if (cue) cue.classList.toggle('gone', y > 60);
    if (fab) fab.classList.toggle('on', y > vh * 0.8);
    lastY = y;
  }

  /* the WhatsApp button steps aside wherever it could cover text, buttons or form fields */
  var fabIO = null, fabHits = new Set();
  function watchFab() {
    if (!fab || !('IntersectionObserver' in window)) return;
    if (fabIO) fabIO.disconnect();
    fabHits.clear(); fab.classList.remove('away');
    fabIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) fabHits.add(e.target); else fabHits.delete(e.target); });
      fab.classList.toggle('away', fabHits.size > 0);
    }, { rootMargin: '-' + Math.max(0, vh - 104) + 'px 0px 0px 0px' });
    $$('#reel, #services, #contact, .foot').forEach(function (el) { fabIO.observe(el); });
  }
  watchFab();

  /* ---------- kinetic outline type behind sections: slides sideways with scroll, only while on screen ---------- */
  var kins = $$('.kin'), kinOn = new Set();
  if ('IntersectionObserver' in window && !reduce) {
    var kio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) kinOn.add(e.target); else kinOn.delete(e.target); }); }, { rootMargin: '5% 0px' });
    kins.forEach(function (k) { k.__t = k.firstElementChild; k.__dir = k.dataset.dir === 'r' ? 1 : -1; kio.observe(k); });
  }
  function kinTick() {
    if (!kinOn.size) return;
    var reads = [];
    kinOn.forEach(function (k) { var r = k.getBoundingClientRect(); reads.push([k, (r.top + r.height / 2) / vh]); });
    for (var i = 0; i < reads.length; i++) {
      var k = reads[i][0], p = reads[i][1];
      k.__t.style.transform = 'translate3d(' + (k.__dir * (p - 0.5) * 22 - 18).toFixed(2) + '%,0,0)';
    }
  }

  /* ---------- cases: the image leans toward the pointer and the arrow is drawn to it (fine pointers only) ---------- */
  var tiltRaf = 0, tiltLive = new Set();
  function wake(o) { tiltLive.add(o); if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltTick); }
  function tiltTick() {
    tiltRaf = 0;
    tiltLive.forEach(function (o) {
      o.x += (o.tx - o.x) * 0.12; o.y += (o.ty - o.y) * 0.12; o.h += (o.th - o.h) * 0.1;
      o.cgx += (o.gx - o.cgx) * 0.18; o.cgy += (o.gy - o.cgy) * 0.18;
      o.m.style.transform = 'perspective(1400px) rotateX(' + (-o.y * 5).toFixed(3) + 'deg) rotateY(' + (o.x * 6).toFixed(3) + 'deg)';
      o.im.style.transform = 'translate3d(' + (-o.x * 2.4).toFixed(3) + '%,' + (-o.y * 2.4).toFixed(3) + '%,0) scale(' + (1.05 + 0.04 * o.h).toFixed(4) + ')';
      o.go.style.translate = o.cgx.toFixed(2) + 'px ' + o.cgy.toFixed(2) + 'px';
      if (Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) + Math.abs(o.th - o.h) + Math.abs(o.gx - o.cgx) + Math.abs(o.gy - o.cgy) < 0.002) {
        if (!o.th) { o.m.style.transform = ''; o.go.style.translate = ''; }
        tiltLive.delete(o);
      }
    });
    if (tiltLive.size) tiltRaf = requestAnimationFrame(tiltTick);
  }
  if (fine && !reduce) {
    $$('.case-btn').forEach(function (b) {
      var m = $('.case-media', b), im = $('.pz img', b), go = $('.case-go', b);
      if (!m || !im || !go) return;
      var o = { m: m, im: im, go: go, tx: 0, ty: 0, x: 0, y: 0, th: 0, h: 0, gx: 0, gy: 0, cgx: 0, cgy: 0 };
      b.addEventListener('pointerenter', function () { o.th = 1; wake(o); });
      b.addEventListener('pointermove', function (e) {
        var r = m.getBoundingClientRect();
        o.tx = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
        o.ty = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
        var g = go.getBoundingClientRect(), dx = e.clientX - (g.left + g.width / 2), dy = e.clientY - (g.top + g.height / 2), d = Math.hypot(dx, dy);
        var pull = d < 140 ? (1 - d / 140) : 0;
        o.gx = dx * 0.32 * pull; o.gy = dy * 0.32 * pull;
        wake(o);
      }, { passive: true });
      b.addEventListener('pointerleave', function () { o.tx = o.ty = o.th = o.gx = o.gy = 0; wake(o); });
      im.style.transition = 'none';
    });
  }

  /* ---------- one loop for everything that follows scroll ---------- */
  var prevY = -1;
  function frame(t) {
    if (lenis) lenis.raf(t);
    var y = scrollY();
    if (y !== prevY) { chromeTick(y); wallTick(y); statementTick(); kinTick(); prevY = y; }
    pzTick();
    requestAnimationFrame(frame);
  }
  measureWall();
  requestAnimationFrame(frame);
  var rT;
  addEventListener('resize', function () {
    clearTimeout(rT);
    rT = setTimeout(function () { var oh = vh; vh = innerHeight; vw = innerWidth; measureWall(); lastWallP = -1; prevY = -1; if (Math.abs(oh - vh) > 80) watchFab(); }, 120);
  });
  addEventListener('load', function () { measureWall(); lastWallP = -1; prevY = -1; });
  $$('.wcol img').forEach(function (im) { if (!im.complete) im.addEventListener('load', function () { measureWall(); lastWallP = -1; prevY = -1; }, { once: true }); });

  /* ---------- reveals ---------- */
  /* clip-path reveals start fully clipped (zero visible area), so an observer on the element itself would never fire.
     Each one is watched through its unclipped parent (the case, or the direct parent) and revealed from there. */
  var revealEls = $$('.rv, .ct-title'), clipEls = $$('.rv-clip'), watched = [];
  revealEls.forEach(function (el) { watched.push(el); });
  clipEls.forEach(function (el) {
    var host = el.closest('.case') || el.parentNode;
    if (!host.__rv) { host.__rv = []; watched.push(host); }
    host.__rv.push(el);
  });
  function reveal(t) { if (t.__rv) t.__rv.forEach(function (el) { el.classList.add('in'); }); else t.classList.add('in'); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
    watched.forEach(function (el) { io.observe(el); });
  } else watched.forEach(reveal);
  /* safety net: anything already above the fold line after load is shown, so nothing can stay hidden */
  addEventListener('load', function () { setTimeout(function () { watched.forEach(function (el) { if (el.getBoundingClientRect().top < innerHeight * 0.94) reveal(el); }); }, 400); });
  /* stagger siblings a touch */
  $$('.values, .steps').forEach(function (g) { $$('.rv', g).forEach(function (el, i) { el.style.transitionDelay = (vw < 900 ? 0 : i * 70) + 'ms'; }); });

  /* ticker pauses off screen */
  var tk = $('.ticker');
  if (tk && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { tk.classList.toggle('off', !es[0].isIntersecting); }).observe(tk);

  /* ---------- anchor links ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (id.length < 2) return;
    e.preventDefault();
    if (menuOpen) toggleMenu(false);
    goTo(id);
  });

  /* ---------- mobile menu ---------- */
  var burger = $('#burger'), menu = $('#menu');
  function toggleMenu(open) {
    menuOpen = open;
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-hidden', open ? 'false' : 'true');
    root.classList.toggle('menu-open', open);
    nav.classList.remove('hide');
    if (lenis) { if (open) lenis.stop(); else lenis.start(); }
  }
  burger.addEventListener('click', function () { toggleMenu(!menuOpen); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuOpen) toggleMenu(false); });

  /* ---------- services accordion ---------- */
  $$('.svc-h').forEach(function (b) {
    b.addEventListener('click', function () {
      var li = b.parentNode, open = !li.classList.contains('open');
      li.classList.toggle('open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  /* ---------- dialogs ---------- */
  function openDlg(d) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); if (lenis) lenis.stop(); root.classList.add('dlg'); }
  function closeDlg(d) { if (d.close) d.close(); else { d.removeAttribute('open'); onClose(); } }
  function onClose() { if (!$('dialog[open]')) { if (lenis) lenis.start(); root.classList.remove('dlg'); } }

  /* case studies */
  var cs = $('#cs'), csMedia = $('#csMedia'), order = $$('.case').map(function (c) { return c.dataset.case; }), current = 0, figIO = null;
  function showCase(i) {
    current = (i + order.length) % order.length;
    var id = order[current], t = $('#t-' + id);
    if (!t) return;
    $('#csK').textContent = 'Case ' + (current < 9 ? '0' : '') + (current + 1) + ' of ' + (order.length < 10 ? '0' : '') + order.length;
    $('#csTitle').textContent = t.dataset.name;
    $('#csWhere').textContent = t.dataset.where;
    $('#csDisc').textContent = t.dataset.disc;
    $('#csDesc').textContent = t.dataset.desc;
    var frag = document.createElement('div'); frag.innerHTML = t.textContent;
    var list = $('#csList'); list.innerHTML = ''; $$('li', frag.querySelector('ul')).forEach(function (li) { list.appendChild(li); });
    csMedia.innerHTML = '';
    $$('.cs-fig', frag).forEach(function (f) {
      var im = f.querySelector('img');
      if (im && +im.getAttribute('width') < 900) f.style.maxWidth = im.getAttribute('width') + 'px';
      csMedia.appendChild(f);
    });
    var sc = $('.cs-scroll', cs); sc.scrollTop = 0;
    if (figIO) figIO.disconnect();
    if ('IntersectionObserver' in window) {
      figIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); figIO.unobserve(e.target); } }); }, { root: sc, rootMargin: '0px 0px -5% 0px' });
      $$('.cs-fig', csMedia).forEach(function (f) { figIO.observe(f); });
    } else $$('.cs-fig', csMedia).forEach(function (f) { f.classList.add('in'); });
  }
  $$('.case-btn').forEach(function (b, i) { b.addEventListener('click', function () { showCase(i); openDlg(cs); }); });
  /* the 3D campaign ring opens cases through this */
  window.__uc7case = function (id) { var i = order.indexOf(id); if (i < 0) return; showCase(i); if (!cs.open) openDlg(cs); };
  $('#csX').addEventListener('click', function () { closeDlg(cs); });
  $('#csNext').addEventListener('click', function () { showCase(current + 1); });
  cs.addEventListener('close', onClose);

  /* index lightbox */
  var lb = $('#lb'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  $$('.ix').forEach(function (b) {
    b.addEventListener('click', function () {
      lbImg.removeAttribute('src');
      lbImg.width = +b.dataset.w; lbImg.height = +b.dataset.h;
      lbImg.src = b.dataset.full; lbImg.alt = b.dataset.cap; lbCap.textContent = b.dataset.cap;
      openDlg(lb);
    });
  });
  $('#lbX').addEventListener('click', function () { closeDlg(lb); });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeDlg(lb); });
  lb.addEventListener('close', onClose);

  /* ---------- contact form ---------- */
  var form = $('#cForm'), err = $('#fErr'), via = 'wa';
  $$('button[type=submit]', form).forEach(function (b) { b.addEventListener('click', function () { via = b.dataset.via; }); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form.elements, bad = [];
    ['name', 'reach'].forEach(function (n) { var ok = f[n].value.trim().length > 1; f[n].classList.toggle('bad', !ok); if (!ok) bad.push(n); });
    if (bad.length) { err.textContent = 'Please add your name and an email or phone number.'; f[bad[0]].focus(); return; }
    err.textContent = '';
    var body = 'Hello Up Creative 7,\n\nName: ' + f.name.value.trim() +
      (f.company.value.trim() ? '\nCompany: ' + f.company.value.trim() : '') +
      '\nContact: ' + f.reach.value.trim() + '\nService: ' + f.service.value +
      (f.msg.value.trim() ? '\n\n' + f.msg.value.trim() : '');
    if (via === 'mail') location.href = 'mailto:hello@upcreative7.com?subject=' + encodeURIComponent('New project: ' + f.service.value) + '&body=' + encodeURIComponent(body);
    else window.open('https://wa.me/971504295277?text=' + encodeURIComponent(body), '_blank', 'noopener');
  });
  $$('input, textarea', form).forEach(function (i) { i.addEventListener('input', function () { i.classList.remove('bad'); }); });

  /* ---------- cursor: a dot inside a ring, on fine pointers only ---------- */
  if (fine) {
    var cur = $('#cursor'), ring = $('#cRing'), dot = $('#cDot'), lab = $('#cLabel');
    var x = vw / 2, y = vh / 2, rx = x, ry = y, raf = 0, shown = false;
    var loop = function () {
      rx += (x - rx) * 0.32; ry += (y - ry) * 0.32;
      ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      if (!shown) { shown = true; root.classList.add('has-cursor'); rx = e.clientX; ry = e.clientY; }
      x = e.clientX; y = e.clientY;
      dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    window.__uc7cursor = function (l) {
      if (l && !$('dialog[open]')) { lab.textContent = l; cur.classList.add('lab'); cur.classList.remove('hot'); }
      else cur.classList.remove('lab');
    };
    document.addEventListener('pointerover', function (e) {
      var l = e.target.closest('[data-cursor]');
      if (l && !$('dialog[open]')) { lab.textContent = l.dataset.cursor; cur.classList.add('lab'); cur.classList.remove('hot'); }
      else { cur.classList.remove('lab'); cur.classList.toggle('hot', !!e.target.closest('a,button,label,select,input,textarea')); }
    });
    document.documentElement.addEventListener('mouseleave', function () { root.classList.remove('has-cursor'); shown = false; });
  }
})();
