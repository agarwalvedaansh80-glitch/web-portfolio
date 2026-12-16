(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
if (FINE) root.classList.add('fine');

/* ---------- smooth scroll on desktop pointers ---------- */
let lenis = null;
if (FINE && !REDUCED && window.Lenis) {
  lenis = new Lenis({ lerp: .1, smoothWheel: true });
  lenis.stop();
  const lr = t => { lenis.raf(t); requestAnimationFrame(lr); };
  requestAnimationFrame(lr);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href'); const t = id === '#top' ? 0 : $(id); if (t === null) return;
    e.preventDefault(); lenis.scrollTo(t, { duration: 1.4, offset: 0 });
  });
}
let vel = 0;
if (lenis) lenis.on('scroll', e => { vel = e.velocity || 0; });
else { let ly = scrollY, lt = performance.now(); addEventListener('scroll', () => { const n = performance.now(); vel = clamp((scrollY - ly) / Math.max(8, n - lt) * 16, -60, 60); ly = scrollY; lt = n; }, { passive: true }); }

/* ---------- split headings into words ---------- */
$$('.split').forEach(el => {
  let i = 0;
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/( )/).forEach(w => {
        if (!w) return;
        if (w === ' ') { frag.appendChild(document.createTextNode(' ')); return; }
        const o = document.createElement('span'); o.className = 'w'; o.style.setProperty('--i', i++);
        const s = document.createElement('span'); s.textContent = w; o.appendChild(s); frag.appendChild(o);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) walk(n);
  });
  walk(el);
});
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.split').forEach(el => { if (!el.classList.contains('hero-h')) io.observe(el); });

/* ---------- counters in the backing sentence ---------- */
const cio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; cio.unobserve(e.target);
  if (REDUCED) return;
  const c = e.target, to = +c.dataset.count, pre = c.dataset.pre || '', t0 = performance.now(), d = 1600;
  const tick = t => { const k = clamp((t - t0) / d); c.textContent = pre + Math.round(to * ease(k)).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), { threshold: .6 });
$$('[data-count]').forEach(c => cio.observe(c));

/* ---------- cursor: dot inside ring ---------- */
if (FINE) {
  const cur = $('#cursor'), dot = $('.c-dot'), ring = $('.c-ring'), lab = $('#cLabel');
  const m = { x: -100, y: -100 }, r = { ...m };
  dot.style.transform = ring.style.transform = 'translate3d(-100px,-100px,0)';
  let raf = 0;
  const step = () => {
    r.x += (m.x - r.x) * .25; r.y += (m.y - r.y) * .25;
    dot.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
    ring.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
    raf = Math.abs(m.x - r.x) + Math.abs(m.y - r.y) > .2 ? requestAnimationFrame(step) : 0;
  };
  addEventListener('pointermove', e => { m.x = e.clientX; m.y = e.clientY; if (!raf) raf = requestAnimationFrame(step); }, { passive: true });
  document.addEventListener('pointerover', e => {
    const t = e.target.closest && e.target.closest('a,button,[data-cursor]');
    const l = t && t.dataset.cursor;
    cur.classList.toggle('lab', !!l); cur.classList.toggle('hover', !!t && !l);
    if (l) lab.textContent = l;
  });
}

/* ---------- nav ---------- */
const nav = $('#nav');
let navSolid = null;
const onNav = () => { const s = scrollY > 30; if (s !== navSolid) { navSolid = s; nav.classList.toggle('solid', s); } };

