import * as THREE from 'three';
import { ringLayout } from './layout.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Ring proportions (units: inner radius = 1)
const R0 = 1.0, R1 = 1.26, H = 0.385;

// Scroll poses: p, tilt X, turn Y, roll Z, spin about the ring axis, x-ray
const KEYS = [
  [0.00, 1.02, 0.00, -0.46, 0.00, 0],
  [0.10, 1.02, 0.00, -0.46, 0.00, 0],
  [0.30, 0.46, 0.00, 0.08, Math.PI, 0],
  [0.44, 0.46, 0.00, 0.08, Math.PI, 0],
  [0.58, 1.12, -0.30, 0.22, Math.PI * 0.62, 1],
  [0.70, 1.18, 0.28, 0.18, Math.PI * 0.5, 1],
  [0.86, 1.02, 0.00, -0.46, TAU, 0],
  [1.00, 1.02, 0.00, -0.46, TAU, 0],
];

function poseAt(p) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = smooth(a[0], b[0], p);
  return { rx: lerp(a[1], b[1], t), ry: lerp(a[2], b[2], t), rz: lerp(a[3], b[3], t), s: lerp(a[4], b[4], t), xr: lerp(a[5], b[5], t) };
}

// polar helper: point on a cylinder of radius r at angle phi and height y (ring axis = Y)
const polar = (r, phi, y) => new THREE.Vector3(r * Math.sin(phi), y, r * Math.cos(phi));

function lathe(points, segs, phiStart = 0, phiLen = TAU) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segs, phiStart, phiLen);
}

function placeOnRing(mesh, r, phi, y) {
  mesh.position.copy(polar(r, phi, y));
  mesh.rotation.y = phi;
  return mesh;
}

