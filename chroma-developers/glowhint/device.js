// GlowHint in WebGL. One CNC aluminium body: a full keyboard with numeric keypad in a recessed well, a 12.8 inch
// bar shaped 4K touchscreen across the lid, a seam hinge that opens to 180 degrees, and nine ports along the back edge.
// One canvas moves between the sections that show the device; it renders only while one of them is on screen and
// only when something changed. The scene is built in small steps so the page never stalls.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// one unit is 10 cm. Closed: 36 x 14 cm, 21 mm (base 10.8 mm with feet, lid 10.2 mm)
const W = 3.6, D = 1.4, FOOT = 0.004, BT = 0.108, LT = 0.102, BEV = 0.0085, CR = 0.07;
const P = 0.1735, GAP = 0.027, CAP_T = 0.012, KEY_TOP = BT - 0.0016, WELL = 0.024, TRAVEL = 0.015;
const NPG = 0.42, UNITS = 15 + NPG + 4, KW = UNITS * P, ROWS_U = 5.62, KD = ROWS_U * P, KZ = 0.018;
const SW = 3.12, SH = 0.92; // 12.8 inch diagonal, bar shaped
const KN_R = 0.03, KN_L = 0.44, KN_X = 1.3;
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ease = x => { x = cl(x); return 1 - Math.pow(1 - x, 3); };
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const SANS = '"Host Grotesk", system-ui, sans-serif', MONO = '"Martian Mono", ui-monospace, monospace';
const idle = () => new Promise(r => { if ('requestIdleCallback' in window) requestIdleCallback(() => r(), { timeout: 90 }); else setTimeout(r, 12); });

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

// smooth machined edges, perfectly flat faces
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

// a flat slab with a machined chamfer; optional hole; spans y 0..h
function slab(w, d, h, r, bev, segs, hole) {
  const s = rr(new THREE.Shape(), w - 2 * bev, d - 2 * bev, Math.max(0.002, r - bev));
  if (hole) s.holes.push(rr(new THREE.Path(), hole.w + 2 * bev, hole.d + 2 * bev, hole.r + bev, hole.x || 0, -(hole.z || 0)));
  let g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: segs, curveSegments: 14 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bev, 0);
  g.deleteAttribute('normal');
  g = toCreasedNormals(g, Math.PI / 4.2);
  return cleanNormals(g);
}

