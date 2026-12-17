import { applyLayoutVars } from './layout.js';

const root = document.documentElement;
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const KS_END = Date.UTC(2026, 11, 17, 13, 0); // 17 Dec 2026, 8:00 AM Eastern

/* campaign state: once Kickstarter closes, the calls to action read correctly */
if (Date.now() > KS_END) {
  document.querySelectorAll('[data-ks-long]').forEach(a => { a.textContent = 'See EVA on Kickstarter'; });
  document.querySelectorAll('[data-ks-short]').forEach(a => { a.textContent = 'Kickstarter'; });
  const live = $('[data-live]'), closed = $('[data-closed]');
  if (live && closed) { live.hidden = true; closed.hidden = false; }
  const t = $('#tally'); if (t) t.innerHTML = 'Funded on Kickstarter by <b>246</b> backers, more than <b>4,200%</b> of its goal.';
  const bt = $('.back-title'); if (bt) bt.textContent = 'Follow EVA.';
}

/* stage layout vars */
const sticky = $('#sticky');
const setVars = () => applyLayoutVars(root, innerWidth, sticky.clientHeight || innerHeight);
setVars();
addEventListener('resize', setVars, { passive: true });

/* nav turns solid once the hero is behind it */
const nav = $('#nav');
const navState = () => nav.classList.toggle('solid', scrollY > innerHeight * 0.6);
navState();

/* headings rise word by word */
document.querySelectorAll('[data-kin]').forEach(el => {
  let i = 0;
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w" aria-hidden="true"><span style="--i:${i++}">${w}</span></span>`).join(' ');
});

/* statement: words light up as it scrolls through, the last one glows */
const say = $('[data-say]');
let sayWords = [];
if (say) {
  say.setAttribute('aria-label', say.textContent.trim());
  say.innerHTML = say.textContent.trim().split(/\s+/).map(w => `<span class="sw" aria-hidden="true">${w}</span>`).join(' ');
  sayWords = [...say.querySelectorAll('.sw')];
}
let sayLit = -1;
function sayUpdate() {
  if (!say) return;
  const r = say.getBoundingClientRect();
  const k = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
  const n = reduce ? sayWords.length : Math.round(k * sayWords.length);
  if (n === sayLit) return;
  sayLit = n;
  sayWords.forEach((w, i) => { w.classList.toggle('lit', i < n); });
  sayWords[sayWords.length - 1].classList.toggle('glow', n >= sayWords.length);
}

/* reveals */
function startReveals() {
  root.classList.add('go');
  const els = document.querySelectorAll('.rv,[data-kin]');
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  els.forEach(el => io.observe(el));
}

/* opening: lifts by itself at 2.4 s after its first frame, or at once on any tap */
let introDone = false;
const afterIntro = [];
(function runIntro() {
  const intro = $('#intro');
  const end = () => { introDone = true; afterIntro.splice(0).forEach(f => f()); };
  if (!intro || !root.classList.contains('intro')) { if (intro) intro.remove(); startReveals(); end(); return; }
  const DUR = reduce ? 900 : 2250;
  let done = false;
  const finish = instant => {
    if (done) return; done = true;
    root.classList.add(instant ? 'intro-skip' : 'intro-out');
    root.classList.remove('intro');
    startReveals();
    setTimeout(() => { root.classList.remove('intro-out', 'intro-skip', 'op-set'); intro.remove(); end(); }, instant ? 0 : 600);
  };
  intro.addEventListener('pointerdown', () => finish(true));
  addEventListener('keydown', () => finish(true), { once: true });
  const tick = now => {
    if (done) return;
    if (!root.classList.contains('intro')) { finish(true); return; }
    if (now - (window.__op0 || now) >= DUR) { finish(false); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

/* hero ring of photographs: photos are fetched and decoded off the main thread during the opening, the ring is built after */
const HERO = ['r-dark66', 'r-glow56', 'r-silver', 'r-44', 'r-macro00', 'r-blue', 'r-glove', 'r-rider', 'r-black00', 'r-glove96'];
const heroBitmaps = (!reduce && typeof createImageBitmap === 'function')
  ? Promise.all(HERO.map(n => fetch(`img/${n}.webp`).then(r => r.blob()).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })).catch(() => null)))
  : Promise.resolve(null);
if (!reduce) afterIntro.push(() => import('./ring.js').then(m => heroBitmaps.then(bm => m.start(HERO, bm))).catch(() => root.classList.add('no-hero3d')));
if (introDone) afterIntro.splice(0).forEach(f => f());

/* still arrangement for screens without a GPU, centred between the name and the copy */
const fitFan = () => {
  const hero = $('#top'), w = $('.hero-word').getBoundingClientRect(), f = $('.hero-foot').getBoundingClientRect(), h = hero.getBoundingClientRect();
  hero.style.setProperty('--fanY', (((w.bottom + f.top) / 2 - h.top) / h.height * 100).toFixed(2) + '%');
  // the visible photos (about 0.87 wide for 1 tall each, 12 px apart) must fit across the screen
  const shown = [...document.querySelectorAll('.hero-still img')].filter(i => getComputedStyle(i).display !== 'none').length || 1;
  const byW = (innerWidth - 32 - (shown - 1) * 12) / (shown * 0.87);
  // never taller than the photos' own 594 px on a sharp screen
  const sharp = 594 / Math.min(2, devicePixelRatio || 1);
  hero.style.setProperty('--fanH', Math.round(Math.max(70, Math.min(380, sharp, (f.top - w.bottom) * 0.7, byW))) + 'px');
};
fitFan(); addEventListener('resize', fitFan, { passive: true }); if (document.fonts) document.fonts.ready.then(fitFan);

/* the 3D watch loads only as its section comes near */
const stage = $('#stage');
let stageStarted = false;
const startStage = () => {
  if (stageStarted) return; stageStarted = true;
  if (reduce) { root.classList.add('no3d'); return; }
  import('./tubes.js').then(m => m.start()).catch(() => root.classList.add('no3d'));
};
// never during the opening: the watch is built once the opening has cleared and the browser is idle
afterIntro.push(() => {
  const go = () => {
    if (!('IntersectionObserver' in window)) { startStage(); return; }
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); startStage(); } }, { rootMargin: '100% 0px' });
    io.observe(stage);
  };
  ('requestIdleCallback' in window) ? requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 400);
});
if (introDone) afterIntro.splice(0).forEach(f => f());

