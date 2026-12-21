// GlowHint in WebGL: a CNC aluminium body, a backlit keyboard of individual keycaps, a hinge and a 12.8 inch
// touchscreen lid. Scroll unfolds it, swings round to the nine ports, presses a key and lays it flat.
// Renders only while the stage is on screen and only when something changed.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// one unit is 10 cm: 36 x 14 cm, 21 mm closed
const W = 3.6, D = 1.4, BT = 0.106, LT = 0.102, FOOT = 0.004, BEV = 0.0095, CR = 0.085;
const P = 0.205, GAP = 0.034, CAP_T = 0.013, KEY_TOP = BT - 0.0018, WELL = 0.026, TRAVEL = 0.015;
const SW = 3.06, SH = 1.02;
const ROWS_U = 5.62, KW = 15 * P, KD = ROWS_U * P;
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const SANS = '"Host Grotesk", system-ui, sans-serif', MONO = '"Martian Mono", ui-monospace, monospace';

function rr(path, w, h, r, cx = 0, cy = 0) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  r = Math.min(r, w / 2, h / 2);
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0); path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - r); path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1); path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r); path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

// smooth bevels, but flat faces stay perfectly flat
function cleanNormals(g) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.subVectors(b, a).cross(v.subVectors(c, a)).normalize();
    if (Math.abs(n.y) > 0.999) { for (let k = 0; k < 3; k++) nor.setXYZ(i + k, 0, Math.sign(n.y), 0); }
    else if (Math.abs(n.y) < 0.02) {
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(nor, i + k); v.y = 0;
        if (v.lengthSq() < 1e-6) v.set(n.x, 0, n.z);
        v.normalize(); nor.setXYZ(i + k, v.x, v.y, v.z);
      }
    }
  }
  nor.needsUpdate = true;
  return g;
}

// a flat slab with machined, rounded edges; optional hole; spans y 0..h
function slab(w, d, h, r, bev, segs, hole) {
  const s = rr(new THREE.Shape(), w - 2 * bev, d - 2 * bev, Math.max(0.002, r - bev));
  if (hole) s.holes.push(rr(new THREE.Path(), hole.w + 2 * bev, hole.d + 2 * bev, hole.r + bev, hole.x || 0, -(hole.z || 0)));
  let g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: segs, curveSegments: 16 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bev, 0);
  g.deleteAttribute('normal');
  g = toCreasedNormals(g, Math.PI / 4.2);
  return cleanNormals(g);
}