function keycapGeo(w, d) {
  const b = 0.0022;
  const s = rr(new THREE.Shape(), w - 2 * b, d - 2 * b, 0.014 - b);
  const g = new THREE.ExtrudeGeometry(s, { depth: CAP_T - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b - CAP_T, 0); // top face at y = 0
  return g;
}

function canvasEl(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rrFill(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/* ---------- keyboard: US Windows main block, then the numeric keypad ---------- */
function layout() {
  const main = [
    { h: 0.62, k: [['esc', 1], ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1], ['prt sc', 1], ['del', 1]] },
    { h: 1, k: [['`|~', 1], ['1|!', 1], ['2|@', 1], ['3|#', 1], ['4|$', 1], ['5|%', 1], ['6|^', 1], ['7|&', 1], ['8|*', 1], ['9|(', 1], ['0|)', 1], ['-|_', 1], ['=|+', 1], ['backspace', 2]] },
    { h: 1, k: [['tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[|{', 1], [']|}', 1], ['\\||', 1.5]] },
    { h: 1, k: [['caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';|:', 1], ["'|\"", 1], ['enter', 2.25]] },
    { h: 1, k: [['shift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',|<', 1], ['.|>', 1], ['/|?', 1], ['shift', 2.75]] },
    { h: 1, k: [['ctrl', 1.25], ['fn', 1], ['win', 1.25], ['alt', 1.25], ['', 5.25], ['alt', 1], ['ctrl', 1], ['\u25C0', 1], ['ud', 1], ['\u25B6', 1]] },
  ];
  // keypad rows: [label, width, rows tall]
  const pad = [
    [['home', 1, 1], ['end', 1, 1], ['pg up', 1, 1], ['pg dn', 1, 1]],
    [['num', 1, 1], ['/', 1, 1], ['*', 1, 1], ['-', 1, 1]],
    [['7', 1, 1], ['8', 1, 1], ['9', 1, 1], ['+', 1, 2]],
    [['4', 1, 1], ['5', 1, 1], ['6', 1, 1]],
    [['1', 1, 1], ['2', 1, 1], ['3', 1, 1], ['enter', 1, 2]],
    [['0', 2, 1], ['.', 1, 1]],
  ];
  const keys = [];
  const x0 = -KW / 2, z0 = -KD / 2;
  const rowZ = []; let zc = z0;
  for (const row of main) { rowZ.push([zc, row.h]); zc += row.h * P; }
  main.forEach((row, ri) => {
    const [rz] = rowZ[ri];
    let xc = x0;
    for (const [label, w] of row.k) {
      const cx = xc + (w * P) / 2;
      if (label === 'ud') {
        const hh = row.h * P / 2;
        keys.push({ label: '\u25B2', x: cx, z: rz + hh / 2, w: w * P - GAP, d: hh - GAP * 0.55 });
        keys.push({ label: '\u25BC', x: cx, z: rz + hh * 1.5, w: w * P - GAP, d: hh - GAP * 0.55 });
      } else keys.push({ label, x: cx, z: rz + (row.h * P) / 2, w: w * P - GAP, d: row.h * P - GAP });
      xc += w * P;
    }
  });
  const px0 = x0 + (15 + NPG) * P;
  const taken = new Set();
  pad.forEach((row, ri) => {
    let col = 0;
    for (const [label, w, tall] of row) {
      while (taken.has(`${ri}:${col}`)) col++;
      const [rz, rh] = rowZ[ri];
      let depth = rh * P;
      for (let t = 1; t < tall; t++) { depth += rowZ[ri + t][1] * P; for (let c = 0; c < w; c++) taken.add(`${ri + t}:${col + c}`); }
      keys.push({ label, pad: true, x: px0 + (col + w / 2) * P, z: rz + depth / 2, w: w * P - GAP, d: depth - GAP });
      col += w;
    }
  });
  keys.forEach(k => { k.z += KZ; });
  return keys;
}

/* ---------- textures drawn in code ---------- */
function drawLegends(keys, cw) {
  const ch = Math.round(cw * KD / KW), sx = cw / KW, u = P * sx;
  const cv = canvasEl(cw, ch), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.textBaseline = 'middle';
  for (const k of keys) {
    if (!k.label) continue;
    const px = (k.x + KW / 2) * sx, pz = (k.z - KZ + KD / 2) * sx, kw = k.w * sx, kd = k.d * sx;
    const L = k.label, sz = Math.min(kd, u);
    c.textAlign = 'center';
    if (L.length === 1 && /[A-Z]/.test(L)) { c.font = `500 ${Math.round(sz * 0.34)}px ${SANS}`; c.fillText(L, px, pz + 1); }
    else if (L.length === 3 && L[1] === '|') {
      c.font = `400 ${Math.round(sz * 0.24)}px ${SANS}`; c.fillText(L[2], px, pz - sz * 0.17);
      c.font = `500 ${Math.round(sz * 0.27)}px ${SANS}`; c.fillText(L[0], px, pz + sz * 0.17);
    } else if (/^[\u25B2\u25BC\u25C0\u25B6]$/.test(L)) { c.font = `400 ${Math.round(Math.min(kd, kw) * 0.4)}px ${SANS}`; c.fillText(L, px, pz + 1); }
    else if (k.pad && L.length === 1) { c.font = `500 ${Math.round(u * 0.32)}px ${SANS}`; c.fillText(L, px, pz + 1); }
    else if (/^F\d|^esc$|^del$|^prt|^home$|^end$|^pg/.test(L)) { c.font = `400 ${Math.round(sz * 0.34)}px ${SANS}`; c.fillText(L, px, pz + 1); }
    else { c.font = `400 ${Math.round(u * 0.18)}px ${SANS}`; c.textAlign = 'left'; c.fillText(L, px - kw / 2 + u * 0.13, pz + kd / 2 - u * 0.2); }
  }
  return new THREE.CanvasTexture(cv);
}

function drawHalo(keys) {
  const pad = 0.04, cw = 1024, ch = Math.round(cw * (KD + pad) / (KW + pad)), sx = cw / (KW + pad);
  const cv = canvasEl(cw, ch), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch);
  c.shadowColor = 'rgba(255,255,255,1)'; c.shadowBlur = 7;
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (const k of keys) {
    const px = (k.x + KW / 2 + pad / 2) * sx, pz = (k.z - KZ + KD / 2 + pad / 2) * sx, kw = k.w * sx, kd = k.d * sx;
    rrFill(c, px - kw / 2, pz - kd / 2, kw, kd, 4); c.fill();
  }
  return new THREE.CanvasTexture(cv);
}

function drawShadow() {
  const cv = canvasEl(256, 256), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256);
  c.shadowColor = '#fff'; c.shadowBlur = 30; c.shadowOffsetX = 600;
  c.fillStyle = '#fff';
  rrFill(c, 40 - 600, 40, 176, 176, 26); c.fill();
  return new THREE.CanvasTexture(cv);
}

function drawLogo() {
  const cv = canvasEl(1024, 192), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 192);
  c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 9;
  rrFill(c, 214, 62, 92, 56, 12); c.stroke();
  c.fillRect(224, 136, 72, 8);
  c.font = `600 104px ${SANS}`; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillText('GlowHint', 336, 98);
  return new THREE.CanvasTexture(cv);
}

function drawProtector() {
  const cv = canvasEl(1024, 300), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 300);
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
  rrFill(c, 4, 4, 1016, 292, 16); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5;
  const ux = 1004 / UNITS, uy = 282 / ROWS_U, x0 = 10, rh = [0.62, 1, 1, 1, 1, 1];
  let y = 9;
  rh.forEach(h => {
    const n = h < 1 ? 15 : 14;
    for (let i = 0; i < n; i++) { rrFill(c, x0 + i * (15 / n) * ux + 2, y + 2, (15 / n) * ux - 4, h * uy - 4, 5); c.stroke(); }
    for (let i = 0; i < 4; i++) { rrFill(c, x0 + (15 + NPG + i) * ux + 2, y + 2, ux - 4, h * uy - 4, 5); c.stroke(); }
    y += h * uy;
  });
  return new THREE.CanvasTexture(cv);
}

// the screen: a wide desktop with an editing timeline, clips, notes, code and a small chart.
// The wallpaper and the windows are drawn on two layers, so the windows can arrive one by one in the display section.
const SCR_LH = 683, SCR_LW = 683 * SW / SH;
const WINS = [[34, 52, 906, 540], [960, 52, 300, 540], [1280, 52, 470, 540], [1774, 52, SCR_LW - 1808, 360], [1774, 432, SCR_LW - 1808, 160]];
function drawScreen(w) {
  const h = Math.round(w * SH / SW), s = h / 683, lw = w / s;
  const cv = canvasEl(w, h), cvW = canvasEl(w, h), cB = cv.getContext('2d'), cWin = cvW.getContext('2d');
  cB.scale(s, s); cWin.scale(s, s);
  let c = cB;
  const H = 683;
  let g = c.createLinearGradient(0, 0, lw, H); g.addColorStop(0, '#05121a'); g.addColorStop(0.55, '#070b16'); g.addColorStop(1, '#0d0a1c');
  c.fillStyle = g; c.fillRect(0, 0, lw, H);
  const blob = (x, y, r, col) => { const rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2); };
  blob(lw * 0.14, H, 760, 'rgba(60,190,235,.30)'); blob(lw * 0.86, 10, 860, 'rgba(118,96,235,.26)'); blob(lw * 0.5, H * 0.55, 640, 'rgba(40,120,200,.10)');
  c.fillStyle = 'rgba(255,255,255,.045)'; c.fillRect(0, 0, lw, 30);
  c.fillStyle = 'rgba(230,240,245,.75)'; c.font = `500 15px ${SANS}`; c.textBaseline = 'middle'; c.textAlign = 'left';
  ['File', 'Edit', 'View', 'Window'].forEach((t, i) => c.fillText(t, 54 + i * 70, 15));
  c.beginPath(); c.arc(28, 15, 6, 0, TAU); c.fillStyle = '#9fe8ff'; c.fill();
  c.textAlign = 'right'; c.fillStyle = 'rgba(230,240,245,.8)'; c.font = `500 15px ${MONO}`; c.fillText('10:24', lw - 24, 15);
  c.fillStyle = 'rgba(230,240,245,.45)'; c.fillRect(lw - 118, 10, 22, 10);
  c = cWin;

  const win = (x, y, ww, hh, title) => {
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 40; c.shadowOffsetY = 14;
    rrFill(c, x, y, ww, hh, 16); c.fillStyle = 'rgba(15,19,25,.94)'; c.fill(); c.restore();
    rrFill(c, x + .5, y + .5, ww - 1, hh - 1, 16); c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(x + 1, y + 40, ww - 2, 1);
    ['rgba(255,255,255,.22)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,.1)'].forEach((col, i) => { c.beginPath(); c.arc(x + 22 + i * 18, y + 20, 5.5, 0, TAU); c.fillStyle = col; c.fill(); });
    c.fillStyle = 'rgba(230,240,245,.78)'; c.font = `500 15px ${SANS}`; c.textAlign = 'center'; c.fillText(title, x + ww / 2, y + 21);
  };
  const sunset = (x, y, ww, hh, r, sun) => {
    c.save(); rrFill(c, x, y, ww, hh, r); c.clip();
    g = c.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, '#1b2a5c'); g.addColorStop(0.45, '#6d5bb8'); g.addColorStop(0.72, '#f0a37c'); g.addColorStop(1, '#f6c38f');
    c.fillStyle = g; c.fillRect(x, y, ww, hh);
    c.beginPath(); c.arc(x + ww * sun, y + hh * 0.66, hh * 0.17, 0, TAU); c.fillStyle = 'rgba(255,236,200,.85)'; c.fill();
    const ridge = (base, amp, col, seed) => { c.beginPath(); c.moveTo(x, y + hh); for (let i = 0; i <= 60; i++) { const xx = x + ww * i / 60; const yy = y + hh * base - amp * (Math.sin(i * 0.31 + seed) * 0.6 + Math.sin(i * 0.11 + seed * 2) * 0.9); c.lineTo(xx, yy); } c.lineTo(x + ww, y + hh); c.closePath(); c.fillStyle = col; c.fill(); };
    ridge(0.74, hh * 0.1, 'rgba(70,52,110,.85)', 1 + sun); ridge(0.84, hh * 0.08, 'rgba(38,30,72,.95)', 4 + sun); ridge(0.95, hh * 0.05, '#151230', 7 + sun);
    c.restore();
  };
  // editing timeline
  const ax = 34, ay = 52, aw = 906, ah = 540;
  win(ax, ay, aw, ah, 'Timeline');
  const vx = ax + 18, vy = ay + 56, vw = aw - 36, vh = 268;
  sunset(vx, vy, vw, vh, 10, 0.68);
  c.fillStyle = 'rgba(230,240,245,.85)'; c.beginPath(); const py = vy + vh + 30; c.moveTo(vx + 6, py - 9); c.lineTo(vx + 20, py); c.lineTo(vx + 6, py + 9); c.closePath(); c.fill();
  c.textAlign = 'left'; c.font = `400 15px ${MONO}`; c.fillStyle = 'rgba(159,232,255,.95)'; c.fillText('00:01:24:12', vx + 38, py);
  c.fillStyle = 'rgba(230,240,245,.4)'; c.textAlign = 'right'; c.fillText('00:03:10:00', vx + vw, py);
  const ty0 = py + 26, trackH = 34, cols = ['rgba(159,232,255,.55)', 'rgba(150,128,255,.5)', 'rgba(240,170,120,.5)', 'rgba(120,220,170,.45)'];
  const clips = [[[0, .22], [.24, .58], [.6, .97]], [[.08, .4], [.45, .7]], [[0, .3], [.33, .9]], [[0, 1]]];
  clips.forEach((row, ri) => {
    const yy = ty0 + ri * (trackH + 8);
    c.fillStyle = 'rgba(255,255,255,.03)'; c.fillRect(vx, yy, vw, trackH);
    row.forEach(([a0, e]) => { rrFill(c, vx + vw * a0 + 2, yy + 3, vw * (e - a0) - 4, trackH - 6, 6); c.fillStyle = cols[ri]; c.fill(); });
    if (ri === 3) { c.fillStyle = 'rgba(10,30,24,.55)'; for (let i = 0; i < 150; i++) { const bh = 3 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.13)) * 20; c.fillRect(vx + 6 + i * (vw - 12) / 150, yy + trackH / 2 - bh / 2, 2.4, bh); } }
  });
  const playhead = { x0: vx, x1: vx + vw, y0: ty0 - 13, y1: ty0 - 8 + 4 * (trackH + 8) };

  // clips
  const qx = 960, qy = 52, qw = 300, qh = 540;
  win(qx, qy, qw, qh, 'Clips');
  for (let i = 0; i < 4; i++) {
    const yy = qy + 60 + i * 118;
    sunset(qx + 18, yy, 126, 96, 8, 0.25 + i * 0.17);
    const bar2 = (x, y2, ww, a) => { rrFill(c, x, y2, ww, 9, 4.5); c.fillStyle = `rgba(230,240,245,${a})`; c.fill(); };
    bar2(qx + 158, yy + 22, 110 - i * 8, .3); bar2(qx + 158, yy + 44, 80, .14);
    c.fillStyle = 'rgba(159,232,255,.8)'; c.font = `400 12px ${MONO}`; c.textAlign = 'left'; c.fillText(`00:0${i + 1}:${10 + i * 7}`, qx + 158, yy + 76);
  }
  // notes
  const bx = 1280, by = 52, bw = 470, bh2 = 540;
  win(bx, by, bw, bh2, 'Notes');
  c.textAlign = 'left'; c.fillStyle = 'rgba(240,245,248,.95)'; c.font = `600 30px ${SANS}`; c.fillText('Weekly plan', bx + 30, by + 92);
  c.fillStyle = 'rgba(230,240,245,.45)'; c.font = `400 14px ${MONO}`; c.fillText('Monday', bx + 30, by + 126);
  const bar = (x, y, ww, a = .16) => { rrFill(c, x, y, ww, 9, 4.5); c.fillStyle = `rgba(230,240,245,${a})`; c.fill(); };
  [300, 380, 340, 220].forEach((ww, i) => bar(bx + 30, by + 156 + i * 24, ww));
  [[true, 250], [true, 300], [false, 210], [false, 280]].forEach(([done, ww], i) => {
    const yy = by + 280 + i * 44;
    rrFill(c, bx + 30, yy - 11, 22, 22, 6); c.strokeStyle = done ? 'rgba(159,232,255,.9)' : 'rgba(230,240,245,.3)'; c.lineWidth = 1.6; c.stroke();
    if (done) { c.beginPath(); c.moveTo(bx + 35, yy); c.lineTo(bx + 40, yy + 5); c.lineTo(bx + 47, yy - 5); c.strokeStyle = '#9fe8ff'; c.lineWidth = 2; c.stroke(); }
    bar(bx + 66, yy - 4.5, ww, done ? .1 : .2);
  });
  [360, 300].forEach((ww, i) => bar(bx + 30, by + 470 + i * 24, ww, .12));
  // code
  const cx0 = 1774, cy0 = 52, cw0 = lw - 1774 - 34, ch0 = 360;
  win(cx0, cy0, cw0, ch0, 'workspace.js');
  const tok = ['rgba(159,232,255,.8)', 'rgba(180,156,255,.8)', 'rgba(240,190,140,.75)', 'rgba(230,240,245,.5)', 'rgba(130,220,170,.7)'];
  const lines = [[[1, 60], [3, 120]], [[3, 30], [0, 90], [3, 50]], [[3, 30], [4, 160]], [[1, 40], [0, 70], [2, 110]], [[3, 60], [3, 90], [0, 60]], [[3, 30], [2, 140]], [[1, 50]], [[0, 80], [3, 140], [4, 70]], [[3, 30], [1, 60], [2, 90]], [[3, 50]]];
  lines.forEach((ln, i) => {
    const yy = cy0 + 70 + i * 27;
    c.fillStyle = 'rgba(230,240,245,.25)'; c.font = `400 13px ${MONO}`; c.textAlign = 'right'; c.fillText(String(i + 1), cx0 + 40, yy + 4);
    let xx = cx0 + 58 + (i % 3 === 2 ? 26 : 0);
    ln.forEach(([t, ww]) => { if (xx + ww > cx0 + cw0 - 20) return; rrFill(c, xx, yy - 3, ww, 10, 4); c.fillStyle = tok[t]; c.fill(); xx += ww + 12; });
  });
  // chart
  const kx = cx0, ky = 432, kw0 = cw0, kh0 = 160;
  win(kx, ky, kw0, kh0, 'Focus');
  c.beginPath();
  for (let i = 0; i <= 40; i++) { const xx = kx + 26 + (kw0 - 52) * i / 40; const yy = ky + 122 - (Math.sin(i * 0.33) * 0.5 + 0.5) * 50 - i * 0.6; i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
  c.strokeStyle = '#9fe8ff'; c.lineWidth = 2.5; c.stroke();
  c.lineTo(kx + kw0 - 26, ky + 140); c.lineTo(kx + 26, ky + 140); c.closePath();
  g = c.createLinearGradient(0, ky + 60, 0, ky + 140); g.addColorStop(0, 'rgba(159,232,255,.25)'); g.addColorStop(1, 'rgba(159,232,255,0)'); c.fillStyle = g; c.fill();
  // dock
  c = cB;
  const dw = 470, dx = (lw - dw) / 2, dy = H - 72;
  rrFill(c, dx, dy, dw, 60, 20); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.1)'; c.stroke();
  const dc = [['#59c8ef', '#2a6fd6'], ['#b49cff', '#6a4fd8'], ['#f3b27c', '#d9663f'], ['#86e3b6', '#2f9e74'], ['#e7edf1', '#8d959c'], ['#9fe8ff', '#4b8fb0'], ['#ffd27a', '#e09a2e']];
  dc.forEach(([a, b], i) => { const ix = dx + 22 + i * 62; g = c.createLinearGradient(ix, dy + 9, ix + 42, dy + 51); g.addColorStop(0, a); g.addColorStop(1, b); rrFill(c, ix, dy + 9, 42, 42, 11); c.fillStyle = g; c.fill(); });
  const t = new THREE.CanvasTexture(cv), tw = new THREE.CanvasTexture(cvW);
  t.colorSpace = tw.colorSpace = THREE.SRGBColorSpace;
  return { bg: t, win: tw, playhead };
}

