import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { watchLayout } from './layout.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Scroll poses: p, tilt X, turn Y, explode
const KEYS = [
  [0.00, 0.10, -0.30, 0],
  [0.38, 0.08, 0.26, 0],
  [0.50, 0.34, -1.0, 1],
  [0.70, 0.28, -0.84, 1],
  [0.82, 0.07, -0.16, 0],
  [1.00, 0.07, -0.16, 0],
];
function poseAt(p) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = smooth(a[0], b[0], p);
  return { rx: lerp(a[1], b[1], t), ry: lerp(a[2], b[2], t), ex: lerp(a[3], b[3], t) };
}
const DIG0 = 0.06, DIG1 = 0.36;       // cathodes 0 to 9 light one by one
const LAB0 = 0.505, LAB_STEP = 0.034; // layer labels arrive one by one
const HOUR0 = 0.8;                    // the hour where you are

function rrShape(w, h, r, hole) {
  const s = hole ? new THREE.Path() : new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function frameGeo(w, h, r, hw, hh, hr, depth, bevel = 0.05) {
  const s = rrShape(w, h, r);
  if (hw) s.holes.push(rrShape(hw, hh, hr, true));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
}
const canvas2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

export async function start() {
  const root = document.documentElement;
  const canvas = document.getElementById('gl');
  const stage = document.getElementById('stage');
  const sticky = document.getElementById('sticky');
  const fallback = document.getElementById('fallback');
  const labelsEl = document.getElementById('labels');
  const hudK = document.getElementById('hudK'), hudN = document.getElementById('hudN'), hudOf = document.getElementById('hudOf'), hudBar = document.getElementById('hudBar');
  const nav = document.getElementById('nav');
  const steps = [...stage.querySelectorAll('.step')];
  const cardEls = [...stage.querySelectorAll('.step .card')];
  const touch = matchMedia('(pointer: coarse)').matches;
  const debug = /[?&]gl=force/.test(location.search);
  const compactMQ = matchMedia('(max-width: 719px), (max-height: 519px)');
  let dpr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch || dpr < 1.5, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { root.classList.add('no3d'); return; }
  let software = false;
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    software = /swiftshader|llvmpipe|software|basic render/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
  } catch (e) {}
  // no GPU: keep the still photograph so scrolling never stalls
  if (software && !/[?&]gl=force/.test(location.search)) { renderer.dispose(); root.classList.add('no3d'); return; }
  if (software) dpr = 0.6;
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  // the numerals are drawn from the display face, so wait for it (briefly)
  try { await Promise.race([document.fonts.load('200 100px "Big Shoulders Display"'), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}

  const scene = new THREE.Scene();
  function makeEnv() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new THREE.Scene();
    const dome = new THREE.SphereGeometry(12, 24, 12);
    const cols = [], pos = dome.attributes.position;
    for (let i = 0; i < pos.count; i++) { const t = clamp(pos.getY(i) / 12 * 0.5 + 0.5, 0, 1); const c = lerp(0.02, 0.22, t * t); cols.push(c * 1.06, c, c * 0.92); }
    dome.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    room.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const strip = (w, h, x, y, z, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    strip(10, 1.2, 0, 7, 2, 2.4, 2.3, 2.2);
    strip(1, 8, -7.5, 0.5, 3, 2.2, 2.1, 2.0);
    strip(3, 6, 7, 1, -4, 1.6, 0.9, 0.45);
    strip(5, 1.2, 1, -2, 8, 1.0, 0.95, 0.9);
    if (scene.environment) scene.environment.dispose();
    scene.environment = pmrem.fromScene(room, 0.02).texture;
    room.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    pmrem.dispose();
  }
  makeEnv();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  camera.position.set(0, 0, 20);
  const key = new THREE.DirectionalLight(0xfff1e2, 1.1); key.position.set(3, 5, 6);
  const rim = new THREE.DirectionalLight(0xff9a5c, 0.7); rim.position.set(-5, -1, -4);
  const glowLight = new THREE.PointLight(0xff7a1e, 0, 7, 1.6); glowLight.position.set(0, 0, 0.5);
  scene.add(key, rim);

  // ---------- textures ----------
  const DIGITS = '0123456789';
  const DW = 256, DH = 384;
  function digitTex(d, lit) {
    const [c, g] = canvas2d(DW, DH);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '200 360px "Big Shoulders Display", "Arial Narrow", sans-serif';
    if (lit) {
      g.shadowColor = 'rgba(255,96,10,1)';
      for (const [b, col] of [[44, 'rgba(255,90,10,.6)'], [18, 'rgba(255,110,25,.95)'], [5, '#ff9a48']]) { g.shadowBlur = b; g.fillStyle = col; g.fillText(d, DW / 2, DH / 2 + 8); }
      g.shadowBlur = 0; g.fillStyle = '#ffc27e'; g.font = '200 360px "Big Shoulders Display", "Arial Narrow", sans-serif';
      g.globalAlpha = 0.85; g.fillText(d, DW / 2, DH / 2 + 8);
    } else {
      g.fillStyle = 'rgba(176,150,124,.9)'; g.fillText(d, DW / 2, DH / 2 + 8);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const honey = (() => {
    const [c, g] = canvas2d(256, 256);
    g.strokeStyle = 'rgba(180,170,160,.55)'; g.lineWidth = 1.2;
    const s = 9, hgt = Math.sqrt(3) * s;
    for (let y = -hgt; y < 256 + hgt; y += hgt) for (let x = -s * 3; x < 256 + s * 3; x += s * 3) {
      for (const [ox, oy] of [[0, 0], [s * 1.5, hgt / 2]]) {
        g.beginPath();
        for (let k = 0; k <= 6; k++) { const a = Math.PI / 3 * k; const px = x + ox + s * Math.cos(a), py = y + oy + s * Math.sin(a); k ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.6); return t;
  })();
  const glowTex = (() => {
    const [c, g] = canvas2d(128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,140,50,.9)'); gr.addColorStop(0.35, 'rgba(255,100,20,.35)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const pcbTex = (() => {
    const [c, g] = canvas2d(512, 512);
    g.fillStyle = '#16120e'; g.fillRect(0, 0, 512, 512);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = 'rgba(196,150,82,.55)'; g.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      let x = 20 + rnd() * 472, y = 20 + rnd() * 472; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { if (rnd() > 0.5) x = clamp(x + (rnd() - 0.5) * 180, 12, 500); else y = clamp(y + (rnd() - 0.5) * 180, 12, 500); g.lineTo(x, y); }
      g.stroke(); g.fillStyle = '#c9a062'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(214,170,98,.9)';
    for (let i = 0; i < 26; i++) g.fillRect(30 + rnd() * 450, 30 + rnd() * 450, 9, 5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const battTex = (() => {
    const [c, g] = canvas2d(512, 384);
    const gr = g.createLinearGradient(0, 0, 512, 384); gr.addColorStop(0, '#b9b6b1'); gr.addColorStop(1, '#8c8984');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 384);
    g.fillStyle = '#2a2622'; g.font = '500 64px "Azeret Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('55 mAh', 256, 192);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const leatherTex = (() => {
    const [c, g] = canvas2d(128, 256);
    g.fillStyle = '#3d2618'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 900; i++) { const v = Math.random() * 30; g.fillStyle = `rgba(${20 + v},${12 + v * 0.6},${8},${0.15})`; g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2); }
    g.strokeStyle = 'rgba(222,200,170,.85)'; g.lineWidth = 2; g.setLineDash([7, 6]);
    for (const x of [9, 119]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  // ---------- materials ----------
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a5753, metalness: 1, roughness: 0.34 });
  const polished = new THREE.MeshStandardMaterial({ color: 0x6a6662, metalness: 1, roughness: 0.2 });
  const face = new THREE.MeshStandardMaterial({ color: 0x2a2826, metalness: 0.9, roughness: 0.42 });
  const back = new THREE.MeshStandardMaterial({ color: 0x46433f, metalness: 1, roughness: 0.48 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc57a45, metalness: 1, roughness: 0.3 });
  const leather = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.82, metalness: 0 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0xbfcad6, metalness: 0.1, roughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 2.6 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 2.0, side: THREE.DoubleSide });
  const micaMat = new THREE.MeshStandardMaterial({ color: 0xcfc6b8, roughness: 0.6, transparent: true, opacity: 0.16, depthWrite: false });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x151311, roughness: 0.5, metalness: 0.4 });
  const pcbMat = new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.55, metalness: 0.2 });
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: 0.35, metalness: 0.3 });
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xa8662f, roughness: 0.4, metalness: 1 });
  const battMat = new THREE.MeshStandardMaterial({ map: battTex, roughness: 0.42, metalness: 0.55 });
  const honeyMat = new THREE.MeshBasicMaterial({ map: honey, transparent: true, opacity: 0.35, depthWrite: false });
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

  // ---------- model (1 unit = 10 mm) ----------
  const pivot = new THREE.Group(), watch = new THREE.Group();
  pivot.add(watch); scene.add(pivot);
  const caseG = new THREE.Group(), boardG = new THREE.Group(), battG = new THREE.Group(), tubesG = new THREE.Group(), crystalG = new THREE.Group();
  watch.add(caseG, boardG, battG, tubesG, crystalG);
  caseG.add(glowLight);

  // case: 44 x 44.9 x 16.8 mm, a machined frame, faceplate, caseback with the Qi coil, lugs, pushers and a leather strap
  const body = new THREE.Mesh(frameGeo(4.4, 4.49, 1.0, 3.62, 3.72, 0.62, 1.42, 0.07), metal); body.position.z = -0.12; caseG.add(body);
  const bezel = new THREE.Mesh(frameGeo(4.26, 4.34, 0.92, 3.42, 3.36, 0.5, 0.12, 0.04), polished); bezel.position.z = 0.66; caseG.add(bezel);
  const plate = new THREE.Mesh(frameGeo(3.6, 3.7, 0.6, 3.1, 3.3, 0.38, 0.06, 0.015), face); plate.position.z = 0.56; caseG.add(plate);
  // dark cradle behind the tubes, as in the real watch, so the board is hidden until the layers part
  const cradle = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.6), new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.8, metalness: 0.2 })); cradle.position.z = -0.6; caseG.add(cradle);
  const backPlate = new THREE.Mesh(frameGeo(4.0, 4.1, 0.85, 0, 0, 0, 0.14, 0.04), back); backPlate.position.z = -0.86; caseG.add(backPlate);
  // repeated parts are merged into one mesh each, so the phone draws as few batches as possible
  const merged = (list, mat, parent) => { const m = new THREE.Mesh(mergeGeometries(list), mat); parent.add(m); return m; };
  merged([0.55, 0.7, 0.85].map(r => new THREE.TorusGeometry(r, 0.035, 8, 48).translate(0, 0, -0.76)), coilMat, caseG);
  const lugs = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) lugs.push(new RoundedBoxGeometry(0.62, 0.72, 0.9, 3, 0.14).translate(sx * 1.42, sy * 2.5, -0.28));
  merged(lugs, metal, caseG);
  const pushers = [];
  for (const sx of [-1, 1]) for (const py of [-0.55, 0.55]) pushers.push(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 20).rotateZ(Math.PI / 2).translate(sx * 2.27, py, -0.05));
  merged(pushers, polished, caseG);
  merged([-1, 1].map(sy => new RoundedBoxGeometry(2.26, 2.9, 0.2, 2, 0.06).rotateX(sy * -0.34).translate(0, sy * 3.95, -0.52)), leather, caseG);

  // circuit board, with a few components facing the tubes
  const board = new THREE.Mesh(new RoundedBoxGeometry(3.5, 3.6, 0.07, 2, 0.03), pcbMat); boardG.add(board);
  const chips = [[-1.15, 1.25, 0.42, 0.42], [1.1, -1.3, 0.5, 0.32], [-1.2, -1.2, 0.3, 0.3], [1.2, 1.2, 0.26, 0.38]];
  merged(chips.map(([x, y, w, h]) => new THREE.BoxGeometry(w, h, 0.08).translate(x, y, 0.07)), chipMat, boardG);
  merged([[0, -1.45], [0.35, 1.45], [-0.4, 1.45]].map(([x, y]) => new THREE.CylinderGeometry(0.13, 0.13, 0.12, 16).rotateX(Math.PI / 2).translate(x, y, 0.08)), baseMat, boardG);

  // 55 mAh cell
  const batt = new THREE.Mesh(new RoundedBoxGeometry(2.6, 2.0, 0.22, 3, 0.08), battMat); battG.add(batt);

  // two NL5870 tubes: glass envelope, ten stacked cathodes, honeycomb anode, mica spacers
  const tubeProfile = [[0, -1.64], [0.5, -1.64], [0.58, -1.58], [0.6, -1.45], [0.6, 1.12], [0.57, 1.32], [0.47, 1.48], [0.28, 1.6], [0.1, 1.66], [0.07, 1.75], [0, 1.77]].map(([x, y]) => new THREE.Vector2(x, y));
  const tubeGeo = new THREE.LatheGeometry(tubeProfile, 40);
  const digGeo = new THREE.PlaneGeometry(1.0, 1.5);
  const ORDER = [1, 6, 2, 7, 5, 0, 4, 9, 8, 3]; // front to back, as in a real stack
  // the dark cathode stack is drawn once into a single texture, front numerals clearest
  const stackTex = (() => {
    const [c, g] = canvas2d(DW, DH);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '200 360px "Big Shoulders Display", "Arial Narrow", sans-serif';
    [...ORDER].reverse().forEach((d, k) => { g.fillStyle = `rgba(176,150,124,${(0.16 + k * 0.03).toFixed(3)})`; g.fillText(String(d), DW / 2, DH / 2 + 8); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const litTex = [...DIGITS].map(d => digitTex(d, true));
  const tubes = [-0.8, 0.8].map(x => {
    const g = new THREE.Group(); g.position.set(x, 0.05, 0.02); tubesG.add(g);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), glowMat.clone()); glow.position.z = -0.42; g.add(glow);
    const stack = new THREE.Mesh(digGeo, new THREE.MeshBasicMaterial({ map: stackTex, transparent: true, depthWrite: false, toneMapped: false }));
    stack.position.set(0, 0.02, -0.05); stack.renderOrder = 2; g.add(stack);
    // two glowing planes are enough: the cathode striking and the one fading out
    const lit = [0.12, 0.1].map(z => { const l = new THREE.Mesh(digGeo, new THREE.MeshBasicMaterial({ map: litTex[0], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); l.position.set(0, 0.02, z); l.renderOrder = 3; g.add(l); return l; });
    const anode = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.4), honeyMat); anode.position.z = 0.31; anode.renderOrder = 4; g.add(anode);
    g.add(new THREE.Mesh(mergeGeometries([-0.82, 0.86].map(y => new THREE.CylinderGeometry(0.5, 0.5, 0.02, 32).translate(0, y, 0))), micaMat));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.16, 32), baseMat); base.position.y = -1.56; g.add(base);
    const env = new THREE.Mesh(tubeGeo, glassMat); env.renderOrder = 5; g.add(env);
    return { lit, stack, glow, level: new Array(10).fill(0), target: new Array(10).fill(0) };
  });

  // sapphire crystal
  const crystal = new THREE.Mesh(frameGeo(3.5, 3.44, 0.56, 0, 0, 0, 0.08, 0.03), crystalMat); crystal.renderOrder = 6; crystalG.add(crystal);

  // resting depths and exploded offsets
  const REST = { crystal: 0.74, tubes: 0, board: -0.66, batt: -0.66 - 0.16, case: 0 };
  const EXP = { crystal: 3.3, tubes: 1.75, board: 0.25, batt: -1.35, case: -3.1 };

  // ---------- callouts ----------
  const CALLS = [
    { n: '01', text: 'Sapphire crystal', sub: 'Scratch resistant', g: crystalG, at: new THREE.Vector3(1.55, 1.5, 0.04) },
    { n: '02', text: 'Two NL5870 tubes', sub: '13 mm numerals', g: tubesG, at: new THREE.Vector3(0.8, 1.66, 0) },
    { n: '03', text: 'Custom circuit board', sub: '3-axis accelerometer', g: boardG, at: new THREE.Vector3(-1.55, -1.6, 0.04) },
    { n: '04', text: '55 mAh battery', sub: 'Qi charging, about 2 h', g: battG, at: new THREE.Vector3(1.2, -0.9, 0.12) },
    { n: '05', text: 'Machined case', sub: 'Zinc alloy or titanium', g: caseG, at: new THREE.Vector3(-2.2, 1.6, 0.1) },
  ];
  for (const c of CALLS) {
    const el = document.createElement('div');
    el.className = 'call';
    el.innerHTML = '<i class="c-dot"></i><i class="c-line"></i><div class="c-tag"><b></b><span><span class="t"></span><small></small></span></div>';
    el.querySelector('b').textContent = c.n;
    el.querySelector('.t').textContent = c.text;
    el.querySelector('small').textContent = c.sub;
    labelsEl.appendChild(el);
    Object.assign(c, { el, dot: el.children[0], line: el.children[1], tag: el.children[2], on: false, hid: false, w: 0, h: 0, ax: 0, ay: 0, x: 0, y: 0 });
  }

  // ---------- layout ----------
  let W = 1, Hh = 1, layout, cx = 0, cy = 0, compact = false, minX = 8, minY = 80, dirty = true;
  function resize() {
    W = sticky.clientWidth; Hh = sticky.clientHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    layout = watchLayout(W, Hh);
    const visH = ((layout.mode === 'portrait' ? 6.0 : 7.2) / layout.size) * Hh;
    camera.position.z = visH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.setViewOffset(W, Hh, -(layout.cx - 0.5) * W, -(layout.cy - 0.5) * Hh, W, Hh);
    camera.updateProjectionMatrix();
    cx = layout.cx * W; cy = layout.cy * Hh;
    compact = compactMQ.matches;
    labelsEl.classList.toggle('compact', compact);
    minY = (nav ? nav.offsetHeight : 64) + 8;
    if (layout.mode === 'portrait') minX = 8;
    else { let right = 0; for (const s of steps) { const r = s.querySelector('.step-inner').getBoundingClientRect(); right = Math.max(right, r.right); } minX = Math.min(right + 16, W * 0.5); }
    for (const c of CALLS) c.w = 0;
    dirty = true;
  }

  const GAP = 6;
  function solve(list) {
    const maxY = Hh - 8;
    for (const c of list) {
      if (!c.w) { c.w = c.tag.offsetWidth || 140; c.h = c.tag.offsetHeight || 30; }
      const right = c.ax >= cx;
      const off = compact ? 18 : 34;
      c.x = right ? c.ax + off : c.ax - off - c.w; c.y = c.ay - c.h / 2;
    }
    const bound = c => { c.x = clamp(c.x, Math.min(minX, W - c.w - 8), W - c.w - 8); c.y = clamp(c.y, minY, maxY - c.h); };
    list.forEach(bound);
    for (let it = 0; it < 24; it++) {
      let moved = false;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + GAP;
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + GAP;
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        const s = a.y + a.h / 2 <= b.y + b.h / 2 ? 1 : -1; a.y -= s * oy / 2; b.y += s * oy / 2;
        bound(a); bound(b);
      }
      if (!moved) break;
    }
    const cards = layout.mode === 'portrait' ? cardEls.map(e => e.getBoundingClientRect()).filter(r => r.bottom > 0 && r.top < Hh) : [];
    for (const c of list) {
      const x0 = Math.min(c.x, c.ax - 6), x1 = Math.max(c.x + c.w, c.ax + 6), y0 = Math.min(c.y, c.ay - 6), y1 = Math.max(c.y + c.h, c.ay + 6);
      const covered = cards.some(r => x0 < r.right + 4 && r.left - 4 < x1 && y0 < r.bottom + 4 && r.top - 4 < y1);
      if (covered !== c.hid) { c.hid = covered; c.el.style.visibility = covered ? 'hidden' : ''; }
      c.tag.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0)`;
      c.dot.style.transform = `translate3d(${(c.ax - 4).toFixed(1)}px,${(c.ay - 4).toFixed(1)}px,0)`;
      const tx = clamp(c.ax, c.x, c.x + c.w), ty = clamp(c.ay, c.y, c.y + c.h);
      c.line.style.width = Math.hypot(tx - c.ax, ty - c.ay).toFixed(1) + 'px';
      c.line.style.transform = `translate3d(${c.ax.toFixed(1)}px,${c.ay.toFixed(1)}px,0) rotate(${Math.atan2(ty - c.ay, tx - c.ax).toFixed(4)}rad)`;
    }
  }

  // ---------- scroll ----------
  let target = 0, prog = 0;
  function readScroll() {
    const r = stage.getBoundingClientRect();
    target = clamp(-r.top / Math.max(1, stage.offsetHeight - Hh), 0, 1);
    dirty = true;
  }
  let px = 0, py = 0, tx = 0, ty = 0;
  if (!touch) addEventListener('pointermove', e => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; dirty = true; }, { passive: true });

  const hour = new Date().getHours();
  const hourDigits = [Math.floor(hour / 10), hour % 10];
  let hudState = '';
  function setHud(k, n, of) { const s = k + n + of; if (s === hudState) return; hudState = s; hudK.textContent = k; hudN.textContent = n; hudOf.textContent = of; }

  // ---------- loop ----------
  let running = false, raf = 0, lastDraw = 0, clock = 0, shown = false, lost = false, inView = true, frames = 0, acc = 0, warm = 0, flick = 0;
  const v = new THREE.Vector3();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const scrolling = Math.abs(target - prog) > 1e-4;
    const tilting = Math.abs(px - tx) + Math.abs(py - ty) > 1e-4;
    const fading = tubes.some(t => t.level.some((l, i) => Math.abs(l - t.target[i]) > 0.01));
    if (!scrolling && !tilting && !dirty && !fading) { if (now - lastDraw < 120) return; }
    if (touch && now - lastDraw < 15) return;
    if (software && now - lastDraw < 66) return;
    const step = Math.min(0.05, lastDraw ? (now - lastDraw) / 1000 : 0.016);
    lastDraw = now; dirty = false; clock += step;

    prog = scrolling ? prog + (target - prog) * (1 - Math.exp(-step * 8)) : target;
    const P = poseAt(prog);
    tx += (px - tx) * (1 - Math.exp(-step * 4)); ty += (py - ty) * (1 - Math.exp(-step * 4));
    pivot.rotation.set(P.rx + ty * 0.1, P.ry + tx * 0.18, 0, 'XYZ');
    const portrait = layout.mode === 'portrait';
    pivot.scale.setScalar(lerp(1, portrait ? 0.72 : 0.84, P.ex));
    const e = P.ex;
    crystalG.position.z = REST.crystal + EXP.crystal * e;
    tubesG.position.z = REST.tubes + EXP.tubes * e;
    boardG.position.z = REST.board + EXP.board * e;
    battG.position.z = REST.batt + EXP.batt * e;
    caseG.position.z = REST.case + EXP.case * e;

    // which cathodes glow
    const warmUp = smooth(0.0, DIG0, prog);
    let hudMode;
    if (prog < DIG1 + 0.02) {
      const k = clamp(Math.floor((prog - DIG0) / (DIG1 - DIG0) * 10), 0, 9);
      tubes.forEach(t => t.target.fill(0));
      if (prog >= DIG0 - 0.01) tubes.forEach(t => { t.target[k] = 1; });
      else tubes.forEach(t => { t.target[0] = warmUp; });
      hudMode = ['Cathode', String(k), 'of 9'];
    } else if (prog < HOUR0) {
      // while apart the tubes keep a quiet 8, the cathode that shows the most metal
      tubes.forEach(t => { t.target.fill(0); t.target[8] = 0.85; });
      const n = clamp(Math.floor((prog - LAB0) / LAB_STEP) + 1, 1, 5);
      hudMode = prog < LAB0 ? ['Cathode', '9', 'of 9'] : ['Layer', '0' + n, 'of 05'];
    } else {
      tubes.forEach((t, i) => { t.target.fill(0); t.target[hourDigits[i]] = 1; });
      hudMode = ['Hour', String(hour).padStart(2, '0'), 'where you are'];
    }
    setHud(...hudMode);
    let total = 0;
    flick += step;
    for (const t of tubes) {
      for (let d = 0; d < 10; d++) {
        const up = t.target[d] > t.level[d];
        t.level[d] += (t.target[d] - t.level[d]) * (1 - Math.exp(-step * (up ? 26 : 14)));
        const L = t.level[d];
        // a faint flicker as a cathode strikes, like a real tube
        total = Math.max(total, L);
      }
      // the two brightest cathodes get the two glowing planes
      let a = 0, b = 1;
      if (t.level[b] > t.level[a]) { a = 1; b = 0; }
      for (let d = 2; d < 10; d++) { if (t.level[d] > t.level[a]) { b = a; a = d; } else if (t.level[d] > t.level[b]) b = d; }
      [a, b].forEach((d, i) => {
        const L = t.level[d], m = t.lit[i].material;
        // a faint flicker as a cathode strikes, like a real tube
        const fl = L > 0.02 && L < 0.9 ? 0.85 + 0.15 * Math.sin(flick * 90 + d) : 1;
        if (m.map !== litTex[d]) m.map = litTex[d];
        m.opacity = clamp(L * fl, 0, 1);
      });
      t.glow.material.opacity = 0.55 * Math.max(...t.level);
    }
    glowLight.intensity = 2.2 * total;
    hudBar.style.transform = `scaleX(${prog.toFixed(4)})`;

    renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.classList.add('on'); fallback.classList.add('off'); }
    if (debug) window.__eva = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, dpr };

    // labels arrive one by one while the layers are apart
    watch.updateMatrixWorld();
    const live = [];
    CALLS.forEach((c, i) => {
      const want = P.ex > 0.92 && prog >= LAB0 + i * LAB_STEP && prog < 0.73;
      if (want !== c.on) { c.on = want; c.el.classList.toggle('on', want); }
      if (!want) return;
      v.copy(c.at); c.g.localToWorld(v); v.project(camera);
      c.ax = (v.x * 0.5 + 0.5) * W; c.ay = (-v.y * 0.5 + 0.5) * Hh;
      live.push(c);
    });
    if (live.length) solve(live);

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
    if (on) { lastDraw = 0; warm = 0; frames = 0; acc = 0; readScroll(); dirty = true; raf = requestAnimationFrame(frame); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  new IntersectionObserver(es => { inView = es[0].isIntersecting; setRunning(inView); }, { rootMargin: '60px 0px' }).observe(stage);
  document.addEventListener('visibilitychange', () => setRunning(inView));
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', () => { resize(); readScroll(); }, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); readScroll(); }).observe(sticky);
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); lost = true; setRunning(false); canvas.classList.remove('on'); fallback.classList.remove('off'); CALLS.forEach(c => { c.on = false; c.el.classList.remove('on'); }); });
  canvas.addEventListener('webglcontextrestored', () => { makeEnv(); lost = false; shown = false; dirty = true; setRunning(inView); });

  resize();
  // compile every material before the first frame so the scroll never stutters on first use
  tubes.forEach(t => t.lit.forEach(l => { l.material.opacity = 0.01; }));
  litTex.forEach(tx => renderer.initTexture && renderer.initTexture(tx));
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) {}
  readScroll();
  setRunning(true);
}
