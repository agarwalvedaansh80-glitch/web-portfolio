(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.from(document.querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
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

  /* nav: clear over the hero, light over light sections, dark over dark ones */
  var nav = $('#nav');
  var darkSecs = $$('.proof,.about,.back,.foot');
  function navState() {
    var y = 32, dark = false;
    for (var i = 0; i < darkSecs.length; i++) { var r = darkSecs[i].getBoundingClientRect(); if (r.top <= y && r.bottom > y) { dark = true; break; } }
    nav.classList.toggle('dark', dark);
    nav.classList.toggle('solid', !dark && scrollY > 40);
  }
  navState();

  /* statement: the words darken as it scrolls through */
  var say = $('[data-say]'), sayWords = [], sayLit = -1;
  if (say) {
    say.setAttribute('aria-label', say.textContent.trim());
    say.innerHTML = say.textContent.trim().split(/\s+/).map(function (w) { return '<span class="sw" aria-hidden="true">' + w + '</span>'; }).join(' ');
    sayWords = $$('[data-say] .sw');
  }
  function sayUpdate() {
    if (!say) return;
    var r = say.getBoundingClientRect();
    if (r.bottom < -100 || r.top > innerHeight + 100) return;
    var k = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3)));
    var n = reduce ? sayWords.length : Math.round(k * sayWords.length);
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

  /* collection: the piece nearest the middle of the screen is the one in focus */
  var list = $('#collList'), cap = $('#collCap'), bar = $('#collBar');
  var items = list ? Array.from(list.children) : [];
  var wide = matchMedia('(min-width: 901px)');
  var cur = 0;
  function pick(i) {
    if (i === cur) return; cur = i;
    items.forEach(function (li, k) { li.classList.toggle('on', k === i); });
    var name = items[i].querySelector('h3').textContent;
    if (cap) cap.textContent = ('0' + (i + 1)).slice(-2) + ' of 09, ' + name;
    if (bar) bar.style.transform = 'scaleX(' + ((i + 1) / items.length).toFixed(3) + ')';
  }
  function collUpdate() {
    if (!list || !wide.matches) return;
    var r = list.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    var mid = innerHeight * 0.5, best = 0, bd = Infinity;
    for (var i = 0; i < items.length; i++) { var b = items[i].getBoundingClientRect(), d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < bd) { bd = d; best = i; } }
    pick(best);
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
          var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
          purity.textContent = (99.947 * e).toFixed(3);
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      }, { threshold: 0.5 });
      po.observe(readout);
    }
  }

  /* weight: 56 g to 105 g as the block passes */
  var weight = $('#weight'), wNum = $('#wNum'), wTick = $('#wTick'), wScale = wTick ? wTick.parentElement : null, wLast = -1;
  function weightUpdate() {
    if (!weight) return;
    var r = weight.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    var k = reduce ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.9 - r.top) / (innerHeight * 0.7)));
    var g = Math.round(56 + (105 - 56) * k);
    if (g !== wLast) { wLast = g; wNum.textContent = g; }
    wTick.style.transform = 'translate3d(' + (k * wScale.clientWidth).toFixed(1) + 'px,0,0)';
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

  /* hero plate drifts a little slower than the page */
  var heroPlate = $('.hero-plate');
  function heroUpdate() {
    if (!heroPlate || reduce) return;
    var y = scrollY;
    if (y > innerHeight * 1.2) return;
    heroPlate.style.transform = 'translate3d(0,' + (y * -0.06).toFixed(1) + 'px,0)';
  }

  /* scroll work, batched to one frame */
  var ticking = false;
  function frame() { ticking = false; navState(); sayUpdate(); collUpdate(); weightUpdate(); oxideUpdate(); heroUpdate(); }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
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
