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
  const steps = [...stage.querySelectorAll('.step')];
  const touch = matchMedia('(pointer: coarse)').matches;
  const maxDpr = touch ? 1.5 : 1.75;
  let dpr = Math.min(devicePixelRatio || 1, maxDpr);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 1.5 || !touch, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  // studio environment: dark room, a few soft light strips
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(12, 32, 16);
  const cols = [];
  const pos = domeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const t = clamp(pos.getY(i) / 12 * 0.5 + 0.5, 0, 1); const c = lerp(0.012, 0.07, t * t); cols.push(c, c * 1.03, c * 1.08); }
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
  scene.environment = pmrem.fromScene(room, 0.02).texture;
  room.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  pmrem.dispose();
  scene.environmentIntensity = 1;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0, 9);

  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd2bd, 0.6);
  rim.position.set(-5, -1, -3);
  scene.add(rim);
  const glint = new THREE.DirectionalLight(0xffffff, 0);
  scene.add(glint);

  // ---------- materials ----------
  const brushed = new THREE.MeshPhysicalMaterial({ color: 0xc6cacf, metalness: 1, roughness: 0.26, anisotropy: 0.8, anisotropyRotation: Math.PI / 2, transparent: true, side: THREE.DoubleSide });
  const polished = new THREE.MeshPhysicalMaterial({ color: 0xe8eaec, metalness: 1, roughness: 0.05, transparent: true, side: THREE.DoubleSide });
  const inner = new THREE.MeshPhysicalMaterial({ color: 0xa9aeb4, metalness: 1, roughness: 0.34, transparent: true, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x07090c, metalness: 0.2, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, side: THREE.DoubleSide });
  const emitter = new THREE.MeshStandardMaterial({ color: 0x111316, emissive: 0x6b7680, emissiveIntensity: 0.55, roughness: 0.3, transparent: true });
  const lightDot = new THREE.MeshStandardMaterial({ color: 0x220c04, emissive: 0xff7a45, emissiveIntensity: 1.4, transparent: true });
  const shellMats = [brushed, polished, inner, glass, emitter];

  const battMat = new THREE.MeshStandardMaterial({ color: 0x5a6b80, metalness: 0.35, roughness: 0.4, emissive: 0x24384f, emissiveIntensity: 1 });
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x8a7442, metalness: 0.7, roughness: 0.4, emissive: 0x2a1f08, emissiveIntensity: 0.8 });
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.4, roughness: 0.35, emissive: 0xff7a45, emissiveIntensity: 0.3 });
  const partMat = new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.9, roughness: 0.3 });

  // ---------- geometry ----------
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);
  scene.add(pivot);
  const SEG = touch ? 112 : 160;

  // outer face, gently domed
  const outerPts = [];
  for (let i = 0; i <= 12; i++) { const y = lerp(-H + 0.05, H - 0.05, i / 12); outerPts.push([R1 - 0.024 * (y / H) ** 2, y]); }
  spin.add(new THREE.Mesh(lathe(outerPts, SEG), brushed));

  // polished edges and side walls (top and bottom)
  const edge = s => [
    [R1 - 0.0225, s * (H - 0.05)], [R1 - 0.03, s * (H - 0.022)], [R1 - 0.05, s * (H - 0.004)], [R1 - 0.075, s * H],
    [R0 + 0.06, s * H], [R0 + 0.022, s * (H - 0.006)], [R0 + 0.004, s * (H - 0.03)], [R0 - 0.004, s * (H - 0.06)],
  ];
  spin.add(new THREE.Mesh(lathe(edge(1), SEG), polished));
  spin.add(new THREE.Mesh(lathe(edge(-1), SEG), polished));

  // inner face, comfort fit
  const innerPts = [];
  for (let i = 0; i <= 12; i++) { const y = lerp(H - 0.06, -H + 0.06, i / 12); innerPts.push([R0 - 0.004 - 0.018 * (1 - (y / H) ** 2), y]); }
  spin.add(new THREE.Mesh(lathe(innerPts, SEG), inner));

  // sensor window on the inner face (phi = 0)
  const winPts = [];
  for (let i = 0; i <= 6; i++) { const y = lerp(0.17, -0.17, i / 6); winPts.push([R0 - 0.026 - 0.004 * (1 - (y / 0.17) ** 2), y]); }
  spin.add(new THREE.Mesh(lathe(winPts, 28, -0.26, 0.52), glass));
  const dotGeo = new THREE.CircleGeometry(0.026, 20);
  [[-0.1, 0.06], [0.1, 0.06], [0, -0.07]].forEach(([phi, y]) => {
    const d = new THREE.Mesh(dotGeo, emitter);
    d.position.copy(polar(R0 - 0.034, phi, y));
    d.lookAt(0, y, 0);
    spin.add(d);
  });
  const tempDot = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), emitter);
  tempDot.position.copy(polar(R0 - 0.022, 0.42, 0));
  tempDot.lookAt(0, 0, 0);
  spin.add(tempDot);

  // button on the outer face, turned toward the thumb (phi = +90deg)
  const BTN = Math.PI / 2;
  const btn = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 6, 16), polished);
  btn.scale.set(1, 1, 0.45);
  placeOnRing(btn, R1 - 0.004, BTN, 0);
  spin.add(btn);
  const rec = new THREE.Mesh(new THREE.CircleGeometry(0.016, 16), lightDot);
  rec.position.copy(polar(R1 - 0.018, BTN + 0.5, 0.17));
  rec.lookAt(polar(4, BTN + 0.5, 0.17));
  spin.add(rec);

  // internals, seen when the steel goes translucent
  const internals = new THREE.Group();
  spin.add(internals);
  internals.add(new THREE.Mesh(lathe([[1.07, -0.23], [1.17, -0.23], [1.17, 0.23], [1.07, 0.23], [1.07, -0.23]], 64, 2.0, 2.3), battMat));
  internals.add(new THREE.Mesh(lathe([[1.19, -0.19], [1.2, -0.19], [1.2, 0.19], [1.19, 0.19], [1.19, -0.19]], 96, -1.75, 3.6), pcbMat));
  const sensorMod = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.1), chipMat), 1.07, 0, 0);
  const tempMod = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), chipMat), 1.06, 0.42, 0);
  const accel = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), chipMat), 1.16, Math.PI + 0.62, 0.05);
  const mic = placeOnRing(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 20), partMat), 1.17, BTN + 0.5, 0.1);
  mic.rotation.set(Math.PI / 2, BTN + 0.5, 0, 'YXZ');
  const btnMod = placeOnRing(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.06), chipMat), 1.18, BTN, 0);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 24), partMat);
  motor.position.copy(polar(1.12, -BTN, 0));
  motor.rotation.set(0, 0, Math.PI / 2);
  motor.rotation.y = -BTN;
  internals.add(sensorMod, tempMod, accel, mic, btnMod, motor);
  internals.visible = false;

  // ---------- callouts ----------
  const CALLS = [
    { step: 1, text: 'Optical sensor', at: polar(R0 - 0.03, 0, 0) },
    { step: 1, text: 'Temperature sensor', at: polar(R0 - 0.02, 0.42, -0.02) },
    { step: 1, text: 'Accelerometer', at: polar(R1, Math.PI + 0.62, 0.05) },
    { step: 2, text: 'Microphone and light', at: polar(R1, BTN + 0.5, 0.13) },
    { step: 2, text: 'Button', at: polar(R1 + 0.01, BTN, -0.06) },
    { step: 2, text: 'Battery, 18.5 mAh', at: polar(1.12, 3.15, 0) },
    { step: 2, text: 'Vibration motor', at: polar(1.12, -BTN, 0) },
  ];
  for (const c of CALLS) {
    const el = document.createElement('div');
    el.className = 'lab';
    el.innerHTML = '<i></i><em></em><span></span>';
    el.lastChild.textContent = c.text;
    labelsEl.appendChild(el);
    c.el = el; c.w = 0; c.on = false; c.side = 0;
  }

  // ---------- layout ----------
  let W = 1, Hh = 1, layout, ringScreen = { x: 0, y: 0 };
  function resize() {
    W = sticky.clientWidth; Hh = sticky.clientHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    layout = ringLayout(W, Hh);
    // place the camera so the ring covers layout.size pixels, centred at layout.cx, cy
    const visH = (2.75 / layout.size) * Hh; // world units visible vertically
    camera.position.z = visH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.setViewOffset(W, Hh, -(layout.cx - 0.5) * W, -(layout.cy - 0.5) * Hh, W, Hh);
    camera.updateProjectionMatrix();
    ringScreen = { x: layout.cx * W, y: layout.cy * Hh };
    for (const c of CALLS) c.w = 0;
    dirty = true;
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
  if (!touch) addEventListener('pointermove', e => { px = (e.clientX / innerWidth - 0.5); py = (e.clientY / innerHeight - 0.5); }, { passive: true });

  // ---------- loop ----------
  let running = false, raf = 0, last = 0, clock = 0, idleSpin = 0.6, spinBase = null, shown = false;
  let frames = 0, acc = 0, warm = 0;
  const v = new THREE.Vector3();

  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now; clock += dt;

    prog += (target - prog) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - prog) < 1e-5) prog = target;
    const P = poseAt(prog);
    const w = smooth(0.0, 0.12, prog);
    idleSpin += dt * 0.32 * (1 - w);
    if (w > 0) { if (spinBase === null) spinBase = TAU * Math.round(idleSpin / TAU); } else spinBase = null;
    const sTarget = (spinBase ?? 0) + P.s;
    spin.rotation.y = lerp(idleSpin, sTarget, w);

    tx += (px - tx) * (1 - Math.exp(-dt * 4)); ty += (py - ty) * (1 - Math.exp(-dt * 4));
    pivot.rotation.set(P.rx + ty * 0.12, P.ry + tx * 0.16, P.rz, 'XYZ');

    // x-ray
    const op = 1 - 0.74 * P.xr;
    for (const m of shellMats) { m.opacity = op; m.depthWrite = P.xr < 0.02; }
    lightDot.opacity = op;
    internals.visible = P.xr > 0.01;

    // soft travelling glint
    const ga = clock * 0.35;
    glint.position.set(Math.cos(ga) * 6, 2.5 + Math.sin(ga * 0.7) * 1.5, Math.sin(ga) * 4 + 4);
    glint.intensity = 1.1;

    renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.classList.add('on'); fallback.classList.add('off'); }

    // callouts
    pivot.updateMatrixWorld();
    for (const c of CALLS) {
      const want = c.step === activeStep && (c.step === 1 ? P.xr < 0.2 && Math.abs(prog - 0.37) < 0.12 : P.xr > 0.7);
      if (want !== c.on) { c.on = want; c.el.classList.toggle('on', want); }
      if (!want && !c.el.classList.contains('on')) continue;
      v.copy(c.at); spin.localToWorld(v); v.project(camera);
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * Hh;
      const side = sx >= ringScreen.x ? 0 : 1;
      if (side !== c.side) { c.side = side; c.el.classList.toggle('l', side === 1); }
      if (!c.w) c.w = c.el.offsetWidth || 160;
      let x = side ? sx - c.w + 4.5 : sx - 4.5;
      x = clamp(x, layout.mode === 'portrait' ? 8 : W * (layout.mode === 'short' ? 0.56 : 0.46), W - c.w - 8);
      c.el.style.transform = `translate3d(${x.toFixed(1)}px,${(sy - 14).toFixed(1)}px,0)`;
    }
    hudBar.style.transform = `scaleX(${prog.toFixed(4)})`;

    // adaptive quality: step down if frames run slow
    warm += dt;
    if (warm > 2) {
      acc += dt; frames++;
      if (frames >= 90) {
        const avg = acc / frames;
        if (avg > 0.024 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); }
        frames = 0; acc = 0;
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function setRunning(on) {
    on = on && !document.hidden && !lost;
    if (on === running) return;
    running = on;
    if (on) { last = 0; warm = 0; frames = 0; acc = 0; readScroll(); raf = requestAnimationFrame(frame); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  let inView = true, lost = false;
  new IntersectionObserver(es => { inView = es[0].isIntersecting; setRunning(inView); }, { rootMargin: '80px 0px' }).observe(stage);
  document.addEventListener('visibilitychange', () => setRunning(inView));
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', () => { resize(); readScroll(); }, { passive: true });

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); lost = true; setRunning(false);
    canvas.classList.remove('on'); fallback.classList.remove('off');
    for (const c of CALLS) c.el.classList.remove('on');
  });

  resize();
  readScroll();
  setRunning(true);
}
