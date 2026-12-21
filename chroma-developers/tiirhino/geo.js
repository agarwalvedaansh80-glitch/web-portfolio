import * as THREE from 'three';

// Tialevin pieces, modelled from their outlines. Units are centimetres.
// Every head, neck and handle is a thick plate with fully rounded edges, laid over a smooth surface
// (bends at the neck, dished bowls), so the reflections run cleanly across every curve.

const V2 = THREE.Vector2, V3 = THREE.Vector3;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bell = r => r >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * r);
// a rounder bowl: steep sides, soft bottom, still flat where it meets the rim
const bowl = (r, p = 1.25) => r >= 1 ? 0 : Math.pow(1 - r * r, p);
// a smooth hinge: 0 before y0, then a straight slope, blended over w
const ramp = (u, w) => u <= -w ? 0 : u >= w ? u : (u + w) * (u + w) / (4 * w);
const bend = (y, y0, deg, w = 1.3) => -Math.tan(deg * Math.PI / 180) * ramp(y - y0, w);

/* ---------- 2D outline helpers ---------- */
function bez(p0, c1, c2, p3, n = 14) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
              u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]]);
  }
  return out;
}
function arcPts(cx, cy, r, a0, a1, n = 24) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}
// right side drawn from the front centre (x = 0) down to the bottom centre (x = 0); the left is its mirror
function sym(right) {
  const pts = right.map(p => new V2(p[0], p[1]));
  const n = pts.length;
  for (let i = n - 2; i >= 1; i--) pts.push(new V2(-right[i][0], right[i][1]));
  return new THREE.Shape(pts);
}
function slot(cx, y0, y1, w) {
  const p = new THREE.Path(), r = w / 2;
  p.absarc(cx, y1, r, 0, Math.PI, false);
  p.absarc(cx, y0, r, Math.PI, Math.PI * 2, false);
  p.closePath();
  return p;
}
function ellipsePath(cx, cy, rx, ry) { const p = new THREE.Path(); p.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false, 0); return p; }

/* the shared neck: from inside the collar to where the head begins */
const NECK = 0.36;
const neckTail = yTop => [[NECK, yTop], [NECK, -0.6], [0, -0.6]];

/* ---------- the plate builder ---------- */
function ring(path, step) {
  const len = path.getLength();
  const n = Math.max(14, Math.round(len / step));
  const pts = path.getSpacedPoints(n);
  if (pts.length > 1 && pts[pts.length - 1].distanceTo(pts[0]) < 1e-5) pts.pop();
  // drop near duplicates
  const out = [];
  for (const p of pts) if (!out.length || out[out.length - 1].distanceTo(p) > 1e-4) out.push(p);
  return out;
}
function offsets(pts) {
  const n = pts.length, o = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    const e1 = new V2(b.x - a.x, b.y - a.y).normalize(), e2 = new V2(c.x - b.x, c.y - b.y).normalize();
    const n1 = new V2(e1.y, -e1.x), n2 = new V2(e2.y, -e2.x);
    const m = n1.clone().add(n2);
    if (m.lengthSq() < 1e-8) m.copy(n1);
    m.normalize();
    o.push(m.multiplyScalar(1 / Math.max(0.4, m.dot(n1))));
  }
  return o;
}
function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
function segDist2(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
  let t = l ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l : 0; t = cl(t);
  const x = a.x + t * dx - p.x, y = a.y + t * dy - p.y; return x * x + y * y;
}

/* Bowyer-Watson Delaunay triangulation with a bucket grid, so each insertion only looks nearby;
   returns a flat array of index triples */