/* ---------- hero ring of real photographs ---------- */
const PHOTOS = [
  ['r-front', 'Front and back', 1], ['use-robot', 'Driving a robotic claw', 0], ['r-maker', 'Maker Module', 1],
  ['use-ir', 'Infrared remote', 0], ['r-ports', 'Ports, top and bottom', 1], ['use-motors', 'Stepper motor control', 0],
  ['r-robotics', 'Robotics Module', 1], ['use-phone', 'Controlled from a phone', 0], ['r-dock', 'Charge and Program Dock', 1],
  ['use-games', 'Games from the community', 0], ['r-mesh', 'Mesh Module', 1], ['use-scan', 'Reading a code', 0],
];
const N = PHOTOS.length, STEP = Math.PI * 2 / N;
const ringEl = $('#ring'), stageEl = $('#ringStage'), capEl = $('#ringCap');
const panels = PHOTOS.map(([f, t, pr], i) => {
  const d = document.createElement('div'); d.className = 'panel' + (pr ? ' pr' : '');
  const im = new Image(); im.src = `img/${f}.webp`; im.alt = ''; im.decoding = 'async'; im.draggable = false;
  if (i > 3 && i < N - 3) im.loading = 'lazy';
  d.appendChild(im); ringEl.appendChild(d); return d;
});
let R = 400, PW = 220;
function ringSize() {
  const w = innerWidth, h = innerHeight, short = h < 520 && w > h;
  PW = short ? clamp(h * .3, 100, 150) : w < 560 ? clamp(Math.min(w * .4, h * .2), 110, 170) : clamp(w * .15, 160, 250);
  const PH = PW * 1.25, GAP = PW * .1;
  R = N * (PW + GAP) / (Math.PI * 2);
  ringEl.style.setProperty('--pw', PW + 'px'); ringEl.style.setProperty('--ph', PH + 'px');
  panels.forEach((p, i) => { p.style.transform = `rotateY(${(i * STEP).toFixed(4)}rad) translateZ(${R.toFixed(1)}px)`; });
  stageEl.style.perspective = (short ? 900 : w < 560 ? 900 : 1500) + 'px';
  // caption sits just under the front panel
  const sr = stageEl.getBoundingClientRect(), hr = $('#hero').getBoundingClientRect();
  const cy = sr.top - hr.top + sr.height * .5 + PH * .5 * 1.04 + 22;
  capEl.style.top = cy + 'px';
  const hint = $('.hero-hint'); if (hint) hint.style.top = cy + 'px';
}
ringSize();
const rot = { a: -1.4, t: -1.4, v: 0 };
let ringIn = REDUCED ? 1 : 0, heroP = 0, lastCap = -1, lastOp = [];
const drag = { on: false, x: 0, y: 0, horiz: null, pid: -1 };
stageEl.addEventListener('pointerdown', e => { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.pid = e.pointerId; drag.horiz = e.pointerType === 'mouse' ? true : null; rot.v = 0; kick(); });
addEventListener('pointermove', e => {
  if (!drag.on || e.pointerId !== drag.pid) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (drag.horiz === null) { if (Math.abs(dx) + Math.abs(dy) < 8) return; drag.horiz = Math.abs(dx) > Math.abs(dy); if (!drag.horiz) { drag.on = false; return; } }
  drag.x = e.clientX; drag.y = e.clientY;
  rot.t -= dx * .0042; rot.v = -dx * .0026; kick();
}, { passive: true });
const endDrag = () => { drag.on = false; };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
function drawRing(dt) {
  if (!drag.on) { rot.t += (REDUCED ? 0 : .09 * dt) + vel * .0009 + rot.v; rot.v *= Math.pow(.92, dt * 60); }
  rot.a += (rot.t - rot.a) * (1 - Math.pow(1 - .07, dt * 60));
  const tiltX = -7 - heroP * 18, lift = -heroP * 26, sc = lerp(.72, 1, ease(ringIn));
  ringEl.style.transform = `translate3d(0,${lift.toFixed(2)}vh,${(-R).toFixed(1)}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${(-rot.a).toFixed(4)}rad) scale(${sc.toFixed(4)})`;
  // dim panels turned away, reveal in sequence during the intro
  for (let i = 0; i < N; i++) {
    const ang = ((i * STEP - rot.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const f = (Math.cos(ang) + 1) / 2;
    const reveal = clamp(ringIn * 1.7 - i / N * .7);
    const o = Math.round(lerp(.18, 1, Math.pow(f, 1.4)) * reveal * 100) / 100;
    if (o !== lastOp[i]) { panels[i].style.opacity = o; lastOp[i] = o; }
  }
  const idx = ((Math.round(rot.a / STEP) % N) + N) % N;
  if (idx !== lastCap) {
    lastCap = idx; capEl.classList.add('swap');
    setTimeout(() => { $('#ringN').textContent = String(idx + 1).padStart(2, '0'); $('#ringT').textContent = PHOTOS[idx][1]; capEl.classList.remove('swap'); }, 200);
  }
}

/* ---------- zoom section ---------- */
const zoomSec = $('#zoom'), zoomFrame = $('#zoomFrame'), notes = $$('#zoomNotes li');
let lastNote = -2;
function drawZoom() {
  const r = zoomSec.getBoundingClientRect();
  const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
  const s = lerp(.52, 1, easeIO(clamp(p / .55)));
  zoomFrame.style.transform = `scale(${s.toFixed(4)})`;
  const n = p < .3 ? -1 : p < .55 ? 0 : p < .78 ? 1 : 2;
  if (n !== lastNote) { lastNote = n; notes.forEach((li, i) => li.classList.toggle('on', i === n)); }
}

/* ---------- flowing strip of photographs ---------- */
const stripT = $('#stripT');
const STRIP = ['use-robot', 'r-front', 'use-ir', 'mod-maker', 'use-motors', 'dot-dock', 'use-phone', 'mod-robotics', 'use-games', 'r-ports', 'use-scan', 'mod-mesh'];
stripT.innerHTML = [...STRIP, ...STRIP].map(f => `<figure class="${/^(r-|mod-|dot-)/.test(f) ? 'pr' : ''}"><img src="img/${f}.webp" alt="" loading="lazy" decoding="async"></figure>`).join('');
let sx = 0, sdir = 1;
function drawStrip(dt) {
  if (Math.abs(vel) > .2) sdir = vel > 0 ? 1 : -1;
  sx -= (40 + Math.abs(vel) * 9) * sdir * dt;
  const w = stripT.scrollWidth / 2;
  if (sx <= -w) sx += w; if (sx > 0) sx -= w;
  stripT.style.transform = `translate3d(${sx.toFixed(1)}px,0,0)`;
}

/* ---------- datasheet photo follows the rows ---------- */
{
  const imgs = $$('.sheet-ph img'), rows = $$('.row');
  const so = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    rows.forEach(r => r.classList.toggle('on', r === e.target));
    imgs.forEach(i => i.classList.toggle('on', i.dataset.k === e.target.dataset.k));
  }), { rootMargin: '-48% 0px -48% 0px' });
  rows.forEach(r => so.observe(r));
}

