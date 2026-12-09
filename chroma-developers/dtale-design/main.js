/* D'Tale Design: single canvas WebGL interiors site */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const HTML = document.documentElement;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const G = window.gsap, ST = window.ScrollTrigger;
const hasG = !!(G && ST);
const DESK = FINE && !RM && hasG && innerWidth > 900;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pad = n => (n < 10 ? '0' : '') + n;
const WA = '971503165676';
clearTimeout(window.__fs); /* script is running: the no-JS failsafe is not needed */

if (FINE) HTML.classList.add('fine');
if (RM) HTML.classList.add('rm');
if (hasG && !RM) HTML.classList.add('anim');
if (!hasG && !RM) HTML.classList.add('nopin');
$('#yr').textContent = new Date().getFullYear();

/* ---------------- smooth scroll ---------------- */
let lenis = null;
if (hasG) { G.registerPlugin(ST); ST.config({ ignoreMobileResize: true }); }
if (hasG && !RM && FINE && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 1 });
  lenis.on('scroll', ST.update);
  G.ticker.add(t => lenis.raf(t * 1000));
  G.ticker.lagSmoothing(0);
  lenis.stop();
}
function scrollToTarget(t) {
  if (lenis) lenis.scrollTo(t, { duration: 1.6 });
  else if (t === 0) window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
  else t.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const t = id === '#top' || id === '#' ? 0 : $(id);
  if (t === null) return;
  e.preventDefault();
  closeMenu();
  scrollToTarget(t);
});

/* ---------------- menu ---------------- */
const burger = $('#burger'), menu = $('#menu');
function closeMenu() { HTML.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-hidden', 'true'); if (lenis) lenis.start(); }
burger.addEventListener('click', () => {
  const open = !HTML.classList.contains('menu-open');
  HTML.classList.toggle('menu-open', open);
  burger.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-hidden', String(!open));
  if (lenis) open ? lenis.stop() : lenis.start();
});

/* ---------------- text splitting ---------------- */
function splitWords(el) {
  if (el.dataset.split) return;
  el.dataset.split = '1';
  const out = document.createDocumentFragment();
  const add = (word, tag) => {
    const w = document.createElement('span'); w.className = 'w';
    const i = document.createElement('span'); i.className = 'wi';
    if (tag) { const t = document.createElement(tag); t.textContent = word; i.appendChild(t); } else i.textContent = word;
    w.appendChild(i); out.appendChild(w);
  };
  const run = (text, tag) => text.split(/(\s+)/).forEach(p => {
    if (!p) return;
    if (/^\s+$/.test(p)) out.appendChild(document.createTextNode(' ')); else add(p, tag);
  });
  [...el.childNodes].forEach(n => {
    if (n.nodeType === 3) run(n.textContent, null);
    else if (n.nodeName === 'BR') out.appendChild(document.createElement('br'));
    else run(n.textContent, n.nodeName.toLowerCase());
  });
  el.textContent = '';
  el.appendChild(out);
}
$$('.split').forEach(splitWords);
const philoQ = $('#philoQ');
splitWords(philoQ);
const philoWords = $$('.w', philoQ);

function revealSplit(el) {
  let top = null, line = -1, idx = 0;
  $$('.wi', el).forEach(w => {
    const t = w.parentNode.offsetTop;
    if (t !== top) { top = t; line++; idx = 0; }
    w.style.transitionDelay = (line * 0.085 + idx * 0.02).toFixed(3) + 's';
    idx++;
  });
  el.classList.add('in');
}

/* footer word: split into letters */
const fw = $('.foot-word .fw');
fw.innerHTML = [...fw.textContent].map((c, i) => `<span class="ch" style="transition-delay:${(i * 0.06).toFixed(2)}s">${c}</span>`).join('');

/* ---------------- reveal on enter ---------------- */
const revealIO = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target;
    revealIO.unobserve(el);
    if (el.classList.contains('split')) revealSplit(el); else el.classList.add('in');
    if (el.__p) el.__p.reveal();
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
$$('.split, .fade, .media, .foot-word, #compare').forEach(el => { if (!el.closest('#track')) revealIO.observe(el); });
const trackIO = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    trackIO.unobserve(en.target);
    en.target.classList.add('in');
    if (en.target.__p) en.target.__p.reveal();
  });
}, { rootMargin: '0px 60% 0px 0px', threshold: 0 });
$$('#track .media').forEach(el => trackIO.observe(el));

/* ---------------- header theme + state ---------------- */
const nav = $('#nav');
const lightOn = new Set();
const themeIO = new IntersectionObserver(entries => {
  entries.forEach(en => en.isIntersecting ? lightOn.add(en.target) : lightOn.delete(en.target));
  nav.classList.toggle('on-light', lightOn.size > 0);
}, { rootMargin: '0px 0px -94% 0px', threshold: 0 });
$$('section.light').forEach(s => themeIO.observe(s));

/* ---------------- hero slides ---------------- */
const SLIDES = [
  { n: 'Walnut Residence', c: 'Living room · Villa' },
  { n: 'Crystal Residence', c: 'Formal salon · Villa' },
  { n: 'Skyline Penthouse', c: 'Double height lounge · Penthouse' },
  { n: 'Bronze Residence', c: 'Family lounge · Villa' }
];
const heroImgs = $$('#heroFb img');
const dots = $$('#heroDots button');
const hs = $('.hs'), hsName = $('#hsName'), hsCat = $('#hsCat'), hsN = $('#hsN');
let hi = 0, heroBusy = false, heroTimer = 0, heroVisible = true, heroGL = null;
if (RM) $('#heroDots').classList.add('paused');