function delaunay(pts) {
  const n = pts.length;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y; if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y; }
  const d = Math.max(maxX - minX, maxY - minY) * 20, mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
  const X = new Float64Array(n + 3), Y = new Float64Array(n + 3);
  pts.forEach((p, i) => { X[i] = p.x; Y[i] = p.y; });
  X[n] = mx - d; Y[n] = my - d; X[n + 1] = mx; Y[n + 1] = my + d; X[n + 2] = mx + d; Y[n + 2] = my - d;
  const cs = Math.max(0.35, Math.sqrt((maxX - minX) * (maxY - minY) / Math.max(1, n)) * 1.6);
  const gx = Math.max(1, Math.ceil((maxX - minX) / cs) + 1), gy = Math.max(1, Math.ceil((maxY - minY) / cs) + 1);
  const cells = Array.from({ length: gx * gy }, () => []), big = [], all = [];
  const add = (a, b, c) => {
    const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D, uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D;
    const r2 = (ax - ux) * (ax - ux) + (ay - uy) * (ay - uy), r = Math.sqrt(r2);
    const t = { a, b, c, ux, uy, r2, dead: false };
    all.push(t);
    const i0 = Math.floor((ux - r - minX) / cs), i1 = Math.floor((ux + r - minX) / cs);
    const j0 = Math.floor((uy - r - minY) / cs), j1 = Math.floor((uy + r - minY) / cs);
    if (!isFinite(r) || (i1 - i0 + 1) * (j1 - j0 + 1) > 48) { big.push(t); return; }
    for (let j = Math.max(0, j0); j <= Math.min(gy - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(gx - 1, i1); i++) cells[j * gx + i].push(t);
  };
  add(n, n + 1, n + 2);
  const order = [...Array(n).keys()].sort((i, j) => (Math.floor(Y[i] / 1.5) - Math.floor(Y[j] / 1.5)) || ((Math.floor(Y[i] / 1.5) % 2 ? -1 : 1) * (X[i] - X[j])));
  const edges = new Map(), bad = [];
  for (const i of order) {
    const px = X[i], py = Y[i];
    const ci = Math.min(gx - 1, Math.max(0, Math.floor((px - minX) / cs))), cj = Math.min(gy - 1, Math.max(0, Math.floor((py - minY) / cs)));
    bad.length = 0;
    const test = list => {
      let w = 0;
      for (let k = 0; k < list.length; k++) {
        const t = list[k];
        if (t.dead) continue;
        list[w++] = t;
        const dx = px - t.ux, dy = py - t.uy;
        if (dx * dx + dy * dy < t.r2 * (1 - 1e-12)) bad.push(t);
      }
      list.length = w;
    };
    test(cells[cj * gx + ci]); test(big);
    edges.clear();
    for (const t of bad) {
      if (t.dead) continue;
      t.dead = true;
      for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
        const k = a < b ? a * 1e6 + b : b * 1e6 + a;
        if (edges.has(k)) edges.delete(k); else edges.set(k, [a, b]);
      }
    }
    for (const [a, b] of edges.values()) add(a, b, i);
  }
  const out = [];
  for (const t of all) if (!t.dead && t.a < n && t.b < n && t.c < n) out.push(t.a, t.b, t.c);
  return out;
}

