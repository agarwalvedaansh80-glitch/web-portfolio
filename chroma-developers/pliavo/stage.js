import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { stageRect } from './layout.js';

// PLIAVO in 3D: a folded block that opens octave by octave into 84 keys as the page scrolls,
// then one octave lifts apart into its parts. Keys light when tapped (no sound).
// Renders only when something changes, and only while the section is on screen.

const L = 1.61, D = 1.14, T = 0.13;            // one section, in tenths of a metre: 16.1 x 11.4 cm
const SHELL_H = 0.1, KEY_TOP = 0.118;
const N = 7, FOCUS = 3;
const PIV_TOP = 0.17, PIV_BOT = -0.024;          // hinge lines sit just off the faces so the folded sections never touch
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;

export function start() {
  const root = document.documentElement;
  const canvas = document.getElementById('gl');
  const stage = document.getElementById('stage');
  const sticky = document.getElementById('sticky');
  const labelsEl = document.getElementById('labels');
  const hudK = document.getElementById('hudK'), hudN = document.getElementById('hudN'), hudOf = document.getElementById('hudOf'), hudBar = document.getElementById('hudBar');
  const tapHint = document.getElementById('tapHint'), swipeHint = document.getElementById('swipeHint');
  const partItems = [...document.querySelectorAll('.parts-list li')];
  const coarse = matchMedia('(pointer: coarse)').matches;
  const fail = () => { root.classList.add('no3d'); root.classList.remove('gl-on'); };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { fail(); return; }
  // without a GPU every frame costs the CPU: keep the still photograph instead
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name) && !/[?&]gl=force/.test(location.search)) { renderer.dispose(); fail(); return; }
  } catch (e) {}

  const dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x14110f, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff1dc, 1.9); key.position.set(-3, 7, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xd8c4a8, 0.7); rim.position.set(5, 2, -6); scene.add(rim);

  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 200);

  // ---------- materials and shapes ----------
  const M = {
    shell: new THREE.MeshStandardMaterial({ color: 0xe3dbcc, roughness: 0.58 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2ede3, roughness: 0.36 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1a1716, roughness: 0.3 }),
    strip: new THREE.MeshStandardMaterial({ color: 0xd9d0bf, roughness: 0.5 }),
    btn: new THREE.MeshStandardMaterial({ color: 0xc8bfae, roughness: 0.45 }),
    foot: new THREE.MeshStandardMaterial({ color: 0x2a2623, roughness: 0.92 }),
    hinge: new THREE.MeshStandardMaterial({ color: 0xa89f92, roughness: 0.32, metalness: 0.7 }),
    panel: new THREE.MeshStandardMaterial({ color: 0x24201d, roughness: 0.25 }),
  };
  const G = {
    shell: new RoundedBoxGeometry(L - 0.006, SHELL_H, D, 2, 0.018),
    white: new RoundedBoxGeometry(0.205, 0.05, 0.78, 2, 0.01),
    black: new RoundedBoxGeometry(0.12, 0.06, 0.48, 2, 0.012),
    strip: new THREE.BoxGeometry(L - 0.08, 0.012, 0.3),
    btn: new THREE.CylinderGeometry(0.026, 0.026, 0.014, 18),
    foot: new THREE.CylinderGeometry(0.075, 0.075, 0.022, 24),
    hinge: new THREE.CylinderGeometry(0.022, 0.022, D * 0.86, 16),
    panel: new RoundedBoxGeometry(0.2, 0.01, 0.09, 2, 0.004),
  };
  G.hinge.rotateX(Math.PI / 2);

  const world = new THREE.Group(); scene.add(world);     // turns the folded block upright
  const chain = new THREE.Group(); world.add(chain);     // centred on the visible piano
  const keys = [];                                       // every key, for tapping
  const sections = [];
  const blackAfter = [0, 1, 3, 4, 5];

  for (let i = 0; i < N; i++) {
    const sec = new THREE.Group();
    const parts = { shell: new THREE.Group(), whites: new THREE.Group(), blacks: new THREE.Group(), feet: new THREE.Group(), hinge: new THREE.Group() };
    for (const p of Object.values(parts)) sec.add(p);
    const shell = new THREE.Mesh(G.shell, M.shell); shell.position.set(L / 2, SHELL_H / 2, 0); parts.shell.add(shell);
    const strip = new THREE.Mesh(G.strip, M.strip); strip.position.set(L / 2, SHELL_H + 0.006, -D / 2 + 0.17); parts.shell.add(strip);
    const nb = i === 0 ? 5 : 6;
    for (let b = 0; b < nb; b++) {
      const m = new THREE.Mesh(G.btn, M.btn);
      m.position.set((i === 0 ? 0.55 : 0.2) + b * 0.2, SHELL_H + 0.016, -D / 2 + 0.17); parts.shell.add(m);
    }
    if (i === 0) { const pn = new THREE.Mesh(G.panel, M.panel); pn.position.set(0.22, SHELL_H + 0.016, -D / 2 + 0.17); parts.shell.add(pn); }
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(G.white, M.white);
      m.position.set(0.035 + 0.11 + k * 0.22, KEY_TOP - 0.025, D / 2 - 0.012 - 0.39);
      parts.whites.add(m); keys.push(m);
    }
    for (const a of blackAfter) {
      const m = new THREE.Mesh(G.black, M.black);
      m.position.set(0.035 + (a + 1) * 0.22, KEY_TOP + 0.012, D / 2 - 0.012 - 0.78 + 0.24);
      parts.blacks.add(m); keys.push(m);
    }
    for (const fx of [0.3, L - 0.3]) for (const fz of [-0.34, 0.34]) {
      const f = new THREE.Mesh(G.foot, M.foot); f.position.set(fx, -0.011, fz); parts.feet.add(f);
    }
    if (i < N - 1) {
      const h = new THREE.Mesh(G.hinge, M.hinge);
      h.position.set(L, i % 2 === 0 ? SHELL_H + 0.002 : 0.004, 0); parts.hinge.add(h);
    }
    chain.add(sec);
    sections.push({ g: sec, parts });
  }

  // anchors for the labels, on the octave that comes apart
  const F = sections[FOCUS].parts;
  const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const LABELS = [
    { t: 'Black keys', s: 'five to the octave', o: anchor(F.blacks, 0.035 + 2 * 0.22, KEY_TOP + 0.045, 0.02), side: -1 },
    { t: 'White keys', s: '22 mm wide', o: anchor(F.whites, 0.035 + 0.215 + 6 * 0.22, KEY_TOP - 0.01, D / 2 - 0.05), side: 1 },
    { t: 'Key travel', s: '3 mm on every key', o: anchor(F.whites, 0.06, KEY_TOP - 0.02, D / 2 - 0.02), side: -1 },
    { t: 'Rigid octave section', s: 'C through B', o: anchor(F.shell, 0.05, SHELL_H * 0.5, D / 2), side: -1 },
    { t: 'Accordion hinge', s: 'joins one octave to the next', o: anchor(F.hinge, L, 0.004, 0.32), side: 1 },
    { t: 'Rubberized feet', s: 'four to a section', o: anchor(F.feet, 0.3, -0.02, 0.34), side: -1 },
  ];
  labelsEl.innerHTML = '';
  for (const lb of LABELS) {
    const el = document.createElement('div');
    el.className = 'lb' + (lb.side < 0 ? ' left' : '');
    el.innerHTML = `<i></i><span>${lb.t}<small>${lb.s}</small></span>`;
    labelsEl.appendChild(el); lb.el = el; lb.w = 0;
  }

  // ---------- the fold ----------
  // hinge k joins section k and k+1; even hinges fold keys to keys, odd hinges base to base
  const pose = [];
  for (let i = 0; i < N; i++) pose.push({ x: 0, y: 0, a: 0 });
  function solve(hk) {
    // the first section leans back by half a fold, so the sections open as an even zigzag that stands on the table
    pose[0].x = 0; pose[0].y = 0; pose[0].a = -Math.PI * (1 - hk[0]) / 2;
    for (let i = 0; i < N - 1; i++) {
      const p = pose[i], py = i % 2 === 0 ? PIV_TOP : PIV_BOT, c = Math.cos(p.a), s = Math.sin(p.a);
      const Px = p.x + c * L - s * py, Py = p.y + s * L + c * py;
      const a = p.a + (i % 2 === 0 ? 1 : -1) * Math.PI * (1 - hk[i]);
      const c2 = Math.cos(a), s2 = Math.sin(a);
      pose[i + 1].x = Px + s2 * py; pose[i + 1].y = Py - c2 * py; pose[i + 1].a = a;
    }
  }
  const box = new THREE.Box3(), tmpBox = new THREE.Box3(), v = new THREE.Vector3();
  function chainBounds(only) {
    box.makeEmpty();
    for (let i = 0; i < N; i++) {
      if (only != null && i !== only) continue;
      const p = pose[i], c = Math.cos(p.a), s = Math.sin(p.a);
      for (const [lx, ly] of [[0, -0.02], [L, -0.02], [0, 0.16], [L, 0.16]]) {
        box.expandByPoint(v.set(p.x + c * lx - s * ly, p.y + s * lx + c * ly, -D / 2));
        box.expandByPoint(v.set(p.x + c * lx - s * ly, p.y + s * lx + c * ly, D / 2));
      }
    }
    return box;
  }

  // ---------- camera framing: the object fills its own part of the screen ----------
  let W = 1, H = 1, rect = { x: 0, y: 0, w: 1, h: 1, mode: 'land' };
  const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), upv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
  let fullW = 1, fullH = 1, focal = 1;
  function setView() {
    const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
    fullW = 2 * Math.max(cx, W - cx); fullH = 2 * Math.max(cy, H - cy);
    camera.aspect = fullW / fullH;
    camera.setViewOffset(fullW, fullH, fullW / 2 - cx, fullH / 2 - cy, W, H);
    camera.updateProjectionMatrix();
    focal = (fullH / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  }
  // distance at which a world box seen along dir fits the rect (with margin m)
  function fitDist(b, dir, mx, my) {
    const c = b.getCenter(new THREE.Vector3());
    let k = 0;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) corners[k++].set(x, y, z);
    fwd.copy(dir).negate().normalize(); rgt.crossVectors(fwd, UP).normalize(); upv.crossVectors(rgt, fwd);
    let d = 12;
    for (let it = 0; it < 5; it++) {
      let r = 0;
      for (const q of corners) {
        v.copy(q).sub(c).addScaledVector(dir, -d);                  // camera to corner
        const z = v.dot(fwd), x = v.dot(rgt), y = v.dot(upv);
        r = Math.max(r, Math.abs(x / z * focal) / (rect.w * mx / 2), Math.abs(y / z * focal) / (rect.h * my / 2));
      }
      d *= r;
    }
    return { c, d };
  }
  const dirFrom = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

  function resize() {
    W = sticky.clientWidth || innerWidth; H = sticky.clientHeight || innerHeight;
    rect = stageRect(W, H);
    renderer.setSize(W, H, false);
    setView();
    for (const lb of LABELS) { lb.el.style.setProperty('--len', '46px'); lb.w = lb.el.offsetWidth; }
    HALF = cl((rect.w / 48) * 0.22 / 2, 0.95, 2.2);
    root.classList.toggle('zoomy', coarse || rect.mode === 'portrait');
    need();
  }

  // ---------- scroll state ----------
  let pT = 0, p = 0, inView = false, lost = false;
  const readScroll = () => {
    const r = stage.getBoundingClientRect();
    pT = cl(-r.top / Math.max(1, r.height - H));
  };
  const hk = new Array(N - 1).fill(0);
  const portrait = () => rect.mode === 'portrait';

  // ---------- tapping keys ----------
  const lit = new Map();
  const glow = new THREE.Color(0xd2364c);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let tapped = false, downX = 0, downY = 0, downT = 0;
  // phones: a finger sliding sideways travels along the keyboard
  // touch screens and tall screens: half the width of the zoomed window, so a white key is about 48 px wide
  let HALF = 0.95;
  const zoomDev = () => coarse || portrait();
  let zk = 0, dragOff = 0, dragging = false, dragX = 0, swiped = false;
  canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; downT = performance.now(); dragging = true; dragX = e.clientX; });
  canvas.addEventListener('pointermove', e => {
    if (!dragging || zk < 0.5) return;
    const dx = e.clientX - dragX; dragX = e.clientX;
    if (Math.abs(e.clientX - downX) < 6) return;
    dragOff -= dx * (2 * HALF / Math.max(1, rect.w));
    if (!swiped && Math.abs(e.clientX - downX) > 30) swiped = true;
    need();
  }, { passive: true });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerup', e => {
    endDrag();
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10 || performance.now() - downT > 600) return;
    // picked inside the next frame, with exactly the camera, zoom and swipe offset that frame draws
    const r = canvas.getBoundingClientRect();
    taps.push([((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1]);
    need();
  });
  const taps = [];
  function pick() {
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    for (const [x, y] of taps.splice(0)) {
      ndc.set(x, y);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(keys, false).find(h => h.object.parent.parent.visible);
      if (!hit) continue;
      const m = hit.object;
      let s = lit.get(m);
      if (!s) { const mat = m.material.clone(); s = { mat, base: m.material, t: 0 }; m.material = mat; lit.set(m, s); }
      s.t = 1.4;
      if (!tapped) { tapped = true; tapHint.classList.remove('on'); }
    }
  }
  let hoverKey = false;
  if (!coarse) canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(keys, false).length > 0;
    if (h !== hoverKey) { hoverKey = h; const c = document.getElementById('cursor'); if (c) c.classList.toggle('hot', h); }
  }, { passive: true });

  // ---------- frame ----------
  let raf = 0, last = 0, hudState = '';
  const tgt = new THREE.Vector3(), camPos = new THREE.Vector3();
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    p += (pT - p) * (1 - Math.pow(0.0008, dt));
    if (Math.abs(pT - p) < 0.0004) p = pT;

    // phases along the section
    const u = cl((p - 0.1) / 0.36);                    // unfolding
    const e = sm(cl((p - 0.64) / 0.24));               // coming apart
    // every hinge opens together, like the bellows of an accordion
    const hu = sm(u);
    for (let i = 0; i < N - 1; i++) hk[i] = hu;
    solve(hk);

    // centre the visible piano
    const b = chainBounds();
    const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
    chain.position.set(-cx, -cy, 0);
    for (let i = 0; i < N; i++) {
      const s = sections[i], q = pose[i];
      const away = i === FOCUS ? 0 : Math.sign(i - FOCUS) * e * (9 + Math.abs(i - FOCUS) * 0.6);
      s.g.position.set(q.x + away, q.y, 0);
      s.g.rotation.z = q.a;
      s.g.visible = i === FOCUS || e < 0.55;
    }
    F.whites.position.y = e * 0.36;
    F.blacks.position.y = e * 0.72;
    F.feet.position.y = -e * 0.3;
    F.hinge.position.x = e * 0.28;

    // framing: the whole piano while it opens, the single octave once it comes apart
    // closed, the block is seen from the side its keys face; open, from the front
    const az = lerp(1.15, portrait() ? 0.0 : 0.16, sm(cl(u * 1.3))), el = lerp(0.3, portrait() ? 0.95 : 0.7, sm(u));
    const d1 = dirFrom(lerp(az, 0.62, e), lerp(el, 0.36, e)).normalize();
    world.updateMatrixWorld(true);
    tmpBox.copy(chainBounds()).translate(v.set(-cx, -cy, 0)).applyMatrix4(world.matrixWorld);
    const fa = fitDist(tmpBox, d1, 0.9, 0.86);
    let c = fa.c, dd = fa.d;
    if (e > 0) {
      // the octave with its parts lifted, plus room for the labels either side
      const fb = new THREE.Box3(
        new THREE.Vector3(-L / 2 - 0.3, -0.36, -D / 2),
        new THREE.Vector3(L / 2 + 0.3, 0.9, D / 2)
      );
      const qq = pose[FOCUS];
      fb.translate(v.set(qq.x + L / 2 - cx, qq.y - cy, 0));
      const fbv = fitDist(fb, d1, portrait() ? 0.96 : 0.6, portrait() ? 0.92 : 0.78);
      c = c.clone().lerp(fbv.c, e); dd = lerp(dd, fbv.d, e);
    }
    // phones: while the board lies open, the camera comes down to about eight keys and travels along them
    zk = zoomDev() ? sm(cl((p - 0.44) / 0.05)) * (1 - sm(cl((p - 0.59) / 0.05))) : 0;
    if (zk > 0) {
      const X0 = 3.5 * L + 0.05 - HALF;
      const q = cl((p - 0.47) / 0.12);
      const lo = -X0 - lerp(-X0, X0, q), hi = X0 - lerp(-X0, X0, q);
      dragOff = cl(dragOff, lo, hi);
      const panX = lerp(-X0, X0, q) + dragOff;
      const zb = new THREE.Box3(new THREE.Vector3(panX - HALF, -0.05, -D / 2), new THREE.Vector3(panX + HALF, 0.17, D / 2));
      const fz = fitDist(zb, d1, 1, 0.9);
      c = c.clone().lerp(fz.c, zk); dd = lerp(dd, fz.d, zk);
    }
    tgt.copy(c); camPos.copy(c).addScaledVector(d1, dd);
    camera.position.copy(camPos); camera.lookAt(tgt);

    if (taps.length) pick();
    // lit keys fade back
    let busy = Math.abs(pT - p) > 0;
    for (const [m, s] of lit) {
      s.t = Math.max(0, s.t - dt / 1.1);
      const k = Math.min(1, s.t); const kk = k * k * (3 - 2 * k);    // held full for a moment, then fades
      s.mat.color.copy(s.base.color).lerp(glow, kk);
      s.mat.emissive.copy(glow).multiplyScalar(kk * 0.75);
      if (s.t <= 0) { m.material = s.base; s.mat.dispose(); lit.delete(m); } else busy = true;
    }

    renderer.render(scene, camera);
    if (!canvas.classList.contains('on')) { canvas.classList.add('on'); root.classList.add('gl-on'); }

    // labels follow the parts they name
    const shown = e > 0.02;
    const placed = [];
    // the octave's outline on screen: every leader line reaches past it, so no text sits on the model
    let bl = 1e9, br = -1e9;
    if (shown) {
      const mw = sections[FOCUS].g.matrixWorld;
      for (const x of [0, L]) for (const y of [-0.32, 0.8]) for (const z of [-D / 2, D / 2]) {
        v.set(x, y, z).applyMatrix4(mw).project(camera);
        const sx = (v.x * 0.5 + 0.5) * W; bl = Math.min(bl, sx); br = Math.max(br, sx);
      }
    }
    LABELS.forEach((lb, i) => {
      const on = shown && e > 0.3 + i * 0.1;
      lb.el.classList.toggle('on', on);
      if (!shown) return;
      lb.o.getWorldPosition(v); v.project(camera);
      const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
      const left = lb.side < 0;
      const base = portrait() ? 10 : 46;
      const len = portrait() ? base : Math.round(Math.max(base, left ? x - (bl - 14) : (br + 14) - x));
      const w = lb.w - 46 + len;
      let tx = left ? x - w + 3.5 : x - 3.5;
      tx = Math.max(6, Math.min(W - w - 6, tx));
      lb.el.style.setProperty('--len', len + 'px');
      placed.push({ lb, tx, y: y - 14, left });
    });
    // labels on the same side never sit on top of each other
    for (const side of [true, false]) {
      const g = placed.filter(q => q.left === side).sort((a, b) => a.y - b.y);
      for (let k = 1; k < g.length; k++) if (g[k].y - g[k - 1].y < 36) g[k].y = g[k - 1].y + 36;
    }
    for (const q of placed) q.lb.el.style.transform = `translate3d(${q.tx.toFixed(1)}px,${q.y.toFixed(1)}px,0)`;

    // counter
    let st;
    if (e > 0.02) { const n = LABELS.filter((_, i) => e > 0.3 + i * 0.1).length; st = `Parts|${Math.max(1, n)}|of 6|${n / 6}`; }
    else if (p > 0.47) st = 'Keys|84|of 84|1';
    else { const open = 1 + Math.floor(sm(u) * 6.01); st = `Octaves open|${open}|of 7|${u}`; }
    if (st !== hudState) {
      hudState = st; const [a, n, o, f] = st.split('|');
      hudK.textContent = a; hudN.textContent = n; hudOf.textContent = o; hudBar.style.setProperty('--p', (+f).toFixed(3));
      const lit6 = a === 'Parts' ? Math.round(+f * 6) : 0;
      partItems.forEach((li, k) => li.classList.toggle('on', k < lit6));
    }
    tapHint.classList.toggle('on', !tapped && p > 0.47 && p < 0.62);
    if (swipeHint) swipeHint.classList.toggle('on', !swiped && zk > 0.6);

    if (busy) raf = requestAnimationFrame(frame); else last = 0;
  }
  function need() { if (!raf && inView && !lost && !document.hidden) raf = requestAnimationFrame(frame); }

  new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView) { readScroll(); need(); } }, { rootMargin: '10% 0px' }).observe(stage);
  addEventListener('scroll', () => { if (!inView) return; readScroll(); need(); }, { passive: true });
  addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', need);
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; canvas.classList.remove('on'); fail(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; root.classList.remove('no3d'); need(); });

  // compile everything once, before the first visible frame
  resize(); readScroll(); p = pT;
  try { renderer.compile(scene, camera); } catch (e) {}
  inView = stage.getBoundingClientRect().top < innerHeight * 1.1 && stage.getBoundingClientRect().bottom > 0;
  need();
}
