const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
if (FINE) document.documentElement.classList.add('fine');

/* ---------- cursor: dot inside ring ---------- */
if (FINE) {
  const cur = $('#cursor'), dot = $('.c-dot'), ring = $('.c-ring');
  const m = { x: -100, y: -100 }, r = { ...m };
  dot.style.transform = ring.style.transform = 'translate3d(-100px,-100px,0)';
  cur.style.opacity = '0';
  let raf = 0;
  const step = () => {
    r.x += (m.x - r.x) * .26; r.y += (m.y - r.y) * .26;
    dot.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
    ring.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
    raf = Math.abs(m.x - r.x) + Math.abs(m.y - r.y) > .2 ? requestAnimationFrame(step) : 0;
  };
  addEventListener('pointermove', e => { m.x = e.clientX; m.y = e.clientY; cur.style.opacity = '1'; if (!raf) raf = requestAnimationFrame(step); }, { passive: true });
  document.addEventListener('pointerover', e => {
    const t = e.target.closest && e.target.closest('a,button,[data-cursor]');
    cur.classList.toggle('hover', !!t);
  });
  document.documentElement.addEventListener('pointerleave', () => cur.style.opacity = '0');
}

/* ---------- nav ---------- */
const nav = $('#nav');
const onNav = () => nav.classList.toggle('solid', scrollY > 40);
onNav();

/* ---------- reveal + counters ---------- */
/* split section headings into rising words */
$$('.sec .h2, .meet .h2').forEach(h => {
  let n = 0;
  [...h.childNodes].forEach(node => {
    if (node.nodeType !== 3) return;
    const frag = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach(w => {
      if (!w) return;
      if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
      const o = document.createElement('span'); o.className = 'sw'; o.style.setProperty('--d', n++);
      const i = document.createElement('span'); i.textContent = w; o.appendChild(i); frag.appendChild(o);
    });
    node.replaceWith(frag);
  });
});
/* code lines type in */
{
  const code = $('#code code');
  if (code) code.innerHTML = code.innerHTML.split('\n').map((l, i) => `<span class="cl" style="--l:${i}">${l || ' '}</span>`).join('');
}
$$('.sec-head, .meet-head, .meet-fig, .open-grid > div, .cell, .term, .press blockquote, .stat, .get-in, .card-ph').forEach(el => el.classList.add('rv'));
const fmt = n => n.toLocaleString('en-US');
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in'); io.unobserve(e.target);
  const c = e.target.querySelector && e.target.querySelector('.count');
  if (c && !REDUCED) {
    const to = +c.dataset.to, pre = c.dataset.pre || '', t0 = performance.now(), d = 1400;
    let fr = 0; const tick = t => { const k = clamp((t - t0) / d); if (k >= 1 || (fr++ & 1) === 0) c.textContent = pre + fmt(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
}), { rootMargin: '0px 0px -10% 0px' });
$$('.rv').forEach(el => io.observe(el));
const getH = $('.h-get');
new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) getH.classList.add('go'); }), { threshold: .4 }).observe(getH);

/* run CSS loops only while visible */
const live = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('live', e.isIntersecting)));
$$('.cell, .marq').forEach(el => live.observe(el));

/* product photo parallax (transform only, rAF throttled) */
const par = $$('[data-par]');
let parRaf = 0;
const doPar = () => { parRaf = 0; if (REDUCED || !FINE) return; const vh = innerHeight; par.forEach(el => { const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return; const k = ((r.top + r.height / 2) - vh / 2) / vh; el.style.transform = `translate3d(0,${(k * -(+el.dataset.par)).toFixed(1)}px,0)`; }); };
addEventListener('scroll', () => { if (!parRaf) parRaf = requestAnimationFrame(doPar); }, { passive: true }); doPar();

/* gentle 3D tilt on feature cells */
if (FINE && !REDUCED) $$('.cell').forEach(c => {
  let raf = 0, rx = 0, ry = 0;
  c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect(); ry = ((e.clientX - r.left) / r.width - .5) * 5; rx = -((e.clientY - r.top) / r.height - .5) * 5;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; c.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; });
  });
  c.addEventListener('pointerleave', () => { c.style.transform = ''; });
});

/* ---------- opening page: boot sequence ---------- */
const root = document.documentElement;
const boot = $('#boot');
let booted = root.classList.contains('booted');
let heroStarted = false;
const heroGo = () => {
  if (heroStarted) return; heroStarted = true;
  setTimeout(load3D, 60);
  document.body.classList.add('hero-go');
  $('.p0 .h1').classList.add('go');
  window.dispatchEvent(new Event('kd-hero'));
};
const ready = { fonts: false, gl: false };
window.addEventListener('kd-ready', () => { ready.gl = true; });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { ready.fonts = true; }); else ready.fonts = true;
if (booted || REDUCED || !boot) {
  if (boot) boot.remove();
  requestAnimationFrame(() => setTimeout(heroGo, REDUCED ? 0 : 150));
} else {
  document.body.style.overflow = 'hidden';
  const bar = $('#bootBar'), pct = $('#bootPct'), logs = $$('#bootLog li');
  const t0 = performance.now(), MIN = 1600, MAX = 2500;
  let done = false, shown = 0;
  const finish = () => {
    if (done) return; done = true;
    try { sessionStorage.setItem('kd-boot', '1'); } catch (e) {}
    bar.style.transform = 'scaleX(1)'; pct.textContent = '100';
    boot.classList.add('out');
    document.body.style.overflow = '';
    setTimeout(heroGo, 260);
    setTimeout(() => boot.remove(), 1000);
  };
  const tick = now => {
    if (done) return;
    const el = now - t0;
    const loadF = ready.fonts ? 1 : .6;
    const timeF = clamp(el / MIN);
    const k = Math.min(timeF, loadF + (el > MAX * .8 ? .2 : 0));
    shown = Math.max(shown, Math.min(.99, k));
    bar.style.transform = `scaleX(${shown.toFixed(3)})`;
    pct.textContent = String(Math.floor(shown * 100)).padStart(2, '0');
    logs.forEach((l, i) => { if (shown > (i + .5) / (logs.length + .5)) l.classList.add('on'); });
    if ((timeF >= 1 && loadF >= 1) || el > MAX) { finish(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setTimeout(finish, MAX);
  boot.addEventListener('pointerdown', finish, { passive: true });
  addEventListener('keydown', function k() { finish(); removeEventListener('keydown', k); });
}

/* spec rows switch the product photo */
{
  const imgs = $$('.spec-stage img'), rows = $$('.sr');
  const so = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    rows.forEach(r => r.classList.toggle('act', r === e.target));
    const k = e.target.dataset.k; imgs.forEach(i => i.classList.toggle('on', i.dataset.k === k));
  }), { rootMargin: '-45% 0px -45% 0px' });
  rows.forEach(r => so.observe(r));
}