function setHero(i) {
  i = (i + SLIDES.length) % SLIDES.length;
  if (heroBusy || i === hi) return;
  heroBusy = true;
  const prev = hi; hi = i;
  dots.forEach((d, k) => { d.classList.toggle('on', k === hi); d.classList.toggle('done', k < hi); });
  hs.classList.add('swap');
  setTimeout(() => {
    hsName.textContent = SLIDES[hi].n; hsCat.textContent = SLIDES[hi].c; hsN.textContent = pad(hi + 1);
    hs.classList.remove('swap'); hs.classList.add('swap-in');
    void hs.offsetWidth;
    hs.classList.remove('swap-in');
  }, 420);
  if (heroGL) heroGL.go(prev, hi, () => { heroBusy = false; });
  else { heroImgs.forEach((im, k) => im.classList.toggle('on', k === hi)); setTimeout(() => { heroBusy = false; }, 1100); }
  scheduleHero();
}
function scheduleHero() {
  clearTimeout(heroTimer);
  if (RM) return;
  heroTimer = setTimeout(() => {
    if (heroVisible && !document.hidden) setHero(hi + 1); else scheduleHero();
  }, 6500);
}
dots.forEach((d, k) => d.addEventListener('click', () => setHero(k)));
new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; }).observe($('#top'));
(() => {
  const hm = $('#heroMedia');
  let sx = 0, sy = 0, down = false;
  hm.addEventListener('pointerdown', e => { down = true; sx = e.clientX; sy = e.clientY; });
  window.addEventListener('pointerup', e => {
    if (!down) return; down = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) setHero(hi + (dx < 0 ? 1 : -1));
  });
})();

/* ---------------- compare (drawing to room) ---------------- */
const cmp = $('#compare'), cmpRange = $('#cmpRange');
let cmpSplit = 0.5, cmpW = cmp.clientWidth, cmpTouched = false;
function setSplit(v) {
  cmpSplit = clamp(v, 0.02, 0.98);
  cmp.style.setProperty('--x', (cmpSplit * 100).toFixed(2));
  cmp.style.setProperty('--px', (cmpSplit * cmpW).toFixed(1));
}
new ResizeObserver(() => { cmpW = cmp.clientWidth; setSplit(cmpSplit); }).observe(cmp);
cmpRange.addEventListener('input', () => { cmpTouched = true; setSplit(cmpRange.value / 100); });
setSplit(0.5);
if (hasG && !RM) {
  ST.create({
    trigger: cmp, start: 'top 85%', end: 'bottom 35%', scrub: true,
    onUpdate: s => { if (!cmpTouched) { setSplit(0.86 - s.progress * 0.5); cmpRange.value = Math.round(cmpSplit * 100); } }
  });
}

/* ---------------- pinned horizontal gallery ---------------- */
const track = $('#track'), work = $('#work'), wBar = $('#wBar'), wNum = $('#wNum');
const cards = $$('.card', track).filter(c => !c.classList.contains('card-end'));
const cardMedia = cards.map(c => $('.media', c));
let trackST = null, wLast = 1;
if (hasG && !RM) {
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  const tw = G.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: work, start: 'top top', end: () => '+=' + dist(), pin: true,
      scrub: FINE ? true : 0.35, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: s => {
        wBar.style.transform = 'scaleX(' + s.progress.toFixed(4) + ')';
        const k = clamp(Math.round(s.progress * (cards.length - 1)) + 1, 1, cards.length);
        if (k !== wLast) { wLast = k; wNum.textContent = pad(k); work.classList.toggle('at-end', k === cards.length); }
      }
    }
  });
  trackST = tw.scrollTrigger;
}
const trackX = () => (hasG ? G.getProperty(track, 'x') : 0);

/* ---------------- process ---------------- */
const prBig = $('#prBig'), prWrap = prBig.parentNode;
let prCur = 1;
const prIO = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    $$('.pr-step').forEach(s => s.classList.toggle('act', s === en.target));
    const n = $$('.pr-step').indexOf(en.target) + 1;
    if (n === prCur) return;
    prCur = n;
    prWrap.classList.add('swap');
    setTimeout(() => { prBig.textContent = pad(n); prWrap.classList.remove('swap'); }, 260);
  });
}, { rootMargin: '-45% 0px -45% 0px' });
$$('.pr-step').forEach(s => prIO.observe(s));
$('.pr-step').classList.add('act');

/* ---------------- philosophy words ---------------- */
if (hasG && !RM) {
  const last = new Float32Array(philoWords.length);
  ST.create({
    trigger: philoQ, start: 'top 82%', end: 'bottom 42%', scrub: true,
    onUpdate: s => {
      const n = philoWords.length * s.progress * 1.05;
      for (let i = 0; i < philoWords.length; i++) {
        const o = Math.round((0.14 + 0.86 * clamp(n - i, 0, 1)) * 50) / 50;
        if (o !== last[i]) { last[i] = o; philoWords[i].style.opacity = o; }
      }
    }
  });
}

