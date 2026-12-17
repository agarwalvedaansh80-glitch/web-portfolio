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

/* nav: clear over the hero, ivory over light sections, ebony over dark ones */
const nav = $('#nav');
const darkSecs = [...document.querySelectorAll('.stage,.gal,.back,.foot')];
const navState = () => {
  const y = 30;
  const dark = darkSecs.some(el => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
  nav.classList.toggle('dark', dark);
  nav.classList.toggle('solid', !dark && scrollY > 40);
};
navState();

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
  const els = [...document.querySelectorAll('.rv,[data-kin]')];
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
  // a clipped element has no visible area of its own, so each one is watched through its parent
  const map = new Map();
  els.forEach(el => { const p = el.parentElement; if (!map.has(p)) map.set(p, []); map.get(p).push(el); });
  const io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) {
      const list = map.get(e.target) || [];
      list.forEach(el => { const r = el.getBoundingClientRect(); if (r.top < innerHeight * 0.94) el.classList.add('in'); });
      if (list.every(el => el.classList.contains('in'))) io.unobserve(e.target);
    }
  }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] });
  map.forEach((_, p) => io.observe(p));
  // tall parents: children further down are revealed as they arrive
  addEventListener('scroll', () => { for (const el of els) if (!el.classList.contains('in')) { const r = el.getBoundingClientRect(); if (r.top < innerHeight * 0.94 && r.bottom > 0) el.classList.add('in'); } }, { passive: true });
}

/* opening: the hero keyboard opens from a block (CSS, about 1.8 s); the head script ends it, or any tap skips it */
let introDone = false;
const afterIntro = [];
const flush = () => { if (introDone) afterIntro.splice(0).forEach(f => f()); };
(function watchIntro() {
  const end = () => { if (introDone) return; introDone = true; startReveals(); flush(); };
  if (!root.classList.contains('intro')) { end(); return; }
  new MutationObserver((_, mo) => { if (!root.classList.contains('intro')) { mo.disconnect(); end(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  setTimeout(() => { root.classList.remove('intro'); }, reduce ? 300 : 1850);
})();

/* hero keyboard: keys light under the pointer or a finger sliding along it (visual only) */
const kb = $('#kb');
if (kb) {
  const light = el => { if (!el || !kb.contains(el) || (el.tagName !== 'B' && el.tagName !== 'I')) return; el.classList.add('lit'); setTimeout(() => el.classList.remove('lit'), 260); };
  kb.addEventListener('pointerover', e => light(e.target));
  kb.addEventListener('pointerdown', e => light(document.elementFromPoint(e.clientX, e.clientY)));
  kb.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') light(document.elementFromPoint(e.clientX, e.clientY)); }, { passive: true });
  kb.style.touchAction = 'pan-y';
}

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

/* gallery: the vertical scroll carries the photographs sideways */
const gal = $('#gal'), track = $('#galTrack');
let galMax = 0;
const galSize = () => { if (track) galMax = Math.max(0, track.scrollWidth - innerWidth); };
function galUpdate() {
  if (!gal) return;
  const r = gal.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const k = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  track.style.transform = `translate3d(${(-k * galMax).toFixed(1)}px,0,0)`;
}
if (gal) {
  galSize(); addEventListener('resize', () => { galSize(); galUpdate(); }, { passive: true });
  track.querySelectorAll('img').forEach(i => i.addEventListener('load', galSize));
  const pre = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; pre.disconnect(); track.querySelectorAll('img').forEach(i => { i.loading = 'eager'; i.decode && i.decode().then(galSize).catch(() => {}); }); }, { rootMargin: '150% 0px' });
  pre.observe(gal);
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

/* tall screens: a copy card fades once it is pushed up off its resting place, so it never passes over the piano */
const portraitMQ = matchMedia('(max-aspect-ratio: 1/1)');
const cards = [...document.querySelectorAll('.stage .card')];
let cardsFaded = false;
function cardFade() {
  if (!portraitMQ.matches) { if (cardsFaded) { cards.forEach(c => { c.style.opacity = ''; }); cardsFaded = false; } return; }
  const r = stage.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  cardsFaded = true;
  const rest = innerHeight - parseFloat(getComputedStyle(cards[0]).bottom || 20) ;
  for (const c of cards) {
    const b = c.getBoundingClientRect().bottom;
    c.style.opacity = Math.max(0, Math.min(1, 1 - (rest - b - 2) / 90)).toFixed(3);
  }
}

/* scroll work, batched to one frame */
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { ticking = false; navState(); sayUpdate(); kinUpdate(); galUpdate(); cardFade(); if (everyNear) everyNear(); });
}, { passive: true });
sayUpdate(); kinUpdate(); cardFade();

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
  document.addEventListener('pointerover', e => { if (e.target.id !== 'gl') cur.classList.toggle('hot', !!e.target.closest('a,button,.kb')); });
  document.addEventListener('pointerleave', () => { root.classList.remove('has-cursor'); shown = false; });
}
