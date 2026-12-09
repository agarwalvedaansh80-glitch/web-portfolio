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
/* start the first ring photos at once, in the same CORS mode the textures use, so they come from cache later */
(() => {
  if (RM) return;
  const small = innerWidth <= 800;
  $$('#ringFb .rfb').filter(li => !small || li.dataset.m === '1').slice(0, 3).concat([]).forEach((li, i, arr) => {
    const img = $('img', li), pic = img.closest('picture'), so = pic && $('source', pic);
    const u = small && so ? so.getAttribute('srcset') : img.getAttribute('src');
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.src = u;
  });
})();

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
    if (el.classList.contains('split')) revealSplit(el); else if (el.classList.contains('media')) revealMedia(el); else el.classList.add('in');
    if (el.__p) el.__p.reveal();
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
$$('.split, .fade, .media, .foot-word, #compare').forEach(el => { if (!el.closest('#track')) revealIO.observe(el); });
function revealMedia(el) {
  if (el.__rv) return; el.__rv = true;
  el.classList.add('in');
  if (el.__p) el.__p.reveal();
}
const trackIO = new IntersectionObserver(entries => {
  entries.forEach(en => { if (en.isIntersecting) { trackIO.unobserve(en.target); revealMedia(en.target); } });
}, { rootMargin: '0px 60% 0px 0px', threshold: 0 });
$$('#track .media').forEach(el => trackIO.observe(el));

/* safety net: WebKit can miss IntersectionObserver updates (for example for elements moved only by a transform),
   so after scrolling settles, anything on screen that is still hidden gets revealed */
let rvT = 0;
const rvSel = '.split:not(.in), .fade:not(.in), .media:not(.in), .foot-word:not(.in)';
window.addEventListener('scroll', () => {
  clearTimeout(rvT);
  rvT = setTimeout(() => {
    const vh = innerHeight, vw = innerWidth;
    $$(rvSel).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) {
        if (el.classList.contains('split')) revealSplit(el); else if (el.classList.contains('media')) revealMedia(el); else el.classList.add('in');
      }
    });
  }, 180);
}, { passive: true });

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
  heroImgs.forEach((im, k) => im.classList.toggle('on', k === hi));
  if (heroGL) heroGL.go(prev, hi, () => { heroBusy = false; });
  else setTimeout(() => { heroBusy = false; }, 1100);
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
new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; }).observe($('#featured'));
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
        checkTrackReveal();
        wBar.style.transform = 'scaleX(' + s.progress.toFixed(4) + ')';
        const k = clamp(Math.round(s.progress * (cards.length - 1)) + 1, 1, cards.length);
        if (k !== wLast) { wLast = k; wNum.textContent = pad(k); work.classList.toggle('at-end', k === cards.length); }
      }
    }
  });
  trackST = tw.scrollTrigger;
}
const trackX = () => (hasG ? G.getProperty(track, 'x') : 0);
let trackOff = [];
function measureTrackMedia() { const tx = trackX(); trackOff = cardMedia.map(m => m.getBoundingClientRect().left - tx); }
function checkTrackReveal() {
  if (!trackOff.length) return;
  const tx = trackX(), lim = innerWidth * 1.5;
  for (let i = 0; i < cardMedia.length; i++) if (!cardMedia[i].__rv && trackOff[i] + tx < lim) revealMedia(cardMedia[i]);
}
if (hasG) { ST.addEventListener('refresh', () => { measureTrackMedia(); checkTrackReveal(); }); }
measureTrackMedia();
/* once gallery photos arrive, re-measure pin length and the WebGL plane positions */
let tmT = 0;
cardMedia.forEach(m => { const im = $('img', m); if (im) im.addEventListener('load', () => { clearTimeout(tmT); tmT = setTimeout(() => { if (hasG) ST.refresh(); }, 150); }); });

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
  col *= 1.0 - uS * 0.6;
