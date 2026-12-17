import { applyLayoutVars } from './layout.js';

const root = document.documentElement;
const sticky = document.getElementById('sticky');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = s => document.querySelector(s);

/* layout vars for the 3D ring stage and its still image */
let ringBottom = 0;
const setVars = () => { const L = applyLayoutVars(root, innerWidth, sticky.clientHeight || innerHeight); ringBottom = L.cy * (sticky.clientHeight || innerHeight) + L.size / 2; };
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

/* opening: every visit, timed from its first painted frame so slow phones see all of it.
   The lit ring fades in, one soft light sweep, the name sets in platinum, then the screen fades and lifts away. */
let introDone = false;
const afterIntro = [], onReveal = [];
(function runIntro() {
  const intro = $('#intro');
  const end = () => { introDone = true; afterIntro.splice(0).forEach(f => f()); };
  const reveal = () => { onReveal.splice(0).forEach(f => f()); startReveals(); };
  if (!intro || !root.classList.contains('intro')) { if (intro) intro.remove(); reveal(); end(); return; }
  const bar = $('#introBar');
  const DUR = reduce ? 900 : 1700;
  let done = false;
  const finish = instant => {
    if (done) return; done = true;
    root.classList.add(instant ? 'intro-skip' : 'intro-out');
    reveal();
    setTimeout(() => { root.classList.remove('intro', 'intro-out', 'intro-skip'); intro.remove(); end(); }, instant ? 0 : 500);
  };
  intro.addEventListener('pointerdown', () => finish(true));
  addEventListener('keydown', () => finish(true), { once: true });
  const tick = now => {
    if (done) return;
    if (!root.classList.contains('intro')) { finish(true); return; } // the failsafe already lifted it
    const t0 = window.__op0 || now;
    // a slow first paint shortens the run, so the page is always clear within 2.8 s of opening the link
    const dur = Math.max(1100, Math.min(DUR, 2300 - t0));
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    bar.style.transform = `scaleX(${e.toFixed(4)})`;
    if (k >= 1) { finish(false); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

/* hero ring of photographs: set up the moment the opening has cleared, never during it */
// photos are fetched and decoded off the main thread while the opening plays; the 3D ring is built once it clears
const HERO_PHOTOS = ['button', 'side', 'sensor', 'thumb', 'grille', 'dark', 'wear', 'engraved', 'press', 'coffee', 'street', 'notes'];
const heroSize = !matchMedia('(pointer: coarse)').matches && devicePixelRatio > 1.2 ? 1280 : 720;
const heroBitmaps = (!reduce && typeof createImageBitmap === 'function')
  ? Promise.all(HERO_PHOTOS.map(n => fetch(`img/${n}-${heroSize}.webp`).then(r => r.blob()).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })).catch(() => null)))
  : Promise.resolve(null);
if (!reduce) afterIntro.push(() => import('./hero.js').then(m => heroBitmaps.then(bm => m.start(bm))).catch(() => root.classList.add('no-hero3d')));
else root.classList.add('no-hero3d');
if (introDone) afterIntro.splice(0).forEach(f => f());

/* still fan for screens without a GPU: centred between the name and the copy */
const fitFan = () => {
  const hero = $('#top'), w = $('.hero-word').getBoundingClientRect(), f = $('.hero-foot').getBoundingClientRect(), h = hero.getBoundingClientRect();
  // the name's box carries empty space under its letters (no descenders), so the fan may use it
  const top = w.bottom - w.height * 0.12;
  const mid = ((top + f.top) / 2 - h.top) / h.height * 100;
  hero.style.setProperty('--fanY', mid.toFixed(2) + '%');
  // the fanned photos stand about 1.22 times their own height, so this fills roughly 85 percent of the space
  hero.style.setProperty('--fanH', Math.round(Math.max(96, Math.min(380, (f.top - top) * 0.7))) + 'px');
};
fitFan(); addEventListener('resize', fitFan, { passive: true }); if (document.fonts) document.fonts.ready.then(fitFan);

/* finish switcher */
const finStage = $('#finStage');
if (finStage) {
  const NOTES = { steel: ['Stainless steel', 'Brushed, with polished edges'], dark: ['Darker brushed', 'The same steel in a deeper tone'] };
  document.querySelectorAll('.fin-switch button').forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.fin;
    finStage.dataset.show = f;
    document.querySelectorAll('.fin-switch button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $('#finName').textContent = NOTES[f][0]; $('#finNote').textContent = NOTES[f][1];
  }));
}