/* ---------- scroll story state ---------- */
const story = $('#story'), stage = $('#stage');
const panels = $$('.panel');
const meterFill = $('#meterFill'), meterTxt = $('#meterTxt'), hint = $('#hint');
let target = 0;
const readScroll = () => {
  const r = story.getBoundingClientRect();
  target = clamp(-r.top / Math.max(1, r.height - innerHeight));
};
let scRaf = 0;
addEventListener('scroll', () => { if (!scRaf) scRaf = requestAnimationFrame(() => { scRaf = 0; onNav(); readScroll(); }); }, { passive: true });
addEventListener('resize', readScroll);
readScroll();

let lastPanelKey = '';
const setPH = () => { const l = $('#legend'); root.style.setProperty('--panelH', Math.max($('.p0').offsetHeight, $('.p2').offsetHeight + (l ? l.offsetHeight + 20 : 0)) + 40 + 'px'); };
addEventListener('resize', setPH); if (document.fonts && document.fonts.ready) document.fonts.ready.then(setPH);
function updatePanels(p) {
  let key = '';
  panels.forEach(el => { const on = p >= +el.dataset.from && p < +el.dataset.to; el.classList.toggle('on', on); if (on) key += '1'; else key += '0'; });
  if (key !== lastPanelKey) lastPanelKey = key;
  meterFill.style.transform = `scaleY(${p.toFixed(3)})`;
  meterTxt.textContent = String(Math.round(p * 100)).padStart(2, '0');
  hint.style.opacity = p < .02 ? '1' : '0';
  if (root.classList.contains('no-gl')) legendEl.classList.toggle('on', p >= .4 && p < .86);
}

/* callouts: what each layer is */
const PARTS = [
  ['Front shell', 'D-pad and 2 buttons'],
  ['AMOLED touch', '2.06 in, 410 x 502'],
  ['ESP32-P4 + C5', 'compute and wireless'],
  ['GPIO header', '20 pins, 14 GPIOs'],
  ['IR transceiver', 'blast and capture'],
  ['NFC + RFID', '13.56 MHz and 125 kHz'],
  ['LiPo battery', 'USB-C charging'],
  ['Back shell', 'magnetic pogo connector'],
];
const calloutsEl = $('#callouts'), legendEl = $('#legend');
const coEls = PARTS.map((p, i) => {
  const d = document.createElement('div');
  d.className = 'co num';
  d.innerHTML = `<span class="pt"></span><span class="ln"></span><span class="tx"><b>${p[0]}</b>${p[1]}</span>`;
  calloutsEl.appendChild(d);
  const li = document.createElement('li');
  li.innerHTML = `<b>${i + 1}</b><span>${p[0]} · ${p[1]}</span>`;
  legendEl.appendChild(li);
  return d;
});
const isPortrait = () => innerWidth / innerHeight <= 1;
function setNumbers() { coEls.forEach((d, i) => { d.querySelector('.pt').textContent = isPortrait() ? String(i + 1) : ''; }); }
setNumbers();

/* ---------- launcher state, driven by the D-pad ---------- */
const launch = { sel: 0, open: false, user: -1e9 };
function padKey(k) {
  launch.user = performance.now();
  if (k === 'open') { launch.open = true; return; }
  if (k === 'back') { launch.open = false; return; }
  if (launch.open) launch.open = false;
  const r = Math.floor(launch.sel / 3), c = launch.sel % 3;
  if (k === 'left') launch.sel = r * 3 + (c + 2) % 3;
  if (k === 'right') launch.sel = r * 3 + (c + 1) % 3;
  if (k === 'up') launch.sel = ((r + 2) % 3) * 3 + c;
  if (k === 'down') launch.sel = ((r + 1) % 3) * 3 + c;
}
$$('#pad button').forEach(b => b.addEventListener('click', () => padKey(b.dataset.k)));
addEventListener('keydown', e => {
  if (!$('.p1').classList.contains('on')) return;
  const m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'open', Escape: 'back', Backspace: 'back' }[e.key];
  if (m) { e.preventDefault(); padKey(m); }
});

/* ---------- 3D ---------- */
function noGL() { document.documentElement.classList.add('no-gl'); window.dispatchEvent(new Event('kd-ready')); }
let SOFT_GL = false;
function hasWebGL() {
  try {
    const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl');
    if (!g) return false;
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    SOFT_GL = /swiftshader|llvmpipe|software|basic render/i.test(name);
    if (/[?&]gl=force/.test(location.search)) SOFT_GL = false;
    const lose = g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return true;
  } catch (e) { return false; }
}