export function plate({ outline, holes = [], t, surf = () => 0, grid = 0.5, seg = 6, uv = 0.06, tint = null, step = 0.2 }) {
  const r = t / 2;
  let rings = [ring(outline, step), ...holes.map(h => ring(h, Math.min(step, h.getLength() / 18)))];
  rings = rings.map((p, k) => {
    const cw = THREE.ShapeUtils.isClockWise(p);
    return (k === 0 ? cw : !cw) ? p.slice().reverse() : p;
  });
  const pos = [], uvs = [], col = [], idx = [];
  const E = 0.004;
  const grad = (x, y) => [(surf(x + E, y) - surf(x - E, y)) / (2 * E), (surf(x, y + E) - surf(x, y - E)) / (2 * E)];
  const nrm = (fx, fy) => new V3(-fx, -fy, 1).normalize();
  const put = (x, y, z, bx, by) => {
    pos.push(x, y, z); uvs.push(by * uv, bx * uv * 2.2);
    if (tint) { const c = tint(bx, by); col.push(c[0], c[1], c[2]); }
  };

  const starts = [], insets = [];
  rings.forEach(pts => {
    const offs = offsets(pts), st = [], ins = [];
    pts.forEach((p, i) => {
      const ox = offs[i].x, oy = offs[i].y, ol = Math.hypot(ox, oy);
      const cx = p.x - ox * r, cy = p.y - oy * r;
      ins.push(new V2(cx, cy));
      const z = surf(cx, cy), [fx, fy] = grad(cx, cy), n = nrm(fx, fy);
      const od = new V3(ox / ol, oy / ol, (fx * ox + fy * oy) / ol);
      od.addScaledVector(n, -od.dot(n)).normalize();
      st.push(pos.length / 3);
      for (let k = 0; k <= seg; k++) {
        const th = -Math.PI / 2 + Math.PI * k / seg, s = Math.sin(th) * r, c = Math.cos(th) * r * ol;
        put(cx + n.x * s + od.x * c, cy + n.y * s + od.y * c, z + n.z * s + od.z * c, cx, cy);
      }
    });
    starts.push(st); insets.push(ins);
  });

  // rounded edges: quads around every ring, normals checked against the edge's own outward direction
  const P = i => new V3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const tri = (a, b, c, ref) => {
    const A = P(a), n = P(b).sub(A).cross(P(c).sub(A));
    if (n.dot(ref) < 0) idx.push(a, c, b); else idx.push(a, b, c);
  };
  rings.forEach((pts, k) => {
    const st = starts[k], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = st[i], b = st[(i + 1) % n];
      for (let j = 0; j < seg; j++) {
        const mid = P(a + seg).add(P(a)).multiplyScalar(0.5);
        const ref = P(a + j).add(P(a + j + 1)).multiplyScalar(0.5).sub(mid);
        tri(a + j, b + j, b + j + 1, ref);
        tri(a + j, b + j + 1, a + j + 1, ref);
      }
    }
  });

  // faces: the inset outline and holes, with an even scatter of interior points so curved faces stay smooth
  const outer = insets[0], hin = insets.slice(1);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  outer.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
  const steiner = [], g = grid, min2 = (0.5 * g) * (0.5 * g);
  const allRings = insets;
  for (let row = 0, y = y0 + g * 0.5; y < y1; y += g * 0.866, row++) {
    for (let x = x0 + (row % 2 ? g * 0.5 : g * 0.25); x < x1; x += g) {
      const p = new V2(x + (((row * 7919 + Math.round(x * 97)) % 13) - 6) * g * 0.004, y);
      if (!inside(p, outer) || hin.some(h => inside(p, h))) continue;
      let ok = true;
      for (const rr of allRings) {
        for (let i = 0, j = rr.length - 1; i < rr.length; j = i++) { if (segDist2(p, rr[j], rr[i]) < min2) { ok = false; break; } }
        if (!ok) break;
      }
      if (ok) steiner.push(p);
    }
  }
  const sTop = [], sBot = [];
  steiner.forEach(p => {
    const z = surf(p.x, p.y), [fx, fy] = grad(p.x, p.y), n = nrm(fx, fy);
    sTop.push(pos.length / 3); put(p.x + n.x * r, p.y + n.y * r, z + n.z * r, p.x, p.y);
    sBot.push(pos.length / 3); put(p.x - n.x * r, p.y - n.y * r, z - n.z * r, p.x, p.y);
  });
  // a Delaunay mesh over the rim points and the interior scatter, trimmed to the material
  const flat = [...outer, ...hin.flat(), ...steiner];
  const topI = [], botI = [];
  starts.forEach(st => st.forEach(s => { topI.push(s + seg); botI.push(s); }));
  sTop.forEach(i => topI.push(i)); sBot.forEach(i => botI.push(i));
  const faces = delaunay(flat);
  for (let f = 0; f < faces.length; f += 3) {
    const a = faces[f], b = faces[f + 1], c = faces[f + 2];
    const A = flat[a], B = flat[b], C = flat[c];
    const m = new V2((A.x + B.x + C.x) / 3, (A.y + B.y + C.y) / 3);
    if (!inside(m, outer) || hin.some(h => inside(m, h))) continue;
    const ccw = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0;
    if (ccw) { idx.push(topI[a], topI[b], topI[c]); idx.push(botI[a], botI[c], botI[b]); }
    else { idx.push(topI[a], topI[c], topI[b]); idx.push(botI[a], botI[b], botI[c]); }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (tint) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------- the nine pieces ---------- */
// heat tint where titanium meets the handle: a faint straw, bronze and blue band along the neck, as on real titanium
const TINT = [[1, 1, 1], [1.0, 0.9, 0.7], [0.92, 0.74, 0.62], [0.78, 0.7, 0.92], [0.7, 0.82, 1.0], [1, 1, 1]];
function heat(y, a = 0.4, b = 3.6, k = 0.5) {
  const u = cl((y - a) / (b - a));
  const f = u * (TINT.length - 1), i = Math.min(TINT.length - 2, Math.floor(f)), w = f - i;
  const c = TINT[i].map((v, j) => v + (TINT[i + 1][j] - v) * w);
  return c.map(v => 1 + (v - 1) * k);
}

function ovalRight(cx, cy, ax, ay, attachX, neckY, n = 40) {
  // right half of an oval bowl from the front centre round to the neck
  const phiEnd = -Math.acos(cl(attachX / ax, -1, 1));
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (phiEnd - Math.PI / 2) * i / n; pts.push([cx + ax * Math.cos(a), cy + ay * Math.sin(a)]); }
  const last = pts[pts.length - 1];
  return pts.concat(bez(last, [last[0] - 0.25, last[1] - 0.6], [NECK, neckY + 0.7], [NECK, neckY], 10), neckTail(neckY - 0.6).slice(1));
}

