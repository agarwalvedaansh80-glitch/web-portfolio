import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PIECES, makePiece, materials, studio, trayGeometry, boardGeometry } from './geo.js';

// One renderer and one fixed canvas under the page. Each 3D section is drawn into its own rectangle,
// only while it is on screen. The hero stage is one pinned scene: the set fanned out, then hung on a rail,
// then shown piece by piece.

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
const easeIO = x => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const V3 = THREE.Vector3, Q = THREE.Quaternion, E = THREE.Euler;
const qe = (x, y, z, o = 'XYZ') => new Q().setFromEuler(new E(x, y, z, o));

export function start({ measure, coarse, onFail, onReady, stagePanels, stageArea }) {
  const canvas = document.getElementById('gl');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { onFail(); return; }
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name) && !/[?&]gl=force/.test(location.search)) { renderer.dispose(); onFail(); return; }
  } catch (e) {}
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); onFail(); }, false);

  const dprMax = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  let dpr = dprMax;
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(studio(), 0.03).texture;
  const envFlat = pmrem.fromScene(studio(true), 0.12).texture;
  pmrem.dispose();
  const M = materials(coarse);
  const lit = (sc, e = env) => {
    sc.environment = e;
    const key = new THREE.DirectionalLight(0xfff2e2, 1.5); key.position.set(-30, 50, 40); sc.add(key);
    const rim = new THREE.DirectionalLight(0xdfe8ff, 0.55); rim.position.set(40, 18, -30); sc.add(rim);
    return sc;
  };
  const blob = (w, d, sq = false, op = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), (sq ? M.shadowSq : M.shadow).clone());
    m.rotation.x = -Math.PI / 2; m.material.opacity = op; m.renderOrder = -1; return m;
  };

  /* ================= the stage ================= */
  const S = lit(new THREE.Scene());
  const cam = new THREE.PerspectiveCamera(28, 1, 1, 2000);
  const pieces = PIECES.map(d => makePiece(d, M));
  pieces.forEach(p => { p.matrixAutoUpdate = true; S.add(p); });

  // the fan: handles meet low in the middle, heads open outward, tops facing out
  const N = pieces.length, TILT = 0.33;
  const fanLocal = pieces.map((p, i) => {
    const phi = i * Math.PI * 2 / N + 0.2;
    const q = qe(0, phi, 0).multiply(qe(TILT, 0, 0));
    const radial = new V3(Math.sin(phi), 0, Math.cos(phi));
    const end = new V3(0, p.userData.end + 0.6, 0).applyQuaternion(q);
    const pos = radial.multiplyScalar(2.6).sub(end);
    return { pos, q };
  });
  const fanShadow = blob(26, 26, false, 0.5); fanShadow.position.y = -0.4; S.add(fanShadow);

  // the rail and its hooks: pieces ordered so neighbouring heads never touch
  const RAIL_Y = 34, SP = 8, RAIL_Z = -1.8;
  const railOrder = ['skimmer', 'fork', 'ladle', 'short', 'wok', 'pasta', 'turner', 'slotted', 'solid'];
  const rail = new THREE.Group(); S.add(rail);
  {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, SP * 8 + 12, 40, 1), M.steel);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, RAIL_Y, RAIL_Z); rail.add(bar);
    const capG = new THREE.SphereGeometry(0.9, 24, 16);
    [-1, 1].forEach(s => {
      const cap = new THREE.Mesh(capG, M.steel); cap.scale.set(0.55, 1, 1); cap.position.set(s * (SP * 4 + 6), RAIL_Y, RAIL_Z); rail.add(cap);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4, 24), M.steel);
      arm.rotation.x = Math.PI / 2; arm.position.set(s * (SP * 4 + 2.5), RAIL_Y, RAIL_Z - 2); rail.add(arm);
      const plateM = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.5, 36), M.steel);
      plateM.rotation.x = Math.PI / 2; plateM.position.set(s * (SP * 4 + 2.5), RAIL_Y, RAIL_Z - 4); rail.add(plateM);
    });
    const hookPts = [];
    for (let a = 250; a >= -30; a -= 10) { const r = a * Math.PI / 180; hookPts.push(new V3(0, RAIL_Y + 0.98 * Math.sin(r), RAIL_Z + 0.98 * Math.cos(r))); }
    hookPts.push(new V3(0, RAIL_Y - 1.4, -0.62));
    for (let a = 180; a <= 395; a += 12) { const r = a * Math.PI / 180; hookPts.push(new V3(0, RAIL_Y - 2.0 + 0.6 * Math.sin(r), 0.6 * Math.cos(r))); }
    const hookG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hookPts), 90, 0.12, 10, false);
    for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(hookG, M.steel); h.position.x = (i - 4) * SP; rail.add(h); }
  }
  const HOOK_LOW = RAIL_Y - 2.6;
  const railLocal = pieces.map(p => {
    const k = railOrder.indexOf(p.userData.key);
    const q = qe(0, 0, Math.PI);
    // the top edge of the handle slot rests on the hook
    const slotTop = p.userData.end + 0.89;
    return { pos: new V3((k - 4) * SP, HOOK_LOW + 0.12 + slotTop, 0), q };
  });

  // the presenting pose: on a diagonal, turning slowly on its own length
  const C = new V3(0, 17, 7);
  const presentQ = (spin, yaw) => qe(0, yaw, 0).multiply(qe(0, 0, -0.62)).multiply(qe(0.22, 0, 0)).multiply(qe(0, spin, 0));

  const tmpQ = new Q(), tmpV = new V3(), tmpV2 = new V3();
  const DEEP = new V3(), DEEP_D = 90, DEEP_OFF = new V3(14, -4, 0), EXIT = new V3(6, 46, 6);
  let fanYaw = 0, drag = 0, dragV = 0, turn = 0, turnV = 0, spinT = 0, lastP = 0, holding = false;

  // stage areas: the free part of the screen beside or above the copy, per phase
  let areas = [null, null, null];
  function measureStage(pinRect) {
    const ar = stageArea.getBoundingClientRect();
    const wide = innerWidth >= 900;
    areas = stagePanels.map(panel => {
      if (wide) return { x: ar.left, y: ar.top - pinRect.top, w: ar.width, h: ar.height };
      const top = panel.offsetTop, y0 = ar.top - pinRect.top;
      const h = Math.max(140, top - y0 - 10);
      return { x: 0, y: y0, w: pinRect.width, h };
    });
  }

  const FRAMES = [
    { t: new V3(0, 16, 0), hx: 18, hy: 20, el: 0.18 },
    { t: new V3(0, 17, 0), hx: SP * 4 + 13, hy: 20, el: 0.05 },
    { t: C.clone().add(new V3(0.4, 1.6, 0)), hx: 16.6, hy: 19.6, el: 0.1 },
  ];
  const mixArea = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });

  function placeCam(c, view, frame, area, fullW, fullH) {
    const tanH = Math.tan(c.fov * Math.PI / 360);
    const d = Math.max(frame.hy / area.h, frame.hx / area.w) * fullH / tanH;
    c.aspect = fullW / fullH;
    c.position.set(frame.t.x, frame.t.y + Math.sin(frame.el) * d, frame.t.z + Math.cos(frame.el) * d);
    c.lookAt(frame.t);
    c.setViewOffset(fullW, fullH, fullW / 2 - (area.x + area.w / 2), fullH / 2 - (area.y + area.h / 2), fullW, fullH);
    c.near = Math.max(1, d * 0.2); c.far = d * 4 + 200;
    c.updateProjectionMatrix();
  }

  let lastT = performance.now();
  function drawStage(m, now) {
    const pin = m.stage.rect, P = m.stage.P;
    if (!areas[0] || areas.needs) { measureStage(pin); areas.needs = false; }
    const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000));

    // drag with a little inertia: the fan keeps where you leave it, a shown piece settles back to face you
    lastP = P;
    drag += dragV; dragV *= 0.9; if (Math.abs(dragV) < 1e-5) dragV = 0;
    turn += turnV; turnV *= 0.9; if (Math.abs(turnV) < 1e-5) turnV = 0;
    if (!holding) turn *= 0.965;
    fanYaw += dt * 0.16;
    spinT += dt;

    const kRail = cl((P - 0.45) / 1.0);                                 // fan to rail
    const kUp = easeIO((P - 2.0) / 0.6);                                // rail leaves, collection begins
    const f = (P - 2.5) * 9 / 8.7;

    // camera and area
    let area, frame;
    const kA = easeIO((P - 0.45) / 1.1);
    const fr0 = FRAMES[0], fr1 = FRAMES[1], fr2 = FRAMES[2];
    const t1 = new V3().lerpVectors(fr0.t, fr1.t, kA), t2 = new V3().lerpVectors(t1, fr2.t, kUp);
    frame = { t: t2, hx: lerp(lerp(fr0.hx, fr1.hx, kA), fr2.hx, kUp), hy: lerp(lerp(fr0.hy, fr1.hy, kA), fr2.hy, kUp), el: lerp(lerp(fr0.el, fr1.el, kA), fr2.el, kUp) };
    area = mixArea(mixArea(areas[0], areas[1], easeIO((P - 0.7) / 0.4)), areas[2], easeIO((P - 2.3) / 0.4));
    placeCam(cam, null, frame, area, pin.width, pin.height);

    rail.position.set(0, kUp * 46, -kUp * 8);
    rail.visible = kRail > 0.02 && kUp < 0.99;
    fanShadow.material.opacity = 0.5 * (1 - ease(kRail * 2.2));
    fanShadow.visible = kRail < 0.5;

    // where an incoming piece starts (straight back from the camera, off to the side of the shown one) and where a shown one leaves to
    DEEP.set(0, -Math.sin(frame.el), -Math.cos(frame.el)).multiplyScalar(DEEP_D).add(DEEP_OFF);
    const fanRot = qe(0, fanYaw + drag, 0);
    pieces.forEach((p, i) => {
      // fan pose in the world
      const fl = fanLocal[i];
      const fq = fanRot.clone().multiply(fl.q), fp = fl.pos.clone().applyQuaternion(fanRot);
      // rail pose
      const rl = railLocal[i];
      const rp = rl.pos.clone().add(rail.position);
      const k = ease((kRail * 1.35 - i * 0.04));
      const pos = new V3().lerpVectors(fp, rp, k);
      pos.z += Math.sin(Math.PI * k) * 6;
      // each piece swings over on its own side, through a level pose, so the turn reads as one motion
      const side = rl.pos.x < -0.1 ? 1 : rl.pos.x > 0.1 ? -1 : (i % 2 ? 1 : -1);
      const mid = qe(0, 0, side * Math.PI / 2);
      const q = k < 0.5 ? fq.clone().slerp(mid, k * 2) : mid.clone().slerp(rl.q, k * 2 - 1);
      // shown one by one: the first lifts off the rail, each next one comes forward from deep behind
      // while the one before rises out of frame, so a whole piece is always in view
      let w = 0, out = 0, u = f - i;
      if (P > 2.0) {
        w = i === 0 ? easeIO((P - 2.15) / 0.55) : easeIO((u + 0.22) / 0.4);
        if (i < N - 1) out = easeIO((u - 0.82) / 0.3);
      }
      if (w > 0.001 && out < 0.999) {
        const hold = cl((u + 0.22) / 1.34);
        const pq = presentQ(lerp(-0.85, 0.85, hold) + turn + (i === 0 ? 0 : (1 - w) * 0.9) + out * 0.5, 0);
        const pp = C.clone().sub(new V3(0, p.userData.mid, 0).applyQuaternion(pq));
        if (i === 0) { pos.lerp(pp, w); q.slerp(pq, w); }
        else { pos.copy(pp).addScaledVector(DEEP, 1 - w); q.copy(pq); }
        if (out > 0) pos.addScaledVector(EXIT, out);
      }
      p.position.copy(pos); p.quaternion.copy(q);
      // pieces that are far out of frame are not drawn
      p.visible = !(kUp > 0.98 && (w < 0.001 || out > 0.999));
    });

    const vx = 0, vy = canvasH - (pin.top + pin.height);
    renderer.setViewport(vx, vy, pin.width, pin.height);
    const sTop = Math.max(0, pin.top), sBot = Math.min(canvasH, pin.top + pin.height);
    renderer.setScissor(0, canvasH - sBot, pin.width, Math.max(0, sBot - sTop));
    renderer.render(S, cam);
  }

  /* ================= the scale ================= */
  const S2 = lit(new THREE.Scene(), envFlat), cam2 = new THREE.PerspectiveCamera(28, 1, 1, 1000);
  const scale = new THREE.Group(); S2.add(scale);
  // a brushed steel base under a black glass top, with a lit readout showing through the glass
  const body = new THREE.Mesh(new RoundedBoxGeometry(17, 1.6, 17, 5, 0.62), M.darkSteel); body.position.y = 0.8; scale.add(body);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(15.6, 0.3, 15.6, 3, 0.12), M.glass); foot.position.y = 0.12; scale.add(foot);
  const TOP_Y = 1.82;
  const platform = new THREE.Mesh(new RoundedBoxGeometry(16.5, 0.36, 16.5, 4, 0.14), M.blackGlass); platform.position.y = TOP_Y; scale.add(platform);
  const rdC = document.createElement('canvas'); rdC.width = 512; rdC.height = 160;
  const rdT = new THREE.CanvasTexture(rdC); rdT.colorSpace = THREE.SRGBColorSpace; rdT.anisotropy = 4;
  let rdState = -1;
  function readout(loaded) {
    const st = loaded ? 1 : 0;
    if (st === rdState) return; rdState = st;
    const x = rdC.getContext('2d');
    x.clearRect(0, 0, 512, 160);
    x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(140,210,255,0.95)'; x.shadowBlur = 18; x.fillStyle = '#f2faff';
    const mono = px => `500 ${px}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
    if (!loaded) {
      x.font = mono(104); x.textAlign = 'right';
      x.fillText('0.0', 400, 124);
    } else {
      // the campaign gives a range per piece, not one weight, so the display shows that range
      const parts = [['56', 88], ['to', 36], ['105', 88]], gap = 14;
      x.textAlign = 'left';
      let w = gap * 2;
      parts.forEach(([t, px]) => { x.font = mono(px); w += x.measureText(t).width; });
      let cx = 400 - w;
      parts.forEach(([t, px]) => { x.font = mono(px); x.fillText(t, cx, 124); cx += x.measureText(t).width + gap; });
      x.font = mono(20); x.textAlign = 'right'; x.fillStyle = 'rgba(220,240,255,0.7)';
      x.fillText('PER PIECE', 488, 50); x.fillStyle = '#f2faff';
    }
    x.font = mono(54); x.textAlign = 'left';
    x.fillText('g', 418, 124);
    x.shadowBlur = 8; x.font = '500 22px "IBM Plex Mono", ui-monospace, Menlo, monospace'; x.fillStyle = 'rgba(220,240,255,0.7)';
    x.fillText('TARE', 46, 44);
    // status light up beside the label, well clear of the figures so it never reads as a decimal point
    x.beginPath(); x.arc(30, 36, 7, 0, Math.PI * 2); x.fillStyle = loaded ? '#9ff0c4' : 'rgba(220,240,255,0.35)'; x.fill();
    rdT.needsUpdate = true;
  }
  readout(false);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { rdState = -1; readout(false); });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.25), new THREE.MeshBasicMaterial({ map: rdT, transparent: true, depthWrite: false, toneMapped: false }));
  display.rotation.x = -Math.PI / 2; display.position.set(0, TOP_Y + 0.185, 5.6); scale.add(display);
  const scaleShadow = blob(25, 25, true, 0.75); scaleShadow.position.y = 0.01; S2.add(scaleShadow);
  const scalePiece = makePiece(PIECES[1], M); const holder = new THREE.Group(); holder.add(scalePiece); S2.add(holder);
  scalePiece.rotation.set(-Math.PI / 2, 0, 0); scalePiece.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(scalePiece), restY = 2.0 - bb.min.y, ctr = bb.getCenter(new V3());
  scalePiece.position.set(-ctr.x, restY, -ctr.z);
  holder.rotation.y = 0.78;
  const pieceShadow = blob(8, 33, true, 0); pieceShadow.position.y = 1.995; const psg = new THREE.Group(); psg.rotation.y = 0.78; psg.add(pieceShadow); scale.add(psg);

  function drawScale(sc) {
    const r = sc.rect, p = sc.p;
    const land = easeIO((p - 0.08) / 0.5);
    holder.position.y = (1 - land) * 6.5;
    platform.position.y = TOP_Y - 0.05 * land;
    display.position.y = TOP_Y + 0.185 - 0.05 * land;
    holder.position.y -= 0.05 * land;
    readout(land > 0.985);
    pieceShadow.material.opacity = 0.55 * land * land;
    pieceShadow.position.y = TOP_Y + 0.184 - 0.05 * land;
    const f = { t: new V3(0, 2.6 + 2.2 * (1 - land), 0.5), hx: 18.5, hy: 13 + 3 * (1 - land), el: 0.52 + 0.1 * (1 - p) };
    const area = { x: 0, y: 0, w: r.width, h: r.height };
    placeCam(cam2, null, f, area, r.width, r.height);
    // a slow quarter turn with the scroll
    S2.rotation.y = lerp(-0.42, 0.18, p);
    viewport(r); renderer.render(S2, cam2);
  }

  /* ================= the tray ================= */
  const S3 = lit(new THREE.Scene()), cam3 = new THREE.PerspectiveCamera(28, 1, 0.5, 1000);
  const trayG = trayGeometry();
  const makeTray = () => { const g = new THREE.Group(); [trayG.floor, trayG.wall, trayG.under].forEach(x => g.add(new THREE.Mesh(x, M.tiPlain))); g.rotation.x = -Math.PI / 2; return g; };
  const tray = makeTray(); tray.position.y = 0.17; S3.add(tray);
  const trayShadow = blob(trayG.size[0] * 2 + 6, trayG.size[1] * 2 + 6, true, 0.8); S3.add(trayShadow);
  function drawTray(sc) {
    const r = sc.rect, p = easeIO(sc.p);
    const t = new V3(lerp(0, 2.5, p), lerp(0, 0.4, p), lerp(0, 0.6, p));
    const f = { t, hx: lerp(19, 10.5, p), hy: lerp(13, 6.8, p), el: lerp(0.78, 0.3, p) };
    placeCam(cam3, null, f, { x: 0, y: 0, w: r.width, h: r.height }, r.width, r.height);
    // orbit round to look along the ribs
    const az = lerp(-0.5, 0.95, p);
    const d = cam3.position.distanceTo(t), el = f.el;
    cam3.position.set(t.x + Math.sin(az) * Math.cos(el) * d, t.y + Math.sin(el) * d, t.z + Math.cos(az) * Math.cos(el) * d);
    cam3.lookAt(t); cam3.updateProjectionMatrix();
    viewport(r); renderer.render(S3, cam3);
  }

  /* ================= the boards ================= */
  const S4 = lit(new THREE.Scene(), envFlat), cam4 = new THREE.PerspectiveCamera(28, 1, 1, 1000);
  const BOARDS = [[36, 25], [30, 21], [23, 16]];
  const boards = BOARDS.map(([w, d], i) => {
    const g = boardGeometry(w, d), grp = new THREE.Group(), inner = new THREE.Group();
    [g.top, g.wall, g.under].forEach(x => inner.add(new THREE.Mesh(x, M.tiBoard)));
    inner.rotation.x = -Math.PI / 2; grp.add(inner);
    const sh = blob(w + 5, d + 5, true, 0.7); sh.position.y = -0.17; grp.add(sh);
    S4.add(grp); return grp;
  });
  const bStart = [[0, 0.18, 0, 0.0], [0.4, 0.74, 0.3, 0.0], [0.8, 1.3, 0.6, 0.0]];
  const bEnd = [[-9, 0.18, -6, 0.1], [1.5, 0.74, 1.5, -0.04], [10.5, 1.3, 8.5, -0.16]];
  function poseBoards(p) {
    boards.forEach((b, i) => {
      const k = easeIO((p - 0.08 - i * 0.12) / 0.55);
      const s = bStart[i], e = bEnd[i];
      b.position.set(lerp(s[0], e[0], k), lerp(s[1], e[1], k), lerp(s[2], e[2], k));
      b.rotation.y = lerp(s[3], e[3], k);
    });
  }
  function drawBoards(sc) {
    const r = sc.rect, p = sc.p;
    poseBoards(p);
    const k = easeIO(p);
    const f = { t: new V3(lerp(0, 1, k), 0, lerp(0, 1.5, k)), hx: lerp(21, 29, k), hy: lerp(15, 21, k), el: lerp(0.95, 0.82, k) };
    placeCam(cam4, null, f, { x: 0, y: 0, w: r.width, h: r.height }, r.width, r.height);
    const az = lerp(-0.25, 0.12, k), d = cam4.position.distanceTo(f.t);
    cam4.position.set(f.t.x + Math.sin(az) * Math.cos(f.el) * d, f.t.y + Math.sin(f.el) * d, f.t.z + Math.cos(az) * Math.cos(f.el) * d);
    cam4.lookAt(f.t); cam4.updateProjectionMatrix();
    viewport(r); renderer.render(S4, cam4);
  }

  /* ================= set pictures, made once ================= */
  function setScene(kind) {
    const sc = lit(new THREE.Scene()), add = o => { sc.add(o); return o; };
    let fr = { t: new V3(0, 0, 0), hx: 20, hy: 14, el: 1.05 };
    const flat = (def, ang, x, z) => {
      const p = add(new THREE.Group()), piece = makePiece(def, M);
      piece.rotation.set(-Math.PI / 2, 0, 0); p.add(piece); p.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(piece); piece.position.y = -b.min.y;
      p.rotation.y = ang; p.position.set(x, 0, z);
      // the piece's length runs away from the viewer; it turns about its handle end
      piece.position.z = piece.userData.end + 1.5;
      const sh = blob(9, 34, true, 0.42); sh.position.set(0, 0.02, piece.position.z - piece.userData.mid); p.add(sh);
      return p;
    };
    if (kind === 'nine' || kind === 'four' || kind === 'duo') {
      const list = kind === 'nine' ? PIECES : kind === 'four' ? PIECES.slice(0, 4) : PIECES.slice(0, 2);
      const n = list.length, span = kind === 'nine' ? 1.5 : kind === 'four' ? 0.8 : 0.4;
      list.forEach((d, i) => flat(d, n === 1 ? 0 : lerp(span / 2, -span / 2, i / (n - 1)), 0, 0));
      fr = { el: 0.98 };
    } else if (kind === 'trays') {
      const a = makeTray(); a.position.set(-3, 0.17, 2.5); a.rotation.z = 0; sc.add(a);
      const b = makeTray(); b.position.set(3.5, 2.55, -2); b.rotation.z = -0.14; sc.add(b);
      const sh = blob(trayG.size[0] * 2 + 10, trayG.size[1] * 2 + 10, true, 0.75); sc.add(sh);
      fr = { el: 0.72 };
    } else if (kind === 'boards') {
      sc.environment = envFlat;
      BOARDS.forEach(([w, d], i) => {
        const g = boardGeometry(w, d), grp = new THREE.Group(), inner = new THREE.Group();
        [g.top, g.wall, g.under].forEach(x => inner.add(new THREE.Mesh(x, M.tiBoard)));
        inner.rotation.x = -Math.PI / 2; grp.add(inner);
        const sh = blob(w + 5, d + 5, true, 0.6); sh.position.y = -0.17; grp.add(sh);
        const e = bEnd[i]; grp.position.set(e[0], e[1], e[2]); grp.rotation.y = e[3]; sc.add(grp);
      });
      fr = { el: 0.9 };
    }
    // frame whatever was laid out, from its bounds
    const box = new THREE.Box3();
    sc.updateMatrixWorld(true);
    sc.traverse(o => { if (o.isMesh && o.renderOrder !== -1) box.expandByObject(o); });
    const c = box.getCenter(new V3()), sz = box.getSize(new V3());
    fr.t = c; fr.hx = sz.x / 2 * 1.2; fr.hy = (sz.z / 2 * Math.sin(fr.el) + sz.y / 2 * Math.cos(fr.el)) * 1.2;
    return { sc, fr };
  }
  // one picture per frame, encoded off the main thread, so scrolling never stalls
  let thumbsWanted = false, thumbsDone = false, thumbQueue = null;
  function makeThumbs() {
    if (!thumbQueue) thumbQueue = [...document.querySelectorAll('[data-set]')];
    const card = thumbQueue.shift();
    if (!card) { thumbsDone = true; return; }
    const img = card.querySelector('.set-thumb img');
    const tw = Math.min(960, canvasW, Math.floor(canvasH * 16 / 11)), th = Math.round(tw * 11 / 16);
    if (!img || th > canvasH) { thumbsDone = true; return; }
    const { sc, fr } = setScene(card.dataset.set);
    const c = new THREE.PerspectiveCamera(26, tw / th, 1, 1000);
    const exp = renderer.toneMappingExposure; renderer.toneMappingExposure = 0.86;
    renderer.setScissorTest(false); renderer.setViewport(0, 0, canvasW, canvasH); renderer.clear();
    renderer.setScissorTest(true);
    placeCam(c, null, fr, { x: 0, y: 0, w: tw, h: th }, tw, th);
    renderer.setViewport(0, canvasH - th, tw, th); renderer.setScissor(0, canvasH - th, tw, th);
    renderer.render(sc, c);
    renderer.toneMappingExposure = exp;
    const out = document.createElement('canvas');
    out.width = Math.round(tw * dpr); out.height = Math.round(th * dpr);
    out.getContext('2d').drawImage(canvas, 0, 0, out.width, out.height, 0, 0, out.width, out.height);
    const show = url => { img.onload = () => img.classList.add('ready'); img.src = url; document.documentElement.classList.add('thumbs'); };
    if (out.toBlob) out.toBlob(b => { if (b) show(URL.createObjectURL(b)); }, 'image/webp', 0.92);
    else show(out.toDataURL('image/png'));
    sc.traverse(o => { if (o.isMesh && o.renderOrder === -1) { o.geometry.dispose(); o.material.dispose(); } });
  }

  /* ================= frame loop ================= */
  let canvasW = 0, canvasH = 0;
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== canvasW || h !== canvasH) { canvasW = w; canvasH = h; renderer.setSize(w, h, false); areas.needs = true; }
  }
  function viewport(r) {
    renderer.setViewport(r.left, canvasH - r.bottom, r.width, r.height);
    const t = Math.max(0, r.top), b = Math.min(canvasH, r.bottom);
    renderer.setScissor(Math.max(0, r.left), canvasH - b, Math.min(canvasW, r.right) - Math.max(0, r.left), Math.max(0, b - t));
  }

  let raf = 0, running = false, slow = 0, frames = 0, acc = 0;
  function frame(now) {
    raf = 0;
    size();
    const m = measure();
    if (thumbsWanted && !thumbsDone) makeThumbs();
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, canvasW, canvasH);
    renderer.clear();
    renderer.setScissorTest(true);
    let any = false;
    if (m.stage.visible) { drawStage(m, now); any = true; }
    m.scenes.forEach(sc => {
      if (!sc.visible) return;
      any = true;
      if (sc.key === 'scale') drawScale(sc);
      else if (sc.key === 'tray') drawTray(sc);
      else if (sc.key === 'boards') drawBoards(sc);
    });
    // keep the frame rate: step the resolution down if frames run long
    const dt = now - lastT; lastT = now;
    if (any && dt < 200) {
      frames++; acc += dt;
      if (frames >= 45) {
        const avg = acc / frames; frames = 0; acc = 0;
        if (avg > 22 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); canvasW = 0; size(); }
      }
    }
    if (!any && !(thumbsWanted && !thumbsDone)) { running = false; return; }
    if (running) raf = requestAnimationFrame(frame);
  }
  function go() { if (!running) { running = true; lastT = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; renderer.setScissorTest(false); renderer.clear(); }

  /* drag to turn, on the stage */
  let down = null;
  stageArea.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; holding = true; }, { passive: true });
  addEventListener('pointermove', e => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { down.moved = true; document.documentElement.classList.add('dragged'); }
    if (down.moved) {
      const v = dx * 0.0016;
      if (lastP < 2.2) dragV = v + dragV * 0.5; else turnV = v * 1.6 + turnV * 0.5;
      down.x = e.clientX; down.y = e.clientY;
    }
  }, { passive: true });
  const up = () => { down = null; holding = false; };
  addEventListener('pointerup', up, { passive: true });
  addEventListener('pointercancel', up, { passive: true });

  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else api.wake(); });
  addEventListener('resize', () => { areas.needs = true; }, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { areas.needs = true; });

  const api = {
    wake() { if (!document.hidden && measure().any) go(); },
    sleep() { stop(); },
    thumbs() { thumbsWanted = true; go(); },
    remeasure() { areas.needs = true; },
  };
  // build the shader programs up front, so the first scroll into each scene does not stall
  try {
    const warm = [[S, cam], [S2, cam2], [S3, cam3], [S4, cam4]];
    const par = !!renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile');
    warm.forEach(([sc, c]) => { c.aspect = 1; c.position.set(0, 20, 60); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); par ? renderer.compileAsync(sc, c).catch(() => {}) : renderer.compile(sc, c); });
  } catch (e) {}
  // the loop runs while any scene is near the screen; main.js tells us when that changes
  size();
  onReady(api);
  return api;
}
