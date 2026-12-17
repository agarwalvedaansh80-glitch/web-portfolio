import { applyLayoutVars } from './layout.js';

const root = document.documentElement;
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const KS_END = Date.UTC(2026, 11, 23, 6, 0); // the campaign runs until 22 December 2026

/* campaign state: once Kickstarter closes, the calls to action read correctly */
if (Date.now() > KS_END) {
  document.querySelectorAll('[data-ks-long]').forEach(a => { a.textContent = 'See PLIAVO on Kickstarter'; });
  document.querySelectorAll('[data-ks-short]').forEach(a => { a.textContent = 'Kickstarter'; });
  const live = $('[data-live]'), closed = $('[data-closed]');
  if (live && closed) { live.hidden = true; closed.hidden = false; }
  const t = $('#tally'); if (t) t.innerHTML = 'Funded on Kickstarter by more than <b>3,300</b> backers, nearly <b>180 times</b> its goal.';
  const bt = $('.back-title'); if (bt) bt.textContent = 'Follow PLIAVO.';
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

/* statement: words darken as it scrolls through */
const say = $('[data-say]');
let sayWords = [];
if (say) {
  say.setAttribute('aria-label', say.textContent.trim());
  const words = say.textContent.trim().split(/\s+/);
  say.innerHTML = words.map((w, i) => `<span class="sw" aria-hidden="true">${w}</span>`).join(' ');
  sayWords = [...say.querySelectorAll('.sw')];
}
let sayLit = -1;
function sayUpdate() {
  if (!say) return;
  const r = say.getBoundingClientRect();
  if (r.bottom < -100 || r.top > innerHeight + 100) return;
  const k = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3)));
  const n = reduce ? sayWords.length : Math.round(k * sayWords.length);
  if (n === sayLit) return;
  sayLit = n;
  sayWords.forEach((w, i) => { w.classList.toggle('lit', i < n); });
}

/* 113 cm closes up into 16 cm as the line passes */
const kin = $('.kin'), kinLine = $('[data-kinline]');
function kinUpdate() {
  if (!kin) return;
  const r = kin.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const k = reduce ? 1 : Math.min(1, Math.max(0, (-r.top + innerHeight * 0.15) / (r.height - innerHeight * 0.9)));
  kinLine.style.setProperty('--k', (k * k * (3 - 2 * k)).toFixed(3));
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

/* opening: lifts by itself at about 2.3 s, or at once on any tap, key or wheel */
let introDone = false;
const afterIntro = [];
const flush = () => { if (introDone) afterIntro.splice(0).forEach(f => f()); };
(function runIntro() {
  const intro = $('#intro');
  const end = () => { introDone = true; flush(); };
  if (!intro || !root.classList.contains('intro')) { if (intro) intro.remove(); startReveals(); end(); return; }
  const t0 = performance.now(), DUR = reduce ? 700 : 2050;
  let done = false;
  const finish = instant => {
    if (done) return; done = true;
    root.classList.add(instant ? 'intro-skip' : 'intro-out');
    root.classList.remove('intro');
    startReveals();
    setTimeout(() => { root.classList.remove('intro-out', 'intro-skip'); intro.remove(); end(); }, instant ? 0 : 600);
  };
  intro.addEventListener('pointerdown', () => finish(true));
  const tick = now => {
    if (done) return;
    if (!root.classList.contains('intro')) { finish(root.classList.contains('intro-skip')); return; }
    if (now - t0 >= DUR) { finish(false); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

/* hero ring of photographs: fetched and decoded off the main thread during the opening, built after it */
const HERO = ['r-block', 'r-desk', 'r-fold', 'r-studio', 'r-white', 'r-laptop', 'r-zigzag', 'r-phones', 'r-keys', 'r-plinth'];
const heroBitmaps = (!reduce && typeof createImageBitmap === 'function')
  ? Promise.all(HERO.map(n => fetch(`img/${n}.webp`).then(r => r.blob()).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })).catch(() => null)))
  : Promise.resolve(null);
if (!reduce) afterIntro.push(() => import('./ring.js').then(m => heroBitmaps.then(bm => m.start(HERO, bm))).catch(() => root.classList.add('no-hero3d')));
flush();

/* still arrangement for screens without a GPU, centred between the name and the copy */
const fitFan = () => {
  const hero = $('#top'), w = $('.hero-word').getBoundingClientRect(), f = $('.hero-foot').getBoundingClientRect(), h = hero.getBoundingClientRect();
  hero.style.setProperty('--fanY', (((w.bottom + f.top) / 2 - h.top) / h.height * 100).toFixed(2) + '%');
  const shown = [...document.querySelectorAll('.hero-still img')].filter(i => getComputedStyle(i).display !== 'none').length || 1;
  const byW = (innerWidth - 32 - (shown - 1) * 12) / (shown * 1.6);
  hero.style.setProperty('--fanH', Math.round(Math.max(70, Math.min(420, (f.top - w.bottom) * 0.72, byW))) + 'px');
};
fitFan(); addEventListener('resize', fitFan, { passive: true }); if (document.fonts) document.fonts.ready.then(fitFan);

/* the 3D piano loads only once the opening has cleared and its section comes near */
const stage = $('#stage');
let stageStarted = false;
const startStage = () => {
  if (stageStarted) return; stageStarted = true;
  if (reduce) { root.classList.add('no3d'); return; }
  import('./stage.js').then(m => m.start()).catch(() => root.classList.add('no3d'));
};
afterIntro.push(() => {
  const go = () => {
    if (!('IntersectionObserver' in window)) { startStage(); return; }
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); startStage(); } }, { rootMargin: '120% 0px' });
    io.observe(stage);
  };
  ('requestIdleCallback' in window) ? requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 400);
});
flush();

