const doc = document.documentElement;
const body = document.body;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const isPhone = matchMedia('(max-width: 900px)').matches || matchMedia('(pointer:coarse)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- intro (under 3 s, skippable) ---------- */
const intro = document.getElementById('intro');
let introDone = false;
function onEnter() {
  if (introDone) return;
  introDone = true;
  body.classList.remove('is-loading');
  body.classList.add('ready');
  setTimeout(() => intro && intro.remove(), 700);
}
if (window.__nbEnter) onEnter(); else addEventListener('nb:enter', onEnter, { once: true });

/* ---------- smooth scroll (desktop only) ---------- */
let lenis = null;
if (!reduce && fine && window.Lenis) {
  try {
    lenis = new window.Lenis({ duration: 1.1, smoothWheel: true });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  } catch (e) { lenis = null; }
}
function goTo(hash) {
  const el = hash === '#top' ? document.body : document.querySelector(hash);
  if (!el) return;
  const off = hash === '#top' ? 0 : -parseInt(getComputedStyle(doc).getPropertyValue('--hdr') || 64);
  if (lenis) lenis.scrollTo(hash === '#top' ? 0 : el, { offset: off });
  else {
    const y = hash === '#top' ? 0 : el.getBoundingClientRect().top + scrollY + off;
    scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  }
}

/* ---------- menu ---------- */
const menuBtn = document.getElementById('menuBtn');
const sheet = document.getElementById('sheet');
function setMenu(open) {
  body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', open);
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  sheet.setAttribute('aria-hidden', !open);
  if (lenis) open ? lenis.stop() : lenis.start();
  body.style.overflow = open ? 'hidden' : '';
}
menuBtn.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const h = a.getAttribute('href');
    if (h.length < 2) return;
    e.preventDefault();
    if (a.dataset.project) { const s = document.querySelector('select[name=project]'); if (s) s.value = a.dataset.project; }
    setMenu(false);
    goTo(h);
  });
});

/* ---------- header state ---------- */
const hdr = document.getElementById('hdr');
const fab = document.querySelector('.wa-fab');
let lastY = 0;

/* ---------- cursor (desktop only) ---------- */
if (fine) {
  body.classList.add('has-cursor');
  const cur = document.querySelector('.cursor');
  const ring = cur.querySelector('.c-ring'), dot = cur.querySelector('.c-dot');
  let mx = -100, my = -100, rx = -100, ry = -100, run = false;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || (e.clientX === 0 && e.clientY === 0)) return;
    mx = e.clientX; my = e.clientY;
    if (!cur.classList.contains('live')) { rx = mx; ry = my; cur.classList.add('live'); }
    dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
    if (!run) { run = true; requestAnimationFrame(loop); }
  }, { passive: true });
  function loop() {
    rx += (mx - rx) * 0.28; ry += (my - ry) * 0.28;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    if (Math.abs(mx - rx) + Math.abs(my - ry) > 0.2) requestAnimationFrame(loop); else run = false;
  }
  document.addEventListener('pointerover', e => {
    cur.classList.toggle('hov', !!e.target.closest('a,button,select,input,textarea,label'));
  });
  document.addEventListener('mouseleave', () => cur.classList.remove('live'));
}