// the playhead of the timeline, on its own small texture so it can travel along the clips
function drawPlayhead() {
  const cv = canvasEl(32, 256), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(14, 10, 4, 246);
  c.beginPath(); c.moveTo(2, 0); c.lineTo(30, 0); c.lineTo(16, 18); c.closePath(); c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// a fine dot grille for the speakers at both ends of the screen
function drawGrille() {
  const cv = canvasEl(128, 512), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 128, 512);
  c.fillStyle = '#fff';
  for (let y = 0; y < 30; y++) for (let x = 0; x < 7; x++) {
    const px = 16 + x * 16 + (y % 2 ? 8 : 0), py = 16 + y * 16.5;
    if (px > 116) continue;
    c.beginPath(); c.arc(px, py, 3.6, 0, TAU); c.fill();
  }
  return new THREE.CanvasTexture(cv);
}

/* ---------- glass and screen: lit by the picture and a soft edge sheen only ----------
   No direct light reaches the glass, so a lamp can never flash a bright patch across it at any hinge angle. */
function glassMaterial(opts = {}) {
  const defines = {};
  if (opts.map) defines.HAS_MAP = '';
  if (opts.transparent) defines.LAYER = '';
  return new THREE.ShaderMaterial({
    defines,
    uniforms: { uMap: { value: opts.map || null }, uI: { value: 0 }, uA: { value: 1 }, uBase: { value: new THREE.Color(opts.base || 0x020304) }, uSheen: { value: opts.sheen == null ? 0.09 : opts.sheen }, uTint: { value: new THREE.Color(opts.tint || 0x000000) } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uI; uniform float uA; uniform vec3 uBase; uniform float uSheen; uniform vec3 uTint; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        float f = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 4.0);
        vec3 c = uBase + uTint;
        float a = uA;
        #ifdef HAS_MAP
          vec4 t = texture2D(uMap, vUv);
          #ifdef LAYER
            c = t.rgb * uI; a *= t.a;
          #else
            c = mix(c, t.rgb * uI + uTint, t.a);
          #endif
        #endif
        c += vec3(0.62, 0.68, 0.74) * f * uSheen;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: !!opts.transparent, depthWrite: !opts.transparent, toneMapped: true,
  });
}

/* ---------- dark graphite: the broad faces keep only a soft sheen ----------
   Lamps and the room reflect off the wide flat lid and deck at a glancing angle and lift the dark finish to grey.
   Damping the reflection on faces that point straight up or down keeps the body graphite and the keys black,
   while the chamfers and the thin side walls still catch crisp highlights. */
function tameFlat(sh, spec, env) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vObjN;')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvObjN = objectNormal;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vObjN;')
    .replace('#include <aomap_fragment>', `float ghFlat = smoothstep(0.95, 0.995, abs(normalize(vObjN).y));
      reflectedLight.directSpecular *= mix(1.0, ${spec.toFixed(3)}, ghFlat);
      reflectedLight.indirectSpecular *= mix(1.0, ${env.toFixed(3)}, ghFlat);
      #include <aomap_fragment>`);
}
function darkFinish(mat, key, spec, env) {
  mat.onBeforeCompile = sh => tameFlat(sh, spec, env);
  mat.customProgramCacheKey = () => key;
  return mat;
}

/* ---------- the shared backlight colour, in GLSL ---------- */
const GLOW_GLSL = /* glsl */`
uniform float uGlow; uniform float uMode; uniform float uTime; uniform vec3 uC1; uniform vec3 uC2;
vec3 ghHue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
vec3 glowCol(float x){
  if (uMode < 0.5) return uC1;
  if (uMode < 1.5) return uC1 * (0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * 1.9)));
  vec3 c = ghHue(fract(x * 0.2 - uTime * 0.09));
  return mix(vec3(0.85), c, 0.82);
}`;

/* ---------- choreography ---------- */
// lid in degrees; yaw and pitch place the camera; fill is how much of the free area the device takes
const STAGE = [
  { p: 0.00, lid: 0, yaw: -0.62, pitch: 0.50, fill: 0.84 },
  { p: 0.06, lid: 0, yaw: -0.56, pitch: 0.48, fill: 0.84 },
  { p: 0.27, lid: 112, yaw: -0.32, pitch: 0.30, fill: 0.9 },
  { p: 0.38, lid: 112, yaw: -0.16, pitch: 0.27, fill: 0.9 },
  { p: 0.465, lid: 100, yaw: 2.74, pitch: 0.22, fill: 0.92 },
  { p: 0.64, lid: 100, yaw: 3.54, pitch: 0.22, fill: 0.92 },
  { p: 0.73, lid: 116, yaw: TAU + 0.3, pitch: 0.98, fill: 0.95 },
  { p: 0.86, lid: 116, yaw: TAU + 0.22, pitch: 1.0, fill: 0.95 },
  { p: 0.96, lid: 180, yaw: TAU, pitch: 1.3, fill: 0.9 },
  { p: 1.00, lid: 180, yaw: TAU, pitch: 1.32, fill: 0.9 },
];
const FIELDS = ['lid', 'yaw', 'pitch', 'fill'];
function keyPose(list, p, out) {
  let i = 0;
  while (i < list.length - 2 && p > list[i + 1].p) i++;
  const a = list[i], b = list[i + 1];
  const t = sm((p - a.p) / (b.p - a.p));
  for (const f of FIELDS) out[f] = lerp(a[f], b[f], t);
  return out;
}
const PORTS_A = 0.47, PORTS_B = 0.635;
const PRESS_A = 0.735, PRESS_B = 0.855;

// specifications: each row turns the device to the part it describes
const PARTS = {
  display: { lid: 108, yaw: 0.0, pitch: 0.2, fill: 0.9 },
  touch: { lid: 108, yaw: 0.42, pitch: 0.3, fill: 0.9 },
  body: { lid: 0, yaw: Math.PI - 0.7, pitch: 0.5, fill: 0.86 },
  thick: { lid: 0, yaw: -1.32, pitch: 0.1, fill: 0.9 },
  foot: { lid: 0, yaw: Math.PI, pitch: 1.36, fill: 0.88 },
  hinge: { lid: 180, yaw: -0.95, pitch: 0.55, fill: 0.9 },
  keys: { lid: 114, yaw: 0.2, pitch: 1.0, fill: 0.95 },
  light: { lid: 114, yaw: -0.25, pitch: 0.95, fill: 0.95 },
  audio: { lid: 108, yaw: 1.25, pitch: 0.28, fill: 0.9 },
  ports: { lid: 100, yaw: 2.95, pitch: 0.24, fill: 0.92 },
  systems: { lid: 108, yaw: -0.45, pitch: 0.36, fill: 0.88 },
  layout: { lid: 114, yaw: 0.1, pitch: 0.9, fill: 0.95 },
  warranty: { lid: 108, yaw: 0.6, pitch: 0.38, fill: 0.88 },
};