/* ---------- in-use photographs open up as they arrive ---------- */
const uio = new IntersectionObserver(es => es.forEach(e => {
  const img = $('img', e.target); if (!img) return;
  img.style.transition = 'transform 1.6s cubic-bezier(.16,1,.3,1)';
  img.style.transform = e.isIntersecting ? 'scale(1)' : 'scale(1.14)';
}), { rootMargin: '-10% 0px -10% 0px' });
if (!REDUCED) $$('.u-ph').forEach(f => uio.observe(f));

/* ---------- one loop, only while something on screen moves ---------- */
const vis = { hero: true, zoom: false, strip: false };
const vio = new IntersectionObserver(es => es.forEach(e => { vis[e.target.dataset.v] = e.isIntersecting; }), { rootMargin: '80px' });
$('#hero').dataset.v = 'hero'; zoomSec.dataset.v = 'zoom'; $('.strip').dataset.v = 'strip';
[$('#hero'), zoomSec, $('.strip')].forEach(el => vio.observe(el));
let looping = false, last = 0;
function loop(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  onNav();
  if (vis.hero && !document.hidden) { const hr = $('#hero').getBoundingClientRect(); heroP = clamp(-hr.top / hr.height); if (ringIn < 1 && introDone) ringIn = Math.min(1, ringIn + dt / 2.2); drawRing(dt); }
  if (vis.zoom) drawZoom();
  if (vis.strip && !REDUCED) drawStrip(dt);
  vel *= lenis ? 1 : Math.pow(.9, dt * 60);
  if (!document.hidden && (vis.hero || vis.zoom || vis.strip)) requestAnimationFrame(loop); else looping = false;
}
function kick() { if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(loop); } }
addEventListener('scroll', kick, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
addEventListener('resize', () => { ringSize(); kick(); });

/* ---------- opening screen: every visit, under three seconds ---------- */
let introDone = false;
const intro = $('#intro'), bar = $('#introBar'), num = $('#introNum'), line = $('#introLine');
const LINES = ['ESP32-P4 / 400 MHz', 'AMOLED / 410 x 502', 'NFC 13.56 MHz / RFID 125 kHz', '20-pin header / 14 GPIO', 'KodeOS / ready'];
const DUR = REDUCED ? 300 : 2100, t0 = performance.now();
let finished = false;
function finish() {
  if (finished) return; finished = true;
  bar.style.transform = 'scaleX(1)'; num.textContent = '100'; line.textContent = LINES[LINES.length - 1];
  intro.classList.add('out');
  root.classList.remove('loading');
  if (lenis) lenis.start();
  introDone = true;
  setTimeout(() => { $('.hero-h').classList.add('in'); root.classList.add('ready'); }, REDUCED ? 0 : 420);
  setTimeout(() => intro.classList.add('gone'), 1300);
  kick();
}
(function bump(now) {
  if (finished) return;
  const k = clamp((now - t0) / DUR), e = easeIO(k);
  bar.style.transform = `scaleX(${e.toFixed(3)})`;
  num.textContent = String(Math.round(e * 100)).padStart(3, '0');
  const li = Math.min(LINES.length - 1, Math.floor(e * LINES.length));
  if (line.textContent !== LINES[li]) line.textContent = LINES[li];
  if (k < 1) requestAnimationFrame(bump);
})(t0);
setTimeout(finish, DUR + 150);
$('#introSkip').addEventListener('click', finish);
intro.addEventListener('pointerdown', finish, { passive: true });
addEventListener('keydown', function k() { finish(); removeEventListener('keydown', k); });
kick();
})();
