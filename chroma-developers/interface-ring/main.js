import { applyLayoutVars } from './layout.js';

const root = document.documentElement;
const sticky = document.getElementById('sticky');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

/* layout vars for the ring stage and its still image */
const setVars = () => applyLayoutVars(root, innerWidth, sticky.clientHeight || innerHeight);
setVars();
addEventListener('resize', setVars, { passive: true });

/* split big headings into words that rise into place */
document.querySelectorAll('[data-kin]').forEach(el => {
  let i = 0;
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w';
          const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
          w.appendChild(inner); frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  walk(el);
});

/* statement words for the scroll highlight */
const say = document.querySelector('[data-say]');
let sayWords = [];
if (say) {
  say.setAttribute('aria-label', say.textContent);
  say.innerHTML = say.textContent.trim().split(/\s+/).map(w => `<span class="sw" aria-hidden="true">${w}</span>`).join(' ');
  sayWords = [...say.querySelectorAll('.sw')];
}

/* photos that settle as they arrive */
document.querySelectorAll('.panel-media,.duo figure,.feat-media,.voice-media,.wide,.agents-media').forEach(el => el.classList.add('zoom'));

/* reveal on scroll (starts once the opening has cleared) */
function startReveals() {
  root.classList.add('go');
  const els = document.querySelectorAll('.rv,.zoom,[data-kin]');
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  els.forEach(el => io.observe(el));
}

/* opening: the lit ring emerges from darkness, about 2 s, once per visit, any tap skips at once */
let introDone = false;
const afterIntro = [];
function runIntro() {
  const intro = document.getElementById('intro');
  const end = () => { introDone = true; afterIntro.splice(0).forEach(f => f()); };
  if (!root.classList.contains('intro') || !intro) { if (intro) intro.remove(); startReveals(); end(); return; }
  try { sessionStorage.setItem('ir-intro', '1'); } catch (e) {}
  const bar = document.getElementById('introBar');
  const pct = document.getElementById('introPct');
  const DUR = 1900; // measured from navigation start, so a slow load never stretches it
  let done = false;
  const finish = instant => {
    if (done) return; done = true;
    root.classList.add(instant ? 'intro-skip' : 'intro-out');
    startReveals();
    setTimeout(() => { root.classList.remove('intro', 'intro-out', 'intro-skip'); intro.remove(); end(); }, instant ? 0 : 460);
  };
  intro.addEventListener('pointerdown', () => finish(true));
  addEventListener('keydown', () => finish(true), { once: true });
  // purely time based, so it can never stall while anything else loads
  const tick = now => {
    if (done) return;
    const k = Math.min(1, now / DUR);
    const e = 1 - Math.pow(1 - k, 3);
    bar.style.transform = `scaleX(${e.toFixed(4)})`;
    pct.textContent = Math.round(e * 100);
    if (k >= 1) { setTimeout(() => finish(false), 120); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
runIntro();

/* marquee only moves while on screen */
const mq = document.querySelector('.marquee');
if (mq && 'IntersectionObserver' in window) new IntersectionObserver(es => mq.classList.toggle('live', es[0].isIntersecting)).observe(mq);
else if (mq) mq.classList.add('live');

/* scroll: nav, hero depth, statement highlight. One rAF per scroll burst, transforms only. */
const nav = document.getElementById('nav');
const heroMedia = document.getElementById('heroMedia');
let tick = false, lastLit = -1;
function onScroll() {
  tick = false;
  const y = scrollY, vh = innerHeight;
  nav.classList.toggle('solid', y > 40);
  if (!reduce && !coarse && y < vh * 1.2) heroMedia.style.transform = `translate3d(0,${(y * 0.22).toFixed(1)}px,0) scale(${(1.04 + (y / vh) * 0.04).toFixed(4)})`;
  if (say && sayWords.length) {
    const r = say.getBoundingClientRect();
    if (r.bottom > 0 && r.top < vh) {
      const p = reduce ? 1 : Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.25)));
      const lit = Math.round(p * sayWords.length);
      if (lit !== lastLit) { sayWords.forEach((w, i) => w.classList.toggle('on', i < lit)); lastLit = lit; }
    }
  }
}
addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* dot inside ring cursor, desktop only */
if (finePointer) {
  root.classList.add('has-cursor');
  const cur = document.getElementById('cursor');
  const ring = document.getElementById('cRing');
  const dot = document.getElementById('cDot');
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
  const hot = 'a,button,.chips li';
  document.addEventListener('pointerover', e => { if (e.target.closest(hot)) ring.classList.add('hover'); });
  document.addEventListener('pointerout', e => { if (e.target.closest(hot)) ring.classList.remove('hover'); });
}

if (reduce) root.classList.add('no3d');

/* 3D ring for the inside story: loaded only after the opening, once its section is near.
   Reduced motion keeps the still image. */
if (!reduce) {
  const stage = document.getElementById('stage');
  let started = false;
  const load = () => {
    if (started) return; started = true;
    import('./ring.js').then(m => m.start()).catch(() => {});
  };
  const arm = () => {
    if (!('IntersectionObserver' in window)) { load(); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '150% 0px' });
    io.observe(stage);
    // warm it up in idle time so the first scroll there is smooth
    const idle = window.requestIdleCallback || (f => setTimeout(f, 1500));
    idle(() => load(), { timeout: 4000 });
  };
  if (introDone) arm(); else afterIntro.push(arm);
}