/* ---------- reveals and counters ---------- */
const fmt = n => n.toLocaleString('en-US');
function countUp(el) {
  const to = +el.dataset.count, suf = el.dataset.suffix || '';
  if (reduce) { el.textContent = fmt(to) + suf; return; }
  const t0 = performance.now(), d = 1400;
  const step = t => {
    const p = clamp((t - t0) / d, 0, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(Math.round(to * e)) + suf;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver(ents => {
  ents.forEach(en => {
    if (!en.isIntersecting) return;
    const t = en.target;
    t.classList.add('in');
    if (t.dataset.count) countUp(t);
    io.unobserve(t);
  });
}, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
document.querySelectorAll('.rv,.bar,[data-count]').forEach(el => io.observe(el));

/* ---------- parallax (translate only, image scale fixed at 1.06) ---------- */
const pxEls = [...document.querySelectorAll('.px')];
const visible = new Set();
const pio = new IntersectionObserver(ents => ents.forEach(en => en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)), { rootMargin: '10% 0px' });
pxEls.forEach(el => pio.observe(el));

/* ---------- horizontal track ---------- */
const track = document.getElementById('inside-02');
const rail = document.getElementById('rail');
let trackOn = false, trackDist = 0;
function setupTrack() {
  const want = !reduce && matchMedia('(min-width: 901px) and (min-height: 560px)').matches;
  track.classList.toggle('is-h', want);
  trackOn = want;
  if (!want) { rail.style.transform = ''; track.style.removeProperty('--th'); return; }
  trackDist = Math.max(0, rail.scrollWidth - innerWidth + 0);
  track.style.setProperty('--th', (innerHeight + trackDist) + 'px');
}

/* ---------- keep the WhatsApp button clear of key content ---------- */
const fabBlock = new Set();
const fio = new IntersectionObserver(ents => { ents.forEach(en => en.isIntersecting ? fabBlock.add(en.target) : fabBlock.delete(en.target)); onScroll(); }, { rootMargin: '0px 0px -0px 0px' });
['.plans', '#enquire', '.ftr', '.form'].forEach(q => { const el = document.querySelector(q); if (el) fio.observe(el); });

/* ---------- location line ---------- */
const line = document.getElementById('line');

/* ---------- scroll loop ---------- */
let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(update);
}
function update() {
  ticking = false;
  const y = scrollY, vh = innerHeight;
  hdr.classList.toggle('solid', y > 40);
  if (!body.classList.contains('menu-open')) hdr.classList.toggle('hide', y > lastY && y > vh * 0.8);
  lastY = y;
  fab.classList.toggle('on', y > vh * 0.6 && fabBlock.size === 0);

  if (!reduce) {
    visible.forEach(el => {
      const r = el.parentElement.getBoundingClientRect();
      const p = (r.top + r.height / 2 - vh / 2) / (vh + r.height);
      el.style.transform = `translate3d(0,${(p * -5).toFixed(2)}%,0)`;
    });
  }
  if (trackOn) {
    const r = track.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, trackDist), 0, 1);
    rail.style.transform = `translate3d(${(-p * trackDist).toFixed(1)}px,0,0)`;
  }
  if (line) {
    const r = line.getBoundingClientRect();
    line.style.setProperty('--lp', clamp((vh * 0.85 - r.top) / (r.height + vh * 0.3), 0, 1).toFixed(3));
  }
  heroProgress = clamp(y / (document.getElementById('hero').offsetHeight * 0.9), 0, 1);
}
let heroProgress = 0;
addEventListener('scroll', onScroll, { passive: true });
let rzT;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { setupTrack(); update(); }, 120); });
addEventListener('load', () => { setupTrack(); update(); });
setupTrack(); update();

/* ---------- form to WhatsApp ---------- */
const form = document.getElementById('form');
const err = document.getElementById('formErr');
form.addEventListener('submit', e => {
  e.preventDefault();
  const d = new FormData(form);
  const name = (d.get('name') || '').trim(), phone = (d.get('phone') || '').trim();
  if (name.length < 2) { err.textContent = 'Please enter your name.'; form.elements.name.focus(); return; }
  if (phone.replace(/\D/g, '').length < 7) { err.textContent = 'Please enter a valid phone number.'; form.elements.phone.focus(); return; }
  err.textContent = '';
  let msg = `Hello Newbury, I would like to enquire about ${d.get('project')} (${d.get('unit')}).\nName: ${name}\nPhone: ${phone}`;
  const m = (d.get('msg') || '').trim();
  if (m) msg += `\n${m}`;
  window.open('https://wa.me/971503578613?text=' + encodeURIComponent(msg), '_blank', 'noopener');
});