let loaded3D = false;
function load3D() {
  if (loaded3D) return; loaded3D = true;
  if (!hasWebGL() || SOFT_GL) { noGL(); updatePanels(target); addEventListener('scroll', () => updatePanels(target), { passive: true }); return; }
  import('three').then(m => init(m)).catch(() => { noGL(); updatePanels(target); addEventListener('scroll', () => updatePanels(target), { passive: true }); });
}
updatePanels(target);

async function init(THREE) {
  let needRender = true;
  const yieldNow = () => new Promise(r => setTimeout(r, 0));
  const canvas = $('#gl');
  const PHONE = Math.min(screen.width, screen.height) < 600 || (!FINE && innerWidth < 900);
  const LOW = SOFT_GL || PHONE;
  const DPR_CAP = SOFT_GL ? 1 : PHONE ? 1.5 : 1.75;
  const DPR_MIN = SOFT_GL ? .6 : 1;
  let dpr = Math.min(devicePixelRatio || 1, DPR_CAP);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !SOFT_GL, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { noGL(); return; }
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .95;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 22);

  // studio environment (RoomEnvironment gives soft HDR-like reflections, no files)
  const pmrem = new THREE.PMREMGenerator(renderer);
  // small pre-baked studio environment (soft boxes on a dark room), cheap to filter
  const envC = document.createElement('canvas'); envC.width = 128; envC.height = 64;
  { const g = envC.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#3a3a3c'); gr.addColorStop(.5, '#141416'); gr.addColorStop(1, '#0a0a0b'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#ffffff'; g.fillRect(52, 4, 24, 10); g.fillStyle = '#e8e4dc'; g.fillRect(8, 18, 14, 22); g.fillStyle = '#dfe8ff'; g.fillRect(100, 20, 12, 18); g.fillStyle = '#6b5a4a'; g.fillRect(0, 50, 128, 4); }
  const envTex = new THREE.CanvasTexture(envC); envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.colorSpace = THREE.SRGBColorSpace;
  scene.environment = pmrem.fromEquirectangular(envTex).texture;
  envTex.dispose(); pmrem.dispose();
  await yieldNow();

  const key = new THREE.DirectionalLight(0xfff6ec, 1.6); key.position.set(5, 8, 10); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xf4f1ea, 0x202022, .35));
  if (!LOW) { const fill = new THREE.DirectionalLight(0xd6e4ff, .5); fill.position.set(-6, -2, 8); scene.add(fill); }
  const rim = new THREE.DirectionalLight(0xffd2b0, 1.6); rim.position.set(-8, 3, -6); scene.add(rim);
  if (!LOW) { const rim2 = new THREE.DirectionalLight(0x9fc8ff, 1.2); rim2.position.set(9, 4, -5); scene.add(rim2); }
  const screenLight = new THREE.PointLight(0xbfe8ff, 0, 7, 2); scene.add(screenLight);

  /* --- helpers --- */
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const rrPath = (w, h, r, cx = 0, cy = 0) => { const p = new THREE.Path(), x = cx - w / 2, y = cy - h / 2; p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); return p; };
  const extrude = (shape, depth, bevel) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: PHONE ? 8 : 12 }); g.translate(0, 0, -depth / 2); return g; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  const W = 4.3, H = 7.3;
  const SCR_W = 3.3, SCR_H = SCR_W * 502 / 410, SCR_Y = H / 2 - .5 - SCR_H / 2;

  const mShell = LOW ? new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: .62, metalness: 0 }) : new THREE.MeshPhysicalMaterial({ color: 0xe9e4d8, roughness: .6, metalness: 0, clearcoat: .25, clearcoatRoughness: .5 });
  const mFront = LOW ? new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: .58, metalness: 0 }) : new THREE.MeshPhysicalMaterial({ color: 0xeeeae0, roughness: .56, metalness: 0, clearcoat: .3, clearcoatRoughness: .45 });
  const mBlack = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: .45, metalness: .05 });
  const mGlassBlack = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .05 });
  const mBlue = new THREE.MeshStandardMaterial({ color: 0x1f8ed8, roughness: .35, metalness: 0 });
  const mRed = new THREE.MeshStandardMaterial({ color: 0xd8352a, roughness: .35, metalness: 0 });
  const mGold = new THREE.MeshStandardMaterial({ color: 0xd9b35a, roughness: .3, metalness: 1 });
  const mCopper = new THREE.MeshStandardMaterial({ color: 0xe08a4a, roughness: .32, metalness: 1, side: THREE.DoubleSide });
  const mKapton = new THREE.MeshStandardMaterial({ color: 0x8a4c12, roughness: .5, metalness: 0, transparent: true, opacity: .85, side: THREE.DoubleSide });
  const mFoil = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: .38, metalness: .75 });
  const mChip = new THREE.MeshStandardMaterial({ color: 0x151615, roughness: .55, metalness: .2 });
  const mShield = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .28, metalness: 1 });
  const mAcc = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: .4, metalness: 0, emissive: 0x5a2200, emissiveIntensity: .5 });

  const device = new THREE.Group(); scene.add(device);
  const layers = {};
  const mk = name => { const g = new THREE.Group(); g.name = name; device.add(g); layers[name] = g; return g; };

  /* back shell */
  const back = mk('back');
  back.add(new THREE.Mesh(extrude(rr(W - .4, H - .4, .75), 1.0, .2), mShell));
  const pogoGeo = new THREE.CylinderGeometry(.09, .09, .05, 16);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(pogoGeo, mGold); p.rotation.x = Math.PI / 2; p.position.set(-.45 + i * .3, -2.6, -.72); back.add(p); }

  /* battery */
  const batt = mk('batt');
  batt.add(new THREE.Mesh(extrude(rr(3.3, 3.3, .25), .26, .05), mFoil));
  const tab = new THREE.Mesh(new THREE.BoxGeometry(.9, .35, .05), mGold); tab.position.set(0, 1.75, 0); batt.add(tab);
  batt.position.y = -1.2;

  /* NFC + RFID antenna on kapton */
  const coil = mk('coil');
  const sub = new THREE.Mesh(new THREE.ShapeGeometry(rr(3.7, 3.4, .35), 8), mKapton); coil.add(sub);
  for (let i = 0; i < 6; i++) {
    const w = 3.4 - i * .26, h = 3.1 - i * .26;
    const s = rr(w, h, .3); s.holes.push(rrPath(w - .1, h - .1, .26));
    const ringM = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), mCopper); ringM.position.z = .01; coil.add(ringM);
  }
  coil.position.y = -1.0;

  /* board */
  const board = mk('board');
  const pcbTex = canvasTex(512, 896, (g, w, h) => {
    g.fillStyle = '#0d1f17'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,220,120,.22)'; g.lineWidth = 3; g.lineCap = 'round';
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (rnd() > .5) x += (rnd() - .5) * 260; else y += (rnd() - .5) * 260; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(217,179,90,.85)';
    for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, 3 + rnd() * 3, 0, 7); g.fill(); }
  });
  const pcbMat = new THREE.MeshStandardMaterial({ map: pcbTex, roughness: .6, metalness: .15 });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(W - .5, H - .5, .08), [mChip, mChip, mChip, mChip, pcbMat, mChip]); board.add(pcb);
  const chipTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#161716'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9a9c98'; g.font = '600 34px monospace'; g.textAlign = 'center';
    g.fillText('ESP32-P4', w / 2, h / 2 - 4); g.font = '22px monospace'; g.fillStyle = '#6c6e6a'; g.fillText('dual core', w / 2, h / 2 + 32);
    g.beginPath(); g.arc(30, 30, 9, 0, 7); g.fill();
  });
  const p4 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, .14), [mChip, mChip, mChip, mChip, new THREE.MeshStandardMaterial({ map: chipTex, roughness: .5 }), mChip]);
  p4.position.set(-.55, .7, .1); board.add(p4);
  const c5 = new THREE.Mesh(new THREE.BoxGeometry(1.0, .75, .12), mShield); c5.position.set(.95, 1.3, .1); board.add(c5);
  const smallGeo = new THREE.BoxGeometry(1, 1, 1);
  [[.9, .15, .5, .5], [-.6, -.65, .6, .35], [.85, -.6, .45, .45], [-1.3, 2.25, .4, .3], [.2, 2.3, .55, .3], [-.2, -1.6, .7, .4], [1.1, -1.9, .4, .4], [-1.2, -2.4, .5, .3]].forEach(([x, y, w, h]) => { const c = new THREE.Mesh(smallGeo, mChip); c.scale.set(w, h, .08); c.position.set(x, y, .08); board.add(c); });
  // GPIO header on the top edge
  const header = new THREE.Mesh(new THREE.BoxGeometry(3.1, .4, .55), mBlack); header.position.set(.2, H / 2 - .16, .05); board.add(header);
  const pinGeo = new THREE.BoxGeometry(.09, .03, .09);
  const pins = new THREE.InstancedMesh(pinGeo, mGold, 20); const mtx = new THREE.Matrix4();
  for (let i = 0; i < 20; i++) { mtx.makeTranslation(.2 - 1.35 + (i % 10) * .3, H / 2 + .05, .05 + (i < 10 ? -.12 : .12)); pins.setMatrixAt(i, mtx); }
  board.add(pins);
  // IR transceiver
  const ir = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .32, 16), new THREE.MeshStandardMaterial({ color: 0x2a0a10, roughness: .15, metalness: .1, emissive: 0x3a0610, emissiveIntensity: .8 }));
  ir.position.set(-1.68, H / 2 - .1, .05); board.add(ir);
  // USB-C on the bottom edge
  const usb = new THREE.Mesh(extrude(rr(.85, .3, .14), .2, 0), mShield); usb.rotation.x = Math.PI / 2; usb.position.set(0, -H / 2 + .08, .05); board.add(usb);

  /* screen */
  const scr = mk('screen');
  const SC = document.createElement('canvas'); SC.width = 410; SC.height = 502;
  const sg = SC.getContext('2d');
  const scrTex = new THREE.CanvasTexture(SC); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = 4;
  const scrMat = new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false });
  const panelBack = new THREE.Mesh(extrude(rr(SCR_W + .62, SCR_H + .7, .5), .06, 0), mGlassBlack); panelBack.position.y = -.08; panelBack.position.z = -.04; scr.add(panelBack);
  const scrMesh = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W, SCR_H), scrMat); scrMesh.position.z = .002; scr.add(scrMesh);
  const flex = new THREE.Mesh(new THREE.BoxGeometry(1.1, .7, .02), mKapton); flex.position.set(0, -SCR_H / 2 - .3, -.05); scr.add(flex);
  // soft bloom around the lit panel (additive halo, centre left clear)
  const glowTex = canvasTex(256, 300, (g, w, h) => {
    const iw = 150, ih = iw * SCR_H / SCR_W, x = (w - iw) / 2, y = (h - ih) / 2;
    g.shadowColor = 'rgba(255,236,220,1)'; g.shadowBlur = 46; g.strokeStyle = 'rgba(255,236,220,.9)'; g.lineWidth = 8;
    g.beginPath(); if (g.roundRect) g.roundRect(x, y, iw, ih, 14); else g.rect(x, y, iw, ih); g.stroke();
    g.shadowBlur = 0; g.globalCompositeOperation = 'destination-out'; g.fillRect(x + 2, y + 2, iw - 4, ih - 4);
  });
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W * 256 / 150, SCR_W * 256 / 150 * 300 / 256), glowMat);
  glow.position.z = .2; glow.renderOrder = 5; scr.add(glow);
  scr.position.y = SCR_Y;

  /* front shell */
  const front = mk('front');
  const fs = rr(W - .2, H - .2, .82); fs.holes.push(rrPath(SCR_W + .62, SCR_H + .7, .5, 0, SCR_Y - .08));
  front.add(new THREE.Mesh(extrude(fs, .12, .08), mFront));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W + .05, SCR_H + .05), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .04, metalness: 0, transparent: true, opacity: .06, clearcoat: 1 }));
  glass.position.set(0, SCR_Y, .02); front.add(glass);
  const cross = new THREE.Shape(); const a = .2, b = .62;
  cross.moveTo(-a, -b); cross.lineTo(a, -b); cross.lineTo(a, -a); cross.lineTo(b, -a); cross.lineTo(b, a); cross.lineTo(a, a); cross.lineTo(a, b); cross.lineTo(-a, b); cross.lineTo(-a, a); cross.lineTo(-b, a); cross.lineTo(-b, -a); cross.lineTo(-a, -a); cross.lineTo(-a, -b);
  const dpad = new THREE.Mesh(extrude(cross, .1, .04), mBlack); dpad.position.set(-.95, -2.3, .17); front.add(dpad);
  const btnGeo = new THREE.CylinderGeometry(.27, .27, .14, 28);
  [[.85, -1.95, mBlue], [1.35, -2.65, mRed]].forEach(([x, y, mm]) => { const bt = new THREE.Mesh(btnGeo, mm); bt.rotation.x = Math.PI / 2; bt.position.set(x, y, .17); front.add(bt); });
  const led = new THREE.Mesh(new THREE.CircleGeometry(.07, 16), mAcc); led.position.set(1.6, H / 2 - .32, .15); front.add(led);
  const corner = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .5), mAcc); corner.position.set(W / 2 - .55, H / 2 - .08, -.1); back.add(corner);

  const shTex = canvasTex(256, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.45, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.2), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: .5 }));
  shadow.rotation.x = -Math.PI / 2 + .35; scene.add(shadow);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2 + .35; pool.renderOrder = -1; scene.add(pool);
  shadow.position.set(0, -H / 2 - .9, -.4); pool.position.set(0, -H / 2 - .95, -.5);

  /* assembled vs exploded z */
  const Z = {
    back: [-.15, -3.0], batt: [-.15, -1.75], coil: [.15, -.6], board: [.25, .65], screen: [.66, 2.0], front: [.73, 3.3],
  };
  const BY = {}; for (const k in layers) BY[k] = layers[k].position.y;
  const anchors = [
    [front, new THREE.Vector3(-1.5, -2.3, .2)],
    [scr, new THREE.Vector3(SCR_W / 2 - .2, SCR_H / 2 - .4, .01)],
    [board, new THREE.Vector3(-.55, .7, .17)],
    [board, new THREE.Vector3(-1.0, H / 2 + .02, .05)],
    [board, new THREE.Vector3(-1.68, H / 2 + .06, .1)],
    [coil, new THREE.Vector3(-1.62, -1.6, .02)],
    [batt, new THREE.Vector3(-1.3, -1.2, .16)],
    [back, new THREE.Vector3(-W / 2 + .02, 1.2, .2)],
  ];

  await yieldNow();
  /* --- screen drawing (KodeOS style launcher) --- */
  const ACC = '#ff7a1a';
  const APPS = ['IR', 'NFC', 'RFID', 'GPIO', 'IMU', 'MIC', 'APPS', 'SD', 'SET'];
  const rrect = (x, y, w, h, r) => { sg.beginPath(); sg.moveTo(x + r, y); sg.arcTo(x + w, y, x + w, y + h, r); sg.arcTo(x + w, y + h, x, y + h, r); sg.arcTo(x, y + h, x, y, r); sg.arcTo(x, y, x + w, y, r); sg.closePath(); };
  const INFO = {
    IR: ['Infrared', 'Blast and capture.', 'Learn any remote.'],
    NFC: ['13.56 MHz', 'Read, write', 'and emulate tags.'],
    RFID: ['125 kHz', 'Read and emulate', 'cards.'],
    GPIO: ['20-pin header', '14 programmable', 'GPIOs.'],
    IMU: ['9-axis', 'LSM6DSV plus', 'LIS2MDL compass.'],
    MIC: ['Speaker + mic', 'ES8311 codec,', 'class-D amp.'],
    APPS: ['Community hub', 'Snake, Invaders,', 'Doom and more.'],
    SD: ['microSD', 'Storage for data', 'and big apps.'],
    SET: ['KodeOS', 'Open source,', 'with an SDK.'],
  };
  function drawApp(i, t) {
    const k = APPS[i], inf = INFO[k];
    sg.globalAlpha = 1; sg.fillStyle = '#000'; sg.fillRect(0, 0, 410, 502);
    sg.textAlign = 'left'; sg.fillStyle = '#8b9089'; sg.font = '16px "JetBrains Mono", monospace'; sg.fillText('KodeOS / ' + k, 24, 40);
    const cx = 205, cy = 190;
    for (let r = 0; r < 3; r++) { const ph = ((t * .6 + r / 3) % 1); sg.globalAlpha = 1 - ph; sg.strokeStyle = ACC; sg.lineWidth = 3; sg.beginPath(); sg.arc(cx, cy, 30 + ph * 90, 0, 7); sg.stroke(); }
    sg.globalAlpha = 1; sg.fillStyle = ACC; sg.textAlign = 'center'; sg.font = '700 46px "JetBrains Mono", monospace'; sg.fillText(k, cx, cy + 16);
    sg.fillStyle = '#edefe8'; sg.font = '600 28px "JetBrains Mono", monospace'; sg.fillText(inf[0], cx, 350);
    sg.fillStyle = '#a9ada4'; sg.font = '20px "JetBrains Mono", monospace'; sg.fillText(inf[1], cx, 392); sg.fillText(inf[2], cx, 420);
    sg.fillStyle = '#5d6458'; sg.font = '15px "JetBrains Mono", monospace'; sg.fillText('back to launcher', cx, 484);
  }
  function drawScreen(power, t) {
    sg.globalAlpha = 1; sg.fillStyle = '#000'; sg.fillRect(0, 0, 410, 502);
    const d = new Date(); const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
    // always-on clock
    const aod = 1 - smooth(.1, .6, power);
    if (aod > 0.01) {
      sg.globalAlpha = aod; sg.fillStyle = '#8a8d93'; sg.textAlign = 'center';
      sg.font = '600 92px "JetBrains Mono", monospace'; sg.fillText(`${hh}:${mm}`, 205, 260);
      sg.font = '22px "JetBrains Mono", monospace'; sg.fillStyle = '#55585e'; sg.fillText('kode.dot', 205, 302);
    }
    const on = smooth(.25, 1, power);
    if (on > 0.01) {
      sg.globalAlpha = on;
      sg.fillStyle = '#d8dcd2'; sg.textAlign = 'left'; sg.font = '500 20px "JetBrains Mono", monospace'; sg.fillText(`${hh}:${mm}`, 24, 38);
      // wifi
      sg.strokeStyle = '#d8dcd2'; sg.lineWidth = 3;
      for (let i = 0; i < 3; i++) { sg.beginPath(); sg.arc(318, 40, 6 + i * 6, -Math.PI * .75, -Math.PI * .25); sg.stroke(); }
      // battery
      rrect(342, 24, 44, 20, 5); sg.stroke(); sg.fillStyle = ACC; sg.fillRect(346, 28, 30, 12); sg.fillStyle = '#d8dcd2'; sg.fillRect(388, 30, 4, 8);
      sg.fillStyle = '#8b9089'; sg.font = '16px "JetBrains Mono", monospace'; sg.fillText('KodeOS', 24, 82);
      const userOn = performance.now() - launch.user < 7000;
      const sel = userOn ? launch.sel : Math.floor(t / 1.1) % 9;
      if (!userOn) launch.sel = sel;
      if (userOn && launch.open) { drawApp(sel, t); sg.globalAlpha = 1; scrTex.needsUpdate = true; return; }
      const cw = 106, gap = 18, x0 = (410 - (cw * 3 + gap * 2)) / 2, y0 = 104;
      for (let i = 0; i < 9; i++) {
        const cx = x0 + (i % 3) * (cw + gap), cy = y0 + Math.floor(i / 3) * (cw + gap);
        const s = i === sel;
        rrect(cx, cy, cw, cw, 24); sg.fillStyle = s ? '#2a170c' : '#121315'; sg.fill();
        sg.lineWidth = s ? 4 : 2; sg.strokeStyle = s ? ACC : '#26282b'; sg.stroke();
        sg.fillStyle = s ? ACC : '#cfd3c9'; sg.textAlign = 'center'; sg.font = `600 ${APPS[i].length > 3 ? 22 : 26}px "JetBrains Mono", monospace`;
        sg.fillText(APPS[i], cx + cw / 2, cy + cw / 2 + 9);
      }
      sg.fillStyle = '#8b9089'; sg.font = '15px "JetBrains Mono", monospace'; sg.textAlign = 'center';
      sg.fillText(APPS[sel] + '  ·  open', 205, 484);
    }
    sg.globalAlpha = 1;
    scrTex.needsUpdate = true;
  }

  /* --- layout: fit the device into a free rectangle of the stage --- */
  let vw = 1, vh = 1, portrait = false, landShort = false, navH = 64;
  const T = Math.tan(THREE.MathUtils.degToRad(15));
  const fits = { hero: null, ex: null, end: null };
  let leftMaxY = 1e4;
  const fitRect = (x0, x1, y0, y1, eh, ew) => {
    const rw = Math.max(40, x1 - x0), rh = Math.max(40, y1 - y0);
    const d = Math.max(eh / (2 * T * (rh / vh)), ew / (2 * T * (vw / vh) * (rw / vw)));
    return { d, ox: vw / 2 - (x0 + x1) / 2, oy: vh / 2 - (y0 + y1) / 2 };
  };
  const topOf = sel => { const el = $(sel); return el ? el.offsetTop : vh; };
  const resize = () => {
    vw = stage.clientWidth; vh = stage.clientHeight;
    portrait = vw / vh <= 1; landShort = !portrait && vh < 500;
    navH = nav.offsetHeight || 64;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    const A = [9.6, 6.4], E = portrait ? [13, 11] : [13.6, 12.4];
    if (portrait) {
      fits.hero = fitRect(0, vw, navH + 18, topOf('.p0') - 14, A[0], A[1]);
      fits.ex = fitRect(0, vw, navH + 6, topOf('#legend') - 6, E[0], E[1]);
      fits.end = fitRect(0, vw, navH + 18, topOf('.p3') - 14, A[0], A[1]);
    } else {
      const hx0 = landShort ? vw * .55 : vw * .52;
      fits.hero = fitRect(hx0, vw - (landShort ? 40 : 90), navH + 4, vh - (landShort ? 8 : 30), A[0], A[1]);
      const cw = landShort ? 200 : 290;
      fits.ex = fitRect(cw + 30, vw - cw - 60, navH + (landShort ? 2 : 10), Math.min(vh - 10, topOf('.p2') + (landShort ? 30 : 70)), E[0], E[1]);
      fits.end = fitRect(vw * .5, vw - 90, navH + 4, vh - (landShort ? 40 : 140), A[0], A[1]);
    }
    leftMaxY = portrait ? vh : topOf('.p2') - 14;
    camera.updateProjectionMatrix();
    setNumbers(); measured = false;
  };
  addEventListener('resize', () => { resize(); readScroll(); needRender = true; renderOnce(); });

  /* --- pose from progress --- */
  let cur = REDUCED ? 0 : target;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let introT = REDUCED ? 1 : 0, introOn = false;
  window.addEventListener('kd-hero', () => { introOn = true; start(); });
  if (document.body.classList.contains('hero-go')) introOn = true;
  const drag = { on: false, x: 0, y: 0, yaw: 0, v: 0, pid: -1, horiz: null };
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button')) return;
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.pid = e.pointerId; drag.horiz = e.pointerType === 'mouse' ? true : null; drag.v = 0;
  });
  addEventListener('pointermove', e => {
    if (!drag.on || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.horiz === null) { if (Math.abs(dx) + Math.abs(dy) < 8) return; drag.horiz = Math.abs(dx) > Math.abs(dy); if (!drag.horiz) { drag.on = false; return; } }
    drag.x = e.clientX; drag.y = e.clientY;
    const d = dx / Math.max(320, vw) * 4; drag.yaw = clamp(drag.yaw + d, -2.4, 2.4); drag.v = d; start();
  }, { passive: true });
  const endDrag = () => { drag.on = false; };
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
  if (FINE && !REDUCED) addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; }, { passive: true });
  const v3 = new THREE.Vector3();
  let calloutsOn = false, measured = false;
  const txW = [];

  function applyFit(h, e, n, exT, endT) {
    const k1 = exT, k2 = endT;
    const d = lerp(lerp(h.d, e.d, k1), n.d, k2), ox = lerp(lerp(h.ox, e.ox, k1), n.ox, k2), oy = lerp(lerp(h.oy, e.oy, k1), n.oy, k2);
    camera.position.z = d;
    camera.setViewOffset(vw, vh, ox, oy, vw, vh);
  }

  function pose(p) {
    const tilt = smooth(.04, .3, p), endT = smooth(.84, 1, p);
    const ex = smooth(.36, .62, p) * (1 - smooth(.84, .97, p));
    const exT = smooth(.34, .6, p) * (1 - endT);
    const power = Math.max(smooth(.12, .3, p), smooth(.84, .9, p));
    let ry = lerp(-.42, -.08, tilt), rx = lerp(.16, .06, tilt), rz = lerp(.06, 0, tilt);
    ry = lerp(ry, .74, exT); rx = lerp(rx, -.4, exT);
    ry = lerp(ry, -.3, endT); rx = lerp(rx, .1, endT); rz = lerp(rz, .04, endT);
    const ie = 1 - Math.pow(1 - introT, 3);
    device.rotation.set(rx + ptr.y * .1 + (1 - ie) * .35, ry + ptr.x * .2 + drag.yaw - (1 - ie) * .9, rz);
    device.position.y = -(1 - ie) * 3.2;
    for (const k in Z) { layers[k].position.z = lerp(Z[k][0], Z[k][1], ex); layers[k].position.y = BY[k] - Z[k][1] * .3 * ex; }
    device.scale.setScalar(lerp(.82, 1, ie));
    applyFit(fits.hero, fits.ex, fits.end, exT, endT);
    const zk = smooth(.12, .24, p) * (1 - smooth(.3, .4, p));
    camera.position.z *= 1 - .08 * zk; camera.position.y = SCR_Y * .25 * zk;
    glowMat.opacity = power * (1 - ex) * .28;
    shadow.material.opacity = .6 * (1 - ex) * ie; pool.material.opacity = (1 - ex) * ie;
    shadow.position.y = device.position.y - H / 2 * device.scale.y - .9; pool.position.y = shadow.position.y - .05;
    screenLight.intensity = power * 2.4;
    v3.set(0, SCR_Y, 1.2); device.localToWorld(v3); screenLight.position.copy(v3);
    return { power, ex };
  }

  const RIGHT = [1, 2, 0], LEFT = [3, 4, 7, 5, 6];
  const pts = PARTS.map(() => ({ x: 0, y: 0, ly: 0 }));
  function spread(idx, minY, maxY, gap) {
    idx.sort((a, b) => pts[a].y - pts[b].y);
    let prev = -1e9;
    idx.forEach(i => { pts[i].ly = Math.max(pts[i].y, prev + gap, minY); prev = pts[i].ly; });
    const over = prev - maxY;
    if (over > 0) { let next = 1e9; for (let j = idx.length - 1; j >= 0; j--) { const i = idx[j]; pts[i].ly = Math.min(pts[i].ly, next - gap, maxY); next = pts[i].ly; } }
  }
  function placeCallouts(show) {
    if (show !== calloutsOn) { calloutsOn = show; calloutsEl.classList.toggle('on', show); legendEl.classList.toggle('on', show && portrait); }
    if (!show) return;
    device.updateMatrixWorld(true);
    let minX = 1e9, maxX = -1e9;
    anchors.forEach(([obj, loc], i) => {
      v3.copy(loc); obj.localToWorld(v3); v3.project(camera);
      pts[i].x = (v3.x * .5 + .5) * vw; pts[i].y = (-v3.y * .5 + .5) * vh;
      minX = Math.min(minX, pts[i].x); maxX = Math.max(maxX, pts[i].x);
    });
    if (portrait) { coEls.forEach((el, i) => { el.style.transform = `translate3d(${pts[i].x}px,${pts[i].y}px,0)`; }); return; }
    if (!measured) { coEls.forEach((el, i) => { txW[i] = el.querySelector('.tx').offsetWidth; }); measured = true; }
    const gap = landShort ? 26 : 36, top = navH + 14;
    spread(RIGHT.slice(), top, vh - 20, gap);
    spread(LEFT.slice(), top, leftMaxY, gap);
    const wR = Math.max(...RIGHT.map(i => txW[i])), wL = Math.max(...LEFT.map(i => txW[i]));
    const colR = Math.min(maxX + 40, vw - wR - (landShort ? 50 : 70)), colL = Math.max(minX - 40, wL + 16);
    [[RIGHT, colR, 1], [LEFT, colL, -1]].forEach(([idx, col, dir]) => idx.forEach(i => {
      const el = coEls[i], P = pts[i];
      const dx = dir > 0 ? Math.max(18, col - P.x) : Math.min(-18, col - P.x), dy = P.ly - P.y;
      el.style.transform = `translate3d(${P.x.toFixed(1)}px,${P.y.toFixed(1)}px,0)`;
      const ln = el.children[1], tx = el.children[2];
      ln.style.width = Math.hypot(dx, dy).toFixed(1) + 'px';
      ln.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
      tx.style.transform = dir > 0 ? `translate(${(dx + 6).toFixed(1)}px,${dy.toFixed(1)}px) translateY(-50%)` : `translate(${(dx - 6).toFixed(1)}px,${dy.toFixed(1)}px) translate(-100%,-50%)`;
    }));
  }

  /* --- loop with pause, adaptive quality --- */
  let running = false, visible = true, raf = 0, last = performance.now(), lastDraw = -1, frames = 0, slow = 0, timeAcc = 0;
  let lastPower = -1, lastFade = '', lastKey = '';
  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
    timeAcc += dt;
    cur += (target - cur) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - cur) < .0004) cur = target;
    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 4)); ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 4));
    if (introOn && introT < 1) introT = Math.min(1, introT + dt / 1.5);
    if (!drag.on) { drag.yaw += drag.v; drag.v *= Math.exp(-dt * 6); drag.yaw *= Math.exp(-dt * 1.6); }
    const moving = Math.abs(target - cur) > 1e-5 || Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 1e-4 || (introOn && introT < 1) || drag.on || Math.abs(drag.yaw) > 1e-4 || needRender;
    const { power, ex } = pose(cur);
    const userOn = performance.now() - launch.user < 7000;
    const sel = userOn ? launch.sel : Math.floor(timeAcc / 1.1) % 9;
    const key = `${Math.round(power * 50)}|${sel}|${userOn && launch.open}|${new Date().getMinutes()}`;
    let drew = false;
    if (key !== lastKey || (userOn && launch.open && now - lastDraw > 40)) { drawScreen(power, timeAcc); lastDraw = now; lastKey = key; drew = true; }
    if (moving || drew) {
      renderer.render(scene, camera);
      if (moving) placeCallouts(ex > .8);
      needRender = false;
      frames++; if (dt > 1 / 40) slow++;
    }
    updatePanels(cur);
    { const rb = story.getBoundingClientRect().bottom; const u = clamp((vh - rb) / (vh * .35)); const o = (1 - u).toFixed(3); if (o !== lastFade) { canvas.style.opacity = o; lastFade = o; } }
    // adaptive quality: step pixel ratio down if rendered frames are slow
    if (frames >= 60) { if (slow > 20 && dpr > DPR_MIN) { dpr = Math.max(DPR_MIN, dpr - .25); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); needRender = true; } frames = 0; slow = 0; }
    raf = requestAnimationFrame(frame);
  }
  const start = () => { if (running || REDUCED || !visible || document.hidden || lost) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; };
  function renderOnce() {
    if (lost) return;
    if (REDUCED) {
      // still state: assembled, screen on, front facing
      device.rotation.set(.08, -.22, 0); for (const k in Z) { layers[k].position.z = Z[k][0]; layers[k].position.y = BY[k]; }
      applyFit(fits.hero, fits.ex, fits.end, 0, 0);
      screenLight.intensity = 2.4; v3.set(0, SCR_Y, 1.2); device.localToWorld(v3); screenLight.position.copy(v3);
      drawScreen(1, 0); renderer.render(scene, camera); updatePanels(target);
      return;
    }
    if (!running) { const r = pose(cur); drawScreen(r.power, timeAcc); renderer.render(scene, camera); placeCallouts(r.ex > .8); updatePanels(cur); }
  }
  if (REDUCED) { addEventListener('scroll', () => updatePanels(target), { passive: true }); }

  new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? start() : stop(); }, { rootMargin: '100px' }).observe(story);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());

  let lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; stop(); noGL(); }, false);
  canvas.addEventListener('webglcontextrestored', () => { location.reload(); }, false);

  resize();
  await yieldNow();
  drawScreen(0, 0);
  // compile one shader program per task so no single task blocks for long
  try {
    const meshes = []; scene.traverse(o => { if (o.isMesh) meshes.push([o, o.visible]); });
    const mats = [...new Set(meshes.flatMap(([o]) => Array.isArray(o.material) ? o.material : [o.material]))];
    for (const m of mats) {
      meshes.forEach(([o]) => { o.visible = (Array.isArray(o.material) ? o.material.includes(m) : o.material === m); });
      renderer.compile(scene, camera);
      await yieldNow();
      if (lost) return;
    }
    meshes.forEach(([o, v]) => { o.visible = v; });
  } catch (e) {}
  if (lost) return;
  await yieldNow();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { lastDraw = -1; measured = false; resize(); renderOnce(); });
  renderOnce();
  canvas.classList.add('ready');
  document.documentElement.classList.add('gl-on');
  window.dispatchEvent(new Event('kd-ready'));
  start();
}
