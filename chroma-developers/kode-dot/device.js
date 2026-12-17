// Interactive Kode Dot in WebGL: one renderer, shared by the "Play it" and "Inside" sections.
import * as THREE from 'three';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const yieldNow = () => new Promise(r => setTimeout(r, 0));
const MONO = '"Geist Mono", ui-monospace, monospace';

export async function start({ soft = false } = {}) {
  const canvas = document.createElement('canvas'); canvas.className = 'dev-gl';
  const PHONE = Math.min(screen.width, screen.height) < 600 || (!FINE && innerWidth < 900);
  const LOW = soft || PHONE;
  const DPR_CAP = soft ? 1 : PHONE ? 1.5 : 1.75, DPR_MIN = soft ? .6 : 1;
  let dpr = Math.min(devicePixelRatio || 1, DPR_CAP);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !soft, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .98;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  camera.position.set(0, 0, 22);

  // small pre-baked studio environment, cheap to filter
  {
    const pm = new THREE.PMREMGenerator(renderer);
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#4a4a4d'); gr.addColorStop(.45, '#18181a'); gr.addColorStop(1, '#0a0a0b'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    // studio soft boxes: a long top strip, two side panels and a warm kicker give crisp highlights on edges and glass
    const box = (x, y, w, h, col, blur) => { g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = col; g.fillRect(x, y, w, h); g.restore(); };
    box(70, 6, 116, 14, '#ffffff', 2); box(12, 30, 26, 52, '#f3efe6', 3); box(214, 34, 24, 44, '#dfe8ff', 3); box(120, 96, 60, 8, '#ffb27a', 4); box(150, 40, 10, 40, '#ffffff', 1);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    scene.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose();
  }
  await yieldNow();
  const key = new THREE.DirectionalLight(0xfff6ec, 1.7); key.position.set(5, 8, 10); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xf4f1ea, 0x202022, .4));
  const rim = new THREE.DirectionalLight(0xffc9a0, 1.8); rim.position.set(-8, 3, -6); scene.add(rim);
  if (!LOW) { const rim2 = new THREE.DirectionalLight(0x9fc8ff, 1.2); rim2.position.set(9, 4, -5); scene.add(rim2); }

  /* ---------- geometry ---------- */
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const rrPath = (w, h, r, cx = 0, cy = 0) => { const p = new THREE.Path(), x = cx - w / 2, y = cy - h / 2; p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); return p; };
  const extrude = (shape, depth, bevel) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: LOW ? 4 : 6, curveSegments: PHONE ? 8 : 12 }); g.translate(0, 0, -depth / 2); return g; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const W = 4.3, H = 7.3, SCR_W = 3.3, SCR_H = SCR_W * 502 / 410, SCR_Y = H / 2 - .5 - SCR_H / 2;

  const phys = (o) => LOW ? new THREE.MeshStandardMaterial({ ...o, envMapIntensity: 1.1 }) : new THREE.MeshPhysicalMaterial({ ...o, clearcoat: .55, clearcoatRoughness: .28, envMapIntensity: 1.15 });
  const mShell = phys({ color: 0xe9e4d8, roughness: .5, metalness: 0 });
  const mFront = phys({ color: 0xeeeae0, roughness: .56, metalness: 0 });
  const mBlack = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: .45, metalness: .05 });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .06, metalness: .2, envMapIntensity: 1.4 });
  const mBlue = new THREE.MeshStandardMaterial({ color: 0x1f8ed8, roughness: .35 });
  const mRed = new THREE.MeshStandardMaterial({ color: 0xd8352a, roughness: .35 });
  const mGold = new THREE.MeshStandardMaterial({ color: 0xd9b35a, roughness: .3, metalness: 1 });
  const mCopper = new THREE.MeshStandardMaterial({ color: 0xe08a4a, roughness: .32, metalness: 1, side: THREE.DoubleSide });
  const mKapton = new THREE.MeshStandardMaterial({ color: 0x8a4c12, roughness: .5, transparent: true, opacity: .85, side: THREE.DoubleSide });
  const mFoil = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: .38, metalness: .75 });
  const mChip = new THREE.MeshStandardMaterial({ color: 0x151615, roughness: .55, metalness: .2 });
  const mShield = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .28, metalness: 1 });
  const mAcc = new THREE.MeshStandardMaterial({ color: 0xff6a1f, roughness: .4, emissive: 0x5a2200, emissiveIntensity: .5 });

  const device = new THREE.Group(); scene.add(device);
  const layers = {};
  const mk = n => { const g = new THREE.Group(); device.add(g); layers[n] = g; return g; };

  const back = mk('back');
  back.add(new THREE.Mesh(extrude(rr(W - .4, H - .4, .75), 1.0, .2), mShell));
  const pogo = new THREE.CylinderGeometry(.09, .09, .05, 16);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(pogo, mGold); p.rotation.x = Math.PI / 2; p.position.set(-.45 + i * .3, -2.6, -.72); back.add(p); }
  const corner = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .5), mAcc); corner.position.set(W / 2 - .55, H / 2 - .08, -.1); back.add(corner);

  const batt = mk('batt');
  batt.add(new THREE.Mesh(extrude(rr(3.3, 3.3, .25), .26, .05), mFoil));
  const tab = new THREE.Mesh(new THREE.BoxGeometry(.9, .35, .05), mGold); tab.position.set(0, 1.75, 0); batt.add(tab);
  batt.position.y = -1.2;

  const coil = mk('coil');
  coil.add(new THREE.Mesh(new THREE.ShapeGeometry(rr(3.7, 3.4, .35), 8), mKapton));
  for (let i = 0; i < 6; i++) { const w = 3.4 - i * .26, h = 3.1 - i * .26, s = rr(w, h, .3); s.holes.push(rrPath(w - .1, h - .1, .26)); const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), mCopper); m.position.z = .01; coil.add(m); }
  coil.position.y = -1.0;

  const board = mk('board');
  const pcbTex = canvasTex(512, 896, (g, w, h) => {
    g.fillStyle = '#0c1a14'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,220,120,.2)'; g.lineWidth = 3; g.lineCap = 'round';
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (rnd() > .5) x += (rnd() - .5) * 260; else y += (rnd() - .5) * 260; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(217,179,90,.85)'; for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, 3 + rnd() * 3, 0, 7); g.fill(); }
  });
  board.add(new THREE.Mesh(new THREE.BoxGeometry(W - .5, H - .5, .08), [mChip, mChip, mChip, mChip, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: .6, metalness: .15 }), mChip]));
  const chipTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#161716'; g.fillRect(0, 0, w, h); g.fillStyle = '#9a9c98'; g.font = '600 34px monospace'; g.textAlign = 'center'; g.fillText('ESP32-P4', w / 2, h / 2 + 10); });
  const p4 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, .14), [mChip, mChip, mChip, mChip, new THREE.MeshStandardMaterial({ map: chipTex, roughness: .5 }), mChip]); p4.position.set(-.55, .7, .1); board.add(p4);
  const c5 = new THREE.Mesh(new THREE.BoxGeometry(1.0, .75, .12), mShield); c5.position.set(.95, 1.3, .1); board.add(c5);
  const sm = new THREE.BoxGeometry(1, 1, 1);
  [[.9, .15, .5, .5], [-.6, -.65, .6, .35], [.85, -.6, .45, .45], [-1.3, 2.25, .4, .3], [.2, 2.3, .55, .3], [-.2, -1.6, .7, .4], [1.1, -1.9, .4, .4], [-1.2, -2.4, .5, .3]].forEach(([x, y, w, h]) => { const c = new THREE.Mesh(sm, mChip); c.scale.set(w, h, .08); c.position.set(x, y, .08); board.add(c); });
  const header = new THREE.Mesh(new THREE.BoxGeometry(3.1, .4, .55), mBlack); header.position.set(.2, H / 2 - .16, .05); board.add(header);
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .03, .09), mGold, 20); const mtx = new THREE.Matrix4();
  for (let i = 0; i < 20; i++) { mtx.makeTranslation(.2 - 1.35 + (i % 10) * .3, H / 2 + .05, .05 + (i < 10 ? -.12 : .12)); pins.setMatrixAt(i, mtx); }
  board.add(pins);
  const ir = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .32, 16), new THREE.MeshStandardMaterial({ color: 0x2a0a10, roughness: .15, emissive: 0x3a0610, emissiveIntensity: .8 })); ir.position.set(-1.68, H / 2 - .1, .05); board.add(ir);

  const scr = mk('screen');
  const SC = document.createElement('canvas'); SC.width = 410; SC.height = 502; const sg = SC.getContext('2d');
  const scrTex = new THREE.CanvasTexture(SC); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = 4;
  const panelBack = new THREE.Mesh(extrude(rr(SCR_W + .62, SCR_H + .7, .5), .06, 0), mGlass); panelBack.position.set(0, -.08, -.04); scr.add(panelBack);
  const scrMesh = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W, SCR_H), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false })); scrMesh.position.z = .002; scr.add(scrMesh);
  // cover glass: a thin reflective layer over the panel picks up the studio lights
  const coverMat = LOW ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .04, metalness: 1, transparent: true, opacity: .08, depthWrite: false, envMapIntensity: 2 })
    : new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .03, metalness: 0, transmission: 0, transparent: true, opacity: .18, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.4, depthWrite: false });
  const cover = new THREE.Mesh(extrude(rr(SCR_W + .5, SCR_H + .58, .46), .02, 0), coverMat); cover.position.set(0, -.04, .04); cover.renderOrder = 4; scr.add(cover);
  { const fx = new THREE.Mesh(new THREE.BoxGeometry(1.1, .7, .02), mKapton); fx.position.set(0, -SCR_H / 2 - .3, -.05); scr.add(fx); }
  scr.position.y = SCR_Y;

  const front = mk('front');
  const fs = rr(W - .2, H - .2, .82); fs.holes.push(rrPath(SCR_W + .62, SCR_H + .7, .5, 0, SCR_Y - .08));
  front.add(new THREE.Mesh(extrude(fs, .12, .08), mFront));
  const cross = new THREE.Shape(); const ca = .2, cb = .62;
  [[-ca, -cb], [ca, -cb], [ca, -ca], [cb, -ca], [cb, ca], [ca, ca], [ca, cb], [-ca, cb], [-ca, ca], [-cb, ca], [-cb, -ca], [-ca, -ca], [-ca, -cb]].forEach(([x, y], i) => i ? cross.lineTo(x, y) : cross.moveTo(x, y));
  const dpad = new THREE.Mesh(extrude(cross, .1, .04), mBlack); dpad.position.set(-.95, -2.3, .17); dpad.userData.k = 'dpad'; front.add(dpad);
  const bGeo = new THREE.CylinderGeometry(.27, .27, .14, 28);
  const btnA = new THREE.Mesh(bGeo, mBlue); btnA.rotation.x = Math.PI / 2; btnA.position.set(.85, -1.95, .17); btnA.userData.k = 'a'; front.add(btnA);
  const btnB = new THREE.Mesh(bGeo, mRed); btnB.rotation.x = Math.PI / 2; btnB.position.set(1.35, -2.65, .17); btnB.userData.k = 'b'; front.add(btnB);
  const led = new THREE.Mesh(new THREE.CircleGeometry(.07, 16), mAcc); led.position.set(1.6, H / 2 - .32, .15); front.add(led);

  const shTex = canvasTex(256, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.45, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.2), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: .55 }));
  shadow.rotation.x = -Math.PI / 2 + .35; scene.add(shadow);

  // assembled vs exploded depth for each layer, in the order the "Inside" section walks through them
  const Z = { back: [-.15, -3.0], batt: [-.15, -1.75], coil: [.15, -.6], board: [.25, .65], screen: [.66, 2.0], front: [.73, 3.3] };
  const BY = {}; for (const k in layers) BY[k] = layers[k].position.y;
  const PARTS = [
    { obj: front, at: new THREE.Vector3(-.95, -2.3, .25), n: 'Front shell', d: 'D-pad and two buttons, with the status LED.' },
    { obj: scr, at: new THREE.Vector3(0, 0, .01), n: 'AMOLED touchscreen', d: '2.06 inch, 410 by 502 pixels, capacitive touch on the same panel.' },
    { obj: board, at: new THREE.Vector3(-.55, .7, .2), n: 'ESP32-P4 + ESP32-C5', d: 'Dual core up to 400 MHz, with 2.4 and 5 GHz Wi-Fi, BLE and Zigbee.' },
    { obj: board, at: new THREE.Vector3(.2, H / 2 + .02, .05), n: '20-pin GPIO header', d: '14 programmable GPIOs, with 5 V and 3.3 V rails up to 1 A each.' },
    { obj: board, at: new THREE.Vector3(-1.68, H / 2 + .06, .1), n: 'IR transceiver', d: 'Blasts and captures infrared, so it can learn any remote.' },
    { obj: coil, at: new THREE.Vector3(-1.2, -1.0, .02), n: 'NFC and RFID antenna', d: 'Read, write and emulate 13.56 MHz tags, and 125 kHz cards.' },
    { obj: batt, at: new THREE.Vector3(0, -1.2, .16), n: 'LiPo battery', d: 'USB-C charging with a fuel gauge and a battery-backed clock.' },
    { obj: back, at: new THREE.Vector3(-.15, -2.6, -.6), n: 'Back shell', d: 'Magnetic pogo connector for modules, the dock and two more GPIOs.' },
  ];

  /* ---------- KodeOS style screen with a playable Snake ---------- */
  const ACC = '#ff6a1f';
  const APPS = ['Snake', 'IR', 'NFC', 'RFID', 'GPIO', 'IMU', 'Mic', 'SD', 'Set'];
  const INFO = {
    IR: ['Infrared', 'Blast and capture.', 'Learn any remote.'], NFC: ['13.56 MHz', 'Read, write', 'and emulate tags.'],
    RFID: ['125 kHz', 'Read and emulate', 'cards.'], GPIO: ['20-pin header', '14 programmable', 'GPIOs.'],
    IMU: ['9-axis', 'LSM6DSV plus', 'LIS2MDL compass.'], Mic: ['Speaker + mic', 'ES8311 codec,', 'class-D amp.'],
    SD: ['microSD', 'Storage for data', 'and big apps.'], Set: ['KodeOS', 'Open source,', 'with an SDK.'],
  };
  const st = { view: 'home', sel: 0, user: -1e9, dirty: true };
  const snake = { body: [], dir: [1, 0], next: [1, 0], food: [0, 0], score: 0, over: false, last: 0 };
  const GX = 18, GY = 20, CELL = 20, OX = (410 - GX * CELL) / 2, OY = 70;
  function snakeReset() {
    snake.body = [[6, 10], [5, 10], [4, 10]]; snake.dir = [1, 0]; snake.next = [1, 0]; snake.score = 0; snake.over = false; placeFood();
  }
  function placeFood() { do { snake.food = [Math.floor(Math.random() * GX), Math.floor(Math.random() * GY)]; } while (snake.body.some(([x, y]) => x === snake.food[0] && y === snake.food[1])); }
  function snakeStep() {
    if (snake.over) return;
    snake.dir = snake.next;
    const h = snake.body[0], n = [(h[0] + snake.dir[0] + GX) % GX, (h[1] + snake.dir[1] + GY) % GY];
    if (snake.body.some(([x, y]) => x === n[0] && y === n[1])) { snake.over = true; return; }
    snake.body.unshift(n);
    if (n[0] === snake.food[0] && n[1] === snake.food[1]) { snake.score++; placeFood(); } else snake.body.pop();
  }
  const rrect = (x, y, w, h, r) => { sg.beginPath(); sg.moveTo(x + r, y); sg.arcTo(x + w, y, x + w, y + h, r); sg.arcTo(x + w, y + h, x, y + h, r); sg.arcTo(x, y + h, x, y, r); sg.arcTo(x, y, x + w, y, r); sg.closePath(); };
  function statusBar() {
    const d = new Date(); sg.fillStyle = '#d8dcd2'; sg.textAlign = 'left'; sg.font = `500 20px ${MONO}`;
    sg.fillText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, 24, 38);
    sg.strokeStyle = '#d8dcd2'; sg.lineWidth = 3; rrect(342, 24, 44, 20, 5); sg.stroke(); sg.fillStyle = ACC; sg.fillRect(346, 28, 30, 12); sg.fillStyle = '#d8dcd2'; sg.fillRect(388, 30, 4, 8);
  }
  function draw(t) {
    sg.fillStyle = '#000'; sg.fillRect(0, 0, 410, 502);
    if (st.view === 'snake') {
      sg.fillStyle = '#8b9089'; sg.textAlign = 'left'; sg.font = `16px ${MONO}`; sg.fillText('Snake', 24, 40);
      sg.textAlign = 'right'; sg.fillStyle = ACC; sg.font = `600 22px ${MONO}`; sg.fillText(String(snake.score).padStart(3, '0'), 386, 42);
      sg.strokeStyle = '#26282b'; sg.lineWidth = 2; sg.strokeRect(OX - 2, OY - 2, GX * CELL + 4, GY * CELL + 4);
      sg.fillStyle = ACC; sg.fillRect(OX + snake.food[0] * CELL + 4, OY + snake.food[1] * CELL + 4, CELL - 8, CELL - 8);
      snake.body.forEach(([x, y], i) => { sg.fillStyle = i ? '#d8dcd2' : '#ffffff'; sg.fillRect(OX + x * CELL + 1, OY + y * CELL + 1, CELL - 2, CELL - 2); });
      sg.textAlign = 'center'; sg.fillStyle = '#5d6458'; sg.font = `15px ${MONO}`;
      if (snake.over) { sg.fillStyle = 'rgba(0,0,0,.7)'; sg.fillRect(OX, OY + 150, GX * CELL, 110); sg.fillStyle = '#fff'; sg.font = `600 30px ${MONO}`; sg.fillText('Game over', 205, OY + 200); sg.fillStyle = '#a9ada4'; sg.font = `16px ${MONO}`; sg.fillText('A to play again', 205, OY + 236); }
      else sg.fillText('D-pad to steer, B to exit', 205, 492);
    } else if (st.view === 'app') {
      const k = APPS[st.sel], inf = INFO[k], cx = 205, cy = 190;
      sg.textAlign = 'left'; sg.fillStyle = '#8b9089'; sg.font = `16px ${MONO}`; sg.fillText('KodeOS / ' + k, 24, 40);
      for (let r = 0; r < 3; r++) { const ph = (t * .6 + r / 3) % 1; sg.globalAlpha = 1 - ph; sg.strokeStyle = ACC; sg.lineWidth = 3; sg.beginPath(); sg.arc(cx, cy, 30 + ph * 90, 0, 7); sg.stroke(); }
      sg.globalAlpha = 1; sg.fillStyle = ACC; sg.textAlign = 'center'; sg.font = `700 44px ${MONO}`; sg.fillText(k, cx, cy + 15);
      sg.fillStyle = '#edefe8'; sg.font = `600 28px ${MONO}`; sg.fillText(inf[0], cx, 350);
      sg.fillStyle = '#a9ada4'; sg.font = `20px ${MONO}`; sg.fillText(inf[1], cx, 392); sg.fillText(inf[2], cx, 420);
      sg.fillStyle = '#5d6458'; sg.font = `15px ${MONO}`; sg.fillText('B to go back', cx, 484);
    } else {
      statusBar();
      sg.fillStyle = '#8b9089'; sg.textAlign = 'left'; sg.font = `16px ${MONO}`; sg.fillText('KodeOS', 24, 82);
      const cw = 106, gap = 18, x0 = (410 - (cw * 3 + gap * 2)) / 2, y0 = 104;
      for (let i = 0; i < 9; i++) {
        const x = x0 + (i % 3) * (cw + gap), y = y0 + Math.floor(i / 3) * (cw + gap), s = i === st.sel;
        rrect(x, y, cw, cw, 24); sg.fillStyle = s ? '#2a170c' : '#121315'; sg.fill();
        sg.lineWidth = s ? 4 : 2; sg.strokeStyle = s ? ACC : '#26282b'; sg.stroke();
        sg.fillStyle = s ? ACC : '#cfd3c9'; sg.textAlign = 'center'; sg.font = `600 ${APPS[i].length > 4 ? 22 : 26}px ${MONO}`;
        sg.fillText(APPS[i], x + cw / 2, y + cw / 2 + 9);
      }
      sg.fillStyle = '#8b9089'; sg.font = `15px ${MONO}`; sg.textAlign = 'center'; sg.fillText(`A to open ${APPS[st.sel]}`, 205, 484);
    }
    scrTex.needsUpdate = true;
  }
  const press = { a: 0, b: 0, dpad: 0 };
  function input(k) {
    st.user = performance.now(); st.dirty = true;
    if (k === 'a') press.a = 1; if (k === 'b') press.b = 1; if (['up', 'down', 'left', 'right'].includes(k)) press.dpad = 1;
    if (st.view === 'snake') {
      const m = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k];
      if (m && !(m[0] === -snake.dir[0] && m[1] === -snake.dir[1])) snake.next = m;
      if (k === 'a' && snake.over) snakeReset();
      if (k === 'b') st.view = 'home';
      return;
    }
    if (st.view === 'app') { if (k === 'b' || k === 'a') st.view = 'home'; return; }
    const r = Math.floor(st.sel / 3), c = st.sel % 3;
    if (k === 'left') st.sel = r * 3 + (c + 2) % 3;
    if (k === 'right') st.sel = r * 3 + (c + 1) % 3;
    if (k === 'up') st.sel = ((r + 2) % 3) * 3 + c;
    if (k === 'down') st.sel = ((r + 1) % 3) * 3 + c;
    if (k === 'a') { if (st.sel === 0) { st.view = 'snake'; snakeReset(); snake.last = performance.now(); } else st.view = 'app'; }
  }

  /* ---------- stages: Play (interactive) and Inside (exploded by scroll) ---------- */
  const playSec = $('#play'), playStage = $('#playStage'), insideSec = $('#inside'), insideStage = $('#insideStage');
  const insN = $('#insN'), insT = $('#insT'), insD = $('#insD'), insLine = $('#insLine'), insDot = $('#insDot');
  let mode = null, host = null, vw = 1, vh = 1, needRender = true;
  function attach(m) {
    const h = m === 'play' ? playStage : insideStage;
    if (host !== h) { h.appendChild(canvas); host = h; }
    mode = m; size(); needRender = true;
  }
  function size() {
    if (!host) return;
    vw = host.clientWidth; vh = host.clientHeight;
    renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix(); needRender = true;
  }
  addEventListener('resize', size);
  const T = Math.tan(THREE.MathUtils.degToRad(15));
  const fitDist = (eh, ew) => Math.max(eh / (2 * T), ew / (2 * T * camera.aspect));

  // drag to turn, tap the 3D buttons
  const drag = { on: false, x: 0, y: 0, yaw: 0, pitch: 0, vy: 0, horiz: null, moved: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v3 = new THREE.Vector3();
  playStage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.horiz = e.pointerType === 'mouse' ? true : null; drag.moved = 0; kick();
  });
  addEventListener('pointermove', e => {
    if (!drag.on) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.horiz === null) { if (Math.abs(dx) + Math.abs(dy) < 8) return; drag.horiz = Math.abs(dx) > Math.abs(dy); if (!drag.horiz) { drag.on = false; return; } }
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.yaw = clamp(drag.yaw + dx * .008, -2.6, 2.6); if (e.pointerType === 'mouse') drag.pitch = clamp(drag.pitch + dy * .005, -.6, .6);
    needRender = true; kick();
  }, { passive: true });
  addEventListener('pointerup', e => {
    if (drag.on && drag.moved < 6 && host === playStage) {
      const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects([dpad, btnA, btnB, scrMesh], false)[0];
      if (hit) {
        const k = hit.object.userData.k;
        if (k === 'a' || k === 'b') input(k);
        else if (k === 'dpad') { const p = dpad.worldToLocal(hit.point.clone()); input(Math.abs(p.x) > Math.abs(p.y) ? (p.x > 0 ? 'right' : 'left') : (p.y > 0 ? 'up' : 'down')); }
        else if (hit.object === scrMesh) input('a');
        kick();
      }
    }
    drag.on = false;
  });
  $$('[data-k]', playSec).forEach(b => b.addEventListener('click', () => { input(b.dataset.k); kick(); }));
  addEventListener('keydown', e => {
    if (mode !== 'play' || !visible || performance.now() - st.user > 15000) return;
    const m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'a', ' ': 'a', Escape: 'b', Backspace: 'b' }[e.key];
    if (m) { e.preventDefault(); input(m); kick(); }
  });

  function pose(now, dt) {
    if (mode === 'play') {
      if (!drag.on) { drag.yaw *= Math.exp(-dt * 1.4); drag.pitch *= Math.exp(-dt * 2); }
      device.rotation.set(.08 + drag.pitch, -.28 + drag.yaw, 0);
      for (const k in Z) { layers[k].position.z = Z[k][0]; layers[k].position.y = BY[k]; }
      camera.position.set(0, 0, fitDist(9.6, 6.6)); camera.clearViewOffset();
      shadow.visible = true; shadow.position.y = -H / 2 - .9;
      front.children.forEach(c => { if (c.userData.k) { const pr = press[c.userData.k] || 0; c.position.z = .17 - pr * .06; } });
      for (const k in press) press[k] = Math.max(0, press[k] - dt * 8);
      return { moving: drag.on || Math.abs(drag.yaw) > 1e-3 || Math.abs(drag.pitch) > 1e-3 || press.a + press.b + press.dpad > 0 };
    }
    // inside: turn to a three-quarter view, split open, walk each layer, close again
    const r = insideSec.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    const turn = smooth(0, .12, p), ex = smooth(.1, .26, p) * (1 - smooth(.84, .96, p)), back2 = smooth(.86, 1, p);
    device.rotation.set(lerp(.08, -.38, turn) * (1 - back2) + .08 * back2, lerp(-.28, .74, turn) * (1 - back2) - .28 * back2, 0);
    for (const k in Z) { layers[k].position.z = lerp(Z[k][0], Z[k][1], ex); layers[k].position.y = BY[k] - Z[k][1] * .3 * ex; }
    const portrait = vw / vh < 1;
    camera.position.set(0, 0, fitDist(portrait ? 12.5 : 13.2, portrait ? 10.5 : 12.4));
    shadow.visible = ex < .05; shadow.position.y = -H / 2 - .9;
    const idx = Math.min(PARTS.length - 1, Math.max(0, Math.floor((p - .26) / .58 * PARTS.length)));
    const showing = ex > .85;
    return { moving: true, p, idx, showing };
  }
  let lastIdx = -1;
  function callout(info) {
    const on = info.showing;
    insideSec.classList.toggle('is-open', on);
    document.documentElement.classList.toggle('ins-on', on && mode === 'inside');
    if (!on) return;
    if (info.idx !== lastIdx) {
      lastIdx = info.idx; const P = PARTS[info.idx];
      insN.textContent = String(info.idx + 1).padStart(2, '0'); insT.textContent = P.n; insD.textContent = P.d;
    }
    // line from the label to the part
    const P = PARTS[info.idx]; device.updateMatrixWorld(true);
    v3.copy(P.at); P.obj.localToWorld(v3); v3.project(camera);
    const sr = insideStage.getBoundingClientRect(), lr = $('#insLabel').getBoundingClientRect();
    const x = (v3.x * .5 + .5) * vw + sr.left, y = (-v3.y * .5 + .5) * vh + sr.top;
    const x0 = lr.right + 14, y0 = lr.top + 22;
    insDot.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    const dx = x - x0, dy = y - y0;
    insLine.style.width = Math.max(0, Math.hypot(dx, dy) - 8).toFixed(1) + 'px';
    insLine.style.transform = `translate3d(${x0.toFixed(1)}px,${y0.toFixed(1)}px,0) rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
  }

  // compile one shader program per task so nothing blocks for long
  {
    const meshes = []; scene.traverse(o => { if (o.isMesh) meshes.push([o, o.visible]); });
    const mats = [...new Set(meshes.flatMap(([o]) => Array.isArray(o.material) ? o.material : [o.material]))];
    renderer.setSize(8, 8, false);
    for (const m of mats) { meshes.forEach(([o]) => { o.visible = Array.isArray(o.material) ? o.material.includes(m) : o.material === m; }); renderer.compile(scene, camera); await yieldNow(); }
    meshes.forEach(([o, v]) => { o.visible = v; });
  }
  draw(0); await yieldNow();

  /* ---------- loop: only while a stage is on screen ---------- */
  let visible = false, running = false, last = 0, frames = 0, slow = 0, lastMin = -1, lastDraw = 0, lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; document.documentElement.classList.add('no-gl'); });
  function frame(now) {
    if (!running || lost) { running = false; return; }
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    let redraw = st.dirty;
    if (mode === 'play' && st.view === 'snake' && !snake.over && now - snake.last > 135) { snake.last = now; snakeStep(); redraw = true; }
    if (st.view === 'app' && now - lastDraw > 40) redraw = true;
    const min = new Date().getMinutes(); if (min !== lastMin) { lastMin = min; redraw = true; }
    if (redraw) { draw(now / 1000); lastDraw = now; st.dirty = false; }
    const info = pose(now, dt);
    if (info.moving || redraw || needRender) {
      renderer.render(scene, camera); needRender = false;
      frames++; if (dt > 1 / 40) slow++;
      if (frames >= 60) { if (slow > 20 && dpr > DPR_MIN) { dpr = Math.max(DPR_MIN, dpr - .25); renderer.setPixelRatio(dpr); size(); } frames = 0; slow = 0; }
    }
    if (mode === 'inside') callout(info);
    requestAnimationFrame(frame);
  }
  function kick() { if (!running && visible && !document.hidden && !lost) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  const vis = { play: false, inside: false };
  const io = new IntersectionObserver(es => {
    es.forEach(e => { vis[e.target === playSec ? 'play' : 'inside'] = e.isIntersecting; });
    visible = vis.play || vis.inside;
    if (vis.play && mode !== 'play') attach('play');
    else if (vis.inside && !vis.play && mode !== 'inside') attach('inside');
    if (!visible) running = false; else kick();
  }, { rootMargin: '80px' });
  io.observe(playSec); io.observe(insideSec);
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else kick(); });
  addEventListener('scroll', kick, { passive: true });
  document.documentElement.classList.add('gl-on');
  canvas.classList.add('ready');
  return true;
}
