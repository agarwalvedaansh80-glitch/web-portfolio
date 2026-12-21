(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.from(document.querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var coarse = matchMedia('(pointer: coarse)').matches;
  var KS_END = Date.UTC(2026, 11, 26, 10, 31); // Sat 26 December 2026, 5:31 AM EST

  /* campaign state: once Kickstarter closes, the calls to action read correctly */
  if (Date.now() > KS_END) {
    $$('[data-ks-long]').forEach(function (a) { a.textContent = 'See Tialevin on Kickstarter'; });
    $$('[data-ks-short]').forEach(function (a) { a.textContent = 'Kickstarter'; });
    $$('[data-live]').forEach(function (el) { el.hidden = true; });
    $$('[data-closed]').forEach(function (el) { el.hidden = false; });
    var t = $('#tally');
    if (t) t.innerHTML = 'Funded on Kickstarter by nearly <b>2,000</b> backers, more than <b>120 times</b> its US$3,000 goal.';
    var bt = $('[data-ks-title]');
    if (bt) bt.textContent = 'Follow Tialevin.';
  }

  /* a photograph that fails to load takes its plate with it, so no empty frame is left behind */
  $$('.plate img').forEach(function (img) {
    var drop = function () { var f = img.closest('.plate'); if (f) f.classList.add('gone'); };
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) drop();
    img.addEventListener('error', drop);
  });

  /* phone menu */
  var menu = $('#menu'), menuBtn = $('#menuBtn');
  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    root.classList.toggle('menu-open', open);
  }
  menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
  addEventListener('resize', function () { if (innerWidth > 1040 && !menu.hidden) setMenu(false); }, { passive: true });

  /* nav: clear over the stage, light over light sections, dark over dark ones */
  var nav = $('#nav');
  var darkSecs = $$('.proof,.about,.back,.foot');
  function navState() {
    var y = 32, dark = false;
    for (var i = 0; i < darkSecs.length; i++) { var r = darkSecs[i].getBoundingClientRect(); if (r.top <= y && r.bottom > y) { dark = true; break; } }
    nav.classList.toggle('dark', dark);
    nav.classList.toggle('solid', !dark && scrollY > 40);
  }

  /* the statement: words darken as it plays */
  var say = $('[data-say]'), sayWords = [], sayLit = -1;
  if (say) {
    say.setAttribute('aria-label', say.textContent.trim());
    say.innerHTML = say.textContent.trim().split(/\s+/).map(function (w) { return '<span class="sw" aria-hidden="true">' + w + '</span>'; }).join(' ');
    sayWords = $$('[data-say] .sw');
  }
  function sayTo(k) {
    var n = Math.round(Math.min(1, Math.max(0, k)) * sayWords.length);
    if (n === sayLit) return;
    sayLit = n;
    for (var i = 0; i < sayWords.length; i++) sayWords[i].classList.toggle('lit', i < n);
  }

  /* reveals */
  function startReveals() {
    root.classList.add('go');
    var els = $$('.rv');
    if (reduce || !('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
    els.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.94 && r.bottom > 0) el.classList.add('in'); else io.observe(el);
    });
  }

  /* opening: the head script ends it, or any tap skips it */
  var introDone = false;
  function endIntro() { if (introDone) return; introDone = true; startReveals(); }
  if (!root.classList.contains('intro')) endIntro();
  else {
    new MutationObserver(function (_, mo) { if (!root.classList.contains('intro')) { mo.disconnect(); endIntro(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
    setTimeout(function () { root.classList.remove('intro', 'op'); }, reduce ? 300 : 2900);
  }

  /* ---------- scroll state shared with the 3D layer ---------- */
  var stage = $('#top'), pin = $('#stPin'), area = $('#stArea'), hint = $('#stHint');
  var panels = $$('.st-panel');
  var collItems = $$('#collList li'), collN = $('#collN'), collBar = $('#collBar');
  var scenes = $$('[data-scene]').map(function (el) {
    return { el: el, key: el.dataset.scene, pin: el.querySelector('.scn-pin'), area: el.querySelector('[data-area]') };
  });
  function pinned() { return root.classList.contains('gl-try'); }

  function measure() {
    var vh = innerHeight, out = { stage: null, scenes: [], any: false };
    var sr = stage.getBoundingClientRect(), pr = pin.getBoundingClientRect();
    var u = (stage.offsetHeight - pin.offsetHeight) / 11.4;
    var P = u > 0 ? Math.max(0, -sr.top) / u : 0;
    out.stage = { rect: pr, P: Math.min(11.4, P), visible: pinned() && sr.bottom > 0 && sr.top < vh };
    scenes.forEach(function (s) {
      var r = s.el.getBoundingClientRect(), len = s.el.offsetHeight - s.pin.offsetHeight;
      var p = len > 0 ? Math.min(1, Math.max(0, -r.top / len)) : 0;
      var ar = s.area.getBoundingClientRect();
      out.scenes.push({ key: s.key, rect: ar, p: p, visible: pinned() && ar.bottom > 0 && ar.top < vh && ar.width > 0 });
    });
    out.any = out.stage.visible || out.scenes.some(function (s) { return s.visible; });
    return out;
  }

  var phase = 0, item = 0;
  function stageUpdate(m) {
    if (!pinned()) return;
    var P = m.stage.P;
    var ph = P < 0.9 ? 0 : P < 2.5 ? 1 : 2;
    if (ph !== phase) { phase = ph; panels.forEach(function (el, i) { el.classList.toggle('on', i === ph); }); }
    if (hint) hint.classList.toggle('off', ph === 1 || !m.stage.visible);
    sayTo((P - 0.75) / 1.0);
    var f = (P - 2.5) * 9 / 8.7, j = Math.max(0, Math.min(8, Math.floor(f + 0.07)));  // name changes as the next piece takes over (gl.js)
    if (j !== item) {
      item = j;
      collItems.forEach(function (li, k) { li.classList.toggle('on', k === j); });
      collN.textContent = ('0' + (j + 1)).slice(-2);
    }
    collBar.style.transform = 'scaleX(' + Math.min(1, Math.max(1 / 9, (f + 1) / 9)).toFixed(3) + ')';
  }

  var wBars = $$('#wBars .wb-t b'), steps = $$('[data-steps] .step'), trayCall = $('#trayCall'), sizes = $$('#sizes li');
  var wTo = wBars.map(function (b) { return parseFloat(b.style.getPropertyValue('--to')) || 1; });
  var stepOn = -1, callOn = null;
  function scenesUpdate(m) {
    if (!pinned()) return;
    m.scenes.forEach(function (s) {
      if (s.key === 'scale') {
        var k = Math.min(1, Math.max(0, s.p / 0.45)); k = k * k * (3 - 2 * k);
        wBars.forEach(function (b, i) { b.style.transform = 'scaleX(' + Math.max(0.002, wTo[i] * k).toFixed(3) + ')'; });
      } else if (s.key === 'tray') {
        var st = s.p < 0.46 ? 0 : 1;
        if (st !== stepOn) { stepOn = st; steps.forEach(function (el, i) { el.classList.toggle('on', i === st); }); }
        var c = s.p > 0.62;
        if (c !== callOn) { callOn = c; trayCall.classList.toggle('on', c); }
      } else if (s.key === 'boards') {
        sizes.forEach(function (li, i) { li.classList.toggle('on', s.p > 0.1 + i * 0.16); });
      }
    });
  }

  /* analyzer readout counts up once it comes into view */
  var readout = $('.readout'), purity = $('#purity');
  if (readout && purity) {
    if (reduce || !('IntersectionObserver' in window)) readout.classList.add('done');
    else {
      purity.textContent = '0.000';
      var po = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        po.disconnect();
        readout.classList.add('done');
        var t0 = performance.now(), dur = 1600;
        (function step(now) {
          var k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
          purity.textContent = (99.947 * e).toFixed(3);
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      }, { threshold: 0.5 });
      po.observe(readout);
    }
  }

  /* oxide layer: the scratch closes as you scroll */
  var oxide = $('#oxide'), oxGap = $('#oxGap'), oxLab = $('#oxLab'), oxHealed = null;
  function oxideUpdate() {
    if (!oxide) return;
    var r = oxide.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    var k = reduce ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (innerHeight * 0.6)));
    oxGap.style.transform = 'scale(' + (1 - k).toFixed(3) + ',' + (1 - k * 0.6).toFixed(3) + ')';
    var healed = k > 0.97;
    if (healed !== oxHealed) { oxHealed = healed; oxLab.textContent = healed ? 'Re-formed' : 'Scratched'; }
  }

  /* ---------- the 3D layer ---------- */
  var gl = null;
  function noGL() {
    gl = null;
    var hadPin = pinned();
    root.classList.remove('gl-try', 'gl');
    root.classList.add('no3d');
    sayTo(1);
    if (hadPin && location.hash.length > 1) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
    frame();
  }
  if (pinned()) {
    import('./gl.js').then(function (mod) {
      mod.start({
        measure: measure, coarse: coarse, stagePanels: panels, stageArea: area,
        onFail: noGL,
        onReady: function (api) {
          gl = api; root.classList.add('gl'); gl.wake();
          var sets = $('#sets');
          if ('IntersectionObserver' in window) {
            var so = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { so.disconnect(); gl.thumbs(); } }, { rootMargin: '900px 0px' });
            so.observe(sets);
          } else gl.thumbs();
        },
      });
    }).catch(noGL);
  } else sayTo(1);

  /* a link straight to a section lands on it once the layout is final */
  if (location.hash.length > 1) {
    addEventListener('load', function () {
      var t = document.getElementById(location.hash.slice(1));
      if (t) setTimeout(function () { t.scrollIntoView(); }, 30);
    });
  }

  /* scroll work, batched to one frame */
  var ticking = false;
  function frame() {
    ticking = false;
    navState();
    var m = measure();
    stageUpdate(m); scenesUpdate(m); oxideUpdate();
    if (gl && m.any) gl.wake();
  }
  function kick() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', function () { if (gl) gl.remeasure(); kick(); }, { passive: true });
  frame();

  /* cursor: a dot inside a ring, on fine pointers only */
  if (fine && !reduce) {
    var curEl = $('#cursor'), ring = $('#cRing'), dot = $('#cDot');
    var x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0, shown = false;
    var loop = function () {
      rx += (x - rx) * 0.3; ry += (y - ry) * 0.3;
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
    document.addEventListener('pointerover', function (e) { curEl.classList.toggle('hot', !!(e.target.closest && e.target.closest('a,button,summary'))); });
    document.addEventListener('pointerleave', function () { root.classList.remove('has-cursor'); shown = false; });
  }
})();