export function start() {
  const canvas = document.getElementById('gl');
  const stage = document.getElementById('stage');
  const sticky = document.getElementById('sticky');
  const fallback = document.getElementById('fallback');
  const labelsEl = document.getElementById('labels');
  const hudStep = document.getElementById('hudStep');
  const hudBar = document.getElementById('hudBar');
  const nav = document.getElementById('nav');
  const steps = [...stage.querySelectorAll('.step')];
  const cardEls = [...stage.querySelectorAll('.step .card')];
  const touch = matchMedia('(pointer: coarse)').matches;
  const compactMQ = matchMedia('(max-width: 719px), (max-height: 519px)');
  const maxDpr = touch ? 1.5 : 1.75;
  let dpr = Math.min(devicePixelRatio || 1, maxDpr);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch || dpr < 1.5, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { document.documentElement.classList.add('no3d'); return; }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // software rendering (no GPU): draw at reduced resolution and frame rate so the page stays responsive
  let software = false;
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    software = /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch (e) {}
  // with no GPU every frame is drawn by the CPU: keep the still image instead, so scrolling never stalls
  if (software && !/[?&]gl=force/.test(location.search)) { renderer.dispose(); document.documentElement.classList.add('no3d'); return; }
  if (software) dpr = 0.5;
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();

  // studio environment: dark room with a few soft light strips (rebuilt after a context restore)
  function makeEnv() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new THREE.Scene();
    const domeGeo = new THREE.SphereGeometry(12, 24, 12);
    const cols = [];
    const pos = domeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const t = clamp(pos.getY(i) / 12 * 0.5 + 0.5, 0, 1); const c = lerp(0.06, 0.5, t * t); cols.push(c, c * 1.03, c * 1.08); }
    domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    room.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const strip = (w, h, x, y, z, r, g, b) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    strip(10, 1.4, 0, 7, 1, 2.6, 2.6, 2.7);
    strip(1.1, 9, -7.5, 0.5, 2.5, 2.4, 2.45, 2.6);
    strip(3.2, 6, 7, 1, -5, 1.25, 1.1, 0.98);
    strip(5, 1.6, 1.5, -1.5, 8, 1.1, 1.12, 1.18);
    strip(0.7, 7, 6, 0, 5, 1.6, 1.62, 1.7);
    if (scene.environment) scene.environment.dispose();
    scene.environment = pmrem.fromScene(room, 0.02).texture;
    room.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    pmrem.dispose();
  }
  makeEnv();
  scene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0, 9);

  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight(0xffd2bd, 0.6);
  rim.position.set(-5, -1, -3);
  const glint = new THREE.DirectionalLight(0xffffff, 1.1);
  scene.add(key, rim, glint);

  // ---------- materials: standard PBR, opaque by default ----------
  // brushed grain: fine streaks that run around the band, like the real finish
  const grain = (() => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 256;
    const g = c.getContext('2d');
    for (let y = 0; y < 256; y++) { const v = 150 + Math.round((Math.random() - 0.5) * 70 + Math.sin(y * 0.7) * 6); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, 8, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); t.anisotropy = 4; return t;
  })();
  const brushed = new THREE.MeshStandardMaterial({ color: 0xdfe2e6, metalness: 1, roughness: 0.42, roughnessMap: grain, bumpMap: grain, bumpScale: 0.12 });
  const polished = new THREE.MeshStandardMaterial({ color: 0xe8eaec, metalness: 1, roughness: 0.07 });
  const inner = new THREE.MeshStandardMaterial({ color: 0xc4c8cd, metalness: 1, roughness: 0.45, roughnessMap: grain });
  const module = new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.3, roughness: 0.25 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25e, metalness: 1, roughness: 0.25 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x55595e, metalness: 0.8, roughness: 0.6 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x6e7379, metalness: 1, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x07090c, metalness: 0.6, roughness: 0.1 });
  const emitter = new THREE.MeshStandardMaterial({ color: 0x111316, emissive: 0x6b7680, emissiveIntensity: 0.55, roughness: 0.3 });
  const lightDot = new THREE.MeshStandardMaterial({ color: 0x220c04, emissive: 0xff7a45, emissiveIntensity: 1.4 });
  // see-through twins, used only while the steel goes translucent
  const ghost = m => { const g = m.clone(); g.transparent = true; g.opacity = 0.3; return g; };
  const ghosts = new Map([brushed, polished, inner, glass, emitter, lightDot, module, gold, grilleMat, recess].map(m => [m, ghost(m)]));

  // x-ray parts: graphite and brushed metal with a faint cool glow, nothing toy coloured
  const battMat = new THREE.MeshStandardMaterial({ color: 0x8d939a, metalness: 0.9, roughness: 0.38, roughnessMap: grain, emissive: 0x6f7b88, emissiveIntensity: 0.28 });
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x2b2e33, metalness: 0.6, roughness: 0.45, emissive: 0x4a525c, emissiveIntensity: 0.22 });
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.5, roughness: 0.3, emissive: 0xc9d3dd, emissiveIntensity: 0.12 });
  const partMat = new THREE.MeshStandardMaterial({ color: 0xc4c9ce, metalness: 1, roughness: 0.28, emissive: 0x8995a2, emissiveIntensity: 0.15 });

  // ---------- geometry ----------
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  const solid = new THREE.Group();
  const xray = new THREE.Group();
  spin.add(solid, xray);
  pivot.add(spin);
  scene.add(pivot);
  const SEG = touch ? 96 : 128;

  // every shell part exists twice: solid and see-through
  function shell(geo, mat, setup) {
    const a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, ghosts.get(mat));
    if (setup) { setup(a); setup(b); }
    solid.add(a); xray.add(b);
  }

  // outer face, gently domed (profile runs upward so faces point out)
  const outerPts = [];
  for (let i = 0; i <= 10; i++) { const y = lerp(-H + 0.05, H - 0.05, i / 10); outerPts.push([R1 - 0.01 * (y / H) ** 2, y]); }
  shell(lathe(outerPts, SEG), brushed);

  // polished edges and side walls
  const edgeTop = [
    [R1 - 0.0225, H - 0.05], [R1 - 0.03, H - 0.022], [R1 - 0.05, H - 0.004], [R1 - 0.075, H],
    [R0 + 0.06, H], [R0 + 0.022, H - 0.006], [R0 + 0.004, H - 0.03], [R0 - 0.004, H - 0.06],
  ];
  const edgeBot = edgeTop.map(([x, y]) => [x, -y]).reverse();
  shell(lathe(edgeTop, SEG), polished);
  shell(lathe(edgeBot, SEG), polished);

  // inner face, comfort fit (profile runs downward so faces point to the axis)
  const innerPts = [];
  for (let i = 0; i <= 10; i++) { const y = lerp(H - 0.06, -H + 0.06, i / 10); innerPts.push([R0 - 0.004 - 0.018 * (1 - (y / H) ** 2), y]); }
  shell(lathe(innerPts, SEG), inner);

  // sensor bump on the inner face (phi = 0): dark module, square lens, three gold charging contacts
  shell(new THREE.BoxGeometry(0.34, 0.27, 0.06), module, m => placeOnRing(m, R0 - 0.028, 0, 0.02));
  shell(new THREE.BoxGeometry(0.12, 0.12, 0.03), glass, m => placeOnRing(m, R0 - 0.06, 0, 0.06));
  const pin = new THREE.BoxGeometry(0.035, 0.06, 0.02);
  [-0.07, 0, 0.07].forEach(dx => shell(pin, gold, m => { placeOnRing(m, R0 - 0.06, dx / R0, -0.065); }));
  shell(new THREE.CircleGeometry(0.018, 14), emitter, d => { d.position.copy(polar(R0 - 0.022, 0.42, 0)); d.lookAt(0, 0, 0); });

  // button on the outer face, turned toward the thumb (phi = +90deg), and the recording light
  const BTN = Math.PI / 2;
  // pill button in a polished recess, then the microphone grille and the recording light, as on the real band
  shell(new THREE.CapsuleGeometry(0.078, 0.15, 4, 16), recess, b => { b.scale.set(1, 1, 0.22); placeOnRing(b, R1 - 0.012, BTN, 0); });
  shell(new THREE.CapsuleGeometry(0.064, 0.13, 4, 16), polished, b => { b.scale.set(1, 1, 0.34); placeOnRing(b, R1 - 0.006, BTN, 0); });
  shell(new THREE.CircleGeometry(0.05, 20), grilleMat, g => { g.scale.set(1.45, 0.95, 1); g.position.copy(polar(R1 - 0.006, BTN + 0.3, 0)); g.lookAt(polar(4, BTN + 0.3, 0)); });
  shell(new THREE.CircleGeometry(0.02, 14), lightDot, r => { r.position.copy(polar(R1 - 0.006, BTN + 0.42, 0)); r.lookAt(polar(4, BTN + 0.42, 0)); });

  // internals, seen when the steel goes translucent
  const internals = new THREE.Group();
  xray.add(internals);
  internals.add(new THREE.Mesh(lathe([[1.07, -0.23], [1.17, -0.23], [1.17, 0.23], [1.07, 0.23], [1.07, -0.23]], 48, 2.0, 2.3), battMat));
  internals.add(new THREE.Mesh(lathe([[1.19, -0.19], [1.2, -0.19], [1.2, 0.19], [1.19, 0.19], [1.19, -0.19]], 72, -1.75, 3.6), pcbMat));
  const sensorMod = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.1), chipMat), 1.07, 0, 0);
  const tempMod = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), chipMat), 1.06, 0.42, 0);
  const accel = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), chipMat), 1.16, Math.PI + 0.62, 0.05);
  const mic = placeOnRing(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), partMat), 1.17, BTN + 0.3, 0);
  mic.rotation.set(Math.PI / 2, BTN + 0.3, 0, 'YXZ');
  const btnMod = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.06), chipMat), 1.18, BTN, 0);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 16), partMat);
  motor.position.copy(polar(1.12, -BTN, 0));
  motor.rotation.set(0, -BTN, Math.PI / 2, 'YXZ');
  internals.add(sensorMod, tempMod, accel, mic, btnMod, motor);

  // compile both looks up front so the first x-ray frame never stutters
  // compile both looks up front (in parallel where the browser allows) so the first x-ray frame never stutters
  function warmUp() {
    solid.visible = xray.visible = true;
    const done = () => { xray.visible = false; dirty = true; };
    if (renderer.compileAsync) renderer.compileAsync(scene, camera).then(done, done); else { renderer.compile(scene, camera); done(); }
  }

  // ---------- callouts ----------
  const CALLS = [
    { step: 1, n: 1, text: 'Optical sensor', at: polar(R0 - 0.075, 0, 0.06) },
    { step: 1, n: 2, text: 'Temperature sensor', at: polar(R0 - 0.02, 0.42, -0.02) },
    { step: 1, n: 3, text: 'Accelerometer', at: polar(R1, Math.PI + 0.62, 0.05) },
    { step: 2, n: 1, text: 'Microphone and light', at: polar(R1 + 0.005, BTN + 0.36, 0) },
    { step: 2, n: 2, text: 'Button', at: polar(R1 + 0.01, BTN, -0.06) },
    { step: 2, n: 3, text: 'Battery, 18.5 mAh', at: polar(1.12, 3.15, 0) },
    { step: 2, n: 4, text: 'Vibration motor', at: polar(1.12, -BTN, 0) },
  ];
  for (const c of CALLS) {
    const g = document.createElement('div');
    g.className = 'call';
    g.innerHTML = '<i class="c-dot"></i><i class="c-line"></i><div class="c-tag"><b></b><span></span></div>';
    g.querySelector('b').textContent = c.n;
    g.querySelector('span').textContent = c.text;
    labelsEl.appendChild(g);
    Object.assign(c, { g, dot: g.children[0], line: g.children[1], tag: g.children[2], on: false, hid: false, w: 0, h: 0, ax: 0, ay: 0, x: 0, y: 0 });
  }

  // ---------- layout ----------
  let W = 1, Hh = 1, layout, cx = 0, cy = 0, compact = false, minX = 8, minY = 80;
  function resize() {
    W = sticky.clientWidth; Hh = sticky.clientHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    layout = ringLayout(W, Hh);
    const visH = (2.75 / layout.size) * Hh;
    camera.position.z = visH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.setViewOffset(W, Hh, -(layout.cx - 0.5) * W, -(layout.cy - 0.5) * Hh, W, Hh);
    camera.updateProjectionMatrix();
    cx = layout.cx * W; cy = layout.cy * Hh;
    compact = compactMQ.matches;
    labelsEl.classList.toggle('compact', compact);
    minY = (nav ? nav.offsetHeight : 64) + 8;
    if (layout.mode === 'portrait') minX = 8;
    else {
      // keep callouts clear of the step copy on the left
      let right = 0;
      for (const s of steps.slice(1, 3)) { const r = s.querySelector('.step-inner').getBoundingClientRect(); right = Math.max(right, r.right); }
      minX = right + 40;
    }
    for (const c of CALLS) c.w = 0;
    dirty = true;
  }

  // place tags beside their anchors, then push apart until nothing overlaps or touches
  const GAP = 6;
  function solve(list) {
    const maxY = Hh - 8;
    for (const c of list) {
      if (!c.w) { c.w = c.tag.offsetWidth || 120; c.h = c.tag.offsetHeight || 24; }
      if (compact) {
        const dx = c.ax - cx, dy = c.ay - cy, d = Math.hypot(dx, dy) || 1;
        c.x = c.ax + (dx / d) * 22 - c.w / 2; c.y = c.ay + (dy / d) * 22 - c.h / 2;
      } else {
        const right = c.ax >= cx;
        c.x = right ? c.ax + 30 : c.ax - 30 - c.w; c.y = c.ay - c.h / 2;
      }
    }
    const bound = c => {
      c.x = clamp(c.x, Math.min(minX, W - c.w - 8), W - c.w - 8);
      c.y = clamp(c.y, minY, maxY - c.h);
    };
    list.forEach(bound);
    for (let it = 0; it < 24; it++) {
      let moved = false;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + GAP;
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + GAP;
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        // vertical push reads best for stacked tags; sideways only when cheaper by far
        if (ox < oy * 0.5) { const s = a.x + a.w / 2 <= b.x + b.w / 2 ? 1 : -1; a.x -= s * ox / 2; b.x += s * ox / 2; }
        else { const s = a.y + a.h / 2 <= b.y + b.h / 2 ? 1 : -1; a.y -= s * oy / 2; b.y += s * oy / 2; }
        bound(a); bound(b);
      }
      if (!moved) break;
    }
    // on portrait screens the copy card scrolls across the ring: hide any callout it would cover
    const cards = layout.mode === 'portrait' ? cardEls.map(e => e.getBoundingClientRect()).filter(r => r.bottom > 0 && r.top < Hh) : [];
    for (const c of list) {
      const x0 = Math.min(c.x, c.ax - 6), x1 = Math.max(c.x + c.w, c.ax + 6), y0 = Math.min(c.y, c.ay - 6), y1 = Math.max(c.y + c.h, c.ay + 6);
      const covered = cards.some(r => x0 < r.right + 4 && r.left - 4 < x1 && y0 < r.bottom + 4 && r.top - 4 < y1);
      if (covered !== c.hid) { c.hid = covered; c.g.classList.toggle('hid', covered); }
      c.tag.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0)`;
      c.dot.style.transform = `translate3d(${(c.ax - 4).toFixed(1)}px,${(c.ay - 4).toFixed(1)}px,0)`;
      const tx = clamp(c.ax, c.x, c.x + c.w), ty = clamp(c.ay, c.y, c.y + c.h);
      const len = Math.hypot(tx - c.ax, ty - c.ay);
      c.line.style.width = len.toFixed(1) + 'px';
      c.line.style.transform = `translate3d(${c.ax.toFixed(1)}px,${c.ay.toFixed(1)}px,0) rotate(${Math.atan2(ty - c.ay, tx - c.ax).toFixed(4)}rad)`;
    }
  }

  // ---------- scroll ----------
  let target = 0, prog = 0, activeStep = 0, dirty = true;
  function readScroll() {
    const r = stage.getBoundingClientRect();
    const span = stage.offsetHeight - Hh;
    target = clamp(-r.top / Math.max(1, span), 0, 1);
    const mid = innerHeight * 0.5;
    let best = 0, bd = Infinity;
    steps.forEach((s, i) => { const b = s.getBoundingClientRect(); const d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < bd) { bd = d; best = i; } });
    if (best !== activeStep) { activeStep = best; hudStep.textContent = String(best).padStart(2, '0'); }
    dirty = true;
  }

  // pointer tilt, desktop only
  let px = 0, py = 0, tx = 0, ty = 0;
  if (!touch) addEventListener('pointermove', e => { px = (e.clientX / innerWidth - 0.5); py = (e.clientY / innerHeight - 0.5); dirty = true; }, { passive: true });

  // ---------- loop ----------
  let running = false, raf = 0, last = 0, clock = 0, idleSpin = -2.0, spinBase = null, shown = false, lastDraw = 0;
  let frames = 0, acc = 0, warm = 0, lost = false, inView = true;
  const v = new THREE.Vector3();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;

    const scrolling = Math.abs(target - prog) > 1e-4;
    const tilting = Math.abs(px - tx) + Math.abs(py - ty) > 1e-4;
    const w = smooth(0.0, 0.12, prog);
    const idle = w < 1;
    // nothing moving: draw nothing. Only the slow hero spin: 30 fps is plenty.
    if (!scrolling && !tilting && !dirty) {
      if (!idle) return;
      if (now - lastDraw < 32) return;
    }
    if (software && now - lastDraw < 66) return;
    const step = Math.min(0.05, lastDraw ? (now - lastDraw) / 1000 : dt);
    lastDraw = now; dirty = false; clock += step;

    prog = scrolling ? prog + (target - prog) * (1 - Math.exp(-step * 7)) : target;
    const P = poseAt(prog);
    const ww = smooth(0.0, 0.12, prog);
    idleSpin += step * 0.2 * (1 - ww);
    if (ww > 0) { if (spinBase === null) spinBase = TAU * Math.round(idleSpin / TAU); } else spinBase = null;
    spin.rotation.y = lerp(idleSpin, (spinBase ?? 0) + P.s, ww);

    tx += (px - tx) * (1 - Math.exp(-step * 4)); ty += (py - ty) * (1 - Math.exp(-step * 4));
    if (!tilting) { tx = px; ty = py; }
    pivot.rotation.set(P.rx + ty * 0.12, P.ry + tx * 0.16, P.rz, 'XYZ');

    // x-ray: swap to the see-through twins only while needed
    const xr = P.xr > 0.02;
    solid.visible = !xr; xray.visible = xr;
    if (xr) { const op = 1 - 0.74 * P.xr; ghosts.forEach(g => { g.opacity = op; }); }

    const ga = clock * 0.35;
    glint.position.set(Math.cos(ga) * 6, 2.5 + Math.sin(ga * 0.7) * 1.5, Math.sin(ga) * 4 + 4);

    renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.classList.add('on'); fallback.classList.add('off'); dispatchEvent(new Event('ring:ready')); }

    // callouts
    pivot.updateMatrixWorld();
    const live = [];
    for (const c of CALLS) {
      const want = c.step === activeStep && (c.step === 1 ? P.xr < 0.2 && Math.abs(prog - 0.37) < 0.12 : P.xr > 0.7);
      if (want !== c.on) { c.on = want; c.g.classList.toggle('on', want); }
      if (!want) continue;
      v.copy(c.at); spin.localToWorld(v); v.project(camera);
      c.ax = (v.x * 0.5 + 0.5) * W; c.ay = (-v.y * 0.5 + 0.5) * Hh;
      live.push(c);
    }
    if (live.length) solve(live);
    hudBar.style.transform = `scaleX(${prog.toFixed(4)})`;

    // adaptive quality: step down if drawn frames run slow
    warm += step;
    if (warm > 2) {
      acc += step; frames++;
      if (frames >= 60) {
        if (acc / frames > 0.024 && dpr > 1 && !software) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); }
        frames = 0; acc = 0;
      }
    }
  }

  function setRunning(on) {
    on = on && !document.hidden && !lost;
    if (on === running) return;
    running = on;
    if (on) { last = 0; lastDraw = 0; warm = 0; frames = 0; acc = 0; readScroll(); dirty = true; raf = requestAnimationFrame(frame); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  new IntersectionObserver(es => { inView = es[0].isIntersecting; setRunning(inView); }, { rootMargin: '80px 0px' }).observe(stage);
  document.addEventListener('visibilitychange', () => setRunning(inView));
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', () => { resize(); readScroll(); }, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); readScroll(); }).observe(sticky);

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); lost = true; setRunning(false);
    canvas.classList.remove('on'); fallback.classList.remove('off');
    for (const c of CALLS) { c.on = false; c.g.classList.remove('on'); }
  });
  canvas.addEventListener('webglcontextrestored', () => {
    makeEnv(); warmUp();
    lost = false; shown = false; dirty = true;
    setRunning(inView);
  });

  resize();
  warmUp();
  readScroll();
  setRunning(true);
}