export const PIECES = [
  {
    key: 'wok', name: 'Wok Spatula', handle: 17,
    head() {
      const right = [[0, 16.4]].concat(
        bez([0, 16.4], [2.6, 16.4], [4.2, 15.9], [4.32, 14.6], 18),
        [[3.95, 7.6]],
        bez([3.95, 7.6], [3.82, 6.3], [1.4, 6.2], [0.62, 5.2], 14),
        bez([0.62, 5.2], [0.42, 4.9], [NECK, 4.6], [NECK, 4.1], 6),
        neckTail(4.1).slice(1));
      return { outline: sym(right), surf: (x, y) => bend(y, 4.8, 13) + 0.016 * x * x * sstep(4.6, 7.5, y), grid: 0.5 };
    }, center: 10.5,
  },
  {
    key: 'turner', name: 'Slotted Turner', handle: 17,
    head() {
      const right = [[0, 16.2], [3.05, 16.2]].concat(
        bez([3.05, 16.2], [3.72, 16.2], [3.9, 15.98], [3.9, 15.3], 10),
        [[3.62, 7.8]],
        bez([3.62, 7.8], [3.5, 6.55], [1.3, 6.3], [0.6, 5.3], 14),
        bez([0.6, 5.3], [0.42, 4.95], [NECK, 4.6], [NECK, 4.1], 6),
        neckTail(4.1).slice(1));
      const holes = [-2.3, -1.15, 0, 1.15, 2.3].map(x => slot(x, 8.7, 14.5, 0.5));
      return { outline: sym(right), holes, surf: (x, y) => bend(y, 5.0, 16), grid: 0.5 };
    }, center: 10.8,
  },
  {
    key: 'skimmer', name: 'Skimmer', handle: 17,
    head() {
      const cx = 0, cy = 11.6, R = 5.3, aEnd = -1.36;
      const arc = arcPts(cx, cy, R, Math.PI / 2, aEnd, 44).map(p => [p[0], p[1]]);
      const last = arc[arc.length - 1];
      const right = arc.concat(bez(last, [0.7, 5.95], [NECK, 5.4], [NECK, 4.6], 10), neckTail(4.6).slice(1));
      const holes = [];
      const pitch = 0.94;
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
        const x = (i + (j % 2 ? 0.5 : 0)) * pitch, y = j * pitch * 0.866;
        if (Math.hypot(x, y) < 4.35) holes.push(ellipsePath(cx + x, cy + y, 0.24, 0.24));
      }
      return { outline: sym(right), holes, surf: (x, y) => bend(y, 5.2, 11) - 0.95 * bell(Math.hypot(x - cx, y - cy) / 5.0), grid: 0.55, step: 0.22 };
    }, center: 11.6,
  },
  {
    key: 'ladle', name: 'Soup Ladle', handle: 17,
    head() {
      const cx = 0, cy = 10.6, R = 4.5;
      const arc = arcPts(cx, cy, R, Math.PI / 2, -1.4, 44);
      const last = arc[arc.length - 1];
      const right = arc.concat(bez(last, [0.55, 5.7], [NECK, 5.4], [NECK, 4.9], 10), neckTail(4.9).slice(1));
      return { outline: sym(right), surf: (x, y) => bend(y, 5.0, 20) - 3.2 * bowl(Math.hypot(x - cx, y - cy) / 4.32, 1.12), grid: 0.32, step: 0.18 };
    }, center: 10.6,
  },
  {
    key: 'short', name: 'Short-Handled Serving Spoon', handle: 10.5,
    head() {
      const cx = 0, cy = 10.0, ax = 2.8, ay = 4.0;
      return { outline: sym(ovalRight(cx, cy, ax, ay, 0.8, 4.6)), surf: (x, y) => bend(y, 4.9, 10) - 0.95 * bowl(Math.hypot(x / ax, (y - cy) / ay) / 0.95, 1.5), grid: 0.4 };
    }, center: 10,
  },
  {
    key: 'slotted', name: 'Slotted Serving Spoon', handle: 17,
    head() {
      const cx = 0, cy = 10.8, ax = 3.1, ay = 4.6;
      const holes = [[-1.2, 2.6], [-0.4, 3.4], [0.4, 3.4], [1.2, 2.6]].map(([x, l]) => slot(x, cy - l / 2, cy + l / 2, 0.36));
      return { outline: sym(ovalRight(cx, cy, ax, ay, 0.8, 4.6)), holes, surf: (x, y) => bend(y, 4.9, 10) - 1.05 * bowl(Math.hypot(x / ax, (y - cy) / ay) / 0.95, 1.5), grid: 0.42 };
    }, center: 10.8,
  },
  {
    key: 'solid', name: 'Solid Serving Spoon', handle: 17,
    head() {
      const cx = 0, cy = 10.8, ax = 3.1, ay = 4.6;
      return { outline: sym(ovalRight(cx, cy, ax, ay, 0.8, 4.6)), surf: (x, y) => bend(y, 4.9, 10) - 1.15 * bowl(Math.hypot(x / ax, (y - cy) / ay) / 0.95, 1.5), grid: 0.4 };
    }, center: 10.8,
  },
  {
    key: 'fork', name: 'Carving Fork', handle: 17,
    head() {
      const tc = 0.95, yb = 9.0, yt = 15.8, wb = 0.48, wt = 0.2;
      const right = [[0, yb - wb]].concat(
        arcPts(0, yb, wb, -Math.PI / 2, 0, 10).slice(1),
        [[tc - wt, yt]],
        arcPts(tc, yt, wt, Math.PI, 0, 14).slice(1),
        [[tc + wb, yb]],
        bez([tc + wb, yb], [tc + wb, 7.6], [0.6, 6.6], [NECK, 5.4], 14),
        neckTail(5.4).slice(1));
      return { outline: sym(right), surf: (x, y) => bend(y, 5.2, 8) + 0.018 * Math.pow(Math.max(0, y - 9), 2), grid: 0.4, step: 0.16 };
    }, center: 10.5,
  },
  {
    key: 'pasta', name: 'Pasta Server', handle: 17,
    head() {
      const cx = 0, cy = 10.6, ax = 3.0, ay = 3.9, teeth = 6, a0 = Math.PI * 0.17, a1 = Math.PI * 0.83;
      const phiEnd = -Math.acos(0.8 / ax), n = 120, right = [];
      for (let i = 0; i <= n; i++) {
        const a = Math.PI / 2 + (phiEnd - Math.PI / 2) * i / n;
        let x = cx + ax * Math.cos(a), y = cy + ay * Math.sin(a);
        if (a > a0 && a < a1) {
          const u = (a - a0) / (a1 - a0), h = 0.62 * Math.pow(0.5 - 0.5 * Math.cos(u * teeth * 2 * Math.PI), 1.4);
          const nx = Math.cos(a) / ax, ny = Math.sin(a) / ay, nl = Math.hypot(nx, ny);
          x += nx / nl * h; y += ny / nl * h;
        }
        right.push([x, y]);
      }
      // the front centre must sit on the axis
      right[0][0] = 0;
      const last = right[right.length - 1];
      const pts = right.concat(bez(last, [last[0] - 0.25, last[1] - 0.6], [NECK, 5.3], [NECK, 4.6], 10), neckTail(4.6).slice(1));
      return { outline: sym(pts), holes: [ellipsePath(0, 10.5, 0.52, 0.98)], surf: (x, y) => bend(y, 4.9, 10) - 0.8 * bowl(Math.hypot(x / ax, (y - cy) / ay) / 0.96, 1.6), grid: 0.4, step: 0.16 };
    }, center: 10.6,
  },
];