/* ---------- WebGL hero ---------- */
const stage = document.getElementById('stage');
const canvas = document.getElementById('gl');
const storey = document.getElementById('storey');
function noGL() { doc.classList.add('no-gl'); }

const LOW = isPhone && ((navigator.deviceMemory || 4) <= 4 || (navigator.hardwareConcurrency || 4) <= 4);
async function initGL() {
  let THREE;
  try {
    const t = document.createElement('canvas');
    if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw 0;
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');
  } catch (e) { noGL(); return; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { noGL(); return; }
  const DPR = Math.min(devicePixelRatio || 1, LOW ? 1.25 : (isPhone ? 1.5 : 1.75));
  renderer.setPixelRatio(DPR);
  window.__nbGL = renderer;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xfff4e8, 0xb7a596, 1.35));
  const sun = new THREE.DirectionalLight(0xffe2c4, 2.2);
  sun.position.set(-6, 9, 7);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xc78a62, 1.0);
  rim.position.set(7, 3, -6);
  scene.add(rim);

  /* window texture for the glazed core */
  const wc = document.createElement('canvas');
  wc.width = 256; wc.height = 64;
  const g = wc.getContext('2d');
  g.fillStyle = '#e9e1d6'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 8; i++) {
    const lit = [0, 1, 0, 0, 1, 0, 0, 0][i];
    const grd = g.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, lit ? '#f4d2a6' : '#8c99a3');
    grd.addColorStop(0.55, lit ? '#e0a874' : '#5d6974');
    grd.addColorStop(1, lit ? '#c98c5c' : '#47515b');
    g.fillStyle = grd; g.fillRect(i * 32 + 2, 4, 28, 58);
  }
  const winTex = new THREE.CanvasTexture(wc);
  winTex.colorSpace = THREE.SRGBColorSpace;
  winTex.wrapS = THREE.RepeatWrapping;
  winTex.anisotropy = 4;

  /* rounded plan with one generous corner, like the Chapter buildings */
  function plan(w, d, rBig, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - rBig, y);
    s.quadraticCurveTo(x + w, y, x + w, y + rBig);
    s.lineTo(x + w, y + d - r);
    s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d);
    s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  const SLAB_H = 0.1, FLOOR_H = 0.62, FLOORS = 8;
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xf1ebe3, roughness: 0.62, metalness: 0.02 });
  const podMat = new THREE.MeshStandardMaterial({ color: 0xe6ddd2, roughness: 0.7 });
  const coreMat = new THREE.MeshStandardMaterial({ map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.18, roughness: 0.3, metalness: 0.2 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0xd9cfc3, roughness: 0.6 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb0714c, roughness: 0.35, metalness: 0.75, emissive: 0x3a1a0c, emissiveIntensity: 0.4 });
  const glowMat = new THREE.LineBasicMaterial({ color: 0xf0b37c, transparent: true, opacity: 0.9 });

  const slabShape = plan(4.4, 2.7, 1.05, 0.14);
  const slabGeo = new THREE.ExtrudeGeometry(slabShape, { depth: SLAB_H, bevelEnabled: false, curveSegments: 10 });
  slabGeo.rotateX(-Math.PI / 2);
  const outlinePts = slabShape.getSpacedPoints(90).map(p => new THREE.Vector3(p.x, 0, -p.y));
  const outlineGeo = new THREE.BufferGeometry().setFromPoints(outlinePts);
  const coreGeo = new THREE.BoxGeometry(3.4, FLOOR_H - SLAB_H, 1.9);
  // repeat windows along each face
  const uv = coreGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3);
  const finGeo = new THREE.BoxGeometry(0.16, FLOOR_H * FLOORS + 0.3, 0.6);

  const building = new THREE.Group();
  scene.add(building);
  const floors = [];
  // podium
  const podGeo = new THREE.ExtrudeGeometry(plan(4.7, 3.0, 1.15, 0.12), { depth: 0.5, bevelEnabled: false, curveSegments: 10 });
  podGeo.rotateX(-Math.PI / 2);
  const podium = new THREE.Mesh(podGeo, podMat);
  building.add(podium);
  const lobbyGeo = new THREE.BoxGeometry(3.6, 0.42, 2.4);
  const lobby = new THREE.Mesh(lobbyGeo, coreMat);
  lobby.position.y = 0.25; lobby.scale.set(1.12, 1, 1.12);
  building.add(lobby);

  const coreI = new THREE.InstancedMesh(coreGeo, coreMat, FLOORS);
  const slabI = new THREE.InstancedMesh(slabGeo, slabMat, FLOORS);
  coreI.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  slabI.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  coreI.frustumCulled = slabI.frustumCulled = false;
  building.add(coreI, slabI);
  const CORE_Y = (FLOOR_H - SLAB_H) / 2 + SLAB_H;
  for (let i = 0; i < FLOORS; i++) {
    const f = new THREE.Group();
    // setbacks on the upper floors
    const s = i >= FLOORS - 2 ? 0.94 - (i - (FLOORS - 2)) * 0.04 : 1;
    f.userData.s = s;
    if (!LOW) {
      const glow = new THREE.LineLoop(outlineGeo, glowMat);
      glow.position.y = -0.005;
      glow.scale.set(s, 1, s);
      f.add(glow);
    }
    f.userData.base = 0.5 + i * FLOOR_H;
    f.position.y = f.userData.base;
    building.add(f);
    floors.push(f);
  }
  const dummy = new THREE.Object3D();
  function syncInstances() {
    for (let i = 0; i < FLOORS; i++) {
      const f = floors[i], k = f.visible ? f.scale.x : 0.0001, s = f.userData.s;
      dummy.position.set(0, f.position.y + CORE_Y * k, 0);
      dummy.scale.set(k, k, k);
      dummy.updateMatrix(); coreI.setMatrixAt(i, dummy.matrix);
      dummy.position.set(0, f.position.y, 0);
      dummy.scale.set(s * k, k, s * k);
      dummy.updateMatrix(); slabI.setMatrixAt(i, dummy.matrix);
    }
    coreI.instanceMatrix.needsUpdate = true;
    slabI.instanceMatrix.needsUpdate = true;
  }
  // roof slab and copper crown arc
  const roof = new THREE.Mesh(slabGeo, slabMat);
  roof.scale.set(0.86, 1.4, 0.86);
  const roofG = new THREE.Group();
  roofG.add(roof);
  const arcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.9, 0.14, 1.15), new THREE.Vector3(-0.4, 0.5, 1.25),
    new THREE.Vector3(1.1, 0.62, 1.05), new THREE.Vector3(1.85, 0.5, 0.2), new THREE.Vector3(1.95, 0.14, -0.9)
  ]);
  const arc = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 48, 0.055, 8, false), copperMat);
  roofG.add(arc);
  roofG.userData.base = 0.5 + FLOORS * FLOOR_H;
  roofG.position.y = roofG.userData.base;
  building.add(roofG);
  floors.push(roofG);
  // vertical fins
  [-1.25, 0.15].forEach(x => {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(x, 0.5 + (FLOOR_H * FLOORS) / 2, 1.0);
    building.add(fin);
  });
  const fins = building.children.filter(c => c.geometry === finGeo);

  // ground shadow
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sg = sc.getContext('2d');
  const rg = sg.createRadialGradient(64, 64, 4, 64, 64, 64);
  rg.addColorStop(0, 'rgba(58,21,32,.32)'); rg.addColorStop(1, 'rgba(58,21,32,0)');
  sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 5.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002;
  scene.add(shadow);
  // ground ring
  const ringGeo = new THREE.RingGeometry(3.3, 3.32, 96);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xb0714c, transparent: true, opacity: 0.35 }));
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);

  const H_TOTAL = 0.5 + FLOOR_H * FLOORS + 0.8;
  const EXPLODE = 0.34;
  building.position.y = 0;

  let W = 1, H = 1;
  function resize() {
    const r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // fit the tallest (exploded) state, no deep zoom
    const maxH = H_TOTAL + EXPLODE * FLOORS * 0.45 + 2.4;
    const vfov = camera.fov * Math.PI / 180;
    const distH = (maxH / 2) / Math.tan(vfov / 2);
    const distW = (7.4 / 2) / (Math.tan(vfov / 2) * camera.aspect);
    camera.userData.dist = Math.max(distH, distW) * 1.04;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  let dirty = true;

  // interaction
  let tx = 0, ty = 0, px = 0, py = 0;
  if (fine) addEventListener('pointermove', e => { tx = (e.clientX / innerWidth - 0.5); ty = (e.clientY / innerHeight - 0.5); }, { passive: true });

  // build-in animation when the visitor enters
  let enterT = null;
  const startBuild = () => { if (enterT === null) enterT = performance.now(); };
  if (introDone) startBuild(); else addEventListener('nb:enter', startBuild, { once: true });

  let running = false, onScreen = true, lost = false, raf = 0, last = performance.now(), spin = 0.0;
  let shownStorey = -1;
  const ease = t => 1 - Math.pow(1 - t, 3);

  function frame(now) {
    raf = 0;
    if (!running || lost) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduce) spin += dt * 0.06;
    px += (tx - px) * 0.05; py += (ty - py) * 0.05;
    const hp = reduce ? 0 : heroProgress;

    // build progress: floors settle one by one
    const bt = enterT === null ? 0 : (reduce ? 1 : clamp((now - enterT) / 1500, 0, 1));
    let built = 0;
    floors.forEach((f, i) => {
      const local = clamp(bt * (floors.length + 3) / 4 - i / 4 * 0.9, 0, 1);
      const e = ease(local);
      if (local > 0.98) built++;
      f.visible = local > 0.001;
      const drop = (1 - e) * 1.6;
      f.position.y = f.userData.base + drop + hp * EXPLODE * (i + 1);
      f.scale.setScalar(0.96 + 0.04 * e);
    });
    fins.forEach(fn => { fn.visible = bt > 0.9; fn.position.y = 0.5 + (FLOOR_H * FLOORS) / 2 + hp * EXPLODE * FLOORS / 2; fn.scale.y = 1 + hp * EXPLODE * FLOORS / (FLOOR_H * FLOORS); });
    const n = Math.max(1, Math.min(FLOORS, built));
    const label = bt >= 1 ? (hp > 0.15 ? 'Every storey, considered' : 'Smart living, built well') : 'Storey ' + String(n).padStart(2, '0');
    if (label !== shownStorey && storey) { shownStorey = label; storey.textContent = label; }
    syncInstances();

    building.rotation.y = -0.55 + spin + hp * 0.9 + px * 0.25;
    ring.rotation.z = spin * 0.5;
    const d = camera.userData.dist || 20;
    const elev = 0.32 + py * 0.06;
    const midY = (H_TOTAL + hp * EXPLODE * FLOORS) / 2;
    camera.position.set(0, midY + Math.sin(elev) * d, Math.cos(elev) * d);
    camera.lookAt(0, midY - 0.75, 0);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!running && onScreen && !document.hidden && !lost) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; onScreen ? start() : stop(); }).observe(stage);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; stop(); noGL(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; doc.classList.remove('no-gl'); resize(); start(); });
  new ResizeObserver(resize).observe(stage);
  resize();
  try { renderer.compile(scene, camera); } catch (e) {}
  start();
}
// start WebGL only after the opening screen so its timer is never blocked
const startGL = () => setTimeout(initGL, 80);
if (window.__nbEnter) startGL(); else addEventListener('nb:enter', startGL, { once: true });