/* flowing photo strip: a second copy makes the loop seamless; it only runs on screen */
const strip = $('#strip');
if (strip) {
  [...strip.children].forEach(f => { const c = f.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.querySelector('img').alt = ''; strip.appendChild(c); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { strip.parentElement.classList.toggle('run', es[0].isIntersecting && !reduce); }).observe(strip.parentElement);
  // decode ahead so the loop never shows a blank frame
  strip.querySelectorAll('img').forEach(i => { i.loading = 'eager'; });
  const pre = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; pre.disconnect(); strip.querySelectorAll('img').forEach(i => i.decode && i.decode().catch(() => {})); }, { rootMargin: '150% 0px' });
  pre.observe(strip.parentElement);
}

/* everyday: the item nearest the middle of the screen picks the photograph */
const list = $('#everyList'), view = $('.every-view');
if (list && view) {
  const items = [...list.children], shots = [...view.children];
  let cur = 0;
  const pick = i => { if (i === cur) return; cur = i; items.forEach((li, k) => li.classList.toggle('on', k === i)); shots.forEach((s, k) => s.classList.toggle('on', k === i)); };
  items.forEach((li, i) => li.addEventListener('pointerenter', () => { if (fine) pick(i); }));
  const near = () => {
    if (getComputedStyle(view).display === 'none') return;
    const r = list.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const mid = innerHeight * 0.5; let best = 0, bd = Infinity;
    items.forEach((li, i) => { const b = li.getBoundingClientRect(); const d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < bd) { bd = d; best = i; } });
    pick(best);
  };
  addEventListener('scroll', near, { passive: true });
  const pre = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; pre.disconnect(); shots.forEach(i => { i.loading = 'eager'; i.decode && i.decode().catch(() => {}); }); }, { rootMargin: '100% 0px' });
  pre.observe(list);
}

/* figures count up once, when they arrive */
const figs = $('.figs');
if (figs && 'IntersectionObserver' in window && !reduce) {
  const nums = [...figs.querySelectorAll('[data-count]')];
  const fmt = (n, sep) => sep ? n.toLocaleString('en-US') : String(n);
  const io = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return; io.disconnect();
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 1600), e = 1 - Math.pow(1 - k, 4);
      nums.forEach(n => { n.textContent = fmt(Math.round(+n.dataset.count * e), n.hasAttribute('data-sep')); });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.3 });
  io.observe(figs);
}

/* tall screens: a copy card fades once it is pushed up off its resting place, so it never sits over the watch */
const portraitMQ = matchMedia('(max-aspect-ratio: 1/1)');
const cards = [...document.querySelectorAll('.stage .card')];
let cardsFaded = false;
function cardFade() {
  if (!portraitMQ.matches) { if (cardsFaded) { cards.forEach(c => { c.style.opacity = ''; }); cardsFaded = false; } return; }
  const r = stage.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  cardsFaded = true;
  const rest = parseFloat(getComputedStyle(cards[0]).top) || innerHeight * 0.55;
  for (const c of cards) {
    const t = c.getBoundingClientRect().top;
    const o = Math.max(0, Math.min(1, 1 - (rest - t - 2) / 140));
    c.style.opacity = o.toFixed(3);
  }
}

/* scroll work, batched to one frame */
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { ticking = false; navState(); sayUpdate(); cardFade(); });
}, { passive: true });
sayUpdate();

/* cursor: a dot inside a ring, on fine pointers only */
if (fine && !reduce) {
  const cur = $('#cursor'), ring = $('#cRing'), dot = $('#cDot');
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0, shown = false;
  const loop = () => {
    rx += (x - rx) * 0.28; ry += (y - ry) * 0.28;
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
  document.addEventListener('pointerover', e => { cur.classList.toggle('hot', !!e.target.closest('a,button,#heroGL')); });
  document.addEventListener('pointerleave', () => { root.classList.remove('has-cursor'); shown = false; });
}