#ifndef LITE
  col += (fract(sin(dot(uv * uRes, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.024;
#endif
  /* premultiplied: while it fades in, the page's own image shows through underneath */
  gl_FragColor = vec4(col * uIn, uIn);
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

const RVS = `
uniform float uHov; uniform float uIn;
varying vec2 vUv; varying float vF;
void main(){
  vUv = uv;
  vec3 p = position + normal * uHov * 0.14;
  p.y -= (1.0 - uIn) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vF = normalize(normalMatrix * normal).z;
  gl_Position = projectionMatrix * mv;
}`;
const RFS = `
uniform sampler2D uTex; uniform vec2 uImg; uniform vec2 uPs; uniform float uHov; uniform float uIn; uniform float uLd; uniform vec3 uBg;
varying vec2 vUv; varying float vF;
${COVER}
void main(){
  vec2 uv = cover(vUv, uPs, uImg);
  uv = (uv - 0.5) * (1.0 - 0.06 * uHov) + 0.5;
  vec3 c = mix(uBg, texture2D(uTex, uv).rgb, uLd);
  float f = gl_FrontFacing ? smoothstep(-0.2, 0.8, vF) : 0.0;
  c = mix(uBg, c, gl_FrontFacing ? mix(0.22, 1.0, f) : 0.1);
  c *= 1.0 + uHov * 0.05;
  vec2 q = abs((vUv - 0.5) * uPs) - uPs * 0.5 + 0.06;
  float d = length(max(q, 0.0)) - 0.06;
  float aa = max(fwidth(d), 1e-4) * 0.9;
  float a = 1.0 - smoothstep(-aa, aa, d);
  a *= step(1.0 - uIn * 1.15, vUv.y + 0.15);
  gl_FragColor = vec4(c, a * uIn);
}`;

let glReadyResolve, ringIntro = null;
const RING_Y_D = -0.92, RING_Y_M = -0.25, RING_X_D = 1.35;
let rLastP = -1;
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
  let glDead = false;
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); glDead = true;
    HTML.classList.remove('gl-on', 'gl-mob', 'gl-cmp', 'gl-ring', 'gl-hero-host');
    canvas.style.display = 'none';
    if (hasG) ST.refresh();
  });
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
  const mqSmall = matchMedia('(max-width: 800px)').matches;
  const urlOfImg = img => { const pic = img.closest('picture'), so = pic && $('source', pic); return mqSmall && so ? so.getAttribute('srcset') : img.getAttribute('src'); };
  const texReg = new Map();
  function newTex() {
    const t = new THREE.Texture();
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.flipY = false; /* flipped in the shader instead: no CPU flip on upload */
    t.userData.cbs = []; t.userData.fcbs = [];
    return t;
  }
  /* one texture per URL, shared by every plane, the slider and the ring. The detached Image uses the same URL and
     CORS mode as the page's <img>, so it is served from the browser cache (no second download); decode() is off thread */
  function texUrl(src, cb, fcb) {
    let t = texReg.get(src);
    if (!t) {
      t = newTex(); texReg.set(src, t);
      /* WebKit does not share an in-flight request between two images: if the page itself loads this photo eagerly,
         wait for that <img> so the texture copy comes from the cache instead of a second download */
      const dom = eagerByUrl().get(src);
      if (dom && !(dom.complete && dom.naturalWidth)) {
        const go = () => startTex(t, src);
        dom.addEventListener('load', go, { once: true }); dom.addEventListener('error', go, { once: true });
      } else startTex(t, src);
    }
    if (cb) { if (t.userData.ok) cb(t); else if (!t.userData.failed) t.userData.cbs.push(cb); }
    if (fcb) { if (t.userData.failed) fcb(); else t.userData.fcbs.push(fcb); }
    return t;
  }
  let eagerMap = null;
  function eagerByUrl() {
    if (eagerMap) return eagerMap;
    eagerMap = new Map();
    $$('img').forEach(img => { if (img.loading !== 'lazy' && !img.closest('#ringFb')) { const u = urlOfImg(img); if (u) eagerMap.set(u, img); } });
    return eagerMap;
  }
  function startTex(t, src) {
    {
      const im = new Image();
      im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.src = src;
      /* Safari can reject decode() for images that still load fine: fall back to the load event */
      const loaded = () => new Promise((res, rej) => {
        if (im.complete) return im.naturalWidth ? res() : rej();
        im.addEventListener('load', res, { once: true }); im.addEventListener('error', rej, { once: true });
      });
      (im.decode ? im.decode().catch(loaded) : loaded())
        .then(() => { if (im.naturalWidth) queue.push({ t, img: im }); else texFail(t); })
        .catch(() => texFail(t));
    }
  }
  function texFail(t) { t.userData.failed = true; t.userData.cbs.length = 0; const f = t.userData.fcbs.splice(0); for (let k = 0; k < f.length; k++) f[k](); }
  /* follow whichever source a page <img> picked */
  function texFrom(img, cb, fcb) {
    let last = '';
    const go = () => { const src = img.currentSrc || img.src; if (!src || src === last) return; last = src; texUrl(src, cb, fcb); };
    if (img.complete && img.naturalWidth) go();
    img.addEventListener('load', go);
  }
  function pump() {
    const j = queue.shift();
    if (!j) return;
    j.t.image = j.img; j.t.needsUpdate = true;
    renderer.initTexture(j.t);
    const ud = j.t.userData;
    ud.w = j.img.naturalWidth || j.img.width; ud.h = j.img.naturalHeight || j.img.height; ud.ok = true;
    const cbs = ud.cbs.splice(0); for (let k = 0; k < cbs.length; k++) cbs[k](j.t);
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
      u.uTex = { value: null };
      texFrom($('img', el), t => { u.uTex.value = t; u.uImg.value.set(t.userData.w, t.userData.h); p.loaded = true; },
        () => { p.dead = true; el.classList.add('gl-skip'); }); /* that photo shows as a normal image instead */
    }
    if (kind === 'cmp') { u.uTex = { value: null }; texFrom($('#cmpImg'), t => { u.uTex.value = t; u.uImg.value.set(t.userData.w, t.userData.h); p.loaded = true; updPx(p); },
      () => { p.dead = true; HTML.classList.remove('gl-cmp'); }); }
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
  const heroTex = heroImgs.map((im, k) => texUrl(urlOfImg(im), t => {
    if (k === hi && !hp.loaded) { hu.uA.value = t; hu.uIA.value.set(t.userData.w, t.userData.h); hp.loaded = true; }
  }));
  heroGL = {
    go(from, to, done) {
      const tB = heroTex[to], ok = tB.userData.ok;
      if (!ok || !hu.uA.value) { if (ok) { hu.uA.value = tB; hu.uIA.value.set(tB.userData.w, tB.userData.h); } done(); return; }
      hu.uB.value = tB; hu.uIB.value.set(tB.userData.w, tB.userData.h); hu.uP.value = 0;
      G.to(hu.uP, {
        value: 1, duration: 1.9, ease: 'power2.inOut', onComplete: () => {
          hu.uA.value = tB; hu.uIA.value.set(tB.userData.w, tB.userData.h); hu.uP.value = 0; done();
        }
      });
    },
    intro() { G.to(hu.uIn, { value: 1, duration: 1.8, ease: 'power2.out' }); }
  };
  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { heroGL.intro(); io.disconnect(); } }, { rootMargin: '0px 0px 35% 0px', threshold: 0 }).observe($('#featured'));
  hp.reveal = () => {};
  hu.uReveal.value = 1;

  /* desktop: every image plus the drawing comparison lives on the one fixed canvas */
  /* desktop: every image plus the drawing comparison lives on the one fixed canvas.
     phone: the same single canvas moves between the hero and the comparison (never on screen together) */
  if (MODE === 'desk') $$('[data-gl]').forEach(el => makePlane(el, 'img'));
  const cp = makePlane(cmp, 'cmp');
  HTML.classList.add(MODE === 'desk' ? 'gl-on' : 'gl-mob', 'gl-cmp');

  /* ---------- the collection: a 3D ring of interiors, turned by scroll and drag ---------- */
  /* ring on phones: sharp, but within a fixed pixel budget */
  const ringDpr = () => Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.1e6 / Math.max(1, innerWidth * innerHeight))));
  const ringSec = $('#top'), ringStage = $('#ringStage'), rlEl = $('#ringLabel'), rlName = $('#rlName'), rlMeta = $('#rlMeta');
  const small = innerWidth <= 800;
  const ringItems = $$('#ringFb .rfb').filter(li => !small || li.dataset.m === '1');
  const urlOf = li => urlOfImg($('img', li));
  const rScene = new THREE.Scene();
  const rCam = new THREE.PerspectiveCamera(small ? 50 : 34, 1, 0.1, 100);
  const rGroup = new THREE.Group(); rScene.add(rGroup);
  const RN = ringItems.length, PW = 1.5, PH = 1.95, GAP = small ? 0.32 : 0.24, RR = RN * (PW + GAP) / (Math.PI * 2);
  const RBG = new THREE.Color(0x15120f);
  const ringPanels = ringItems.map((li, i) => {
    const g = new THREE.PlaneGeometry(PW, PH, small ? 12 : 28, 1);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), a = x / RR; pos.setX(k, Math.sin(a) * RR); pos.setZ(k, Math.cos(a) * RR - RR); }
    g.computeVertexNormals();
    const t = texUrl(urlOf(li), i === 0 ? () => glReadyResolve() : null);
    const u = { uTex: { value: t }, uImg: { value: new THREE.Vector2(16, 10) }, uPs: { value: new THREE.Vector2(PW, PH) }, uHov: { value: 0 }, uIn: { value: 0 }, uLd: { value: 0 }, uBg: { value: RBG } };
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: RVS, fragmentShader: RFS, transparent: true, side: small ? THREE.FrontSide : THREE.DoubleSide, extensions: { derivatives: true } });
    const mesh = new THREE.Mesh(g, m);
    const th = i / RN * Math.PI * 2;
    mesh.rotation.y = th; mesh.position.set(Math.sin(th) * RR, 0, Math.cos(th) * RR);
    mesh.userData = { li, u, th, t, ld: 0, hv: 0 };
    rGroup.add(mesh);
    return mesh;
  });
  const rot = { a: 0, t: 0, v: 0 }, rTilt = { x: 0, y: 0 }, rIntro = { v: 0 };
  let ringP = 0, rDrag = false, rDx = 0, ringH = innerHeight, ringTop = 0, rFront = null, rlT = 0, rAspect = -1;
  ringStage.addEventListener('pointerdown', e => { rDrag = true; rDx = e.clientX; rot.v = 0; });
  window.addEventListener('pointermove', e => { if (!rDrag) return; const dx = e.clientX - rDx; rDx = e.clientX; rot.t -= dx * 0.0042; rot.v = -dx * 0.0016; }, { passive: true });
  const rEnd = () => { rDrag = false; };
  window.addEventListener('pointerup', rEnd); window.addEventListener('pointercancel', rEnd);
  ringIntro = () => { if (rIntro.v === 0) G.to(rIntro, { v: 1, duration: 2.4, ease: 'power2.out' }); };
  function showRingLabel(li) {
    rlEl.classList.add('swap'); clearTimeout(rlT);
    rlT = setTimeout(() => { rlName.textContent = li.dataset.name; rlMeta.textContent = li.dataset.meta; rlEl.classList.remove('swap'); }, 260);
  }
  function ringUpdate(aspect, vel) {
    /* turns slowly on its own, faster with scroll speed, and follows drag */
    if (!rDrag) { rot.t += 0.0012 + vel * 0.0011 + rot.v; rot.v *= 0.94; if (Math.abs(rot.v) < 1e-5) rot.v = 0; }
    rot.a += (rot.t + ringP * Math.PI * 0.5 - rot.a) * 0.07;
    rGroup.rotation.y = -rot.a;
    rTilt.x += ((FINE ? -nmy * 0.05 : 0) - rTilt.x) * 0.04;
    rTilt.y += ((FINE ? nmx * 0.05 : 0) - rTilt.y) * 0.04;
    rGroup.rotation.x = 0.12 + rTilt.x + ringP * 0.4;
    rGroup.rotation.z = -0.03 + rTilt.y * 0.4;
    rGroup.position.y = (small ? RING_Y_M : RING_Y_D) + ringP * 1.3;
    rGroup.position.x = small ? 0 : RING_X_D * (aspect > 1.2 ? 1 + Math.max(0, 1.75 - aspect) * 1.9 : 0);
    if (aspect !== rAspect || ringP !== rLastP) {
      rLastP = ringP;
      rAspect = aspect; rCam.aspect = aspect;
      rCam.position.set(0, 0.25, (small ? 7.6 : 12.2 + Math.max(0, 1.75 - aspect) * 7) + ringP * 2.5); rCam.lookAt(0, -0.3, 0);
      rCam.updateProjectionMatrix();
      if (!small && ringP === 0) {
        /* centre the label under the ring: project its centre once per size change */
        rCam.updateMatrixWorld(); rGroup.updateMatrixWorld();
        const c = new THREE.Vector3(rGroup.position.x, rGroup.position.y, 0).project(rCam);
        ringSec.style.setProperty('--rl-x', ((c.x * 0.5 + 0.5) * 100).toFixed(1) + '%');
      }
    }
    let best = null, bd = 9;
    for (let i = 0; i < ringPanels.length; i++) {
      const pm = ringPanels[i], ud = pm.userData, u = ud.u;
      let d = ((ud.th - rot.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = pm; }
      u.uIn.value = clamp(rIntro.v * 1.6 - (ud.th / (Math.PI * 2)) * 0.6, 0, 1);
      if (ud.t.userData.ok && ud.ld < 1) { if (ud.ld === 0) u.uImg.value.set(ud.t.userData.w, ud.t.userData.h); ud.ld = Math.min(1, ud.ld + 0.06); u.uLd.value = ud.ld; }
    }
    for (let i = 0; i < ringPanels.length; i++) { const ud = ringPanels[i].userData; ud.hv += ((ringPanels[i] === best ? 1 : 0) - ud.hv) * 0.06; ud.u.uHov.value = ud.hv; }
    if (best && best !== rFront) { rFront = best; showRingLabel(best.userData.li); }
    /* still settling? (rotation, intro, lift, texture fade) */
    let busy = Math.abs(rot.t + ringP * Math.PI * 1.5 - rot.a) > 1e-4 || rDrag || rot.v !== 0 || (rIntro.v > 0 && rIntro.v < 1);
    for (let i = 0; i < ringPanels.length && !busy; i++) { const ud = ringPanels[i].userData; if ((ud.ld > 0 && ud.ld < 1) || Math.abs((ringPanels[i] === best ? 1 : 0) - ud.hv) > 0.003) busy = true; }
    return true || busy; /* it drifts, so it always moves while on screen */
  }
  ST.create({ trigger: ringSec, start: 'top top', end: 'bottom top', onUpdate: s => { ringP = s.progress; } });
  HTML.classList.add('gl-ring'); ST.refresh();
  /* the label sits above the real height of the button row */
  const ctaRow = $('.ring-ctas');
  const setCta = () => ringSec.style.setProperty('--cta-h', ctaRow.offsetHeight + 'px');
  setCta(); new ResizeObserver(setCta).observe(ctaRow);

  /* layout cache: measured on refresh, never per frame */
  function measure() {
    size();
    ringH = ringSec.offsetHeight || innerHeight;
    ringTop = ringSec.getBoundingClientRect().top + window.scrollY;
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

  try { renderer.compile(scene, cam); renderer.compile(rScene, rCam); } catch (e) { /* compiled lazily instead */ }

  let fbHidden = false;
  let drewLast = true, t0 = performance.now(), lastRY = -1, lastTX = 1e9, lastMX = -1, lastMY = -1, lastSplit = -1;
  frameHooks.push((y, v) => {
    if (glDead) return;
    let dirty = forceDraw; forceDraw = false;
    if (queue.length) { pump(); dirty = true; }
    const time = (performance.now() - t0) / 1000;
    const velC = MODE === 'desk' ? clamp(v, -40, 40) : 0;
    const tx = trackST ? trackX() : 0;
    /* phone: scrolling only moves the canvas (native scroll + CSS), so it never forces a redraw */
    if (MODE === 'desk' ? (y !== lastRY || tx !== lastTX || velC !== 0) : false) dirty = true;
    if (MODE === 'hero' && host === 'hero' && y !== lastRY) {
      const k = clamp((y - hp.y) / (hp.h || 1), 0, 1);
      canvas.style.transform = 'translate3d(0,' + (k * 18).toFixed(1) + '%,0) scale(' + (1 + k * 0.08).toFixed(4) + ')';
      heroDim.style.opacity = (k * 0.6).toFixed(3);
    }
    const mouseMoved = mx !== lastMX || my !== lastMY;
    lastRY = y; lastTX = tx; lastMX = mx; lastMY = my;
    let any = false;
    /* ring section position: pinned between start and end, scrolls normally around them */
    const ringSy = ringTop - y;
    const ringVis = ringSy < innerHeight && ringSy + ringH > 0;
    if (MODE === 'hero') {
      const vh = innerHeight;
      const cov = (top, h) => Math.max(0, Math.min(vh, top + h) - Math.max(0, top));
      const cR = cov(ringSy, ringH) + (host === 'ring' ? 30 : 0);
      const cH = cov(hp.y - y, hp.h) + (host === 'hero' ? 30 : 0);
      const cC = cov(cp.y - y, cp.h) + (host === 'cmp' ? 30 : 0);
      let want = null, best = 30;
      if (cR > best) { best = cR; want = 'ring'; }
      if (cH > best) { best = cH; want = 'hero'; }
      if (cC > best) { best = cC; want = 'cmp'; }
      if (want && want !== host) {
        host = want;
        canvas.style.transform = '';
        renderer.setPixelRatio(want === 'ring' ? ringDpr() : Math.min(window.devicePixelRatio || 1, 2));
        (want === 'hero' ? heroEl : want === 'ring' ? ringSec : cmp).prepend(canvas);
        W = 0; size(); dirty = true;
      }
      hp.mesh.visible = false; cp.mesh.visible = false;
      /* the slider's own image shows unless the canvas is inside it and already drawing it */
      const hideFb = host === 'hero' && want === 'hero' && hp.loaded && hp.u.uIn.value > 0.98;
      if (hideFb !== fbHidden) { fbHidden = hideFb; HTML.classList.toggle('gl-hero-host', hideFb); }
      if (!want) { drewLast = false; forceDraw = true; return; }
      if (want === 'ring') {
        const moving = ringUpdate(W / Hh, v);
        if (moving || dirty) renderer.render(rScene, rCam);
        drewLast = true; return;
      }
    }
    if (MODE === 'desk' && hp.loaded !== fbHidden) { fbHidden = hp.loaded; HTML.classList.toggle('gl-hero-host', fbHidden); }
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i], u = p.u;
      if (p.dead || (p.kind === 'hero' && !p.loaded)) { p.mesh.visible = false; continue; }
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
        if (MODE === 'desk') u.uS.value = clamp((y - p.y) / (p.h || 1), 0, 1);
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
    if (ringVis) dirty = true;
    if (any || ringVis) {
      if (dirty || !drewLast) {
        renderer.render(scene, cam);
        if (ringVis) {
          /* same canvas: draw the ring into the section's rectangle only */
          ringUpdate(W / ringH, velC);
          const by = Hh - (ringSy + ringH);
          const y0 = Math.max(0, by), y1 = Math.min(Hh, by + ringH);
          renderer.autoClear = false;
          renderer.setScissorTest(true);
          renderer.setScissor(0, y0, W, Math.max(0, y1 - y0));
          renderer.setViewport(0, by, W, ringH);
          renderer.clearDepth();
          renderer.render(rScene, rCam);
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, W, Hh);
          renderer.autoClear = true;
        }
        drewLast = true;
      }
    }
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
  Promise.all([document.fonts ? document.fonts.ready : 0, glReady]), /* glReady: the ring's first photo is on screen */
  new Promise(r => setTimeout(r, Math.max(300, 2400 - performance.now()))) /* at most about 2.4s after navigation: the ring fades its photos in as they arrive */
]).then(() => { assetsDone = true; });
const ldT0 = performance.now();
let ldShown = 0, ldDone = false, ldLastTxt = '';
function ldTick() {
  const el = performance.now() - ldT0;
  const tgt = assetsDone && el > 400 ? 1 : Math.min(0.9, el / 900 * 0.9);
  ldShown += (tgt - ldShown) * (tgt === 1 ? 0.3 : 0.14);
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
    if (ringIntro) ringIntro();
    scheduleHero();
  }, 280);
  if (hasG) ST.refresh();
  if (window.__svBuild) setTimeout(window.__svBuild, 1500);
}