export function handleOutline(L) {
  const e = -L;
  const right = [[0, 0.4], [0.5, 0.4], [0.52, -0.2]].concat(
    bez([0.52, -0.2], [0.6, -3], [0.98, e * 0.45], [1.1, e + 2.6], 16),
    bez([1.1, e + 2.6], [1.16, e + 1.9], [1.16, e + 1.5], [1.15, e + 1.15], 4),
    arcPts(0, e + 1.15, 1.15, 0, -Math.PI / 2, 18).slice(1));
  return { outline: sym(right), holes: [slot(0, e + 1.1, e + 1.9, 0.42)] };
}
export function collarOutline() { return ellipsePath(0, 0.15, 0.74, 1.0); }

/* ---------- textures and materials ---------- */
function brushTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d'), img = x.createImageData(512, 512), d = img.data;
  // streaks run along u (the length of each piece)
  const rows = new Float32Array(512);
  for (let j = 0; j < 512; j++) rows[j] = Math.random();
  for (let j = 0; j < 512; j++) {
    const base = 0.84 + 0.11 * (rows[j] * 0.6 + rows[(j + 1) % 512] * 0.25 + rows[(j + 511) % 512] * 0.15);
    for (let i = 0; i < 512; i++) {
      const v = base + 0.02 * Math.sin(i * 0.031 + j * 0.7) + (Math.random() - 0.5) * 0.025;
      const k = (j * 512 + i) * 4, g = Math.round(cl(v) * 255);
      d[k] = g; d[k + 1] = g; d[k + 2] = g; d[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}
// the handles: brushed stainless steel with a fine diamond knurl, matte to the touch.
// u runs along the handle (1 unit of u is 4 units of length), v across it (1 unit is about 1.8 units of width)
function knurlTexture() {
  const W = 512, H = 256, NU = 44, NV = 20;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), img = x.createImageData(W, H), d = img.data;
  const rows = new Float32Array(H);
  for (let j = 0; j < H; j++) rows[j] = Math.random();
  for (let j = 0; j < H; j++) {
    const fv = j / H * NV;
    const streak = 0.04 * (rows[j] * 0.6 + rows[(j + 1) % H] * 0.4);
    for (let i = 0; i < W; i++) {
      const fu = i / W * NU;
      // two crossing sets of grooves make the diamonds
      const a = Math.abs(((fu + fv) % 1) - 0.5) * 2, b = Math.abs(((fu - fv + 64) % 1) - 0.5) * 2;
      const ridge = Math.min(a, b);
      const v = 0.42 + 0.4 * Math.pow(ridge, 0.7) + streak + (Math.random() - 0.5) * 0.05;
      const k = (j * W + i) * 4, g = Math.round(cl(v) * 255);
      d[k] = g; d[k + 1] = g; d[k + 2] = g; d[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
  return t;
}
export function blobTexture(round = true) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  if (round) {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.45, 'rgba(0,0,0,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  } else {
    x.filter = 'blur(18px)'; x.fillStyle = 'rgba(0,0,0,0.5)';
    x.beginPath(); x.roundRect ? x.roundRect(44, 44, 168, 168, 26) : x.rect(44, 44, 168, 168); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function materials(lite) {
  const brush = brushTexture();
  const ti = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d1d1d0'), metalness: 1, roughness: 0.36, roughnessMap: brush,
    anisotropy: lite ? 0 : 0.55, anisotropyRotation: 0, vertexColors: true, envMapIntensity: 1,
  });
  const tiPlain = ti.clone(); tiPlain.vertexColors = false; tiPlain.roughness = 0.3;
  // stainless steel handles: cooler and brighter than the titanium, matte, brushed along the length, finely knurled
  const knurl = knurlTexture();
  const handle = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d3d8de'), metalness: 0.55, roughness: 0.4, roughnessMap: brush,
    bumpMap: knurl, bumpScale: 1.1, anisotropy: lite ? 0 : 0.6, anisotropyRotation: 0, envMapIntensity: 1.45,
  });
  const collar = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#c9ced4'), metalness: 1, roughness: 0.28, roughnessMap: brush, envMapIntensity: 1.1 });
  const steel = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#d4d5d6'), metalness: 1, roughness: 0.2, roughnessMap: brush, anisotropy: lite ? 0 : 0.4 });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#efede8'), metalness: 0, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#141518'), metalness: 0, roughness: 0.12, clearcoat: 1 });
  const blackGlass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#050506'), metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 });
  const darkSteel = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#a7a9ac'), metalness: 1, roughness: 0.3, roughnessMap: brush, anisotropy: lite ? 0 : 0.5 });
  const shadow = new THREE.MeshBasicMaterial({ map: blobTexture(true), transparent: true, depthWrite: false, toneMapped: false });
  const shadowSq = new THREE.MeshBasicMaterial({ map: blobTexture(false), transparent: true, depthWrite: false, toneMapped: false });
  // the boards: one flat sheet of brushed titanium, so the brushing carries the look
  const brushB = brush.clone(); brushB.repeat.set(1, 3.2); brushB.needsUpdate = true;
  const tiBoard = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c4c0ba'), map: brushB, metalness: 1, roughness: 0.26, roughnessMap: brushB,
    bumpMap: brushB, bumpScale: 0.35, anisotropy: lite ? 0 : 0.35, anisotropyRotation: 0, envMapIntensity: 1,
  });
  return { ti, tiPlain, tiBoard, handle, collar, steel, ceramic, glass, blackGlass, darkSteel, shadow, shadowSq, brush };
}