function keycapGeo(w, d) {
  const b = 0.0024;
  const s = rr(new THREE.Shape(), w - 2 * b, d - 2 * b, 0.016 - b);
  const g = new THREE.ExtrudeGeometry(s, { depth: CAP_T - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b - CAP_T, 0); // top face at y = 0
  return g;
}

function canvasEl(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rrFill(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/* ---------- keyboard layout, US Windows ---------- */
function layout() {
  const rows = [
    { h: 0.62, k: [['esc', 1], ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1], ['prt sc', 1], ['del', 1]] },
    { h: 1, k: [['`|~', 1], ['1|!', 1], ['2|@', 1], ['3|#', 1], ['4|$', 1], ['5|%', 1], ['6|^', 1], ['7|&', 1], ['8|*', 1], ['9|(', 1], ['0|)', 1], ['-|_', 1], ['=|+', 1], ['backspace', 2]] },
    { h: 1, k: [['tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[|{', 1], [']|}', 1], ['\\||', 1.5]] },
    { h: 1, k: [['caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';|:', 1], ["'|\"", 1], ['enter', 2.25]] },
    { h: 1, k: [['shift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',|<', 1], ['.|>', 1], ['/|?', 1], ['shift', 2.75]] },
    { h: 1, k: [['ctrl', 1.25], ['fn', 1], ['win', 1.25], ['alt', 1.25], ['', 5.25], ['alt', 1], ['ctrl', 1], ['\u25C0', 1], ['ud', 1], ['\u25B6', 1]] },
  ];
  const keys = [];
  const x0 = -KW / 2, z0 = -KD / 2;
  let zc = z0;
  for (const row of rows) {
    let xc = x0;
    for (const [label, w] of row.k) {
      const cx = xc + (w * P) / 2;
      if (label === 'ud') {
        const hh = row.h * P / 2;
        keys.push({ label: '\u25B2', x: cx, z: zc + hh / 2, w: w * P - GAP, d: hh - GAP * 0.55 });
        keys.push({ label: '\u25BC', x: cx, z: zc + hh * 1.5, w: w * P - GAP, d: hh - GAP * 0.55 });
      } else keys.push({ label, x: cx, z: zc + (row.h * P) / 2, w: w * P - GAP, d: row.h * P - GAP });
      xc += w * P;
    }
    zc += row.h * P;
  }
  return keys;
}

/* ---------- textures drawn in code ---------- */
function drawLegends(keys) {
  const cw = 2048, ch = Math.round(cw * KD / KW), sx = cw / KW;
  const cv = canvasEl(cw, ch), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.textBaseline = 'middle';
  for (const k of keys) {
    if (!k.label) continue;
    const px = (k.x + KW / 2) * sx, pz = (k.z + KD / 2) * sx, kw = k.w * sx, kd = k.d * sx;
    const L = k.label;
    if (L.length === 1 && /[A-Z]/.test(L)) { c.font = `500 ${Math.round(kd * 0.36)}px ${SANS}`; c.textAlign = 'center'; c.fillText(L, px, pz + 1); }
    else if (L.length === 3 && L[1] === '|') {
      const lo = L[0], hi = L[2];
      c.textAlign = 'center';
      c.font = `400 ${Math.round(kd * 0.25)}px ${SANS}`; c.fillText(hi, px, pz - kd * 0.17);
      c.font = `500 ${Math.round(kd * 0.29)}px ${SANS}`; c.fillText(lo, px, pz + kd * 0.17);
    } else if (/^[\u25B2\u25BC\u25C0\u25B6]$/.test(L)) { c.font = `400 ${Math.round(Math.min(kd, kw) * 0.42)}px ${SANS}`; c.textAlign = 'center'; c.fillText(L, px, pz + 1); }
    else if (/^F\d|^esc$|^del$|^prt/.test(L)) { c.font = `400 ${Math.round(kd * 0.36)}px ${SANS}`; c.textAlign = 'center'; c.fillText(L, px, pz + 1); }
    else { c.font = `400 ${Math.round(P * sx * 0.19)}px ${SANS}`; c.textAlign = 'left'; c.fillText(L, px - kw / 2 + kd * 0.16, pz + kd * 0.22); }
  }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function drawHalo(keys) {
  const cw = 1024, ch = Math.round(cw * (KD + 0.04) / (KW + 0.04)), sx = cw / (KW + 0.04);
  const cv = canvasEl(cw, ch), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch);
  c.shadowColor = 'rgba(255,255,255,1)'; c.shadowBlur = 9;
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (const k of keys) {
    const px = (k.x + KW / 2 + 0.02) * sx, pz = (k.z + KD / 2 + 0.02) * sx, kw = k.w * sx, kd = k.d * sx;
    rrFill(c, px - kw / 2, pz - kd / 2, kw, kd, 6); c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  return t;
}

function drawShadow() {
  const cv = canvasEl(256, 256), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256);
  c.shadowColor = '#fff'; c.shadowBlur = 30; c.shadowOffsetX = 600;
  c.fillStyle = '#fff';
  rrFill(c, 40 - 600, 40, 176, 176, 26); c.fill();
  return new THREE.CanvasTexture(cv);
}

// the screen: a calm desktop with an editing timeline, notes, code and a small chart
function drawScreen() {
  const w = 2048, h = Math.round(w * SH / SW);
  const cv = canvasEl(w, h), c = cv.getContext('2d');
  let g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#05121a'); g.addColorStop(0.55, '#070b16'); g.addColorStop(1, '#0d0a1c');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const blob = (x, y, r, col) => { const rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2); };
  blob(w * 0.16, h * 1.0, 720, 'rgba(60,190,235,.32)'); blob(w * 0.86, h * 0.02, 820, 'rgba(118,96,235,.28)'); blob(w * 0.52, h * 0.55, 600, 'rgba(40,120,200,.10)');
  // menu bar
  c.fillStyle = 'rgba(255,255,255,.045)'; c.fillRect(0, 0, w, 30);
  c.fillStyle = 'rgba(230,240,245,.75)'; c.font = `500 15px ${SANS}`; c.textBaseline = 'middle'; c.textAlign = 'left';
  ['File', 'Edit', 'View', 'Window'].forEach((t, i) => c.fillText(t, 54 + i * 70, 15));
  c.beginPath(); c.arc(28, 15, 6, 0, TAU); c.fillStyle = '#9fe8ff'; c.fill();
  c.textAlign = 'right'; c.fillStyle = 'rgba(230,240,245,.8)'; c.font = `500 15px ${MONO}`; c.fillText('10:24', w - 24, 15);
  c.fillStyle = 'rgba(230,240,245,.45)'; c.fillRect(w - 118, 10, 22, 10);

  const win = (x, y, ww, hh, title) => {
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 40; c.shadowOffsetY = 14;
    rrFill(c, x, y, ww, hh, 16); c.fillStyle = 'rgba(15,19,25,.94)'; c.fill(); c.restore();
    rrFill(c, x + .5, y + .5, ww - 1, hh - 1, 16); c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(x + 1, y + 40, ww - 2, 1);
    ['rgba(255,255,255,.22)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,.1)'].forEach((col, i) => { c.beginPath(); c.arc(x + 22 + i * 18, y + 20, 5.5, 0, TAU); c.fillStyle = col; c.fill(); });
    c.fillStyle = 'rgba(230,240,245,.78)'; c.font = `500 15px ${SANS}`; c.textAlign = 'center'; c.fillText(title, x + ww / 2, y + 21);
  };
  // editing timeline
  const ax = 34, ay = 52, aw = 906, ah = 540;
  win(ax, ay, aw, ah, 'Timeline');
  const vx = ax + 18, vy = ay + 56, vw = aw - 36, vh = 268;
  c.save(); rrFill(c, vx, vy, vw, vh, 10); c.clip();
  g = c.createLinearGradient(0, vy, 0, vy + vh); g.addColorStop(0, '#1b2a5c'); g.addColorStop(0.45, '#6d5bb8'); g.addColorStop(0.72, '#f0a37c'); g.addColorStop(1, '#f6c38f');
  c.fillStyle = g; c.fillRect(vx, vy, vw, vh);
  c.beginPath(); c.arc(vx + vw * 0.68, vy + vh * 0.66, 46, 0, TAU); c.fillStyle = 'rgba(255,236,200,.85)'; c.fill();
  const ridge = (base, amp, col, seed) => { c.beginPath(); c.moveTo(vx, vy + vh); for (let i = 0; i <= 60; i++) { const xx = vx + vw * i / 60; const yy = vy + vh * base - amp * (Math.sin(i * 0.31 + seed) * 0.6 + Math.sin(i * 0.11 + seed * 2) * 0.9); c.lineTo(xx, yy); } c.lineTo(vx + vw, vy + vh); c.closePath(); c.fillStyle = col; c.fill(); };
  ridge(0.74, 26, 'rgba(70,52,110,.85)', 1); ridge(0.84, 22, 'rgba(38,30,72,.95)', 4); ridge(0.95, 14, '#151230', 7);
  c.restore();
  c.fillStyle = 'rgba(230,240,245,.85)'; c.beginPath(); const py = vy + vh + 30; c.moveTo(vx + 6, py - 9); c.lineTo(vx + 20, py); c.lineTo(vx + 6, py + 9); c.closePath(); c.fill();
  c.textAlign = 'left'; c.font = `400 15px ${MONO}`; c.fillStyle = 'rgba(159,232,255,.95)'; c.fillText('00:01:24:12', vx + 38, py);
  c.fillStyle = 'rgba(230,240,245,.4)'; c.textAlign = 'right'; c.fillText('00:03:10:00', vx + vw, py);
  const ty0 = py + 26, trackH = 34, cols = ['rgba(159,232,255,.55)', 'rgba(150,128,255,.5)', 'rgba(240,170,120,.5)', 'rgba(120,220,170,.45)'];
  const clips = [[[0, .22], [.24, .58], [.6, .97]], [[.08, .4], [.45, .7]], [[0, .3], [.33, .9]], [[0, 1]]];
  clips.forEach((row, ri) => {
    const yy = ty0 + ri * (trackH + 8);
    c.fillStyle = 'rgba(255,255,255,.03)'; c.fillRect(vx, yy, vw, trackH);
    row.forEach(([s, e]) => { rrFill(c, vx + vw * s + 2, yy + 3, vw * (e - s) - 4, trackH - 6, 6); c.fillStyle = cols[ri]; c.fill(); });
    if (ri === 3) { c.fillStyle = 'rgba(10,30,24,.55)'; for (let i = 0; i < 150; i++) { const bh = 3 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.13)) * 20; c.fillRect(vx + 6 + i * (vw - 12) / 150, yy + trackH / 2 - bh / 2, 2.4, bh); } }
  });
  const phx = vx + vw * 0.43; c.fillStyle = '#fff'; c.fillRect(phx, ty0 - 8, 2, 4 * (trackH + 8)); c.beginPath(); c.moveTo(phx - 7, ty0 - 12); c.lineTo(phx + 9, ty0 - 12); c.lineTo(phx + 1, ty0 - 2); c.closePath(); c.fill();

  // notes
  const bx = 960, by = 52, bw = 470, bh2 = 540;
  win(bx, by, bw, bh2, 'Notes');
  c.textAlign = 'left'; c.fillStyle = 'rgba(240,245,248,.95)'; c.font = `600 30px ${SANS}`; c.fillText('Weekly plan', bx + 30, by + 92);
  c.fillStyle = 'rgba(230,240,245,.45)'; c.font = `400 14px ${MONO}`; c.fillText('Monday', bx + 30, by + 126);
  const bar = (x, y, ww, a = .16) => { rrFill(c, x, y, ww, 9, 4.5); c.fillStyle = `rgba(230,240,245,${a})`; c.fill(); };
  [300, 380, 340, 220].forEach((ww, i) => bar(bx + 30, by + 156 + i * 24, ww));
  const items = [[true, 250], [true, 300], [false, 210], [false, 280]];
  items.forEach(([done, ww], i) => {
    const yy = by + 280 + i * 44;
    rrFill(c, bx + 30, yy - 11, 22, 22, 6); c.strokeStyle = done ? 'rgba(159,232,255,.9)' : 'rgba(230,240,245,.3)'; c.lineWidth = 1.6; c.stroke();
    if (done) { c.beginPath(); c.moveTo(bx + 35, yy); c.lineTo(bx + 40, yy + 5); c.lineTo(bx + 47, yy - 5); c.strokeStyle = '#9fe8ff'; c.lineWidth = 2; c.stroke(); }
    bar(bx + 66, yy - 4.5, ww, done ? .1 : .2);
  });
  [360, 300].forEach((ww, i) => bar(bx + 30, by + 470 + i * 24, ww, .12));

  // code
  const cx0 = 1454, cy0 = 52, cw0 = 560, ch0 = 360;
  win(cx0, cy0, cw0, ch0, 'workspace.js');
  const tok = ['rgba(159,232,255,.8)', 'rgba(180,156,255,.8)', 'rgba(240,190,140,.75)', 'rgba(230,240,245,.5)', 'rgba(130,220,170,.7)'];
  const lines = [[[1, 60], [3, 120]], [[3, 30], [0, 90], [3, 50]], [[3, 30], [4, 160]], [[1, 40], [0, 70], [2, 110]], [[3, 60], [3, 90], [0, 60]], [[3, 30], [2, 140]], [[1, 50]], [[0, 80], [3, 140], [4, 70]], [[3, 30], [1, 60], [2, 90]], [[3, 50]]];
  lines.forEach((ln, i) => {
    const yy = cy0 + 70 + i * 27;
    c.fillStyle = 'rgba(230,240,245,.25)'; c.font = `400 13px ${MONO}`; c.textAlign = 'right'; c.fillText(String(i + 1), cx0 + 40, yy + 4);
    let xx = cx0 + 58 + (i % 3 === 2 ? 26 : 0);
    ln.forEach(([t, ww]) => { rrFill(c, xx, yy - 3, ww, 10, 4); c.fillStyle = tok[t]; c.fill(); xx += ww + 12; });
  });
  // chart
  const kx = 1454, ky = 432, kw0 = 560, kh0 = 160;
  win(kx, ky, kw0, kh0, 'Focus');
  c.beginPath();
  for (let i = 0; i <= 40; i++) { const xx = kx + 26 + (kw0 - 52) * i / 40; const yy = ky + 122 - (Math.sin(i * 0.33) * 0.5 + 0.5) * 50 - i * 0.6; i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
  c.strokeStyle = '#9fe8ff'; c.lineWidth = 2.5; c.stroke();
  c.lineTo(kx + kw0 - 26, ky + 140); c.lineTo(kx + 26, ky + 140); c.closePath();
  g = c.createLinearGradient(0, ky + 60, 0, ky + 140); g.addColorStop(0, 'rgba(159,232,255,.25)'); g.addColorStop(1, 'rgba(159,232,255,0)'); c.fillStyle = g; c.fill();

  // dock
  const dw = 470, dx = (w - dw) / 2, dy = h - 72;
  rrFill(c, dx, dy, dw, 60, 20); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.1)'; c.stroke();
  const dc = [['#59c8ef', '#2a6fd6'], ['#b49cff', '#6a4fd8'], ['#f3b27c', '#d9663f'], ['#86e3b6', '#2f9e74'], ['#e7edf1', '#8d959c'], ['#9fe8ff', '#4b8fb0'], ['#ffd27a', '#e09a2e']];
  dc.forEach(([a, b], i) => { const ix = dx + 22 + i * 62; g = c.createLinearGradient(ix, dy + 9, ix + 42, dy + 51); g.addColorStop(0, a); g.addColorStop(1, b); rrFill(c, ix, dy + 9, 42, 42, 11); c.fillStyle = g; c.fill(); });

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/* ---------- the shared backlight colour, in GLSL ---------- */
const GLOW_GLSL = /* glsl */`
uniform float uGlow; uniform float uMode; uniform float uTime; uniform vec3 uC1; uniform vec3 uC2;
vec3 glowCol(float x){
  if (uMode < 0.5) return uC1;
  if (uMode < 1.5) return uC1 * (0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * 1.9)));
  float w = 0.5 + 0.5 * sin(x * 2.1 - uTime * 2.2);
  return mix(uC1, uC2, w);
}`;

/* ---------- scroll choreography ---------- */
// p: stage progress; lid in degrees; yaw/pitch/dist place the camera around the target t; fit/fitV are the widths and heights that must stay in frame
const KF = [
  { p: 0.00, lid: 0, yaw: -0.62, pitch: 0.50, dist: 7.6, fit: 4.3, fitV: 1.7, tx: 0, ty: 0.08, tz: 0 },
  { p: 0.06, lid: 0, yaw: -0.56, pitch: 0.48, dist: 7.6, fit: 4.3, fitV: 1.7, tx: 0, ty: 0.08, tz: 0 },
  { p: 0.27, lid: 110, yaw: -0.2, pitch: 0.3, dist: 8.0, fit: 4.6, fitV: 2.4, tx: 0, ty: 0.5, tz: -0.3 },
  { p: 0.38, lid: 110, yaw: -0.08, pitch: 0.28, dist: 8.0, fit: 4.6, fitV: 2.4, tx: 0, ty: 0.5, tz: -0.3 },
  { p: 0.465, lid: 100, yaw: 2.62, pitch: 0.16, dist: 1.7, fit: 1.25, fitV: 0.34, tx: 0.82, ty: 0.05, tz: -0.7 },
  { p: 0.64, lid: 100, yaw: 3.5, pitch: 0.16, dist: 1.7, fit: 1.25, fitV: 0.34, tx: -0.82, ty: 0.05, tz: -0.7 },
  { p: 0.73, lid: 110, yaw: 0.44, pitch: 0.8, dist: 2.6, fit: 1.9, fitV: 1.0, tx: 0.2, ty: 0.1, tz: 0.08 },
  { p: 0.86, lid: 110, yaw: 0.36, pitch: 0.82, dist: 2.5, fit: 1.9, fitV: 1.0, tx: 0.2, ty: 0.1, tz: 0.08 },
  { p: 0.96, lid: 180, yaw: 0.02, pitch: 1.1, dist: 8.4, fit: 4.3, fitV: 3.0, tx: 0, ty: 0.05, tz: -0.7 },
  { p: 1.00, lid: 180, yaw: 0.0, pitch: 1.12, dist: 8.4, fit: 4.3, fitV: 3.0, tx: 0, ty: 0.05, tz: -0.7 },
];
const FIELDS = ['lid', 'yaw', 'pitch', 'dist', 'fit', 'fitV', 'tx', 'ty', 'tz'];
function poseAt(p, out) {
  let i = 0;
  while (i < KF.length - 2 && p > KF[i + 1].p) i++;
  const a = KF[i], b = KF[i + 1];
  const t = sm((p - a.p) / (b.p - a.p));
  for (const f of FIELDS) out[f] = lerp(a[f], b[f], t);
  return out;
}
const PORTS_A = 0.47, PORTS_B = 0.635; // the nine labels light one by one across this range
const PRESS_A = 0.735, PRESS_B = 0.855;

export async function start({ still = false, onFail = () => {} } = {}) {
  const root = document.documentElement;
  const canvas = document.getElementById('gl');
  const glEl = document.getElementById('xpGl');
  const stage = document.getElementById('top');
  const copyEl = document.getElementById('xpCopy');
  const labelsEl = document.getElementById('xpLabels');
  const portN = document.getElementById('xpPortN');
  const railLis = [...document.querySelectorAll('#xpRail li')];
  const deg1 = document.getElementById('xpDeg1'), deg2 = document.getElementById('xpDeg2');
  const mm = document.getElementById('xpMm'), mmBar = document.getElementById('xpMmBar');
  const combos = [...document.querySelectorAll('.combo')];
  const coarse = matchMedia('(pointer: coarse)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { onFail(); return; }
  // without a GPU every frame costs the CPU: use the still drawing instead
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name) && !/[?&]gl=force/.test(location.search)) { renderer.dispose(); onFail(); return; }
  } catch (e) {}

  const dprCap = coarse ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // fonts first, so the canvas textures draw with the right type
  try { await Promise.race([Promise.all([document.fonts.load(`500 40px ${SANS}`), document.fonts.load(`400 20px ${SANS}`), document.fonts.load(`400 16px ${MONO}`)]), new Promise(r => setTimeout(r, 1800))]); } catch (e) {}

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-3.5, 6, 4.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfeaff, 1.3); rim.position.set(3, 2.5, -6); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xe8f0ff, 0.5); fill.position.set(5, 3, 3); scene.add(fill);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const TAN = Math.tan(THREE.MathUtils.degToRad(28) / 2);

  /* ---------- materials ---------- */
  const alu = new THREE.MeshPhysicalMaterial({ color: 0x3b4046, metalness: 1, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35, envMap: envTex, envMapIntensity: 0.72 });
  const aluDark = new THREE.MeshPhysicalMaterial({ color: 0x2a2e33, metalness: 1, roughness: 0.32, envMap: envTex, envMapIntensity: 0.7 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.85, envMap: envTex, envMapIntensity: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x040506, metalness: 0, roughness: 0.18, clearcoat: 0.25, clearcoatRoughness: 0.12, envMap: envTex, envMapIntensity: 0.1 });
  const screenTex = drawScreen();
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.16, metalness: 0, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0, envMap: envTex, envMapIntensity: 0.05 });
  const black = new THREE.MeshBasicMaterial({ color: 0x010101 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.55, envMap: envTex, envMapIntensity: 0.6 });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.95, envMap: envTex, envMapIntensity: 0.4 });

  const U = {
    uGlow: { value: 0 }, uMode: { value: 0 }, uTime: { value: 0 },
    uC1: { value: new THREE.Color(0x9fe8ff) }, uC2: { value: new THREE.Color(0xb49cff) },
  };

  /* ---------- body ---------- */
  const device = new THREE.Group(); scene.add(device);
  const wellW = KW + 0.05, wellD = KD + 0.05;
  const base = new THREE.Mesh(slab(W, D, BT - FOOT, CR, BEV, 5, { w: wellW, d: wellD, r: 0.022, x: 0, z: 0 }), alu);
  base.position.y = FOOT; device.add(base);
  const floorH = BT - WELL - FOOT - 0.003;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(wellW, floorH, wellD), floorMat);
  floor.position.y = FOOT + 0.003 + floorH / 2; device.add(floor);
  const footGeo = new THREE.CylinderGeometry(0.05, 0.05, FOOT, 20);
  [[-1.55, 0.52], [1.55, 0.52], [-1.55, -0.52], [1.55, -0.52]].forEach(([x, z]) => { const f = new THREE.Mesh(footGeo, footMat); f.position.set(x, FOOT / 2, z); device.add(f); });

  // hinge knuckles at both ends of the back edge
  const knGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.34, 32); knGeo.rotateZ(Math.PI / 2);
  [-1.38, 1.38].forEach(x => { const k = new THREE.Mesh(knGeo, aluDark); k.position.set(x, BT, -D / 2); device.add(k); });

  /* ---------- keyboard ---------- */
  const keys = layout();
  const legendTex = drawLegends(keys);
  const haloTex = drawHalo(keys);
  const groups = new Map();
  keys.forEach(k => { const id = `${k.w.toFixed(4)}x${k.d.toFixed(4)}`; if (!groups.has(id)) groups.set(id, []); groups.get(id).push(k); });
  const capMats = [];
  const m4 = new THREE.Matrix4();
  for (const list of groups.values()) {
    const k0 = list[0];
    const geo = keycapGeo(k0.w, k0.d);
    const leg = new Float32Array(list.length * 4);
    list.forEach((k, i) => {
      leg[i * 4] = (k.x - k.w / 2 + KW / 2) / KW; leg[i * 4 + 1] = (k.x + k.w / 2 + KW / 2) / KW;
      leg[i * 4 + 2] = (k.z - k.d / 2 + KD / 2) / KD; leg[i * 4 + 3] = (k.z + k.d / 2 + KD / 2) / KD;
    });
    geo.setAttribute('aLeg', new THREE.InstancedBufferAttribute(leg, 4));
    const mat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.58, metalness: 0, envMap: envTex, envMapIntensity: 0.6 });
    const uCap = { value: new THREE.Vector2(k0.w, k0.d) };
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, { uLegend: { value: legendTex }, uCap });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aLeg; uniform vec2 uCap; varying vec2 vLegUv; varying float vTop; varying float vWX;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vTop = step(0.98, normal.y);
          vec2 lq = clamp(vec2(position.x / uCap.x + 0.5, position.z / uCap.y + 0.5), 0.0, 1.0);
          vLegUv = vec2(mix(aLeg.x, aLeg.y, lq.x), 1.0 - mix(aLeg.z, aLeg.w, lq.y));
          #ifdef USE_INSTANCING
            vWX = (instanceMatrix * vec4(position, 1.0)).x;
          #else
            vWX = position.x;
          #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D uLegend; varying vec2 vLegUv; varying float vTop; varying float vWX;\n${GLOW_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float legA = texture2D(uLegend, vLegUv).a * vTop;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5), legA * (1.0 - 0.8 * uGlow));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += glowCol(vWX) * legA * uGlow * 1.5;`);
    };
    mat.customProgramCacheKey = () => 'gh-keycap';
    capMats.push(mat);
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((k, i) => { k.mesh = im; k.i = i; k.depth = 0; m4.makeTranslation(k.x, KEY_TOP, k.z); im.setMatrixAt(i, m4); });
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    device.add(im);
  }
  const setDepth = (k, d) => {
    if (Math.abs(k.depth - d) < 1e-5) return false;
    k.depth = d; m4.makeTranslation(k.x, KEY_TOP - d, k.z); k.mesh.setMatrixAt(k.i, m4); k.mesh.instanceMatrix.needsUpdate = true; return true;
  };
  const findKey = l => keys.find(k => k.label === l);
  const kH = findKey('H'), kFn = findKey('fn'), modeKeys = [findKey('Q'), findKey('W'), findKey('E')];

  // backlight leaking around the keycaps
  const haloMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uMap: { value: haloTex } }, U),
    vertexShader: 'varying vec2 vUv; varying float vX; void main(){ vUv = uv; vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying float vX;\n${GLOW_GLSL}\nvoid main(){ float a = texture2D(uMap, vUv).r; gl_FragColor = vec4(glowCol(vX) * a * uGlow * 0.9, 1.0);\n#include <colorspace_fragment>\n}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const haloGeo = new THREE.PlaneGeometry(KW + 0.04, KD + 0.04); haloGeo.rotateX(-Math.PI / 2);
  const halo = new THREE.Mesh(haloGeo, haloMat); halo.position.y = BT - WELL + 0.0012; device.add(halo);

  /* ---------- the nine ports, back edge, left to right as seen from behind ---------- */
  const portDefs = [['USB-C', 0.09, 0.032, 0.016], ['USB-C', 0.09, 0.032, 0.016], ['USB-A', 0.13, 0.046, 0.004], ['USB-A', 0.13, 0.046, 0.004], ['USB-A', 0.13, 0.046, 0.004], ['USB-A', 0.13, 0.046, 0.004], ['HDMI', 0.15, 0.044, 0], ['SD', 0.24, 0.02, 0.01], ['TF', 0.12, 0.014, 0.007]];
  const portGap = 0.1, totalW = portDefs.reduce((s, d) => s + d[1], 0) + portGap * (portDefs.length - 1);
  const portY = 0.04, backZ = -D / 2;
  const ports = [];
  let px = totalW / 2;
  const ringGeoCache = new Map();
  for (const [name, pw, ph, pr] of portDefs) {
    const x = px - pw / 2; px -= pw + portGap;
    const g = new THREE.Group(); g.position.set(x, portY, backZ - 0.0004); g.rotation.y = Math.PI; device.add(g);
    let holeShape;
    if (name === 'HDMI') {
      holeShape = new THREE.Shape(); const hw = pw / 2, hh = ph / 2, ch = 0.016;
      holeShape.moveTo(-hw, hh); holeShape.lineTo(hw, hh); holeShape.lineTo(hw, -hh + ch); holeShape.lineTo(hw - ch, -hh); holeShape.lineTo(-hw + ch, -hh); holeShape.lineTo(-hw, -hh + ch); holeShape.closePath();
    } else holeShape = rr(new THREE.Shape(), pw, ph, pr || 0.003);
    const hole = new THREE.Mesh(new THREE.ShapeGeometry(holeShape, 8), black); g.add(hole);
    // machined chamfer ring and a glow ring that lights when the port is called out
    const ringKey = `${name}`;
    if (!ringGeoCache.has(ringKey)) {
      const outer = name === 'HDMI' ? rr(new THREE.Shape(), pw + 0.011, ph + 0.011, 0.006) : rr(new THREE.Shape(), pw + 0.01, ph + 0.01, (pr || 0.003) + 0.005);
      outer.holes.push(name === 'HDMI' ? rr(new THREE.Path(), pw, ph, 0.004) : rr(new THREE.Path(), pw, ph, pr || 0.003));
      ringGeoCache.set(ringKey, new THREE.ShapeGeometry(outer, 8));
    }
    const ring = new THREE.Mesh(ringGeoCache.get(ringKey), aluDark); ring.position.z = 0.0002; g.add(ring);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const glowRing = new THREE.Mesh(ringGeoCache.get(ringKey), glowMat); glowRing.position.z = 0.0004; g.add(glowRing);
    if (name === 'USB-A') { const t = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.78, ph * 0.3), plastic); t.position.set(0, ph * 0.12, 0.0001); g.add(t); }
    if (name === 'USB-C') { const t = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.62, ph * 0.22), plastic); t.position.z = 0.0001; g.add(t); }
    if (name === 'HDMI') { const t = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.7, ph * 0.22), plastic); t.position.set(0, ph * 0.05, 0.0001); g.add(t); }
    ports.push({ name, glowMat, world: new THREE.Vector3(x, portY - ph / 2 - 0.004, backZ - 0.01), lit: 0 });
  }
  // labels in HTML, pinned to the ports
  labelsEl.innerHTML = ports.map((p, i) => `<div class="pl ${i % 2 ? 'dn' : 'up'}"><i></i><span><b>${String(i + 1).padStart(2, '0')}</b><span class="nm">${p.name}</span></span></div>`).join('');
  const labelEls = [...labelsEl.querySelectorAll('.pl')];
  labelEls.forEach((el, i) => { const len = i % 2 ? 58 : 26; el.querySelector('i').style.height = len + 'px'; el.querySelector('span').style.top = len + 'px'; });

  /* ---------- lid ---------- */
  const lid = new THREE.Group(); lid.position.set(0, BT, -D / 2); device.add(lid);
  const lidBody = new THREE.Mesh(slab(W, D, LT - 0.0015, CR, BEV, 5), alu);
  lidBody.position.set(0, 0.0015, D / 2); lid.add(lidBody);
  const bezelGeo = new THREE.ShapeGeometry(rr(new THREE.Shape(), W - 0.026, D - 0.026, CR - 0.013), 12); bezelGeo.rotateX(Math.PI / 2);
  const bezel = new THREE.Mesh(bezelGeo, glass); bezel.position.set(0, 0.0015 - 0.0006, D / 2); lid.add(bezel);
  const scrGeo = new THREE.PlaneGeometry(SW, SH); scrGeo.rotateX(Math.PI / 2);
  const scr = new THREE.Mesh(scrGeo, screenMat); scr.position.set(0, 0.0015 - 0.0011, D / 2); lid.add(scr);

  /* ---------- soft contact shadows ---------- */
  const shAlpha = drawShadow();
  const shBaseMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shAlpha, transparent: true, depthWrite: false, opacity: 0.85 });
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  const shBase = new THREE.Mesh(shGeo, shBaseMat); shBase.scale.set(W * 1.32, 1, D * 1.55); shBase.position.y = 0.0005; shBase.renderOrder = -1; device.add(shBase);
  const shLidMat = shBaseMat.clone(); shLidMat.opacity = 0;
  const shLid = new THREE.Mesh(shGeo, shLidMat); shLid.position.y = 0.0007; shLid.renderOrder = -1; device.add(shLid);

  /* ---------- layout, view offset and sizing ---------- */
  let cw = 1, chh = 1, areaW = 1, areaH = 1;
  const resize = () => {
    cw = Math.max(1, glEl.clientWidth); chh = Math.max(1, glEl.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap));
    renderer.setSize(cw, chh, false);
    let x0 = 0, x1 = cw, y0 = 0, y1 = chh;
    if (!still) {
      const gr = glEl.getBoundingClientRect(), cr = copyEl.getBoundingClientRect();
      const nav = 64;
      if (cr.top - gr.top > chh * 0.3) { y0 = nav; y1 = cr.top - gr.top + 18; }
      else { x0 = cr.right - gr.left + cw * 0.02; y0 = nav * 0.5; }
    }
    areaW = x1 - x0; areaH = y1 - y0;
    if (still) glEl.style.removeProperty('--mask');
    else if (y1 < chh) glEl.style.setProperty('--mask', `linear-gradient(180deg,#000 ${Math.round(y1 - 70)}px,transparent ${Math.round(y1 + 10)}px)`);
    else glEl.style.setProperty('--mask', `linear-gradient(90deg,transparent ${Math.round(x0 - 70)}px,#000 ${Math.round(x0 + 120)}px)`);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    camera.aspect = cw / chh;
    camera.setViewOffset(cw, chh, -(cx - cw / 2), -(cy - chh / 2), cw, chh);
    camera.updateProjectionMatrix();
    stage.querySelector('.xp-pin').style.setProperty('--gx', `${(cx / cw * 100).toFixed(1)}%`);
    stage.querySelector('.xp-pin').style.setProperty('--gy', `${(cy / chh * 100).toFixed(1)}%`);
    dirty = true;
  };

  /* ---------- state ---------- */
  const pose = {};
  let pTarget = 0, pS = 0, dirty = true;
  let dragYaw = 0, dragPitch = 0, vYaw = 0, dragging = false, idle = 0, drift = 0, lastX = 0, lastY = 0, pointerType = 'mouse';
  let mode = 0, modeT = 0;
  const anims = []; // { k, t0, dur }
  const tgt = new THREE.Vector3(), v3 = new THREE.Vector3();
  let lastDeg = -1, lastLit = -1, lastMm = -1, lastLabelVis = -1;

  const readProgress = () => {
    const r = stage.getBoundingClientRect(); const span = r.height - innerHeight;
    pTarget = span > 0 ? cl(-r.top / span) : 0;
  };

  const apply = (p, now) => {
    poseAt(still ? 0.33 : p, pose);
    // camera
    const w = still || p < 0.004 ? 1 : 1 - sm((p - 0.004) / 0.08);
    const yaw = pose.yaw + dragYaw + drift * w + (still ? -0.28 : 0);
    const pitch = cl(pose.pitch + dragPitch, 0.06, 1.3);
    const dist = Math.max(pose.dist, (pose.fit / 2) / (TAN * areaW / chh), (pose.fitV / 2) / (TAN * areaH / chh));
    tgt.set(pose.tx, pose.ty, pose.tz);
    camera.position.set(tgt.x + dist * Math.sin(yaw) * Math.cos(pitch), tgt.y + dist * Math.sin(pitch), tgt.z + dist * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(tgt);
    // lid, screen, light
    const th = THREE.MathUtils.degToRad(pose.lid);
    lid.rotation.x = -th;
    const on = sm((pose.lid - 50) / 55);
    screenMat.emissiveIntensity = 1.1 * on;
    U.uGlow.value = sm((pose.lid - 70) / 45);
    // shadows: the lid's falls behind the base as it opens
    const c = Math.cos(th);
    shLid.scale.set(W * 1.32, 1, Math.max(0.35, 1.55 * D * Math.abs(c)));
    shLid.position.z = -D / 2 + (D / 2) * c;
    shLidMat.opacity = c < 0 ? 0.85 * c * c : 0;
    // readouts
    const dg = Math.round(pose.lid);
    if (dg !== lastDeg) { lastDeg = dg; const s = `${String(dg).padStart(3, '0')}\u00b0`; if (deg1) deg1.textContent = s; if (deg2) deg2.textContent = s; }
    // ports
    const portT = cl((p - PORTS_A) / (PORTS_B - PORTS_A));
    const lit = p < PORTS_A - 0.02 ? 0 : 1 + Math.min(8, Math.floor(portT * 9));
    if (lit !== lastLit) {
      lastLit = lit;
      if (portN) portN.textContent = String(Math.max(1, lit)).padStart(2, '0');
      railLis.forEach((li, i) => li.classList.toggle('lit', i < lit));
      labelEls.forEach((el, i) => el.classList.toggle('lit', i < lit));
    }
    let anim = false;
    ports.forEach((pt, i) => {
      const target = i < lit ? 1 : 0;
      if (Math.abs(pt.lit - target) > 0.01) { pt.lit += (target - pt.lit) * 0.2; anim = true; } else pt.lit = target;
      pt.glowMat.opacity = pt.lit * 0.95;
    });
    const lv = still ? 0 : sm((p - 0.425) / 0.035) * (1 - sm((p - 0.645) / 0.03));
    if (Math.abs(lv - lastLabelVis) > 0.004) { lastLabelVis = lv; labelsEl.style.opacity = lv.toFixed(3); }
    if (lv > 0.001) {
      camera.updateMatrixWorld();
      ports.forEach((pt, i) => {
        v3.copy(pt.world).project(camera);
        const x = (v3.x * 0.5 + 0.5) * cw, y = (-v3.y * 0.5 + 0.5) * chh;
        labelEls[i].style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      });
    }
    // keys: the scroll presses H twice; the shortcuts press FN and their letter
    const pt = cl((p - PRESS_A) / (PRESS_B - PRESS_A));
    const bump = (t, c0) => sm(1 - Math.abs(t - c0) / 0.16);
    const press = still ? 0 : Math.max(bump(pt, 0.28), bump(pt, 0.72));
    let hDepth = TRAVEL * press;
    const animDepth = new Map();
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i], t = (now - a.t0) / a.dur;
      if (t >= 1) { anims.splice(i, 1); animDepth.set(a.k, Math.max(animDepth.get(a.k) || 0, 0)); continue; }
      const d = TRAVEL * (t < 0.3 ? sm(t / 0.3) : 1 - sm((t - 0.45) / 0.55));
      animDepth.set(a.k, Math.max(animDepth.get(a.k) || 0, d)); anim = true;
    }
    setDepth(kH, Math.max(hDepth, animDepth.get(kH) || 0));
    [kFn, ...modeKeys].forEach(k => setDepth(k, animDepth.get(k) || 0));
    const mmv = Math.round(hDepth / TRAVEL * 15) / 10;
    if (mmv !== lastMm) { lastMm = mmv; if (mm) mm.textContent = `${mmv.toFixed(1)} mm`; if (mmBar) mmBar.style.transform = `scaleX(${(hDepth / TRAVEL).toFixed(3)})`; }
    return anim;
  };

  /* ---------- input ---------- */
  if (!still) {
    canvas.addEventListener('pointerdown', e => {
      dragging = true; pointerType = e.pointerType; lastX = e.clientX; lastY = e.clientY; vYaw = 0; idle = 0;
      canvas.classList.add('dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
      kick();
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
      const k = 5.2 / Math.max(600, cw);
      dragYaw -= dx * k; vYaw = -dx * k;
      if (pointerType === 'mouse') dragPitch = cl(dragPitch + dy * 0.003, -0.3, 0.45);
      idle = 0; kick();
    });
    const end = () => { if (!dragging) return; dragging = false; canvas.classList.remove('dragging'); kick(); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', end);
  }
  combos.forEach(b => b.addEventListener('click', () => {
    mode = +b.dataset.mode; U.uMode.value = mode;
    combos.forEach(o => { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-pressed', String(on)); });
    const now = performance.now();
    anims.push({ k: kFn, t0: now, dur: 520 }, { k: modeKeys[mode], t0: now + 70, dur: 520 });
    if (still) { apply(0, now); renderer.render(scene, camera); } else kick();
  }));

  /* ---------- loop ---------- */
  let visible = true, raf = 0, last = performance.now();
  const loop = now => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let changed = dirty, alive = false;
    if (!still) {
      readProgress();
      const k = 1 - Math.exp(-dt * 7.5);
      if (Math.abs(pTarget - pS) > 0.00005) { pS += (pTarget - pS) * k; changed = true; } else if (pS !== pTarget) { pS = pTarget; changed = true; }
      if (dragging) { changed = true; idle = 0; }
      else {
        if (Math.abs(vYaw) > 0.00005) { dragYaw += vYaw; vYaw *= 0.92; changed = true; } else vYaw = 0;
        if (Math.abs(dragYaw) > 0.0005 || Math.abs(dragPitch) > 0.0005) {
          alive = true; idle += dt;
          if (idle > 2.4) {
            if (idle - dt <= 2.4) dragYaw -= TAU * Math.round(dragYaw / TAU);
            const e = Math.exp(-dt * 2.2); dragYaw *= e; dragPitch *= e; changed = true;
          }
        } else { dragYaw = 0; dragPitch = 0; idle = 0; }
      }
      if (pS < 0.004 && !dragging) { drift += dt * 0.1; if (drift > Math.PI) drift -= TAU; changed = true; }
    }
    if (U.uGlow.value > 0.01 && mode !== 0) { U.uTime.value += dt; changed = true; }
    if (anims.length) changed = true;
    if (changed) {
      if (apply(pS, now)) alive = true;
      renderer.render(scene, camera);
      dirty = false;
      alive = true;
    }
    if (visible && !still && alive) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  if (!still) addEventListener('scroll', () => kick(), { passive: true });
  new ResizeObserver(() => { resize(); if (still) { apply(0, performance.now()); renderer.render(scene, camera); } else kick(); }).observe(glEl);
  if ('IntersectionObserver' in window && !still) {
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } }, { rootMargin: '80px 0px' }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } } else kick(); });

  // first frame, then fade the canvas in
  resize();
  readProgress(); pS = pTarget;
  try {
    renderer.compile(scene, camera);
    apply(pS, performance.now());
    renderer.render(scene, camera);
  } catch (e) { renderer.dispose(); onFail(); return; }
  root.classList.add('gl-on');
  if (!still) kick();
}