/* ---------------- services hover image (desktop) ---------------- */
const svFloat = $('#svFloat'), svFi = $('#svFi');
let svOn = false, svX = 0, svY = 0, svTx = 0, svTy = 0, svBuilt = false;
if (FINE) {
  const items = $$('.sv');
  const build = () => {
    if (svBuilt) return; svBuilt = true;
    items.forEach(li => { const s = $('img', li); const im = new Image(); im.alt = ''; im.decoding = 'async'; im.crossOrigin = 'anonymous'; im.src = s.currentSrc || s.src; svFi.appendChild(im); if (im.decode) im.decode().catch(() => {}); });
  };
  $('#svList').addEventListener('mouseenter', build);
  window.__svBuild = build;
  items.forEach((li, k) => li.addEventListener('mouseenter', () => {
    build(); svOn = true; svFloat.classList.add('on');
    $$('img', svFi).forEach((im, j) => im.classList.toggle('on', j === k));
  }));
  $('#svList').addEventListener('mouseleave', () => { svOn = false; svFloat.classList.remove('on'); });
}

/* ---------------- cursor + magnetic ---------------- */
const cursor = $('#cursor'), cDot = $('.c-dot', cursor), cRing = $('.c-ring', cursor), cLabel = $('#cLabel');
let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, mMoved = false, mSeen = false;
if (FINE) {
  window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; if (!mSeen) { mSeen = true; rx = mx; ry = my; cRing.style.transform = `translate3d(${rx}px,${ry}px,0)`; cursor.classList.remove('off'); } mMoved = true; }, { passive: true });
  document.addEventListener('mouseover', e => {
    const t = e.target;
    const lab = t.closest('[data-cursor]');
    const hov = t.closest('a, button, select, label');
    const off = t.closest('input:not([type=range]), textarea');
    cursor.classList.toggle('lab', !!lab && !hov);
    cursor.classList.toggle('hov', !!hov);
    cursor.classList.toggle('off', !!off || !mSeen);
    if (lab) cLabel.textContent = lab.dataset.cursor;
  });
  document.addEventListener('mouseleave', () => cursor.classList.add('off'));
  document.addEventListener('mouseenter', () => { if (mSeen) cursor.classList.remove('off'); });
  $$('.magnetic').forEach(el => {
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate3d(${(dx * 0.22).toFixed(1)}px,${(dy * 0.3).toFixed(1)}px,0)`;
    });
    el.addEventListener('mouseleave', () => { el.style.transition = 'transform .7s cubic-bezier(.19,1,.22,1)'; el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 700); });
  });
}

/* ---------------- brief form ---------------- */
$('#brief').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.name.value.trim();
  f.name.classList.toggle('err', !name);
  if (!name) { f.name.focus(); return; }
  const lines = [
    "Hello D'Tale Design, I would like to discuss a project.",
    'Name: ' + name,
    f.email.value.trim() ? 'Email: ' + f.email.value.trim() : '',
    'Project: ' + f.type.value,
    f.loc.value.trim() ? 'Location: ' + f.loc.value.trim() : '',
    f.msg.value.trim() ? 'About the space: ' + f.msg.value.trim() : ''
  ].filter(Boolean).join('\n');
  window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(lines), '_blank', 'noopener');
  $('#ctNote').textContent = 'Thank you. Your brief is ready in WhatsApp, just press send.';
});

/* ---------------- frame loop (one loop for everything) ---------------- */
const waF = $('.wa-float');
const waHush = new Set();
new IntersectionObserver(entries => {
  entries.forEach(en => en.isIntersecting ? waHush.add(en.target) : waHush.delete(en.target));
  waF.classList.toggle('hush', waHush.size > 0);
}, { rootMargin: '0px 0px -0px 0px', threshold: 0 }).observe($('.mats-grid'));
new IntersectionObserver(entries => {
  entries.forEach(en => en.isIntersecting ? waHush.add(en.target) : waHush.delete(en.target));
  waF.classList.toggle('hush', waHush.size > 0);
}, { threshold: 0 }).observe($('#contact'));
let lastY = window.scrollY, vel = 0, navHidden = false, navScrolled = false, waShown = false, skewLast = 0;
const frameHooks = [];
let scrollYc = window.scrollY;
window.addEventListener('scroll', () => { scrollYc = window.scrollY; }, { passive: true });
function frame() {
  /* never read window.scrollY here: after GSAP writes it would force a synchronous layout */
  const y = lenis ? lenis.scroll : scrollYc;
  const v = y - lastY; lastY = y;
  vel += (clamp(v, -60, 60) - vel) * 0.14;
  if (Math.abs(vel) < 0.01) vel = 0;

  const sc = y > 40;
  if (sc !== navScrolled) { navScrolled = sc; nav.classList.toggle('scrolled', sc); }
  const hide = y > 260 && v > 1 ? true : v < -1 ? false : navHidden;
  if (hide !== navHidden && !HTML.classList.contains('menu-open')) { navHidden = hide; nav.classList.toggle('hide', hide); }
  const ws = y > innerHeight * 0.85;
  if (ws !== waShown) { waShown = ws; waF.classList.toggle('show', ws); }

  if (FINE) {
    if (mMoved) { mMoved = false; cDot.style.transform = `translate3d(${mx}px,${my}px,0)`; }
    const ddx = mx - rx, ddy = my - ry;
    if (ddx * ddx + ddy * ddy > 0.05) { rx += ddx * 0.2; ry += ddy * 0.2; cRing.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`; }
    if (svOn) {
      svTx = mx + 30; svTy = my - 140;
      svX += (svTx - svX) * 0.14; svY += (svTy - svY) * 0.14;
      svFloat.style.transform = `translate3d(${svX.toFixed(1)}px,${svY.toFixed(1)}px,0)`;
    } else { svX = mx + 30; svY = my - 140; }
  }

  /* mobile: cards lean with scroll speed (DOM path, transform only) */
  if (!DESK && trackST && !RM) {
    const sk = trackST.isActive ? Math.round(clamp(-vel * 0.12, -5, 5) * 10) / 10 : 0;
    if (sk !== skewLast) { skewLast = sk; const tr = sk ? `skewX(${sk}deg)` : ''; for (let i = 0; i < cardMedia.length; i++) cardMedia[i].style.transform = tr; }
  }
  for (let i = 0; i < frameHooks.length; i++) frameHooks[i](y, vel);
}
if (hasG) G.ticker.add(frame);
else { const loop = () => { frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }

/* ---------------- WebGL (one canvas) ---------------- */
const VS = `
uniform float uVel; uniform float uAxis; uniform float uHover; uniform vec2 uMouse;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float bx = sin(uv.x * 3.14159265);
  float by = sin(uv.y * 3.14159265);
  wp.y -= bx * uVel * (1.0 - uAxis) * 1.2;
  wp.x += by * uVel * uAxis * 1.5;
  wp.z -= mix(bx, by, uAxis) * abs(uVel) * 1.6;
  float d = distance(uv, uMouse);
  wp.z += uHover * 22.0 * (1.0 - smoothstep(0.0, 0.75, d));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const COVER = `
vec2 cover(vec2 uv, vec2 r, vec2 i){ vec2 s = r / i; float sc = max(s.x, s.y); vec2 sz = i * sc; vec2 c = (uv * r - (r - sz) * 0.5) / sz; return vec2(c.x, 1.0 - c.y); }`;
const NOISE = `
vec3 permute(vec3 x){ return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}`;
const FS_IMG = `
uniform sampler2D uTex; uniform vec2 uSize; uniform vec2 uImg; uniform vec2 uMouse;
uniform float uPar; uniform float uParAmt; uniform float uVel; uniform float uHover; uniform float uReveal; uniform float uLoaded; uniform float uTime; uniform float uAxis;
uniform vec3 uBg;
varying vec2 vUv;
${COVER}
void main(){
  vec2 uv = vUv;
  float edge = uReveal * 1.25 - 0.12 + sin(uv.x * 5.0 + uTime * 1.2) * 0.03 * (1.0 - uReveal);
  float m = 1.0 - smoothstep(edge - 0.14, edge, 1.0 - uv.y);
  float zoom = 1.0 + uParAmt * 1.6 + (1.0 - uReveal) * 0.24 - uHover * 0.035;
  vec2 c = (uv - 0.5) / zoom + 0.5;
  c -= uPar * uParAmt * vec2(uAxis, 1.0 - uAxis);
  vec2 dm = uv - uMouse;
  c -= dm * uHover * 0.06 * (1.0 - smoothstep(0.0, 0.6, length(dm)));
  vec2 t = cover(c, uSize, uImg);
  vec2 sh = vec2(uAxis, 1.0 - uAxis) * uVel * 0.0006;
  vec3 col = vec3(texture2D(uTex, t + sh).r, texture2D(uTex, t).g, texture2D(uTex, t - sh).b);
  col = mix(uBg, col, uLoaded);
  gl_FragColor = vec4(col, m);
}`;
const FS_HERO = lite => `
${lite ? '#define LITE' : ''}
uniform sampler2D uA; uniform sampler2D uB; uniform vec2 uIA; uniform vec2 uIB; uniform vec2 uRes; uniform vec2 uM;
uniform float uP; uniform float uT; uniform float uS; uniform float uIn;
varying vec2 vUv;
${COVER}
${NOISE}
vec3 tex(sampler2D s, vec2 ii, vec2 u, vec2 d){
  vec2 c = cover(u, uRes, ii);
#ifdef LITE
  c += uM * ((1.0 - u.y) - 0.45) * 0.02;
#else
  float lu = dot(texture2D(s, c).rgb, vec3(0.299, 0.587, 0.114));
  c += uM * (lu * 0.45 + (1.0 - u.y) * 0.55 - 0.45) * 0.03;
#endif
  return texture2D(s, c + d).rgb;
}
void main(){
  vec2 uv = vUv;
  float zoom = mix(1.32, 1.06, uIn) + uS * 0.1;
  vec2 u = (uv - 0.5) / zoom + 0.5;
  u.y += uS * 0.06;
  vec3 col;
  if (uP < 0.0005) {
    col = tex(uA, uIA, u, vec2(0.0));
  } else {
    float n = snoise(uv * vec2(2.0, 1.4) + vec2(0.0, uT * 0.05)) * 0.5 + 0.5;
    float edge = mix(-0.25, 1.25, uP);
    float f = n * 0.4 + uv.x * 0.6;
    float mB = 1.0 - smoothstep(edge - 0.1, edge + 0.1, f);
    vec2 dA = (vec2(n) - 0.5) * vec2(0.24, 0.1) * uP + vec2(uP * 0.05, 0.0);
    vec2 dB = -(vec2(n) - 0.5) * vec2(0.24, 0.1) * (1.0 - uP) - vec2((1.0 - uP) * 0.05, 0.0);
    col = mix(tex(uA, uIA, u, dA), tex(uB, uIB, u, dB), mB);
#ifndef LITE
    float fr = smoothstep(0.0, 0.5, mB) * smoothstep(1.0, 0.5, mB);
    col += fr * vec3(0.10, 0.075, 0.045);
#endif
  }
  col *= mix(0.34, 1.0, smoothstep(0.0, 0.78, uv.y));
  col *= mix(0.62, 1.0, smoothstep(0.0, 0.75, uv.x * 0.8 + uv.y * 0.5));
  col *= mix(0.7, 1.0, smoothstep(1.0, 0.78, uv.y));
#ifdef LITE
  float tb = (uv.y - 0.36) / 0.2;
  col *= 1.0 - 0.28 * exp(-tb * tb);
#else
  vec2 tq = (uv - vec2(0.3, 0.42)) / vec2(0.46, 0.26);
  col *= 1.0 - 0.3 * exp(-dot(tq, tq));
#endif
  col *= (1.0 - uS * 0.6) * uIn;
#ifndef LITE
  col += (fract(sin(dot(uv * uRes, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.024;
#endif
  gl_FragColor = vec4(col, 1.0);
}`;
const FS_CMP = lite => `
${lite ? '#define LITE' : ''}
uniform sampler2D uTex; uniform vec2 uSize; uniform vec2 uImg; uniform vec2 uPx;
uniform float uSplit; uniform float uReveal; uniform float uLoaded; uniform vec3 uBg;
varying vec2 vUv;
${COVER}
float L(vec2 c){ return dot(texture2D(uTex, c).rgb, vec3(0.299, 0.587, 0.114)); }
#ifdef LITE
/* central difference gradient (4 taps) for phones */
float cdf(vec2 c, vec2 o){
  float gx = L(c + vec2(o.x, 0.0)) - L(c - vec2(o.x, 0.0));
  float gy = L(c + vec2(0.0, o.y)) - L(c - vec2(0.0, o.y));
  return sqrt(gx * gx + gy * gy) * 1.6;
}
#else
/* Sobel magnitude at a given radius; taps between texels give a free 2x2 blur */
float sob(vec2 c, vec2 o){
  float tl = L(c + vec2(-o.x, o.y)), tt = L(c + vec2(0.0, o.y)), tr = L(c + o);
  float ll = L(c - vec2(o.x, 0.0)), rr = L(c + vec2(o.x, 0.0));
  float bl = L(c - o), bb = L(c - vec2(0.0, o.y)), br = L(c + vec2(o.x, -o.y));
  float gx = -tl - 2.0 * ll - bl + tr + 2.0 * rr + br;
  float gy = tl + 2.0 * tt + tr - bl - 2.0 * bb - br;
  return sqrt(gx * gx + gy * gy) * 0.5;
}
#endif
void main(){
  vec2 c = cover(vUv, uSize, uImg);
  vec3 ph = texture2D(uTex, c).rgb;
  vec3 col = ph;
  if (vUv.x < uSplit + 0.004) {
    /* every tap sits between texels, so linear filtering returns a 2x2 average: a cheap blur before edge detection.
       the wide radius picks up walls, joinery and furniture outlines, not grain or veining. */
    vec2 o = uPx * 3.0;
    vec2 hp = uPx * 0.5;
#ifdef LITE
    float g = min(cdf(c + hp, uPx * 1.25), cdf(c + hp, uPx * 4.0) * 0.8);
#else
    float g = min(sob(c + hp, uPx * 1.25), sob(c + hp, uPx * 4.0) * 0.8);
#endif
    float line = smoothstep(0.1, 0.24, g);
    float lu = dot(ph, vec3(0.299, 0.587, 0.114));
    vec2 sp = vUv * uSize;
    float gl = max(1.0 - smoothstep(0.0, 1.0, abs(fract(sp.x / 64.0) - 0.5) * 64.0), 1.0 - smoothstep(0.0, 1.0, abs(fract(sp.y / 64.0) - 0.5) * 64.0));
    vec3 paper = vec3(0.955, 0.94, 0.91);
    vec3 sk = mix(paper, vec3(0.84, 0.77, 0.68), gl * 0.12);
    /* soft graphite wash for tone instead of hatching */
    sk = mix(sk, vec3(0.80, 0.76, 0.70), smoothstep(0.75, 0.15, lu) * 0.35);
    sk = mix(sk, vec3(0.22, 0.2, 0.18), line * 0.78);
    col = mix(sk, ph, smoothstep(uSplit - 0.0015, uSplit + 0.0015, vUv.x));
  }
  col = mix(uBg, col, uLoaded);
  float edge = uReveal * 1.25 - 0.12;
  float m = 1.0 - smoothstep(edge - 0.12, edge, 1.0 - vUv.y);
  gl_FragColor = vec4(col, m);
}`;

let glReadyResolve;
const glReady = new Promise(r => { glReadyResolve = r; });

async function initGL() {
  if (RM || !hasG) return glReadyResolve();
  let THREE;
  try { THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js'); }
  catch (e) { return glReadyResolve(); }
  const canvas = $('#gl');
  const MODE = DESK ? 'desk' : 'hero';
  let host = null;
  if (MODE === 'hero') { $('#heroMedia').prepend(canvas); canvas.classList.add('in-hero'); host = 'hero'; }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no gl');
  } catch (e) { canvas.remove(); return glReadyResolve(); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MODE === 'desk' ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const CAMZ = 800;
  const cam = new THREE.PerspectiveCamera(40, 1, 1, 4000);
  cam.position.z = CAMZ;
  let W = 1, Hh = 1, forceDraw = true;
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === W && h === Hh)) return;
    W = w; Hh = h; forceDraw = true;
    renderer.setSize(W, Hh, false);
    cam.aspect = W / Hh;
    cam.fov = 2 * Math.atan(Hh / 2 / CAMZ) * 180 / Math.PI;
    cam.updateProjectionMatrix();
  }
  size();

  /* textures: decode off thread, upload at most one per frame */
  const queue = [];
  function texFrom(img, onReady) {
    const t = new THREE.Texture();
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.flipY = false; /* flipped in the shader instead: no CPU flip on upload */
    let lastSrc = '';
    const go = () => {
      const src = img.currentSrc || img.src;
      if (!src || src === lastSrc) return;
      lastSrc = src;
      /* a detached Image with the same URL and CORS mode is served from the browser's memory cache
         (no second download) and reports its natural size; decode() runs off the main thread */
      const im = new Image();
      im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.src = src;
      const job = (im.decode ? im.decode() : new Promise((r, j) => { im.onload = r; im.onerror = j; })).then(() => im);
      job.then(bm => { if ((bm.naturalWidth || bm.width) && src === lastSrc) queue.push({ t, img: bm, onReady }); }).catch(() => {});
    };
    if (img.complete && img.naturalWidth) go();
    img.addEventListener('load', go);
    return t;
  }
  function pump() {
    const j = queue.shift();
    if (!j) return;
    const old = j.t.image;
    if (old && old.width && (old.width !== j.img.width || old.height !== j.img.height)) j.t.dispose();
    j.t.image = j.img; j.t.needsUpdate = true;
    renderer.initTexture(j.t);
    j.onReady(j.img);
  }

  const geo = new THREE.PlaneGeometry(1, 1, MODE === 'desk' ? 24 : 1, MODE === 'desk' ? 24 : 1);
  const planes = [];
  const BG_D = new THREE.Color(0x2a241e), BG_L = new THREE.Color(0xd9d0c2);

  function makePlane(el, kind) {
    const isLight = !!el.closest('.light');
    const u = {
      uSize: { value: new THREE.Vector2(1, 1) }, uImg: { value: new THREE.Vector2(16, 10) },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uVel: { value: 0 }, uAxis: { value: el.dataset.axis === 'x' ? 1 : 0 },
      uHover: { value: 0 }, uReveal: { value: 0 }, uLoaded: { value: 0 }, uTime: { value: 0 },
      uPar: { value: 0 }, uParAmt: { value: parseFloat(el.dataset.par || '0.05') }, uBg: { value: isLight ? BG_L : BG_D }
    };
    const p = { el, kind, u, track: !!el.closest('#track'), x: 0, y: 0, w: 1, h: 1, sx: 0, sy: 0, hv: 0, hoverT: 0, mx: 0.5, my: 0.5, loaded: false, ld: 0 };
    let frag = FS_IMG;
    if (kind === 'hero') {
      Object.assign(u, {
        uA: { value: null }, uB: { value: null }, uIA: { value: new THREE.Vector2(16, 10) }, uIB: { value: new THREE.Vector2(16, 10) },
        uRes: { value: u.uSize.value }, uM: { value: new THREE.Vector2(0, 0) }, uP: { value: 0 }, uT: { value: 0 }, uS: { value: 0 }, uIn: { value: 0 }
      });
      frag = FS_HERO(MODE !== 'desk');
    } else if (kind === 'cmp') {
      u.uSplit = { value: 0.5 }; u.uPx = { value: new THREE.Vector2(0.001, 0.001) };
      frag = FS_CMP(MODE !== 'desk');
    } else {
      u.uTex = { value: texFrom($('img', el), im => { u.uImg.value.set(im.naturalWidth || im.width, im.naturalHeight || im.height); p.loaded = true; }) };
    }
    if (kind === 'cmp') u.uTex = { value: texFrom($('#cmpImg'), im => { u.uImg.value.set(im.naturalWidth || im.width, im.naturalHeight || im.height); p.loaded = true; updPx(p); }) };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: frag, uniforms: u, transparent: kind !== 'hero', depthTest: false, depthWrite: false });
    p.mesh = new THREE.Mesh(geo, mat);
    p.mesh.frustumCulled = false;
    if (kind === 'hero') p.mesh.renderOrder = -1;
    scene.add(p.mesh);
    p.reveal = () => { if (G) G.to(u.uReveal, { value: 1, duration: 1.8, ease: 'power3.out' }); else u.uReveal.value = 1; };
    if (FINE && kind === 'img') {
      el.addEventListener('mouseenter', () => { p.hoverT = 1; });
      el.addEventListener('mouseleave', () => { p.hoverT = 0; });
    }
    el.__p = p;
    planes.push(p);
    if (kind !== 'hero' && el.classList.contains('in')) p.reveal();
    return p;
  }
  function updPx(p) {
    const iw = p.u.uImg.value.x, ih = p.u.uImg.value.y;
    const sc = Math.max(p.w / iw, p.h / ih);
    p.u.uPx.value.set(1 / (iw * sc), 1 / (ih * sc));
  }

  /* hero plane */
  const heroEl = $('#heroMedia');
  const heroDim = document.createElement('div');
  heroDim.className = 'hero-dim';
  heroEl.appendChild(heroDim);
  const hp = makePlane(heroEl, 'hero');
  const hu = hp.u;
  const heroTex = heroImgs.map((im, k) => texFrom(im, img => {
    heroTex[k].__w = img.naturalWidth || img.width; heroTex[k].__h = img.naturalHeight || img.height; heroTex[k].__ok = true;
    if (k === hi && !hp.loaded) { hu.uA.value = heroTex[k]; hu.uIA.value.set(heroTex[k].__w, heroTex[k].__h); hp.loaded = true; HTML.classList.add('gl-hero'); glReadyResolve(); }
  }));
  if (heroImgs[0].loading !== 'eager') heroImgs.forEach(im => { im.loading = 'eager'; });
  heroGL = {
    go(from, to, done) {
      const tB = heroTex[to];
      if (!tB.__ok || !hu.uA.value) { hu.uA.value = tB.__ok ? tB : hu.uA.value; if (tB.__ok) hu.uIA.value.set(tB.__w, tB.__h); done(); return; }
      hu.uB.value = tB; hu.uIB.value.set(tB.__w, tB.__h); hu.uP.value = 0;
      G.to(hu.uP, {
        value: 1, duration: 1.9, ease: 'power2.inOut', onComplete: () => {
          hu.uA.value = tB; hu.uIA.value.set(tB.__w, tB.__h); hu.uP.value = 0; done();
        }
      });
    },
    intro() { G.to(hu.uIn, { value: 1, duration: 2.6, ease: 'power3.out' }); }
  };
  hp.reveal = () => {};
  hu.uReveal.value = 1;

  /* desktop: every image plus the drawing comparison lives on the one fixed canvas */
  /* desktop: every image plus the drawing comparison lives on the one fixed canvas.
     phone: the same single canvas moves between the hero and the comparison (never on screen together) */
  if (MODE === 'desk') $$('[data-gl]').forEach(el => makePlane(el, 'img'));
  const cp = makePlane(cmp, 'cmp');
  HTML.classList.add(MODE === 'desk' ? 'gl-on' : 'gl-mob', 'gl-cmp');

  /* layout cache: measured on refresh, never per frame */
  function measure() {
    size();
    const y = window.scrollY, tx = trackX();
    const wTop = work.getBoundingClientRect().top;
    for (const p of planes) {
      if (MODE === 'hero') { const r = p.el.getBoundingClientRect(); p.x = 0; p.y = r.top + y; p.w = r.width; p.h = r.height; if (p.kind === 'cmp' && p.loaded) updPx(p); continue; }
      const r = p.el.getBoundingClientRect();
      p.w = r.width; p.h = r.height;
      if (p.track && trackST) { p.x = r.left - tx; p.y = r.top - wTop; }
      else { p.x = r.left; p.y = r.top + y; }
      if (p.kind === 'cmp' && p.loaded) updPx(p);
    }
  }
  measure();
  if (hasG) ST.addEventListener('refresh', measure);
  window.addEventListener('resize', () => { if (!hasG) measure(); });
  if (MODE === 'hero') { const ro = new ResizeObserver(measure); ro.observe(heroEl); ro.observe(cmp); }

  /* mouse */
  let nmx = 0, nmy = 0;
  if (FINE) window.addEventListener('mousemove', e => { nmx = e.clientX / innerWidth * 2 - 1; nmy = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });

  try { renderer.compile(scene, cam); } catch (e) { /* compiled lazily instead */ }

  let drewLast = true, t0 = performance.now(), lastRY = -1, lastTX = 1e9, lastMX = -1, lastMY = -1, lastSplit = -1;
  frameHooks.push((y, v) => {
    let dirty = forceDraw; forceDraw = false;
    if (queue.length) { pump(); dirty = true; }
    const time = (performance.now() - t0) / 1000;
    const velC = MODE === 'desk' ? clamp(v, -40, 40) : 0;
    const tx = trackST ? trackX() : 0;
    /* phone: scrolling only moves the canvas (native scroll + CSS), so it never forces a redraw */
    if (MODE === 'desk' ? (y !== lastRY || tx !== lastTX || velC !== 0) : false) dirty = true;
    if (MODE === 'hero' && host === 'hero' && y !== lastRY) {
      const k = clamp(y / (hp.h || 1), 0, 1);
      canvas.style.transform = 'translate3d(0,' + (k * 18).toFixed(1) + '%,0) scale(' + (1 + k * 0.08).toFixed(4) + ')';
      heroDim.style.opacity = (k * 0.6).toFixed(3);
    }
    const mouseMoved = mx !== lastMX || my !== lastMY;
    lastRY = y; lastTX = tx; lastMX = mx; lastMY = my;
    let any = false;
    if (MODE === 'hero') {
      const want = y < hp.h + 20 ? 'hero' : (cp.y - y < innerHeight + 40 && cp.y - y + cp.h > -40) ? 'cmp' : null;
      if (want && want !== host) {
        host = want;
        canvas.style.transform = '';
        (want === 'hero' ? heroEl : cmp).prepend(canvas);
        W = 0; size(); dirty = true;
      }
      hp.mesh.visible = false; cp.mesh.visible = false;
      if (!want) { drewLast = false; forceDraw = true; return; }
    }
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i], u = p.u;
      let sx, sy;
      if (MODE === 'hero') { if ((p === hp) !== (host === 'hero')) continue; sx = 0; sy = 0; }
      else if (p.track && trackST) {
        const s0 = trackST.start, s1 = trackST.end;
        sx = p.x + tx;
        sy = p.y + (s0 - y) + clamp(y - s0, 0, s1 - s0);
      } else { sx = p.x; sy = p.y - y; }
      p.sx = sx; p.sy = sy;
      const vis = MODE === 'hero' ? true : sy < Hh + 60 && sy + p.h > -60 && sx < W + 60 && sx + p.w > -60;
      p.mesh.visible = vis;
      if (!vis) continue;
      any = true;
      p.mesh.scale.set(p.w + 2, p.h + 2, 1);
      p.mesh.position.set(sx + p.w / 2 - W / 2, Hh / 2 - sy - p.h / 2, 0);
      u.uSize.value.set(p.w, p.h);
      u.uVel.value = velC;
      if (p.kind === 'hero') {
        u.uT.value = time;
        if (MODE === 'desk') u.uS.value = clamp(y / (p.h || 1), 0, 1);
        if (u.uP.value > 0 || u.uIn.value < 1) dirty = true;
        if (FINE) {
          const dx = nmx - u.uM.value.x, dy = nmy - u.uM.value.y;
          if (dx * dx + dy * dy > 1e-6) { u.uM.value.x += dx * 0.05; u.uM.value.y += dy * 0.05; dirty = true; }
        }
        continue;
      }
      if (p.loaded && p.ld < 1) { p.ld = Math.min(1, p.ld + 0.05); u.uLoaded.value = p.ld; dirty = true; }
      const rv = u.uReveal.value;
      if (rv > 0 && rv < 1) { u.uTime.value = time; dirty = true; }
      if (p.kind === 'cmp') { if (cmpSplit !== lastSplit) { lastSplit = cmpSplit; u.uSplit.value = cmpSplit; dirty = true; } continue; }
      u.uPar.value = p.track && trackST ? clamp((sx + p.w / 2) / W - 0.5, -0.6, 0.6) : clamp((sy + p.h / 2) / Hh - 0.5, -0.6, 0.6);
      const dh = p.hoverT - p.hv;
      if (dh > 0.002 || dh < -0.002) { p.hv += dh * 0.08; dirty = true; } else p.hv = p.hoverT;
      u.uHover.value = p.hv;
      if (p.hv > 0.002 && (mouseMoved || p.hoverT)) {
        const tx2 = (mx - sx) / p.w, ty2 = 1 - (my - sy) / p.h;
        const ex = tx2 - u.uMouse.value.x, ey = ty2 - u.uMouse.value.y;
        if (ex * ex + ey * ey > 1e-6) { u.uMouse.value.x += ex * 0.15; u.uMouse.value.y += ey * 0.15; dirty = true; }
      }
    }
    if (any) { if (dirty || !drewLast) { renderer.render(scene, cam); drewLast = true; } }
    else if (drewLast) { renderer.clear(); drewLast = false; }
  });
  return true;
}
initGL().catch(() => glReadyResolve());

/* ---------------- loader ---------------- */
const loader = $('#loader'), ldNum = $('#ldNum'), ldBar = $('#ldBar');
const imgReady = im => new Promise(r => { if (im.complete && im.naturalWidth) r(); else { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); } });
let assetsDone = false;
Promise.race([
  Promise.all([document.fonts ? document.fonts.ready : 0, imgReady(heroImgs[0]), glReady]),
  new Promise(r => setTimeout(r, 3500))
]).then(() => { assetsDone = true; });
const ldT0 = performance.now();
let ldShown = 0, ldDone = false, ldLastTxt = '';
function ldTick() {
  const el = performance.now() - ldT0;
  const tgt = assetsDone && el > 600 ? 1 : Math.min(0.9, el / 900 * 0.9);
  ldShown += (tgt - ldShown) * 0.14;
  if (tgt === 1 && ldShown > 0.993) ldShown = 1;
  const txt = String(Math.round(ldShown * 100)).padStart(3, '0');
  if (txt !== ldLastTxt) { ldLastTxt = txt; ldNum.textContent = txt; }
  ldBar.style.transform = 'scaleX(' + ldShown.toFixed(3) + ')';
  if (ldShown >= 1) finishLoader(); else requestAnimationFrame(ldTick);
}
requestAnimationFrame(ldTick);
function finishLoader() {
  if (ldDone) return; ldDone = true;
  loader.classList.add('out');
  document.body.classList.remove('locked');
  if (lenis) lenis.start();
  setTimeout(() => { loader.classList.add('gone'); }, 1400);
  setTimeout(() => {
    HTML.classList.add('intro');
    if (heroGL) heroGL.intro();
    scheduleHero();
  }, 280);
  if (hasG) ST.refresh();
  if (window.__svBuild) setTimeout(window.__svBuild, 1500);
}