/* ---------- assembled pieces ---------- */
const geoCache = new Map();
function pieceGeos(def) {
  if (geoCache.has(def.key)) return geoCache.get(def.key);
  const h = def.head();
  const head = plate({ outline: h.outline, holes: h.holes || [], t: 0.22, surf: h.surf, grid: h.grid, step: h.step || 0.2, uv: 0.06, tint: (x, y) => heat(y) });
  const ho = handleOutline(def.handle), L = def.handle;
  const handle = plate({ outline: ho.outline, holes: ho.holes, t: 0.5, seg: 8, surf: (x, y) => 0.09 * (1 - Math.pow((y + L / 2) / (L / 2), 2)), grid: 0.6, step: 0.2, uv: 0.25 });
  const collar = plate({ outline: collarOutline(), t: 0.64, seg: 8, grid: 0.4, step: 0.15, uv: 0.2 });
  head.computeBoundingBox();
  const g = { head, handle, collar, tip: head.boundingBox.max.y, holeY: -L + 1.5, end: -L };
  geoCache.set(def.key, g);
  return g;
}

export function makePiece(def, M) {
  const g = pieceGeos(def);
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(g.head, M.ti), new THREE.Mesh(g.handle, M.handle), new THREE.Mesh(g.collar, M.collar));
  grp.userData = { key: def.key, tip: g.tip, holeY: g.holeY, end: g.end, center: def.center, mid: (g.tip + g.end) / 2 };
  return grp;
}

