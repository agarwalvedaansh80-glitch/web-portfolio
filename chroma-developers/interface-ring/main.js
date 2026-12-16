import { applyLayoutVars } from './layout.js';

const root = document.documentElement;
const sticky = document.getElementById('sticky');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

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

/* opening: a ring of light draws in while the hero photo loads, under 3 s, once per visit */
function runIntro() {
  const intro = document.getElementById('intro');
  if (!root.classList.contains('intro') || !intro) { startReveals(); return; }
  try { sessionStorage.setItem('ir-intro', '1'); } catch (e) {}
  const arc = document.getElementById('introArc');
  const glint = document.getElementById('introGlint');
  const pct = document.getElementById('introPct');
  const hero = document.getElementById('heroImg');
  const C = 314.16, t0 = performance.now();
  let goal = 10, shown = 0, done = false, fonts = false, photo = false;
  const bump = () => { goal = Math.max(goal, (fonts ? 45 : 0) + (photo ? 55 : 0), 10); };
  if (document.fonts) document.fonts.ready.then(() => { fonts = true; bump(); }); else fonts = true;
  const photoDone = () => { photo = true; bump(); };
  if (hero.complete) photoDone(); else { hero.addEventListener('load', photoDone, { once: true }); hero.addEventListener('error', photoDone, { once: true }); }
  const finish = () => {
    if (done) return; done = true;
    root.classList.add('intro-out');
    startReveals();
    setTimeout(() => { root.classList.remove('intro', 'intro-out'); intro.remove(); }, 750);
  };
  intro.addEventListener('pointerdown', finish);
  addEventListener('keydown', finish, { once: true });
  const tick = now => {
    if (done) return;
    const t = now - t0;
    if (t > 2200) goal = 100; // never hold anyone longer than this
    shown = Math.min(goal, shown + Math.max(0.4, (goal - shown) * 0.08), (t / 1100) * 100);
    const k = shown / 100;
    arc.style.strokeDashoffset = (C * (1 - k)).toFixed(2);
    const a = k * Math.PI * 2 - Math.PI / 2;
    glint.style.transform = `translate3d(${(Math.cos(a) * 55).toFixed(2)}px,${(Math.sin(a) * 55).toFixed(2)}px,0)`;
    pct.textContent = Math.round(shown);
    if (shown >= 99.9) { setTimeout(finish, 240); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
runIntro();

/* scroll: nav, hero depth, statement highlight. One rAF per scroll burst, transforms only. */
const nav = document.getElementById('nav');
const heroMedia = document.getElementById('heroMedia');
let tick = false, lastLit = -1;
function onScroll() {
  tick = false;
  const y = scrollY, vh = innerHeight;
  nav.classList.toggle('solid', y > 40);
  if (!reduce && y < vh * 1.2) heroMedia.style.transform = `translate3d(0,${(y * 0.28).toFixed(1)}px,0) scale(${(1.06 + (y / vh) * 0.05).toFixed(4)})`;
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

/* 3D ring for the inside story: skipped for reduced motion, the still image stays */
if (!reduce) {
  import('./ring.js').then(m => m.start()).catch(() => {});
}