export async function start({ onFail = () => {} } = {}) {
  const root = document.documentElement;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const stage = document.getElementById('top');
  const copyEl = document.getElementById('xpCopy');
  const hosts = [...document.querySelectorAll('[data-gl-view]')];
  const railLis = [...document.querySelectorAll('#xpRail li')];
  const portN = document.getElementById('xpPortN');
  const deg1 = document.getElementById('xpDeg1'), deg2 = document.getElementById('xpDeg2');
  const mm = document.getElementById('xpMm'), mmBar = document.getElementById('xpMmBar');
  const combos = [...document.querySelectorAll('.combo')];
  const canvas = document.getElementById('gl');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { onFail(); return; }
  // without a GPU every frame costs the CPU: keep the still renders instead
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name) && !/[?&]gl=force/.test(location.search)) { renderer.dispose(); onFail(); return; }
  } catch (e) {}

  // no shader error checks: they force the page to wait on the GPU for every program
  renderer.debug.checkShaderErrors = false;
  const dprCap = coarse ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  try { await Promise.race([Promise.all([document.fonts.load(`500 40px ${SANS}`), document.fonts.load(`600 40px ${SANS}`), document.fonts.load(`400 20px ${SANS}`), document.fonts.load(`400 16px ${MONO}`)]), new Promise(r => setTimeout(r, 1800))]); } catch (e) {}
  await idle();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.035, 0.1, 100, { size: 128 }).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.55); key.position.set(-3.5, 6, 4.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xe2eef4, 1.9); rim.position.set(3, 2.5, -6); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xe8f0ff, 0.75); fill.position.set(5, 3, 3); scene.add(fill);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 80);
  const TAN = Math.tan(THREE.MathUtils.degToRad(28) / 2);
  await idle();

  /* ---------- materials ---------- */
  // dark anodised graphite, like the real GlowHint: the chamfers and edges still catch the light
  const alu = darkFinish(new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.72, roughness: 0.5, envMap: envTex, envMapIntensity: 0.42 }), 'gh-alu-4', 0.13, 0.2);
  const aluDark = new THREE.MeshStandardMaterial({ color: 0x111215, metalness: 0.8, roughness: 0.42, envMap: envTex, envMapIntensity: 0.5 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.85, envMap: envTex, envMapIntensity: 0.4 });
  const glass = glassMaterial({ base: 0x020304, sheen: 0.1 });
  const black = new THREE.MeshBasicMaterial({ color: 0x010101 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.55, envMap: envTex, envMapIntensity: 0.6 });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.95, envMap: envTex, envMapIntensity: 0.3 });
  const U = { uGlow: { value: 0 }, uMode: { value: 0 }, uTime: { value: 0 }, uC1: { value: new THREE.Color(0x9fe8ff) }, uC2: { value: new THREE.Color(0xb49cff) } };

  /* ---------- textures, one per step ---------- */
  const keys = layout();
  const legendTex = drawLegends(keys, coarse ? 2048 : 4096); legendTex.anisotropy = aniso;
  await idle();
  const haloTex = drawHalo(keys);
  await idle();
  const scrT = drawScreen(coarse ? 2048 : 3072), screenTex = scrT.bg; screenTex.anisotropy = aniso; scrT.win.anisotropy = aniso;
  const screenMat = glassMaterial({ map: screenTex, base: 0x020203, sheen: 0.06 });
  await idle();

  /* ---------- body ---------- */
  const device = new THREE.Group(); scene.add(device);
  const wellW = KW + 0.05, wellD = KD + 0.05;
  const base = new THREE.Mesh(slab(W, D, BT - FOOT, CR, BEV, 2, { w: wellW, d: wellD, r: 0.02, x: 0, z: KZ }), alu);
  base.position.y = FOOT; device.add(base);
  const floorH = BT - WELL - FOOT - 0.003;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(wellW, floorH, wellD), floorMat);
  floor.position.set(0, FOOT + 0.003 + floorH / 2, KZ); device.add(floor);
  const footGeo = new THREE.CylinderGeometry(0.045, 0.05, FOOT, 20);
  [[-1.58, 0.5], [1.58, 0.5], [-1.58, -0.5], [1.58, -0.5]].forEach(([x, z]) => { const f = new THREE.Mesh(footGeo, footMat); f.position.set(x, FOOT / 2, z); device.add(f); });
  // speaker vents on both short sides, the side airflow design
  const ventGeo = new THREE.PlaneGeometry(0.07, 0.011);
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
    const v = new THREE.Mesh(ventGeo, black); v.rotation.y = sx * Math.PI / 2;
    v.position.set(sx * (W / 2 + 0.0004), 0.054, -0.3 + i * 0.12); device.add(v);
  }
  // hinge barrels on the seam: the lid turns around their axis, so nothing ever cuts through
  const knGeo = new THREE.CylinderGeometry(KN_R, KN_R, KN_L, 40); knGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.CircleGeometry(KN_R * 0.62, 32);
  [-KN_X, KN_X].forEach(x => {
    const k = new THREE.Mesh(knGeo, aluDark); k.position.set(x, BT + 0.00075, -D / 2); device.add(k);
    for (const e of [-1, 1]) { const cp = new THREE.Mesh(capGeo, alu); cp.rotation.y = e * Math.PI / 2; cp.position.set(x + e * (KN_L / 2 + 0.0004), BT + 0.00075, -D / 2); device.add(cp); }
  });
  await idle();

  /* ---------- keyboard ---------- */
  const groups = new Map();
  keys.forEach(k => { const id = `${k.w.toFixed(4)}x${k.d.toFixed(4)}`; if (!groups.has(id)) groups.set(id, []); groups.get(id).push(k); });
  const m4 = new THREE.Matrix4();
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.55, metalness: 0, envMap: envTex, envMapIntensity: 0.6 });
  capMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uLegend: { value: legendTex } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLeg; attribute vec2 aCap; varying vec2 vLegUv; varying float vTop; varying float vWX;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTop = step(0.98, normal.y);
        vec2 lq = clamp(vec2(position.x / aCap.x + 0.5, position.z / aCap.y + 0.5), 0.0, 1.0);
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
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55), legA * (1.0 - 0.8 * uGlow));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += glowCol(vWX) * legA * uGlow * 1.5;`);
    tameFlat(sh, 0.04, 0.06);
  };
  capMat.customProgramCacheKey = () => 'gh-keycap-5';
  for (const list of groups.values()) {
    const k0 = list[0];
    const geo = keycapGeo(k0.w, k0.d);
    const leg = new Float32Array(list.length * 4), cap = new Float32Array(list.length * 2);
    list.forEach((k, i) => {
      const zz = k.z - KZ;
      leg[i * 4] = (k.x - k.w / 2 + KW / 2) / KW; leg[i * 4 + 1] = (k.x + k.w / 2 + KW / 2) / KW;
      leg[i * 4 + 2] = (zz - k.d / 2 + KD / 2) / KD; leg[i * 4 + 3] = (zz + k.d / 2 + KD / 2) / KD;
      cap[i * 2] = k.w; cap[i * 2 + 1] = k.d;
    });
    geo.setAttribute('aLeg', new THREE.InstancedBufferAttribute(leg, 4));
    geo.setAttribute('aCap', new THREE.InstancedBufferAttribute(cap, 2));
    const im = new THREE.InstancedMesh(geo, capMat, list.length);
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

  const haloMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uMap: { value: haloTex } }, U),
    vertexShader: 'varying vec2 vUv; varying float vX; void main(){ vUv = uv; vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying float vX;\n${GLOW_GLSL}\nvoid main(){ float a = texture2D(uMap, vUv).r; gl_FragColor = vec4(glowCol(vX) * a * uGlow * 0.85, 1.0);\n#include <colorspace_fragment>\n}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const haloGeo = new THREE.PlaneGeometry(KW + 0.04, KD + 0.04); haloGeo.rotateX(-Math.PI / 2);
  const halo = new THREE.Mesh(haloGeo, haloMat); halo.position.set(0, BT - WELL + 0.0012, KZ); device.add(halo);
  await idle();

  /* ---------- the nine ports along the back edge, numbered left to right as seen from behind ---------- */
  const portDefs = [['USB-C', 0.09, 0.032, 0.016], ['USB-C', 0.09, 0.032, 0.016], ['USB-A', 0.13, 0.046, 0.004], ['USB-A', 0.13, 0.046, 0.004], ['USB-A', 0.13, 0.046, 0.004], ['USB-A', 0.13, 0.046, 0.004], ['HDMI', 0.15, 0.044, 0], ['SD', 0.24, 0.02, 0.01], ['TF', 0.12, 0.014, 0.007]];
  const portGap = 0.11, totalW = portDefs.reduce((s, d) => s + d[1], 0) + portGap * (portDefs.length - 1);
  const portY = 0.054, backZ = -D / 2;
  const ports = [];
  let px = totalW / 2;
  const ringGeoCache = new Map();
  for (const [name, pw, ph, pr] of portDefs) {
    const x = px - pw / 2; px -= pw + portGap;
    const g = new THREE.Group(); g.position.set(x, portY, backZ - 0.0004); g.rotation.y = Math.PI; device.add(g);
    let holeShape;
    if (name === 'HDMI') {
      holeShape = new THREE.Shape(); const hw = pw / 2, hh = ph / 2, chm = 0.016;
      holeShape.moveTo(-hw, hh); holeShape.lineTo(hw, hh); holeShape.lineTo(hw, -hh + chm); holeShape.lineTo(hw - chm, -hh); holeShape.lineTo(-hw + chm, -hh); holeShape.lineTo(-hw, -hh + chm); holeShape.closePath();
    } else holeShape = rr(new THREE.Shape(), pw, ph, pr || 0.003);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(holeShape, 8), black));
    if (!ringGeoCache.has(name)) {
      const outer = name === 'HDMI' ? rr(new THREE.Shape(), pw + 0.011, ph + 0.011, 0.006) : rr(new THREE.Shape(), pw + 0.01, ph + 0.01, (pr || 0.003) + 0.005);
      outer.holes.push(name === 'HDMI' ? rr(new THREE.Path(), pw, ph, 0.004) : rr(new THREE.Path(), pw, ph, pr || 0.003));
      ringGeoCache.set(name, new THREE.ShapeGeometry(outer, 8));
    }
    const ring = new THREE.Mesh(ringGeoCache.get(name), aluDark); ring.position.z = 0.0002; g.add(ring);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const glowRing = new THREE.Mesh(ringGeoCache.get(name), glowMat); glowRing.position.z = 0.0004; g.add(glowRing);
    if (name === 'USB-A') { const t = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.78, ph * 0.3), plastic); t.position.set(0, ph * 0.12, 0.0001); g.add(t); }
    if (name === 'USB-C') { const t = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.62, ph * 0.22), plastic); t.position.z = 0.0001; g.add(t); }
    if (name === 'HDMI') { const t = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.7, ph * 0.22), plastic); t.position.set(0, ph * 0.05, 0.0001); g.add(t); }
    ports.push({ name, glowMat, local: new THREE.Vector3(x, portY - ph / 2 - 0.004, backZ - 0.01), lit: 0 });
  }

  /* ---------- lid: aluminium shell, edge to edge glass, the bar shaped touchscreen ---------- */
  const lid = new THREE.Group(); lid.position.set(0, BT, -D / 2); device.add(lid);
  const lidBody = new THREE.Mesh(slab(W, D, LT - 0.0015, CR, BEV, 2), alu);
  lidBody.position.set(0, 0.0015, D / 2); lid.add(lidBody);
  const bezelGeo = new THREE.ShapeGeometry(rr(new THREE.Shape(), W - 0.024, D - 0.024, CR - 0.012), 12); bezelGeo.rotateX(Math.PI / 2);
  const bezel = new THREE.Mesh(bezelGeo, glass); bezel.position.set(0, 0.0015 - 0.0006, D / 2); lid.add(bezel);
  const scrGeo = new THREE.PlaneGeometry(SW, SH); scrGeo.rotateX(Math.PI / 2);
  const scr = new THREE.Mesh(scrGeo, screenMat); scr.position.set(0, 0.0015 - 0.0011, D / 2); lid.add(scr);
  // the windows of the desktop, each on its own pane just above the picture
  const SCR_Y = 0.0015 - 0.0011, toX = lx => (lx / SCR_LW - 0.5) * SW, toZ = ly => D / 2 + (0.5 - ly / SCR_LH) * SH;
  const wins = WINS.map(([x, y, w, h], i) => {
    const pad = 50, x0 = Math.max(0, x - pad), y0 = Math.max(0, y - pad), x1 = Math.min(SCR_LW, x + w + pad), y1 = Math.min(SCR_LH, y + h + pad);
    const g = new THREE.PlaneGeometry(toX(x1) - toX(x0), toZ(y0) - toZ(y1)); g.rotateX(Math.PI / 2);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, lerp(x0 / SCR_LW, x1 / SCR_LW, uv.getX(k)), lerp(1 - y1 / SCR_LH, 1 - y0 / SCR_LH, uv.getY(k)));
    const m = glassMaterial({ map: scrT.win, base: 0x000000, sheen: 0, transparent: true });
    const mesh = new THREE.Mesh(g, m);
    const home = new THREE.Vector3((toX(x0) + toX(x1)) / 2, SCR_Y - 0.0002 - i * 0.00004, (toZ(y0) + toZ(y1)) / 2);
    mesh.position.copy(home); mesh.renderOrder = 2 + i; lid.add(mesh);
    return { mesh, mat: m, home };
  });
  const phTex = drawPlayhead(), ph = scrT.playhead;
  const phGeo = new THREE.PlaneGeometry((toX(ph.x0 + 16) - toX(ph.x0)), toZ(ph.y0) - toZ(ph.y1)); phGeo.rotateX(Math.PI / 2);
  const phMat = glassMaterial({ map: phTex, base: 0x000000, sheen: 0, transparent: true });
  const playhead = new THREE.Mesh(phGeo, phMat); playhead.renderOrder = 9; lid.add(playhead);
  const setPlayhead = (t, lift) => { playhead.position.set(toX(lerp(ph.x0, ph.x1, t)), SCR_Y - 0.0005 - lift, (toZ(ph.y0) + toZ(ph.y1)) / 2); };
  setPlayhead(0.43, 0);
  // speaker grilles at both ends of the screen
  const grilleTex = drawGrille();
  const grilleMat = new THREE.MeshBasicMaterial({ color: 0x737a83, alphaMap: grilleTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const grGeo = new THREE.PlaneGeometry(0.11, 0.56); grGeo.rotateX(Math.PI / 2);
  const grX = SW / 2 + ((W - 0.024) / 2 - SW / 2) / 2;
  for (const sx of [-1, 1]) { const gm = new THREE.Mesh(grGeo, grilleMat); gm.position.set(sx * grX, SCR_Y + 0.0001, D / 2); lid.add(gm); }
  const logoTex = drawLogo();
  const logoMat = new THREE.MeshStandardMaterial({ color: 0x8e979e, metalness: 1, roughness: 0.62, envMap: envTex, envMapIntensity: 0.5, alphaMap: logoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  // reads upright from behind when the lid is open, like a laptop
  const logoGeo = new THREE.PlaneGeometry(0.88, 0.165); logoGeo.rotateX(-Math.PI / 2); logoGeo.rotateY(Math.PI);
  const logo = new THREE.Mesh(logoGeo, logoMat); logo.position.set(0, LT + 0.0002, D / 2); lid.add(logo);
  await idle();

  /* ---------- soft contact shadows ---------- */
  const shAlpha = drawShadow();
  const shBaseMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shAlpha, transparent: true, depthWrite: false, opacity: 0.85 });
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  const shBase = new THREE.Mesh(shGeo, shBaseMat); shBase.scale.set(W * 1.3, 1, D * 1.5); shBase.position.y = 0.0005; shBase.renderOrder = -1; device.add(shBase);
  const shLidMat = shBaseMat.clone(); shLidMat.opacity = 0;
  const shLid = new THREE.Mesh(shGeo, shLidMat); shLid.position.y = 0.0007; shLid.renderOrder = -1; device.add(shLid);

  /* ---------- in the box: two Type-C cables and the keyboard protector, laid out beside the device ---------- */
  const kit = new THREE.Group(); kit.visible = false; scene.add(kit);
  const protTex = drawProtector();
  const protMat = new THREE.MeshStandardMaterial({ color: 0xcfe9f3, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.16, envMap: envTex, envMapIntensity: 0.9, depthWrite: false });
  const protLineMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, alphaMap: protTex, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  const prot = new THREE.Group();
  const protGeo = new THREE.ShapeGeometry(rr(new THREE.Shape(), KW + 0.06, KD + 0.06, 0.04), 8); protGeo.rotateX(-Math.PI / 2);
  { const pos = protGeo.attributes.position, uv = protGeo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (KW + 0.06) + 0.5, 0.5 - pos.getZ(i) / (KD + 0.06)); uv.needsUpdate = true; }
  const ps = new THREE.Mesh(protGeo, protMat); ps.position.y = 0.003; prot.add(ps);
  const pl = new THREE.Mesh(protGeo, protLineMat); pl.position.y = 0.0034; prot.add(pl);
  kit.add(prot);
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.78, metalness: 0, envMap: envTex, envMapIntensity: 0.5 });
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x9aa3aa, metalness: 1, roughness: 0.28, envMap: envTex, envMapIntensity: 1 });
  const bootGeo = slab(0.07, 0.15, 0.03, 0.012, 0.005, 2);
  const tipGeo = slab(0.05, 0.05, 0.016, 0.008, 0.003, 1);
  const makeCable = seed => {
    const g = new THREE.Group();
    const pts = [];
    const turns = 2.3, n = 90, r0 = 0.26;
    pts.push(new THREE.Vector3(-0.72, 0.017, 0.16));
    pts.push(new THREE.Vector3(-0.46, 0.017, 0.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = Math.PI * 0.9 + t * turns * TAU;
      const r = r0 * (1 + 0.06 * Math.sin(a * 1.5 + seed));
      pts.push(new THREE.Vector3(r * Math.cos(a) * 1.18 + 0.02 * t, 0.017 + t * 0.036 * turns, r * Math.sin(a)));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 260, 0.016, 10, false), cableMat));
    const end = (p, dir, y) => {
      const e = new THREE.Group(); e.position.set(p.x, y, p.z); e.rotation.y = Math.atan2(dir.x, dir.z);
      const boot = new THREE.Mesh(bootGeo, cableMat); boot.position.set(0, -0.015, 0.075); e.add(boot);
      const tip = new THREE.Mesh(tipGeo, shellMat); tip.scale.set(1.12, 1, 1); tip.position.set(0, -0.008, 0.172); e.add(tip);
      g.add(e);
    };
    const a0 = pts[0], a1 = pts[1];
    end(a0, new THREE.Vector3(a0.x - a1.x, 0, a0.z - a1.z).normalize(), 0.017);
    const b1 = pts[pts.length - 1], b0 = pts[pts.length - 2];
    end(b1, new THREE.Vector3(b1.x - b0.x, 0, b1.z - b0.z).normalize(), b1.y);
    return g;
  };
  const cableA = makeCable(0.3), cableB = makeCable(2.1);
  cableB.rotation.y = Math.PI;
  kit.add(cableA, cableB);
  const KIT = { dev: new THREE.Vector3(0, 0, -0.95), prot: new THREE.Vector3(0, 0, 0.55), a: new THREE.Vector3(-0.95, 0, 1.55), b: new THREE.Vector3(0.95, 0, 1.55) };
  // the corners of every item in its final place, for framing
  prot.position.copy(KIT.prot); cableA.position.copy(KIT.a); cableB.position.copy(KIT.b); kit.updateMatrixWorld(true);
  const kitCorners = [];
  [prot, cableA, cableB].forEach(o => { const b = new THREE.Box3().setFromObject(o); for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) kitCorners.push(new THREE.Vector3(x, y, z)); });
  await idle();

  /* ---------- views: one per section that shows the device ---------- */
  const tmpV = new THREE.Vector3(), tmpW = new THREE.Vector3();
  const views = new Map();
  hosts.forEach(h => views.set(h.dataset.glView, { id: h.dataset.glView, host: h, labels: h.querySelector('.gl-labels'), ghost: null, live: false, area: { cx: 0, cy: 0, w: 1, h: 1 } }));

  const vStage = views.get('stage');
  if (vStage && vStage.labels) {
    vStage.labels.innerHTML = ports.map((p, i) => `<div class="pl ${i % 2 ? 'dn' : 'up'}"><i></i><span><b>${String(i + 1).padStart(2, '0')}</b><span class="nm">${p.name}</span></span></div>`).join('');
    vStage.labelEls = [...vStage.labels.querySelectorAll('.pl')];
    vStage.labelEls.forEach((el, i) => { const len = i % 2 ? 48 : 22; el.querySelector('i').style.height = len + 'px'; el.querySelector('span').style.top = len + 'px'; });
  }
  const vDisp = views.get('display');
  if (vDisp) { vDisp.sec = vDisp.host.closest('.dsp') || vDisp.host; vDisp.copy = vDisp.sec.querySelector('.dsp-copy'); vDisp.factEls = [...vDisp.sec.querySelectorAll('.dsp-facts li')]; vDisp.lastOn = -1; }
  const specRows = [...document.querySelectorAll('.spec tr[data-part]')];
  const vSpecs = views.get('specs');
  if (vSpecs && vSpecs.labels) {
    vSpecs.labels.innerHTML = '<div class="co"><i></i><span class="co-t"><b class="mono"></b><em></em></span></div>';
    vSpecs.co = vSpecs.labels.querySelector('.co'); vSpecs.coB = vSpecs.co.querySelector('b'); vSpecs.coE = vSpecs.co.querySelector('em');
  }
  const vBox = views.get('box');
  if (vBox && vBox.labels) {
    const items = [['1', 'GlowHint keyboard'], ['1', 'Keyboard protector'], ['2', 'Type-C cable']];
    vBox.labels.innerHTML = items.map(([q, n]) => `<div class="bl"><span><b class="mono">&times;${q}</b>${n}</span></div>`).join('');
    vBox.labelEls = [...vBox.labels.querySelectorAll('.bl')];
  }

  // where each spec callout points, in device space (lid parts move with the lid)
  const kG = findKey('G'), kQ = findKey('Q');
  const ANCH = {
    display: { lid: true, p: new THREE.Vector3(1.05, 0, D / 2 + 0.22) },
    touch: { lid: true, p: new THREE.Vector3(-0.7, 0, D / 2 + 0.05) },
    body: { lid: true, p: new THREE.Vector3(1.2, LT, D * 0.72) },
    thick: { p: new THREE.Vector3(-W / 2, BT, 0.45) },
    foot: { p: new THREE.Vector3(W / 2 - 0.05, BT + LT, D / 2 - 0.05) },
    hinge: { p: new THREE.Vector3(-KN_X, BT, -D / 2) },
    keys: { p: new THREE.Vector3(kH.x, KEY_TOP, kH.z) },
    light: { p: new THREE.Vector3(kQ.x, KEY_TOP, kQ.z) },
    audio: { p: new THREE.Vector3(W / 2, 0.054, 0) },
    ports: { p: new THREE.Vector3(0, 0.054, -D / 2) },
    systems: { p: ports[0].local.clone() },
    layout: { p: new THREE.Vector3(kG.x, KEY_TOP, kG.z) },
    warranty: { p: new THREE.Vector3(-0.8, 0.06, D / 2) },
  };

  /* ---------- framing: the whole device always fits the free area ---------- */
  const pivot = new THREE.Vector3(0, BT, -D / 2);
  const fitPts = []; for (let i = 0; i < 64; i++) fitPts.push(new THREE.Vector3());
  const devicePts = (lidDeg, out) => {
    let n = 0;
    for (const sx of [-1, 1]) for (const y of [0, BT]) for (const sz of [-1, 1]) out[n++].set(sx * W / 2, y, sz * D / 2);
    out[n++].set(0, BT + KN_R, -D / 2 - KN_R);
    const th = THREE.MathUtils.degToRad(lidDeg), c = Math.cos(th), s = Math.sin(th);
    for (const sx of [-1, 1]) for (const y of [0, LT]) for (const z of [0, D]) out[n++].set(sx * W / 2, pivot.y + y * c + z * s, pivot.z - y * s + z * c);
    for (let i = 0; i < n; i++) out[i].applyMatrix4(device.matrixWorld);
    return n;
  };
  const fF = new THREE.Vector3(), fR = new THREE.Vector3(), fU = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), T0 = new THREE.Vector3();
  let cw = 1, chh = 1;
  // closed form: the nearest distance and the target shift that put every point inside the area
  const solve = (pts, n, yaw, pitch, fillK, area, res) => {
    fF.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    fR.crossVectors(fF, UP).normalize(); fU.crossVectors(fR, fF);
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, mnz = 1e9, mxz = -1e9;
    for (let i = 0; i < n; i++) { const p = pts[i]; mnx = Math.min(mnx, p.x); mxx = Math.max(mxx, p.x); mny = Math.min(mny, p.y); mxy = Math.max(mxy, p.y); mnz = Math.min(mnz, p.z); mxz = Math.max(mxz, p.z); }
    T0.set((mnx + mxx) / 2, (mny + mxy) / 2, (mnz + mxz) / 2);
    const k = 2 * TAN / chh, hx = k * area.w / 2 * fillK, hy = k * area.h / 2 * fillK;
    let a1 = -1e9, a2 = 1e9, b1 = -1e9, b2 = 1e9;
    for (let i = 0; i < n; i++) {
      tmpV.subVectors(pts[i], T0);
      const x = tmpV.dot(fR), y = tmpV.dot(fU), z = tmpV.dot(fF);
      a1 = Math.max(a1, x - hx * z); a2 = Math.min(a2, x + hx * z);
      b1 = Math.max(b1, y - hy * z); b2 = Math.min(b2, y + hy * z);
    }
    res.d = Math.max((a1 - a2) / (2 * hx), (b1 - b2) / (2 * hy), 1.2);
    res.t.copy(T0).addScaledVector(fR, (a1 + a2) / 2).addScaledVector(fU, (b1 + b2) / 2);
    return res;
  };
  // a round outline of the same points, so a slow spin never changes the size
  const roundBuf = []; for (let i = 0; i < 24; i++) roundBuf.push(new THREE.Vector3());
  const roundPts = (pts, n, out) => {
    let cx = 0, cz = 0, mny = 1e9, mxy = -1e9, r = 0;
    for (let i = 0; i < n; i++) { cx += pts[i].x; cz += pts[i].z; }
    cx /= n; cz /= n;
    for (let i = 0; i < n; i++) { r = Math.max(r, Math.hypot(pts[i].x - cx, pts[i].z - cz)); mny = Math.min(mny, pts[i].y); mxy = Math.max(mxy, pts[i].y); }
    let m = 0;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; out[m++].set(cx + r * Math.cos(a), mny, cz + r * Math.sin(a)); out[m++].set(cx + r * Math.cos(a), mxy, cz + r * Math.sin(a)); }
    return m;
  };
  const resA = { d: 0, t: new THREE.Vector3() }, resB = { d: 0, t: new THREE.Vector3() };
  const place = (pts, n, yaw, pitch, fillK, area, spinW) => {
    solve(pts, n, yaw, pitch, fillK, area, resA);
    let d = resA.d; const t = resA.t;
    if (spinW > 0.001) {
      const m = roundPts(pts, n, roundBuf);
      solve(roundBuf, m, yaw, pitch, fillK, area, resB);
      d = lerp(d, resB.d, spinW); t.lerp(resB.t, spinW);
    }
    camera.position.set(t.x + d * Math.sin(yaw) * Math.cos(pitch), t.y + d * Math.sin(pitch), t.z + d * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(t);
    camera.updateMatrixWorld();
  };

  /* ---------- canvas, sizes and the active view ---------- */
  let active = null, dirty = true;
  const areaOf = v => {
    const hr = v.host.getBoundingClientRect();
    let x0 = 0, x1 = hr.width, y0 = 0, y1 = hr.height;
    if (v.id === 'stage') {
      const cr = copyEl.getBoundingClientRect(), nav = 64;
      if (cr.top - hr.top > hr.height * 0.3) { y0 = nav + 6; y1 = cr.top - hr.top + 4; x0 = 14; x1 = hr.width - 14; }
      else { x0 = cr.right - hr.left + hr.width * 0.03; x1 = hr.width - Math.max(20, hr.width * 0.03); y0 = nav + 10; y1 = hr.height - 40; }
    } else if (v.id === 'display' && v.copy) {
      const cr = v.copy.getBoundingClientRect(), nav = 64;
      if (cr.top - hr.top > hr.height * 0.3) { y0 = nav + 8; y1 = cr.top - hr.top - 4; x0 = 10; x1 = hr.width - 10; }
      // start past the soft fade behind the copy, so no part of the device ever sits under it
      else { x0 = cr.right - hr.left + hr.width * 0.05 + 8; x1 = hr.width - Math.max(16, hr.width * 0.025); y0 = nav + 16; y1 = hr.height - 24; }
    } else if (v.id === 'box') { y0 = 26; y1 = hr.height - 8; }
    v.area = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
    if (v.id === 'stage') {
      const pin = v.host.parentElement;
      pin.style.setProperty('--gx', `${(v.area.cx / hr.width * 100).toFixed(1)}%`);
      pin.style.setProperty('--gy', `${(v.area.cy / hr.height * 100).toFixed(1)}%`);
    }
  };
  const resize = () => {
    if (!active) return;
    cw = Math.max(1, active.host.clientWidth); chh = Math.max(1, active.host.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap));
    renderer.setSize(cw, chh, false);
    areaOf(active);
    const a = active.area;
    camera.aspect = cw / chh;
    camera.setViewOffset(cw, chh, -(a.cx - cw / 2), -(a.cy - chh / 2), cw, chh);
    camera.updateProjectionMatrix();
    dirty = true;
  };

  /* ---------- state ---------- */
  const pose = {};
  const prog = new Map(); views.forEach(v => prog.set(v.id, { t: 0, s: 0 }));
  let dragYaw = 0, dragPitch = 0, vYaw = 0, dragging = false, idleT = 0, drift = 0, lastX = 0, lastY = 0, pointerType = 'mouse';
  let mode = 0, specMode = -1;
  const anims = [];
  let lastDeg = -1, lastLit = -1, lastMm = -1, lastLabelVis = -1, lastRow = -1;

  const readProgress = v => {
    const vh = innerHeight;
    if (v.id === 'stage') { const r = stage.getBoundingClientRect(); const span = r.height - vh; return span > 0 ? cl(-r.top / span) : 0; }
    const r = v.host.getBoundingClientRect();
    if (v.id === 'specs') {
      if (!specRows.length) return 0;
      // the row at the reading line, as a continuous index
      const line = innerWidth <= 860 ? Math.min(vh * 0.78, r.bottom + (vh - r.bottom) * 0.42) : vh * 0.52;
      let prev = null;
      for (let i = 0; i < specRows.length; i++) {
        const q = specRows[i].getBoundingClientRect(), c = q.top + q.height / 2;
        if (c >= line) return prev === null ? 0 : (i - 1) + cl((line - prev) / (c - prev));
        prev = c;
      }
      return specRows.length - 1;
    }
    if (v.id === 'box') return cl((vh * 0.96 - r.top) / (vh * 0.42 + r.height * 0.5));
    if (v.id === 'display') { const q = v.sec.getBoundingClientRect(), span = q.height - vh; return span > 0 ? cl(-q.top / span) : 0; }
    if (v.id === 'end') return cl((vh * 0.98 - r.top) / (vh * 0.48 + r.height * 0.5));
    return 0;
  };

  const lidAngle = deg => {
    const th = THREE.MathUtils.degToRad(deg);
    lid.rotation.x = -th;
    const si = 1.1 * sm((deg - 50) / 55);
    screenMat.uniforms.uI.value = si; wins.forEach(w => { w.mat.uniforms.uI.value = si; }); phMat.uniforms.uI.value = si;
    U.uGlow.value = sm((deg - 70) / 45);
    const c = Math.cos(th);
    shLid.scale.set(W * 1.3, 1, Math.max(0.35, 1.5 * D * Math.abs(c)));
    shLid.position.z = -D / 2 + (D / 2) * c;
    shLidMat.opacity = c < 0 ? 0.85 * c * c : 0;
  };
  const toWorld = (pv, onLid, out) => { out.copy(pv); if (onLid) lid.localToWorld(out); else device.localToWorld(out); return out; };
  const scr2 = { x: 0, y: 0 };
  const project = (w, out) => { tmpW.copy(w).project(camera); out.x = (tmpW.x * 0.5 + 0.5) * cw; out.y = (-tmpW.y * 0.5 + 0.5) * chh; return out; };

  const keyAnims = (now, hDepth) => {
    const animDepth = new Map(); let anim = false;
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i], t = (now - a.t0) / a.dur;
      if (t >= 1) { anims.splice(i, 1); continue; }
      anim = true;
      if (t < 0) continue;
      const d = TRAVEL * (t < 0.3 ? sm(t / 0.3) : 1 - sm((t - 0.45) / 0.55));
      animDepth.set(a.k, Math.max(animDepth.get(a.k) || 0, d));
    }
    setDepth(kH, Math.max(hDepth, animDepth.get(kH) || 0));
    [kFn, ...modeKeys].forEach(k => setDepth(k, animDepth.get(k) || 0));
    return anim;
  };

  const applyStage = (v, p, now) => {
    keyPose(STAGE, p, pose);
    const w0 = p < 0.004 ? 1 : 1 - sm((p - 0.004) / 0.08);
    const yaw = pose.yaw + dragYaw + drift * w0;
    const pitch = cl(pose.pitch + dragPitch, 0.06, 1.36);
    lidAngle(pose.lid);
    device.updateMatrixWorld(true);
    const n = devicePts(pose.lid, fitPts);
    place(fitPts, n, yaw, pitch, pose.fill, v.area, Math.max(w0, cl(Math.abs(dragYaw) / 0.5)));
    const dg = Math.round(pose.lid);
    if (dg !== lastDeg) { lastDeg = dg; const s = `${dg}\u00b0`; if (deg1) deg1.textContent = s; if (deg2) deg2.textContent = s; }
    const portT = cl((p - PORTS_A) / (PORTS_B - PORTS_A));
    const lit = p < PORTS_A - 0.02 ? 0 : 1 + Math.min(8, Math.floor(portT * 9));
    if (lit !== lastLit) {
      lastLit = lit;
      if (portN) portN.textContent = String(Math.max(1, lit)).padStart(2, '0');
      railLis.forEach((li, i) => li.classList.toggle('lit', i < lit));
      if (v.labelEls) v.labelEls.forEach((el, i) => el.classList.toggle('lit', i < lit));
    }
    let anim = false;
    ports.forEach((pt, i) => {
      const target = i < lit ? 1 : 0;
      if (Math.abs(pt.lit - target) > 0.01) { pt.lit += (target - pt.lit) * 0.2; anim = true; } else pt.lit = target;
      pt.glowMat.opacity = pt.lit * 0.95;
    });
    if (v.labels) {
      const lv = sm((p - 0.43) / 0.03) * (1 - sm((p - 0.645) / 0.03));
      if (Math.abs(lv - lastLabelVis) > 0.004) { lastLabelVis = lv; v.labels.style.opacity = lv.toFixed(3); }
      if (lv > 0.001 && v.labelEls) ports.forEach((pt, i) => { project(toWorld(pt.local, false, tmpV), scr2); v.labelEls[i].style.transform = `translate3d(${scr2.x.toFixed(1)}px,${scr2.y.toFixed(1)}px,0)`; });
    }
    const pt = cl((p - PRESS_A) / (PRESS_B - PRESS_A));
    const bump = (t, c0) => sm(1 - Math.abs(t - c0) / 0.16);
    const hDepth = TRAVEL * Math.max(bump(pt, 0.28), bump(pt, 0.72));
    if (keyAnims(now, hDepth)) anim = true;
    // the reading shows the full 1.5 mm travel, the bar shows the key moving through it
    const mmv = Math.round(hDepth / TRAVEL * 15) / 10;
    if (mmv !== lastMm) {
      lastMm = mmv;
      if (mmBar) mmBar.style.transform = `scaleX(${(hDepth / TRAVEL).toFixed(3)})`;
    }
    return anim;
  };

  const shortYaw = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d; };
  const applySpecs = (v, p) => {
    if (!specRows.length) return false;
    if (!(p >= 0)) p = 0;
    p = Math.min(p, specRows.length - 1);
    const i = Math.min(specRows.length - 1, Math.floor(p)), f = sm(p - i);
    const A = PARTS[specRows[i].dataset.part], B = PARTS[specRows[Math.min(specRows.length - 1, i + 1)].dataset.part];
    pose.lid = lerp(A.lid, B.lid, f); pose.pitch = lerp(A.pitch, B.pitch, f); pose.fill = lerp(A.fill, B.fill, f);
    pose.yaw = lerp(A.yaw, shortYaw(A.yaw, B.yaw), f);
    lidAngle(pose.lid);
    device.updateMatrixWorld(true);
    const n = devicePts(pose.lid, fitPts);
    place(fitPts, n, pose.yaw, pose.pitch, pose.fill * 0.84, v.area, 0);
    const ri = Math.round(p);
    if (ri !== lastRow) {
      lastRow = ri;
      specRows.forEach((r, k) => r.classList.toggle('on', k === ri));
      const row = specRows[ri];
      if (v.coB) { v.coB.textContent = row.querySelector('th').textContent; v.coE.textContent = row.dataset.short || row.querySelector('td').textContent; }
      const want = row.dataset.part === 'light' ? 2 : -1;
      if (want !== specMode) { specMode = want; U.uMode.value = want >= 0 ? want : mode; }
    }
    if (v.co) {
      const an = ANCH[specRows[ri].dataset.part];
      project(toWorld(an.p, an.lid, tmpV), scr2);
      v.co.classList.toggle('left', scr2.x > cw * 0.58);
      v.co.classList.toggle('low', scr2.y < chh * 0.3);
      v.co.style.transform = `translate3d(${scr2.x.toFixed(1)}px,${scr2.y.toFixed(1)}px,0)`;
      v.labels.style.opacity = sm((1 - Math.abs(p - ri) * 2) * 1.6 - 0.25).toFixed(3);
    }
    return false;
  };

  const from = new THREE.Vector3();
  const applyBox = (v, p) => {
    lidAngle(0);
    const yaw = lerp(-0.2, 0.0, sm(p)), pitch = lerp(0.88, 1.12, sm(p));
    // the device stays put; the protector and the cables glide into their places
    const tP = ease(cl((p - 0.1) / 0.5)), tA = ease(cl((p - 0.22) / 0.5)), tB = ease(cl((p - 0.32) / 0.5));
    prot.position.lerpVectors(from.set(KIT.prot.x + 5.5, 0, KIT.prot.z), KIT.prot, tP);
    cableA.position.lerpVectors(from.set(KIT.a.x - 5, 0, KIT.a.z), KIT.a, tA);
    cableB.position.lerpVectors(from.set(KIT.b.x + 5, 0, KIT.b.z), KIT.b, tB);
    device.updateMatrixWorld(true); kit.updateMatrixWorld(true);
    let n = devicePts(0, fitPts);
    kitCorners.forEach(c => fitPts[n++].copy(c));
    place(fitPts, n, yaw, pitch, 0.9, v.area, 0);
    if (v.labelEls) {
      const at = [[tmpV.set(1.25, BT + LT, KIT.dev.z + D / 2 - 0.12), 1], [null, tP], [null, Math.min(tA, tB)]];
      at.forEach(([w, a], i) => {
        if (i === 1) w = tmpV.set(prot.position.x + KW / 2 - 0.3, 0.004, KIT.prot.z + KD / 2 - 0.05);
        if (i === 2) w = tmpV.set(KIT.a.x + 0.1, 0.06, KIT.a.z + 0.36);
        project(w, scr2);
        v.labelEls[i].classList.toggle('left', scr2.x > cw * 0.56);
        v.labelEls[i].style.transform = `translate3d(${scr2.x.toFixed(1)}px,${scr2.y.toFixed(1)}px,0)`;
        v.labelEls[i].style.opacity = sm((a - 0.7) / 0.3).toFixed(3);
      });
      v.labels.style.opacity = '1';
    }
    return false;
  };

  // the display: the device turns to face you and the camera moves in close, the whole device always in frame,
  // and the desktop windows arrive one by one while the timeline plays
  const winAt = (p, i) => ease(cl((p - 0.3 - i * 0.075) / 0.2));
  const setWins = (p, lift) => {
    wins.forEach((w, i) => {
      const e = p == null ? 1 : winAt(p, i);
      w.mat.uniforms.uA.value = e;
      w.mesh.visible = e > 0.002;
      w.mesh.position.set(w.home.x, w.home.y - (1 - e) * lift, w.home.z - (1 - e) * 0.05);
    });
  };
  const applyDisplay = (v, p) => {
    const lidDeg = 112, k = sm(cl(p / 0.5));
    lidAngle(lidDeg);
    const yaw = lerp(-0.62, 0, k), pitch = lerp(0.5, 0.36, k);
    device.updateMatrixWorld(true);
    const n = devicePts(lidDeg, fitPts);
    solve(fitPts, n, yaw, pitch, lerp(0.86, 0.95, k), v.area, resA);
    const d = resA.d, t = resA.t;
    camera.position.set(t.x + d * Math.sin(yaw) * Math.cos(pitch), t.y + d * Math.sin(pitch), t.z + d * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(t); camera.updateMatrixWorld();
    setWins(p, 0.16);
    const e = winAt(p, 0);
    playhead.visible = e > 0.002; phMat.uniforms.uA.value = e;
    setPlayhead(lerp(0.08, 0.86, sm(cl((p - 0.55) / 0.42))), (1 - e) * 0.16);
    if (v.factEls) {
      const on = v.factEls.reduce((a, el, i) => a + (p >= +el.dataset.at ? 1 : 0), 0);
      if (on !== v.lastOn) { v.lastOn = on; v.factEls.forEach((el, i) => { el.classList.toggle('on', i < on); el.classList.toggle('cur', i === on - 1); }); v.sec.style.setProperty('--fact', on); }
    }
    return false;
  };

  const applyEnd = (v, p) => {
    const t = sm(p);
    const lidDeg = lerp(110, 0, sm((p - 0.12) / 0.78));
    lidAngle(lidDeg);
    device.updateMatrixWorld(true);
    const n = devicePts(lidDeg, fitPts);
    place(fitPts, n, lerp(-0.62, Math.PI - 0.55, t), lerp(0.26, 0.6, t), 0.86, v.area, 0);
    return false;
  };

  const apply = (v, p, now) => {
    if (v.id === 'stage') return applyStage(v, p, now);
    const a = keyAnims(now, 0);
    if (v.id === 'specs') applySpecs(v, p);
    else if (v.id === 'box') applyBox(v, p);
    else if (v.id === 'end') applyEnd(v, p);
    else if (v.id === 'display') applyDisplay(v, p);
    return a;
  };

  const draw = () => {
    renderer.render(scene, camera);
    if (active && !active.live) { active.live = true; active.host.classList.add('live'); }
  };
  const freeze = v => {
    // the view we leave keeps its last frame as a picture
    if (!v || !v.live) return;
    // only a view still partly on screen needs a picture; reading the canvas back has a cost
    const r = v.host.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= innerHeight) { v.host.classList.remove('ghosted'); return; }
    try {
      if (!v.ghost) { v.ghost = document.createElement('canvas'); v.ghost.className = 'gl-ghost'; v.ghost.setAttribute('aria-hidden', 'true'); v.host.insertBefore(v.ghost, v.host.firstChild); }
      apply(v, prog.get(v.id).s, performance.now()); draw();
      v.ghost.width = canvas.width; v.ghost.height = canvas.height;
      v.ghost.getContext('2d').drawImage(canvas, 0, 0);
      v.host.classList.add('ghosted');
    } catch (e) {}
  };
  const activate = v => {
    if (v === active) return;
    freeze(active);
    if (active) { active.host.classList.remove('gl-active'); if (active.labels) active.labels.style.opacity = '0'; }
    active = v;
    lastLabelVis = -1; lastRow = -1;
    if (specMode >= 0) { specMode = -1; U.uMode.value = mode; }
    if (!v) return;
    v.host.insertBefore(canvas, v.ghost ? v.ghost.nextSibling : v.host.firstChild);
    v.host.classList.add('gl-active'); v.host.classList.remove('ghosted');
    kit.visible = v.id === 'box';
    if (v.id !== 'display') { setWins(null, 0); playhead.visible = true; phMat.uniforms.uA.value = 1; setPlayhead(0.43, 0); }
    // in the flat lay the device lies turned round, so the lid's mark reads upright
    if (v.id === 'box') { device.position.copy(KIT.dev); device.rotation.y = Math.PI; } else { device.position.set(0, 0, 0); device.rotation.y = 0; }
    device.updateMatrixWorld(true);
    resize();
  };
  const pickView = () => {
    const vh = innerHeight;
    let best = null, bestA = 0;
    for (const v of views.values()) {
      const r = v.host.getBoundingClientRect();
      const a = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) * (r.width > 0 ? 1 : 0);
      if (a > bestA + 1) { bestA = a; best = v; }
    }
    return best;
  };

  /* ---------- input on the opening stage ---------- */
  canvas.addEventListener('pointerdown', e => {
    if (!active || active.id !== 'stage') return;
    dragging = true; pointerType = e.pointerType; lastX = e.clientX; lastY = e.clientY; vYaw = 0; idleT = 0;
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
    idleT = 0; kick();
  });
  const endDrag = () => { if (!dragging) return; dragging = false; canvas.classList.remove('dragging'); kick(); };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag); canvas.addEventListener('lostpointercapture', endDrag);
  combos.forEach(b => b.addEventListener('click', () => {
    mode = +b.dataset.mode; if (specMode < 0) U.uMode.value = mode;
    combos.forEach(o => { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-pressed', String(on)); });
    const now = performance.now();
    anims.push({ k: kFn, t0: now, dur: 520 }, { k: modeKeys[mode], t0: now + 70, dur: 520 });
    kick();
  }));

  /* ---------- loop ---------- */
  let visible = true, raf = 0, last = performance.now();
  const loop = now => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const v = pickView();
    if (v !== active) activate(v);
    if (!active) return;
    const st = prog.get(active.id);
    st.t = readProgress(active);
    let changed = dirty, alive = false;
    const k = 1 - Math.exp(-dt * (active.id === 'stage' ? 7.5 : 6));
    if (Math.abs(st.t - st.s) > 0.00005) { st.s += (st.t - st.s) * k; changed = true; } else if (st.s !== st.t) { st.s = st.t; changed = true; }
    if (active.id === 'stage') {
      if (dragging) { changed = true; idleT = 0; }
      else {
        if (Math.abs(vYaw) > 0.00005) { dragYaw += vYaw; vYaw *= 0.92; changed = true; } else vYaw = 0;
        if (Math.abs(dragYaw) > 0.0005 || Math.abs(dragPitch) > 0.0005) {
          alive = true; idleT += dt;
          if (idleT > 2.4) {
            if (idleT - dt <= 2.4) dragYaw -= TAU * Math.round(dragYaw / TAU);
            const e = Math.exp(-dt * 2.2); dragYaw *= e; dragPitch *= e; changed = true;
          }
        } else { dragYaw = 0; dragPitch = 0; idleT = 0; }
      }
      if (st.s < 0.004 && !dragging) { drift += dt * 0.1; if (drift > Math.PI) drift -= TAU; changed = true; }
    }
    if (U.uGlow.value > 0.01 && U.uMode.value !== 0) { U.uTime.value += dt; changed = true; }
    if (anims.length) changed = true;
    if (changed) {
      if (apply(active, st.s, now)) alive = true;
      draw();
      dirty = false;
      alive = true;
    }
    if (visible && alive) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { dirty = true; kick(); }, { passive: true });
  const ro = new ResizeObserver(() => { if (active) { resize(); kick(); } });
  hosts.forEach(h => ro.observe(h));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } } else kick(); });
  if ('IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      visible = seen.size > 0;
      if (visible) kick(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }, { rootMargin: '120px 0px' });
    hosts.forEach(h => io.observe(h));
  }

  /* ---------- compile one material at a time, then show the first frame ---------- */
  activate(pickView() || vStage);
  views.forEach(v => { const st = prog.get(v.id); st.t = st.s = readProgress(v); });
  try {
    apply(active, prog.get(active.id).s, performance.now());
    const seenM = new Set(), todo = [];
    scene.traverse(o => {
      if (!o.isMesh) return;
      const id = o.material.uuid + (o.isInstancedMesh ? 'i' : '');
      if (seenM.has(id)) return; seenM.add(id); todo.push(o);
    });
    for (const o of todo) { renderer.compile(o, camera, scene); await idle(); }
    resize();
    apply(active, prog.get(active.id).s, performance.now());
    draw();
  } catch (e) { console.error('GLFAIL2', e && e.stack); renderer.dispose(); onFail(); return; }
  root.classList.add('gl-on');
  kick();
  // a still of any view, used once to make the pictures shown without WebGL
  if (/[?&]shot=1/.test(location.search)) window.__ghStill = (id, p, w, h, m = 0, tm = 0) => {
    visible = false; if (raf) { cancelAnimationFrame(raf); raf = 0; }
    mode = m; U.uMode.value = m; U.uTime.value = tm; drift = 0;
    const v = views.get(id); activate(v);
    cw = w; chh = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    v.area = { cx: w / 2, cy: h / 2, w, h };
    camera.aspect = w / h; camera.clearViewOffset(); camera.updateProjectionMatrix();
    apply(v, p, performance.now() + 1e5); renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  };
}