/* ---------- the ribbed baking tray ---------- */
// floor ribs about 3 mm above the base, walls swept round the floor with a rolled rim
export function trayGeometry({ a = 13, b = 8.4, pitch = 1.45, rib = 0.3 } = {}) {
  const floor = new THREE.BufferGeometry();
  const nx = Math.round(2 * a / 0.32), ny = Math.round(2 * b / (pitch / 12));
  const pos = [], uv = [], idx = [];
  const ribY = b - 0.75;
  const nRib = Math.floor(2 * ribY / pitch), off = -(nRib * pitch) / 2;
  const h = (x, y) => {
    if (Math.abs(y) > ribY + pitch * 0.25) return 0;
    const u = ((y - off) / pitch) - Math.round((y - off) / pitch);
    const s = Math.abs(u) / 0.24;
    if (s >= 1) return 0;
    return rib * (0.5 + 0.5 * Math.cos(Math.PI * s)) * sstep(a - 0.2, a - 1.6, Math.abs(x));
  };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = -a + 2 * a * i / nx, y = -b + 2 * b * j / ny;
    pos.push(x, y, h(x, y)); uv.push(x * 0.06, y * 0.06);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = j * (nx + 1) + i;
    idx.push(p, p + 1, p + nx + 2, p, p + nx + 2, p + nx + 1);
  }
  floor.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  floor.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  floor.setIndex(idx); floor.computeVertexNormals();

  const prof = [[-0.3, -0.004], [0.0, 0.0], [0.5, 0.0]];
  arcPts(0.5, 0.65, 0.65, -Math.PI / 2, -0.12, 10).slice(1).forEach(p => prof.push(p));
  prof.push([1.55, 2.25]);
  arcPts(1.77, 2.25, 0.22, Math.PI, -0.9, 16).slice(1).forEach(p => prof.push(p));
  prof.push([1.6, 0.4], [0.9, -0.16], [0.0, -0.16], [-0.3, -0.16]);
  const wall = sweep(a, b, prof);
  const under = new THREE.PlaneGeometry(2 * a, 2 * b); under.rotateX(Math.PI); under.translate(0, 0, -0.16);
  return { floor, wall, under, size: [a + 2, b + 2] };
}

