/* GlowHint, page behaviour */
(() => {
  const root = document.documentElement;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const KS_END = Date.UTC(2026, 11, 24, 10, 38); // Thu 24 December 2026, 5:38 AM EST
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const stacked = () => root.classList.contains('still') || root.classList.contains('no3d');

  /* campaign state: once Kickstarter closes, the calls to action read correctly */
  const closed = Date.now() > KS_END;
  if (closed) {
    $$('[data-ks-long]').forEach(a => { a.textContent = 'See GlowHint on Kickstarter'; });
    $$('[data-ks-short]').forEach(a => { a.textContent = 'Kickstarter'; });
    $$('[data-ks-rewards]').forEach(a => { a.textContent = 'See the pledge levels on Kickstarter'; });
    $$('[data-state-live],[data-end-live]').forEach(el => { el.hidden = true; });
    $$('[data-state-closed],[data-end-closed]').forEach(el => { el.hidden = false; });
    const t = $('[data-pledge-title]'); if (t) t.textContent = 'Pledge levels from the campaign.';
    const s = $('[data-pledge-sub]'); if (s) s.textContent = 'Expected retail is US$789. These were the Kickstarter pledge levels, with worldwide shipping from April 2027.';
  }

  /* countdown to the close of the campaign, refreshed once a minute */
  const clock = $('#clock'), clockLabel = $('#clockLabel');
  const tick = () => {
    const ms = KS_END - Date.now();
    if (ms <= 0) { clock.textContent = 'Closed'; clockLabel.textContent = 'on 24 Dec 2026'; return false; }
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    clock.textContent = d > 0 ? `${String(d).padStart(2, '0')}d ${String(h).padStart(2, '0')}h` : `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
    clockLabel.textContent = 'left on Kickstarter';
    return true;
  };
  if (clock && tick()) { const iv = setInterval(() => { if (!tick()) clearInterval(iv); }, 60000); }

  /* phone menu */
  const menuBtn = $('#menuBtn'), mnav = $('#mnav');
  const setMenu = open => {
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.sr').textContent = open ? 'Close the menu' : 'Open the menu';
  };
  menuBtn.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); } });
  mnav.addEventListener('click', e => { if (e.target === mnav) setMenu(false); });
  addEventListener('resize', () => { if (innerWidth > 980 && root.classList.contains('menu-open')) setMenu(false); }, { passive: true });

  /* in page links: chapters inside the 3D stage live at a scroll position, not at an element */
  const xp = $('#top');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    setMenu(false);
    const t = id && document.getElementById(id);
    if (!t) return;
    let top = null;
    if (id === 'top') top = 0;
    else if (t.dataset.go && !stacked()) top = xp.offsetTop + parseFloat(t.dataset.go) * (xp.offsetHeight - innerHeight);
    if (top === null) return;
    e.preventDefault();
    scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#' + id);
  });

  /* a link straight to a section lands on it, also once the page and the 3D stage have settled */
  const hashTop = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const t = id && document.getElementById(id);
    if (!t) return null;
    if (id === 'top') return 0;
    if (t.dataset.go && !stacked()) return xp.offsetTop + parseFloat(t.dataset.go) * (xp.offsetHeight - innerHeight);
    return t.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(t).scrollMarginTop) || 0);
  };
  if (location.hash.length > 1) {
    let userMoved = false;
    const stop = () => { userMoved = true; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(ev => addEventListener(ev, stop, { once: true, passive: true }));
    // the browser's own jump to a chapter inside the pinned stage can scroll the pin itself; put it back
    const unscroll = () => { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); for (let el = t && t.parentElement; el && el !== document.body; el = el.parentElement) { if (el.scrollTop) el.scrollTop = 0; if (el.scrollLeft) el.scrollLeft = 0; } };
    const land = () => { unscroll(); if (userMoved) return; const top = hashTop(); if (top !== null) scrollTo({ top, behavior: 'instant' }); };
    land();
    addEventListener('load', land, { once: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(land);
    addEventListener('gh:gl', land);
    setTimeout(land, 1500);
  }

  /* statement: split into words that light up as it scrolls through */
  const say = $('[data-say]');
  let words = [];
  if (say) {
    const txt = say.textContent.trim();
    say.setAttribute('aria-label', txt);
    say.innerHTML = txt.split(/\s+/).map(w => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
    words = [...say.querySelectorAll('.w')];
  }
  let litWords = -1;

  /* reveals */
  const reveals = $$('.reveal');
  if (reduce || !('IntersectionObserver' in window)) reveals.forEach(el => el.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    reveals.forEach(el => io.observe(el));
  }

  /* kinetic band, stretch goals and photo frames, driven by the scroll in frame() */
  const kin = $('.kin'), kinRows = $$('.kin-row');
  let kinW = innerWidth;
  addEventListener('resize', () => { kinW = innerWidth; goalE = -1; }, { passive: true });
  const goal = $('#goalTrack'), gtFill = $('#gtFill'), gtHead = $('#gtHead'), gtVal = $('#gtVal'), gtLine = goal && goal.querySelector('.gt-line');
  const GOAL_X = 0.3889 * 0.25; // US$138,922 sits 38.9% of the way from the US$100K step to the US$200K step
  let goalE = -1;
  const frameImgs = $$('.frame img');

  /* kinetic headings: each word rises out of its own line as the heading scrolls in, and sinks back on the way up */
  const khs = $$('.kh').map(h => {
    let i = 0;
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
          const o = document.createElement('span'); o.className = 'kw';
          const w = document.createElement('span'); w.textContent = t; w.style.setProperty('--i', i++);
          o.appendChild(w); frag.appendChild(o);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
    walk(h);
    h.style.setProperty('--n', Math.max(1, i));
    return { el: h, k: -1 };
  });
  /* the photo plates move at their own depth against the text beside them */
  const plates = $$('.real-shot .frame,.edge-shot .frame,.craft-shot .frame,.tcard-space .frame');
  const dsp = $('.dsp'), dspBar = $('.dsp-bar b'), xpPin = $('#xpPin');

  /* campaign figures count up once, when they come into view */
  const counts = $$('[data-count]');
  if (counts.length && 'IntersectionObserver' in window && !reduce) {
    const fmt = (el, v) => { el.textContent = (el.dataset.prefix || '') + Math.round(v).toLocaleString('en-US'); };
    counts.forEach(el => fmt(el, 0));
    const cio = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      const el = e.target, to = +el.dataset.count, t0 = performance.now();
      const step = now => { const t = Math.min(1, (now - t0) / 1400); fmt(el, to * (1 - Math.pow(1 - t, 4))); if (t < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }), { threshold: 0.6 });
    counts.forEach(el => cio.observe(el));
  }

  /* pledge cards: a soft light follows the pointer */
  if (fine && !reduce) $$('.tier').forEach(t => t.addEventListener('pointermove', e => {
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`); t.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
  }, { passive: true }));

  /* stage chapters: one at a time, the outgoing one fades out before the next fades in */
  const chs = $$('.ch'), xpBar = $('#xpBar');
  let lastCh = 0;
  const stageProgress = () => { const r = xp.getBoundingClientRect(); const span = r.height - innerHeight; return span > 0 ? clamp01(-r.top / span) : 0; };

  const nav = $('#nav');
  let ticking = false;
  const frame = () => {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    // read every position first, then write, so the browser lays the page out once per frame
    const khR = reduce ? [] : khs.map(o => o.el.getBoundingClientRect());
    const plR = reduce ? [] : plates.map(el => el.parentElement.getBoundingClientRect());
    const dR = dsp && !stacked() ? dsp.getBoundingClientRect() : null;
    khR.forEach((r, i) => {
      if (r.bottom < -40 || r.top > vh + 40) return;
      const k = clamp01((vh * 0.98 - r.top) / (vh * 0.42));
      const o = khs[i];
      if (Math.abs(k - o.k) > 0.002) { o.k = k; o.el.style.setProperty('--k', k.toFixed(3)); }
    });
    plR.forEach((r, i) => {
      if (r.bottom < 0 || r.top > vh) return;
      plates[i].style.transform = `translate3d(0,${(((r.top + r.height / 2) / vh - 0.5) * -0.09 * vh).toFixed(1)}px,0)`;
    });
    if (dR && dR.bottom > 0 && dR.top < vh) { const span = dR.height - vh; dspBar.style.transform = `scaleX(${(span > 0 ? clamp01(-dR.top / span) : 0).toFixed(4)})`; }
    nav.classList.toggle('solid', y > 30);

    if (!stacked()) {
      const r = xp.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const p = stageProgress();
        let idx = -1;
        for (let i = 0; i < chs.length; i++) if (p >= +chs[i].dataset.a && p < +chs[i].dataset.b) { idx = i; break; }
        if (idx !== lastCh) {
          if (lastCh >= 0) chs[lastCh].classList.remove('on');
          if (idx >= 0) chs[idx].classList.add('on');
          lastCh = idx;
        }
        xpBar.style.transform = `scaleX(${p.toFixed(4)})`;
        xpPin.classList.toggle('past-hero', p > 0.05);
      }
    }

    /* kinetic band: two rows of type slide against each other with the scroll */
    if (kin) {
      const r = kin.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const p = (vh - r.top) / (vh + r.height) - 0.5;
        kinRows.forEach(el => { el.style.transform = `translate3d(${(p * +el.dataset.kin * kinW * 0.32 - kinW * 0.18).toFixed(1)}px,0,0)`; });
      }
    }
    /* stretch goals: the bar fills and the pledged total counts up as it scrolls into view */
    if (goal) {
      const r = goal.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const q = reduce ? 1 : clamp01((vh * 0.92 - r.top) / (vh * 0.45));
        const e = 1 - Math.pow(1 - q, 3);
        if (Math.abs(e - goalE) > 0.0005) {
          goalE = e;
          gtFill.style.transform = `scaleX(${(e * GOAL_X).toFixed(4)})`;
          gtHead.style.transform = `translate3d(${(e * GOAL_X * gtLine.clientWidth).toFixed(1)}px,0,0)`;
          gtVal.textContent = 'US$' + Math.round(e * 138922).toLocaleString('en-US');
          goal.classList.toggle('lit', e > 0.999);
        }
      }
    }
    /* photos drift a few pixels inside their frames */
    if (!reduce) for (const im of frameImgs) {
      const r = im.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) im.style.transform = `translate3d(0,${(((r.top + r.height / 2) / vh - 0.5) * -3.2).toFixed(2)}%,0) scale(1.07)`;
    }

    if (words.length) {
      const r = say.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const p = clamp01((vh * 0.85 - r.top) / (r.height + vh * 0.3));
        const n = reduce ? words.length : Math.round(p * words.length);
        if (n !== litWords) { litWords = n; words.forEach((w, i) => w.classList.toggle('on', i < n)); }
      }
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  frame();

  /* the 3D device loads after the first paint; without WebGL, or with reduced motion, still renders of the same model show instead */
  const fallback = () => { root.classList.add('no3d'); root.classList.remove('still', 'gl-on'); chs.forEach(c => c.classList.add('on')); dispatchEvent(new Event('gh:gl')); };
  if (stacked()) chs.forEach(c => c.classList.add('on'));
  const boot = () => {
    let ok = false;
    try { const c = document.createElement('canvas'); ok = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) {}
    if (!ok || reduce) { fallback(); return; }
    import('./device.js').then(m => m.start({ onFail: fallback })).then(() => { dispatchEvent(new Event('gh:gl')); onScroll(); }).catch(e => { console.error("GLFAIL", e && e.stack); fallback(); });
  };
  if (document.readyState === 'complete') setTimeout(boot, 0); else addEventListener('load', () => setTimeout(boot, 0), { once: true });

  /* question form: opens an email to the GlowHint team with the details filled in */
  const form = $('#ask'), status = $('#askStatus');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const q = n => form.querySelector(`[name="${n}"]`);
    const f = { name: q('name'), email: q('email'), msg: q('msg') };
    const name = f.name.value.trim(), email = f.email.value.trim(), msg = f.msg.value.trim();
    let ok = true;
    [[f.name, !!name], [f.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)], [f.msg, !!msg]].forEach(([el, good]) => { el.classList.toggle('bad', !good); if (!good) ok = false; });
    if (!ok) { status.textContent = 'Please fill in your name, a valid email and your question.'; return; }
    const body = `${msg}\n\n${name}\n${email}`;
    location.href = `mailto:GlowHint@outlook.com?subject=${encodeURIComponent('Question about GlowHint from ' + name)}&body=${encodeURIComponent(body)}`;
    status.textContent = 'Your email app is opening with the message ready to send.';
  });

  /* cursor: a dot inside a ring, on fine pointers only */
  if (fine && !reduce) {
    const cur = $('#cursor'), ring = $('#cRing'), dot = $('#cDot');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0, shown = false;
    const loop = () => {
      rx += (x - rx) * 0.3; ry += (y - ry) * 0.3;
      ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      if (!shown) { shown = true; root.classList.add('has-cursor'); rx = e.clientX; ry = e.clientY; }
      x = e.clientX; y = e.clientY;
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener('pointerover', e => { cur.classList.toggle('hot', !!e.target.closest('a,button,summary,#gl')); });
    document.addEventListener('pointerleave', () => { root.classList.remove('has-cursor'); shown = false; });
  }
})();
