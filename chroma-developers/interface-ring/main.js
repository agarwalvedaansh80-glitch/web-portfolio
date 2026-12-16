import { applyLayoutVars } from './layout.js';

const root = document.documentElement;
const sticky = document.getElementById('sticky');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = s => document.querySelector(s);

/* layout vars for the 3D ring stage and its still image */
const setVars = () => applyLayoutVars(root, innerWidth, sticky.clientHeight || innerHeight);
setVars();
addEventListener('resize', setVars, { passive: true });

/* big headings rise word by word */
document.querySelectorAll('[data-kin]').forEach(el => {
  let i = 0;
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map(w => `<span class="w" aria-hidden="true"><span style="--i:${i++}">${w}</span></span>`).join(' ');
});

/* statement words for the scroll highlight */
const say = document.querySelector('[data-say]');
let sayWords = [];
if (say) {
  say.setAttribute('aria-label', say.textContent);
  say.innerHTML = say.textContent.trim().split(/\s+/).map(w => `<span class="sw" aria-hidden="true">${w}</span>`).join(' ');
  sayWords = [...say.querySelectorAll('.sw')];
}

/* reveals */
function startReveals() {
  root.classList.add('go');
  const els = document.querySelectorAll('.rv,.zoom,[data-kin]');
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  els.forEach(el => io.observe(el));
}

/* opening: every visit. The lit ring rises in a round aperture, the name sets in platinum,
   then the aperture opens onto the page. About 2.5 s, timed from navigation, any tap skips. */
let introDone = false;
const afterIntro = [];
(function runIntro() {
  const intro = $('#intro');
  const end = () => { introDone = true; afterIntro.splice(0).forEach(f => f()); };
  if (!intro || !root.classList.contains('intro')) { if (intro) intro.remove(); startReveals(); end(); return; }
  const bar = $('#introBar');
  const DUR = reduce ? 1000 : 1900;
  let done = false;
  const finish = instant => {
    if (done) return; done = true;
    root.classList.add(instant ? 'intro-skip' : 'intro-out');
    startReveals();
    setTimeout(() => { root.classList.remove('intro', 'intro-out', 'intro-skip'); intro.remove(); end(); }, instant ? 0 : 800);
  };
  intro.addEventListener('pointerdown', () => finish(true));
  addEventListener('keydown', () => finish(true), { once: true });
  const tick = now => {
    if (done) return;
    if (!root.classList.contains('intro')) { finish(true); return; } // the head failsafe already lifted it
    const k = Math.min(1, now / DUR), e = 1 - Math.pow(1 - k, 3);
    bar.style.transform = `scaleX(${e.toFixed(4)})`;
    if (k >= 1) { finish(false); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

/* hero ring of photographs: load at once so it is ready when the opening lifts */
if (!reduce) import('./hero.js').then(m => m.start()).catch(() => root.classList.add('no-hero3d'));
else root.classList.add('no-hero3d');

/* scroll: nav tone, aperture, photo strip, statement. One rAF per scroll burst, transforms only. */
const nav = $('#nav');
const darkEls = ['#stage', '#reserve', '.foot'].map(s => $(s));
const ap = $('#aperture'), apDisc = $('#apDisc'), apText = $('#apText');
const strip = $('#strip'), track = $('#stripTrack');
let trackSpan = 0, lastLit = -1, ticking = false;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);
function measure() { trackSpan = Math.max(0, track.scrollWidth - innerWidth); }
measure();
addEventListener('resize', () => { measure(); onScroll(); }, { passive: true });
addEventListener('load', measure);

function onScroll() {
  ticking = false;
  const y = scrollY, vh = innerHeight;
  nav.classList.toggle('solid', y > 40);
  // the aperture opens into the photograph
  const ar = ap.getBoundingClientRect();
  let apOpen = 0;
  if (ar.bottom > 0 && ar.top < vh) {
    const p = clamp(-ar.top / Math.max(1, ar.height - vh), 0, 1);
    apOpen = ease(clamp(p / 0.62, 0, 1));
    apDisc.style.transform = `scale(${(0.16 + apOpen * 0.84).toFixed(4)})`;
    const t = clamp((p - 0.42) / 0.25, 0, 1);
    apText.style.opacity = t.toFixed(3);
    apText.style.transform = `translate3d(0,${((1 - t) * 24).toFixed(1)}px,0)`;
  }
  // nav turns light over dark surfaces
  let dark = apOpen > 0.6 && ar.top <= 30 && ar.bottom > 30;
  for (const el of darkEls) { if (!el) continue; const r = el.getBoundingClientRect(); if (r.top <= 30 && r.bottom > 30) dark = true; }
  nav.classList.toggle('on-dark', dark);
  // the strip travels sideways while its section is pinned
  const sr = strip.getBoundingClientRect();
  if (sr.bottom > 0 && sr.top < vh) {
    const p = clamp(-sr.top / Math.max(1, sr.height - vh), 0, 1);
    track.style.transform = `translate3d(${(-p * trackSpan).toFixed(1)}px,0,0)`;
  }
  // statement lights word by word
  if (say && sayWords.length) {
    const r = say.getBoundingClientRect();
    if (r.bottom > 0 && r.top < vh) {
      const p = reduce ? 1 : clamp((vh * 0.85 - r.top) / (r.height + vh * 0.2), 0, 1);
      const lit = Math.round(p * sayWords.length);
      if (lit !== lastLit) { sayWords.forEach((w, i) => w.classList.toggle('on', i < lit)); lastLit = lit; }
    }
  }
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* marquee only moves while on screen */
const mq = $('.marquee');
if (mq && 'IntersectionObserver' in window) new IntersectionObserver(es => mq.classList.toggle('live', es[0].isIntersecting)).observe(mq);

/* dot inside ring cursor, desktop only */
if (finePointer) {
  root.classList.add('has-cursor');
  const cur = $('#cursor'), ring = $('#cRing'), dot = $('#cDot');
  let mx = -100, my = -100, rx = -100, ry = -100, raf = 0, idle = 0;
  const loop = () => {
    rx += (mx - rx) * 0.3; ry += (my - ry) * 0.3;
    dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    if (Math.abs(mx - rx) + Math.abs(my - ry) < 0.2) { if (++idle > 3) { raf = 0; return; } } else idle = 0;
    raf = requestAnimationFrame(loop);
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!cur.classList.contains('live')) { rx = mx; ry = my; cur.classList.add('live'); }
    if (!raf) { idle = 0; raf = requestAnimationFrame(loop); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => cur.classList.remove('live'));
  const hot = 'a,button,#heroGL';
  document.addEventListener('pointerover', e => { if (e.target.closest(hot)) ring.classList.add('hover'); });
  document.addEventListener('pointerout', e => { if (e.target.closest(hot)) ring.classList.remove('hover'); });
}

/* 3D ring model: loaded after the opening, once its section is near. Reduced motion keeps the still. */
if (reduce) root.classList.add('no3d');
else {
  const stage = $('#stage');
  let started = false;
  const load = () => { if (started) return; started = true; import('./ring.js').then(m => m.start()).catch(() => root.classList.add('no3d')); };
  const arm = () => {
    if (!('IntersectionObserver' in window)) { load(); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '150% 0px' });
    io.observe(stage);
  };
  if (introDone) arm(); else afterIntro.push(arm);
}