/* sweep a profile (s outward from the floor rectangle, z) round a rectangle with corners that fan */
function sweep(a, b, prof, cornerSteps = 12) {
  const st = [];
  const corners = [[a, b, 0], [-a, b, Math.PI / 2], [-a, -b, Math.PI], [a, -b, Math.PI * 1.5]];
  corners.forEach(([cx, cy, ang]) => {
    for (let k = 0; k <= cornerSteps; k++) { const t = ang + (Math.PI / 2) * k / cornerSteps; st.push([cx, cy, Math.cos(t), Math.sin(t)]); }
  });
  const pos = [], uv = [], idx = [], n = st.length, m = prof.length;
  st.forEach(([cx, cy, dx, dy]) => prof.forEach(([s, z]) => { const x = cx + dx * s, y = cy + dy * s; pos.push(x, y, z); uv.push(x * 0.06, y * 0.06); }));
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    for (let j = 0; j < m - 1; j++) {
      const p = i * m + j, q = i2 * m + j;
      idx.push(p, q, q + 1, p, q + 1, p + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- the cutting boards: flat titanium with a juice groove round the edge ---------- */
export function boardGeometry(w, d) {
  const a = w / 2 - 2.3, b = d / 2 - 2.3;
  const prof = [[-0.2, 0.0], [0.0, 0.0], [0.15, 0.0]];
  for (let i = 1; i <= 14; i++) { const u = i / 14; prof.push([0.15 + 1.0 * u, -0.42 * (0.5 - 0.5 * Math.cos(2 * Math.PI * u))]); }
  prof.push([2.05, 0.0]);
  arcPts(2.05, -0.09, 0.09, Math.PI / 2, -Math.PI / 2, 12).slice(1).forEach(p => prof.push(p));
  prof.push([1.4, -0.18], [1.15, -0.5], [0.15, -0.5], [0.0, -0.18], [-0.2, -0.18]);
  const wall = sweep(a, b, prof, 10);
  const top = new THREE.PlaneGeometry(2 * a + 0.2, 2 * b + 0.2);
  const uvA = top.attributes.uv, pA = top.attributes.position;
  for (let i = 0; i < uvA.count; i++) uvA.setXY(i, pA.getX(i) * 0.06, pA.getY(i) * 0.06);
  const under = new THREE.PlaneGeometry(2 * a + 0.4, 2 * b + 0.4); under.rotateX(Math.PI); under.translate(0, 0, -0.18);
  return { wall, top, under, size: [w / 2, d / 2] };
}

/* ---------- a studio to reflect: dark floor, soft grey walls, a few large soft lights ---------- */
export function studio(flat = false) {
  const sc = new THREE.Scene();
  const sg = new THREE.SphereGeometry(50, 48, 24), cols = [], p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50;
    const v = y > 0 ? 0.42 + 0.33 * Math.pow(y, 0.8) : 0.42 * Math.pow(1 + y, 2.2) + 0.1;
    cols.push(v * 1.0, v * 0.985, v * 0.96);
  }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sc.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (w, h, x, y, z, k, warm = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * (0.97 + 0.03 * warm), k * (0.92 + 0.08 * warm)), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  };
  box(40, 16, 0, 38, 8, 3.2);          // overhead softbox
  box(10, 34, -36, 8, 14, 2.6, 0.6);   // left strip, a touch warm
  box(8, 30, 34, 6, -10, 2.0);         // right rim strip
  if (!flat) box(80, 40, 0, 28, -36, 1.7);        // wide soft panel behind and above: what trays mirror
  else {
    // for the flat boards: a soft panel that falls off into shadow, split by dark gaps, so the sheet reads as metal
    const c = document.createElement('canvas'); c.width = 8; c.height = 256;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#e6e3de'); g.addColorStop(0.55, '#77746f'); g.addColorStop(0.8, '#2a2928'); g.addColorStop(1, '#111');
    x.fillStyle = g; x.fillRect(0, 0, 8, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.9, 1.86, 1.8), side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), mat); m.position.set(0, 33, -23); m.lookAt(0, 0, 0); sc.add(m);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, side: THREE.DoubleSide }));
    flag.position.set(-30, 20, -20); flag.lookAt(0, 0, 0); sc.add(flag);
  }
  box(16, 40, 40, 14, 22, 1.2, 0.4);   // right front strip
  box(18, 6, 10, -6, 38, 0.9);         // low front bounce
  return sc;
}
