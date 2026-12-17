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
    e.preventDefault(); lenis.scrollTo(t, { duration: 1.2, onComplete: () => { const y = t === 0 ? 0 : t.getBoundingClientRect().top; if (Math.abs(y) > 2) lenis.scrollTo(t, { immediate: true }); } });
  });
}
let vel = 0;
if (lenis) lenis.on('scroll', e => { vel = e.velocity || 0; });
else { let ly = scrollY, lt = performance.now(); addEventListener('scroll', () => { const n = performance.now(); vel = clamp((scrollY - ly) / Math.max(8, n - lt) * 16, -60, 60); ly = scrollY; lt = n; }, { passive: true }); }

/* ---------- split headings into words ---------- */
$$('.up-h').forEach(el => el.classList.add('split'));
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

/* ---------- big kinetic counters ---------- */
const cio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; cio.unobserve(e.target);
  if (REDUCED) return;
  const c = e.target, to = +c.dataset.count, pre = c.dataset.pre || '', t0 = performance.now(), d = 1800;
  let f = 0;
  const tick = t => { const k = clamp((t - t0) / d); if (k >= 1 || (f++ & 1) === 0) c.textContent = pre + Math.round(to * ease(k)).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), { threshold: .5 });
$$('[data-count]').forEach(c => cio.observe(c));

/* ---------- decode photographs ahead of time, off screen ---------- */
const dio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; dio.unobserve(e.target);
  $$('img', e.target).forEach(im => { im.loading = 'eager'; if (im.decode) im.decode().catch(() => {}); });
}), { rootMargin: '1400px 0px' });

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

/* ---------- nav: solid after the top, tone follows the section under it ---------- */
const nav = $('#nav');
let navSolid = null;
const onNav = () => { const s = scrollY > 30; if (s !== navSolid) { navSolid = s; nav.classList.toggle('solid', s); } };
const tio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) nav.classList.toggle('light', e.target.dataset.tone === 'light'); }), { rootMargin: '0px 0px -96% 0px' });
$$('[data-tone]').forEach(s => tio.observe(s));

