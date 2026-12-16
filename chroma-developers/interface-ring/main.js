import { applyLayoutVars } from './layout.js';

const root = document.documentElement;
const sticky = document.getElementById('sticky');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* layout vars for the still image */
const setVars = () => applyLayoutVars(sticky, innerWidth, sticky.clientHeight || innerHeight);
setVars();
addEventListener('resize', setVars, { passive: true });

/* reveal on scroll */
const rvEls = document.querySelectorAll('.rv');
if (reduce || !('IntersectionObserver' in window)) {
  rvEls.forEach(el => el.classList.add('in'));
} else {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  rvEls.forEach(el => io.observe(el));
}

/* nav background after the first screen */
const nav = document.getElementById('nav');
let navTick = false;
const navUpdate = () => { navTick = false; nav.classList.toggle('solid', scrollY > 40); };
addEventListener('scroll', () => { if (!navTick) { navTick = true; requestAnimationFrame(navUpdate); } }, { passive: true });
navUpdate();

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

/* 3D ring: skipped for reduced motion, the still image stays */
if (!reduce) {
  import('./ring.js').then(m => m.start()).catch(() => {});
}