/* battery numerals count up once, when the band arrives */
const counts = $('.counts');
if (counts && 'IntersectionObserver' in window && !reduce) {
  const nums = [...counts.querySelectorAll('[data-count]')];
  nums.forEach(n => { n.textContent = '0'; });
  const io = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return; io.disconnect();
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 1500), e = 1 - Math.pow(1 - k, 4);
      nums.forEach(n => { n.textContent = Math.round(+n.dataset.count * e); });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.35 });
  io.observe(counts);
}

/* scroll: nav tone, aperture, photo strip, statement. One rAF per scroll burst, transforms only. */
const nav = $('#nav');
const darkEls = ['#stage', '#agents', '#battery', '#reserve', '.foot'].map(s => $(s));
const aps = [...document.querySelectorAll('.aperture')].map(el => ({ el, disc: el.querySelector('.ap-disc'), img: el.querySelector('.ap-disc img'), text: el.querySelector('.ap-text'), darkPhoto: !el.classList.contains('ap-two') }));
const strip = $('#strip'), track = $('#stripTrack');
const stepCards = [...document.querySelectorAll('.step .card')];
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
  // framed photographs open to full bleed; the photo itself only eases from 1.08 to 1
  let dark = false;
  const tall = innerWidth < vh;
  for (const a of aps) {
    const ar = a.el.getBoundingClientRect();
    if (ar.bottom <= 0 || ar.top >= vh) continue;
    const p = clamp(-ar.top / Math.max(1, ar.height - vh), 0, 1);
    const open = ease(clamp(p / 0.6, 0, 1));
    a.disc.style.transform = `scale(${(tall ? 0.86 + open * 0.14 : 0.88 + open * 0.12).toFixed(4)})`;
    a.img.style.transform = `scale(${(1.08 - open * 0.08).toFixed(4)})`;
    const t = clamp((p - 0.15) / 0.25, 0, 1);
    a.text.style.opacity = t.toFixed(3);
    a.text.style.transform = `translate3d(0,${((1 - t) * 24).toFixed(1)}px,0)`;
  }
  // nav turns light over dark surfaces
  for (const el of darkEls) { if (!el) continue; const r = el.getBoundingClientRect(); if (r.top <= 30 && r.bottom > 30) dark = true; }
  nav.classList.toggle('on-dark', dark);
  // the strip travels sideways while its section is pinned
  const sr = strip.getBoundingClientRect();
  if (sr.bottom > 0 && sr.top < vh) {
    const p = clamp(-sr.top / Math.max(1, sr.height - vh), 0, 1);
    track.style.transform = `translate3d(${(-p * trackSpan).toFixed(1)}px,0,0)`;
  }
  // tall screens: each step card fades fully out before it can rise onto the ring, so no text ever sits on it
  if (innerWidth <= vh) {
    const edge = sticky.getBoundingClientRect().top + ringBottom;
    for (const c of stepCards) {
      const r = c.getBoundingClientRect();
      if (r.bottom < -40 || r.top > vh + 40) continue;
      const rest = vh - 16 - r.height;
      const fade = clamp(rest - edge, 12, 64);
      const o = clamp((r.top - edge) / fade, 0, 1);
      c.style.opacity = o < 1 ? o.toFixed(3) : '';
      c.style.visibility = o <= 0 ? 'hidden' : '';
    }
  } else {
    for (const c of stepCards) if (c.style.opacity || c.style.visibility) { c.style.opacity = ''; c.style.visibility = ''; }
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
const mq = $('.names');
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