/* ---------- phone menu ---------- */
{
  const btn = $('#menuBtn'), menu = $('#menu');
  const set = open => {
    menu.classList.toggle('open', open); root.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu';
    menu.setAttribute('aria-hidden', !open);
    document.body.style.overflow = open ? 'hidden' : '';
  };
  btn.addEventListener('click', () => set(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}

/* ---------- hero ring of real photographs ---------- */
const PHOTOS = [
  ['s-robot', 'Robotic claw', 0], ['s-side', 'On its dock', 1], ['s-ir', 'Infrared remote', 0],
  ['s-motors', 'Stepper motor', 0], ['s-mesh-back', 'Mesh Module', 1],
  ['s-phone', 'Phone control', 0], ['s-radio', 'Radio module', 1], ['s-games', 'Community games', 0],
  ['s-dock-back', 'The dock', 1], ['s-scan', 'Reading a code', 0], ['s-share', 'Sharing apps', 0],
];
const N = PHOTOS.length, STEP = Math.PI * 2 / N;
const ringEl = $('#ring'), stageEl = $('#ringStage'), capEl = $('#ringCap'), heroEl = $('#hero');
const panels = PHOTOS.map(([f, t, pr]) => {
  const d = document.createElement('div'); d.className = 'panel' + (pr ? ' pr' : '');
  const im = new Image(); im.src = `img/${f}.webp`; im.alt = ''; im.decoding = 'async'; im.draggable = false;
  const sh = document.createElement('i'); sh.className = 'shade';
  d.appendChild(im); d.appendChild(sh); ringEl.appendChild(d); return { d, sh };
});
let R = 400, PW = 220, PH = 275;
function ringSize() {
  const w = innerWidth, h = innerHeight, short = h < 520 && w > h;
  PW = short ? clamp(h * .4, 120, 190) : (w < 1100 && h > w && w >= 560) ? clamp(w * .32, 200, 330) : w < 560 ? clamp(Math.min(w * .52, h * .26), 150, 220) : clamp(Math.min(w * .21, h * .4), 200, 360);
  PH = PW * 1.25;
  const GAP = PW * .12;
  R = N * (PW + GAP) / (Math.PI * 2);
  ringEl.style.setProperty('--pw', PW + 'px'); ringEl.style.setProperty('--ph', PH + 'px');
  panels.forEach((p, i) => { p.d.style.transform = `rotateY(${(i * STEP).toFixed(4)}rad) translateZ(${R.toFixed(1)}px)`; });
  stageEl.style.perspective = (short ? 1000 : w < 560 ? 1100 : 1700) + 'px';
  capDirty = true;
}
let capDirty = true, capT = 0;
const rot = { a: -1.4, t: -1.4, v: 0 };
let ringIn = REDUCED ? 1 : 0, heroP = 0, lastCap = -1;
const lastShade = [];
const drag = { on: false, x: 0, y: 0, horiz: null, pid: -1 };
stageEl.addEventListener('pointerdown', e => { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.pid = e.pointerId; drag.horiz = e.pointerType === 'mouse' ? true : null; rot.v = 0; kick(); });
addEventListener('pointermove', e => {
  if (!drag.on || e.pointerId !== drag.pid) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (drag.horiz === null) { if (Math.abs(dx) + Math.abs(dy) < 8) return; drag.horiz = Math.abs(dx) > Math.abs(dy); if (!drag.horiz) { drag.on = false; return; } }
  drag.x = e.clientX; drag.y = e.clientY;
  rot.t -= dx * .0036; rot.v = -dx * .0022; kick();
}, { passive: true });
const endDrag = () => { drag.on = false; };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
function drawRing(dt, now) {
  if (!drag.on) { rot.t += (REDUCED ? 0 : .08 * dt) + vel * .0008 + rot.v; rot.v *= Math.pow(.92, dt * 60); }
  rot.a += (rot.t - rot.a) * (1 - Math.pow(1 - .07, dt * 60));
  const tiltX = -6 - heroP * 16, lift = -heroP * 22, sc = lerp(.6, 1, ease(ringIn));
  ringEl.style.transform = `translate3d(0,${lift.toFixed(2)}vh,${(-R).toFixed(1)}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${(-rot.a).toFixed(4)}rad) scale(${sc.toFixed(4)})`;
  for (let i = 0; i < N; i++) {
    const ang = ((i * STEP - rot.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const f = (Math.cos(ang) + 1) / 2;
    const reveal = clamp(ringIn * 1.7 - i / N * .7);
    const s = Math.round((1 - lerp(.5, 1, Math.pow(f, 2.2)) * reveal) * 100) / 100;
    if (s !== lastShade[i]) { panels[i].sh.style.opacity = s; lastShade[i] = s; }
  }
  const idx = ((Math.round(rot.a / STEP) % N) + N) % N;
  if (idx !== lastCap) {
    lastCap = idx; capEl.classList.add('swap'); capDirty = true;
    setTimeout(() => { $('#ringN').textContent = String(idx + 1).padStart(2, '0'); $('#ringT').textContent = PHOTOS[idx][1]; capEl.classList.remove('swap'); }, 200);
  }
  // caption sits under the front panel on desktop, above it on phones where the headline is close
  if (capDirty && now - capT > 250) {
    capT = now; capDirty = ringIn < 1;
    const fr = panels[idx].d.getBoundingClientRect(), hr = heroEl.getBoundingClientRect();
    capEl.style.top = (innerWidth > 860 ? fr.bottom - hr.top + 16 : Math.max(nav.offsetHeight + 6, fr.top - hr.top - 34)).toFixed(0) + 'px';
    capEl.style.left = (fr.left + fr.width / 2 - hr.left).toFixed(0) + 'px';
  }
}
ringSize();

/* ---------- zoom ---------- */
const zoomSec = $('#zoom'), zoomFrame = $('#zoomFrame'), notes = $$('#zoomNotes li');
let lastNote = -2;
const prog = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
function drawZoom() {
  const p = prog(zoomSec);
  zoomFrame.style.transform = `scale(${lerp(.5, 1, easeIO(clamp(p / .55))).toFixed(4)})`;
  const n = p < .3 ? -1 : p < .55 ? 0 : p < .78 ? 1 : 2;
  if (n !== lastNote) { lastNote = n; notes.forEach((li, i) => li.classList.toggle('on', i === n)); }
}

/* ---------- giant headline scrubbed sideways ---------- */
const giantSec = $('#giant'), giantT = $('#giantT');
function drawGiant() {
  const p = prog(giantSec), w = giantT.scrollWidth, vw = innerWidth;
  giantT.style.transform = `translate3d(${lerp(vw * .15, -(w - vw * .85), p).toFixed(1)}px,0,0)`;
}

/* ---------- type marquee and photo strip ---------- */
const tmT = $('#tmarqT');
const WORDS = ['ESP32-P4', 'AMOLED', 'NFC', 'RFID', 'Infrared', '14 GPIO', 'KodeOS', 'Open source'];
tmT.innerHTML = [...WORDS, ...WORDS].map(w => `<span>${w}</span>`).join('');
const stripT = $('#stripT');
const STRIP = ['s-robot', 's-side', 's-ir', 's-motors', 's-mesh-back', 's-phone', 's-radio', 's-games', 's-dock-back', 's-scan', 's-share'];
stripT.innerHTML = [...STRIP, ...STRIP].map(f => `<figure class="${/^s-(side|ports|mesh-back|radio|dock-back)$/.test(f) ? 'pr' : ''}"><img src="img/${f}.webp" alt="" loading="lazy" decoding="async"></figure>`).join('');
const mq = { tm: { x: 0, dir: 1, el: tmT, sp: 60 }, st: { x: 0, dir: -1, el: stripT, sp: 45 } };
function drawMarq(q, dt) {
  if (Math.abs(vel) > .2) q.dir = (vel > 0 ? 1 : -1) * (q === mq.st ? -1 : 1);
  q.x -= (q.sp + Math.abs(vel) * 10) * q.dir * dt;
  const w = q.el.scrollWidth / 2;
  if (q.x <= -w) q.x += w; if (q.x > 0) q.x -= w;
  const sk = q === mq.tm ? clamp(-vel * .3, -8, 8) : 0;
  q.el.style.transform = `translate3d(${q.x.toFixed(1)}px,0,0)${sk ? ` skewX(${sk.toFixed(2)}deg)` : ''}`;
}

/* ---------- modules: pinned horizontal scroll ---------- */
const modsSec = $('#modules'), modsTrack = $('#modsTrack'), modN = $('#modN');
let lastMod = 0;
function drawMods() {
  const p = prog(modsSec), max = modsTrack.scrollWidth - innerWidth;
  modsTrack.style.transform = `translate3d(${(-max * easeIO(p)).toFixed(1)}px,0,0)`;
  const n = Math.min(3, 1 + Math.floor(p * 3 * .999));
  if (n !== lastMod) { lastMod = n; modN.textContent = n; }
}

/* ---------- in use: each panel settles back as the next one covers it ---------- */
const ups = $$('.up'), upIns = ups.map(u => $('.up-in', u));
const upDims = upIns.map(el => { const i = document.createElement('i'); i.className = 'up-dim'; el.appendChild(i); return i; });
const lastUp = [];
function drawUse() {
  const vh = innerHeight;
  for (let i = 0; i < ups.length - 1; i++) {
    const nt = ups[i + 1].getBoundingClientRect().top;
    const k = clamp(1 - nt / vh);
    const key = Math.round(k * 200);
    if (key === lastUp[i]) continue; lastUp[i] = key;
    upIns[i].style.transform = k > 0 ? `scale(${(1 - k * .08).toFixed(4)})` : '';
    upDims[i].style.opacity = (k * .7).toFixed(3);
  }
}
const uhio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $('.up-h', e.target).classList.add('in'); }), { threshold: .5 });
ups.forEach(u => uhio.observe(u));

/* ---------- press: one quote at a time ---------- */
const pressSec = $('#press'), quotes = $$('.q'), pressN = $('#pressN');
let lastQ = -1;
function drawPress() {
  const p = prog(pressSec), n = Math.min(quotes.length - 1, Math.floor(p * quotes.length * .999));
  if (n !== lastQ) { lastQ = n; quotes.forEach((q, i) => q.classList.toggle('on', i === n)); pressN.textContent = n + 1; }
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

/* ---------- one loop, only for what is on screen ---------- */
const vis = {};
const parts = { hero: heroEl, zoom: zoomSec, giant: giantSec, tm: $('.tmarq'), st: $('.strip'), mods: modsSec, use: $('#use'), press: pressSec };
const vio = new IntersectionObserver(es => es.forEach(e => { vis[e.target.dataset.v] = e.isIntersecting; }), { rootMargin: '60px' });
Object.entries(parts).forEach(([k, el]) => { el.dataset.v = k; vio.observe(el); });
vis.hero = true;
[$('.strip'), modsSec, $('#use'), $('.sheet'), $('#get')].forEach(el => dio.observe(el));
let looping = false, last = 0;
function loop(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  onNav();
  if (vis.hero) { heroP = clamp(-heroEl.getBoundingClientRect().top / innerHeight); if (ringIn < 1 && introDone) ringIn = Math.min(1, ringIn + dt / 2); drawRing(dt, now); }
  if (vis.zoom) drawZoom();
  if (vis.giant) drawGiant();
  if (!REDUCED && vis.tm) drawMarq(mq.tm, dt);
  if (!REDUCED && vis.st && !vis.hero) drawMarq(mq.st, dt);
  if (vis.mods) drawMods();
  if (vis.use) drawUse();
  if (vis.press) drawPress();
  if (!lenis) vel *= Math.pow(.9, dt * 60);
  const any = vis.hero || vis.zoom || vis.giant || vis.tm || vis.st || vis.mods || vis.use || vis.press;
  if (!document.hidden && any) requestAnimationFrame(loop); else looping = false;
}
function kick() { if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(loop); } }
addEventListener('scroll', kick, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
addEventListener('resize', () => { ringSize(); kick(); });

/* ---------- 3D device for Play and Inside, loaded only when near ---------- */
{
  let soft = false, ok = false;
  try {
    const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
    if (g) {
      ok = true;
      const ext = g.getExtension('WEBGL_debug_renderer_info');
      soft = /swiftshader|llvmpipe|software|basic render/i.test(ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '');
      const lose = g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
  } catch (e) {}
  if (/[?&]gl=force/.test(location.search)) soft = false;
  const fallback = () => root.classList.add('no-gl');
  if (!ok || soft) fallback();
  else {
    let started = false;
    const near = new IntersectionObserver(es => {
      if (started || !es.some(e => e.isIntersecting)) return;
      started = true; near.disconnect();
      const go = () => import('./device.js?v=20').then(m => m.start({ soft })).catch(fallback);
      ('requestIdleCallback' in window) ? requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 200);
    }, { rootMargin: '1200px 0px' });
    near.observe($('#play')); near.observe($('#inside'));
  }
  // without 3D, the Inside labels still follow the scroll
  const insSec = $('#inside'), items = $$('#insList li');
  let li = -1;
  addEventListener('scroll', () => {
    if (!root.classList.contains('no-gl')) return;
    const r = insSec.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    const i = Math.min(items.length - 1, Math.max(0, Math.floor(p * items.length)));
    if (i !== li) { li = i; $('#insN').textContent = String(i + 1).padStart(2, '0'); $('#insT').textContent = items[i].textContent; $('#insD').textContent = items[i].dataset.d; }
  }, { passive: true });
}

/* ---------- opening: every visit, about two seconds, skippable ---------- */
let introDone = false;
const intro = $('#intro'), bar = $('#introBar'), num = $('#introNum'), line = $('#introLine');
const LINES = ['ESP32-P4 / 400 MHz', 'AMOLED / 410 x 502', 'NFC 13.56 MHz / RFID 125 kHz', '20-pin header / 14 GPIO', 'KodeOS / ready'];
const DUR = REDUCED ? 300 : 1000, t0 = performance.now();
let finished = false;
function finish(e) {
  if (finished) return; finished = true;
  if (e && (e.type === 'pointerdown' || e.type === 'click' || e.type === 'keydown')) intro.classList.add('skip');
  bar.style.transform = 'scaleX(1)'; num.textContent = '100';
  intro.classList.add('out');
  root.classList.remove('loading');
  if (lenis) lenis.start();
  introDone = true;
  setTimeout(() => { $('.hero-h').classList.add('in'); root.classList.add('ready'); }, REDUCED ? 0 : 380);
  setTimeout(() => intro.classList.add('gone'), intro.classList.contains('skip') ? 260 : 1200);
  kick();
}
{ const zi = $('#zoomImg'); if (zi && zi.decode) zi.decode().catch(() => {}); }
(function bump(now) {
  if (finished) return;
  const k = clamp((now - t0) / DUR), e = easeIO(k);
  bar.style.transform = `scaleX(${e.toFixed(3)})`;
  num.textContent = String(Math.round(e * 100)).padStart(3, '0');
  const li = Math.min(LINES.length - 1, Math.floor(e * LINES.length));
  if (line.textContent !== LINES[li]) line.textContent = LINES[li];
  if (k < 1) requestAnimationFrame(bump);
})(t0);
setTimeout(finish, DUR + 100);
if (window.__kdSkip) finish();
window.addEventListener('kd-skip', finish);
$('#introSkip').addEventListener('click', finish);
intro.addEventListener('pointerdown', finish, { passive: true });
addEventListener('keydown', function k(e) { finish(e); removeEventListener('keydown', k); });
kick();
})();