/* flowing photo strip: a second copy makes the loop seamless; it only runs on screen */
const strip = $('#strip');
if (strip) {
  [...strip.children].forEach(f => { const c = f.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.querySelector('img').alt = ''; strip.appendChild(c); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { strip.parentElement.classList.toggle('run', es[0].isIntersecting && !reduce); }).observe(strip.parentElement);
  const pre = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; pre.disconnect(); strip.querySelectorAll('img').forEach(i => { i.loading = 'eager'; i.decode && i.decode().catch(() => {}); }); }, { rootMargin: '150% 0px' });
  pre.observe(strip.parentElement);
}

/* everyday: the item nearest the middle of the screen picks the photograph */
const list = $('#everyList'), view = $('.every-view');
if (list && view) {
  const items = [...list.children], shots = [...view.children];
  let cur = 0;
  const pick = i => { if (i === cur) return; cur = i; items.forEach((li, k) => li.classList.toggle('on', k === i)); shots.forEach((s, k) => s.classList.toggle('on', k === i)); };
  items.forEach((li, i) => li.addEventListener('pointerenter', () => { if (fine) pick(i); }));
  var everyNear = () => {
    if (getComputedStyle(view).display === 'none') return;
    const r = list.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const mid = innerHeight * 0.5; let best = 0, bd = Infinity;
    items.forEach((li, i) => { const b = li.getBoundingClientRect(); const d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < bd) { bd = d; best = i; } });
    pick(best);
  };
  const pre = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; pre.disconnect(); shots.forEach(i => { i.loading = 'eager'; i.decode && i.decode().catch(() => {}); }); }, { rootMargin: '100% 0px' });
  pre.observe(list);
}

/* scroll work, batched to one frame */
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { ticking = false; navState(); sayUpdate(); kinUpdate(); if (everyNear) everyNear(); });
}, { passive: true });
sayUpdate(); kinUpdate();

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
  document.addEventListener('pointerover', e => { if (e.target.id !== 'gl') cur.classList.toggle('hot', !!e.target.closest('a,button,#heroGL')); });
  document.addEventListener('pointerleave', () => { root.classList.remove('has-cursor'); shown = false; });
}
