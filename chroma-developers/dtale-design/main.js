import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const isMob = () => window.innerWidth < 700;
const DPR = () => Math.min(window.devicePixelRatio || 1, isMob() ? 1.6 : 2);
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;

/* ---------- shared materials helpers ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const stoneTex = () => canvasTex(1024, 1024, (g, w, h) => {
  const r = rnd(7);
  g.fillStyle = '#cdbba1'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${150 + r() * 60},${130 + r() * 50},${100 + r() * 40},${r() * .08})`; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 60, 2 + r() * 8, r() * .3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(80,60,45,.10)'; g.lineWidth = 1;
  for (let i = 0; i < 26; i++) { g.beginPath(); let x = 0, y = r() * h; g.moveTo(x, y); while (x < w) { x += 20 + r() * 40; y += (r() - .5) * 16; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = 'rgba(60,40,30,.35)'; g.lineWidth = 2;
  for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke(); }
}, [3, 14]);

const woodTex = (base = '#5b3a26') => canvasTex(512, 512, (g, w, h) => {
  const r = rnd(3);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(${r() > .5 ? '20,10,5' : '140,90,55'},${.05 + r() * .12})`; g.lineWidth = 1 + r() * 3; g.beginPath(); let y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .02 + i) * 4 + (r() - .5) * 2); g.stroke(); }
});

const skylineTex = () => canvasTex(2048, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#1b1630'); gr.addColorStop(.45, '#7a3f4a'); gr.addColorStop(.72, '#e09a63'); gr.addColorStop(1, '#f3c98d');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rnd(11);
  const layers = [['#2a1b22', .55], ['#1a1016', .72]];
  layers.forEach(([c, base], li) => {
    let x = 0;
    while (x < w) {
      const bw = 40 + r() * 110, bh = h * (.12 + r() * (li ? .3 : .45));
      g.fillStyle = c; g.fillRect(x, h - bh * (li ? .9 : 1.2) - (1 - base) * 60, bw, h);
      if (li) { g.fillStyle = 'rgba(255,214,150,.55)'; for (let k = 0; k < 30; k++) if (r() > .5) g.fillRect(x + 6 + r() * (bw - 12), h - bh * .9 + r() * bh * .8, 3, 4); }
      x += bw + r() * 12;
    }
  });
  // a tall spire
  g.fillStyle = '#140c12'; g.beginPath(); g.moveTo(w * .62, h * .08); g.lineTo(w * .635, h); g.lineTo(w * .605, h); g.closePath(); g.fill();
  g.fillRect(w * .598, h * .4, w * .044, h);
});

/* ---------- loader + intro ---------- */
const loader = $('#loader'), ldBar = $('#ldBar');
let introDone = false;
function finishIntro() {
  if (introDone) return; introDone = true;
  ldBar.style.transform = 'scaleX(1)';
  setTimeout(() => { loader.classList.add('done'); document.body.classList.add('ready'); }, 350);
}
ldBar.style.transform = 'scaleX(.4)';
setTimeout(finishIntro, 2600);

/* ---------- JOURNEY SCENE ---------- */
const jCanvas = $('#jCanvas');
const journey = $('#journey');
let J = null;

function initJourney() {
  const renderer = new THREE.WebGLRenderer({ canvas: jCanvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#140c0c');
  scene.fog = new THREE.Fog('#140c0c', 10, 34);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;

  const cam = new THREE.PerspectiveCamera(52, 1, .1, 80);

  const W = 11, H = 5.4, L = 60, Z0 = 8;
  const M = {
    floor: new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: .32, metalness: 0 }),
    plaster: new THREE.MeshStandardMaterial({ color: '#a8917a', roughness: .92 }),
    arch: new THREE.MeshStandardMaterial({ color: '#c8b293', roughness: .85 }),
    walnut: new THREE.MeshStandardMaterial({ map: woodTex(), roughness: .55 }),
    darkwood: new THREE.MeshStandardMaterial({ map: woodTex('#2e1d15'), roughness: .5 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c49a6c', metalness: 1, roughness: .28 }),
    ivory: new THREE.MeshStandardMaterial({ color: '#d9cbb5', roughness: .95 }),
    wine: new THREE.MeshStandardMaterial({ color: '#5a1f2a', roughness: .8 }),
    forest: new THREE.MeshStandardMaterial({ color: '#2b4a40', roughness: .85 }),
    marble: new THREE.MeshStandardMaterial({ color: '#ece6dc', roughness: .18 }),
    rug: new THREE.MeshStandardMaterial({ color: '#6b4a3a', roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: '#ffd9a6' }),
    shade: new THREE.MeshStandardMaterial({ color: '#f2dcb8', emissive: '#ffcf8f', emissiveIntensity: .9, roughness: 1 }),
  };
  Object.values(M).forEach(m => { if (m.isMeshStandardMaterial) m.envMapIntensity = .35; });
  const box = (w, h, d, m, x, y, z, r = .04) => { const o = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); scene.add(o); return o; };
  const cyl = (rt, rb, h, m, x, y, z, s = 32) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m); o.position.set(x, y, z); scene.add(o); return o; };

  // shell
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), M.floor); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, Z0 - L / 2); scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ color: '#6e5a4a', roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, Z0 - L / 2); scene.add(ceil);
  [-1, 1].forEach(s => { const wl = new THREE.Mesh(new THREE.PlaneGeometry(L, H), M.plaster); wl.rotation.y = -s * Math.PI / 2; wl.position.set(s * W / 2, H / 2, Z0 - L / 2); scene.add(wl); });
  // walnut fins along walls
  for (let z = Z0; z > Z0 - L + 8; z -= .7) [-1, 1].forEach(s => box(.08, H - .3, .14, M.darkwood, s * (W / 2 - .05), (H - .3) / 2, z, 0));
  // cove light strips
  [-1, 1].forEach(s => { const st = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, L), M.glow); st.position.set(s * (W / 2 - .3), H - .12, Z0 - L / 2); scene.add(st); });

  // arches
  const archShape = () => {
    const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); sh.lineTo(-W / 2, 0);
    const aw = 2.3, ah = 2.6, hole = new THREE.Path();
    hole.moveTo(-aw, 0); hole.lineTo(-aw, ah); hole.absarc(0, ah, aw, Math.PI, 0, true); hole.lineTo(aw, 0); hole.lineTo(-aw, 0);
    sh.holes.push(hole); return sh;
  };
  const aGeo = new THREE.ExtrudeGeometry(archShape(), { depth: .6, bevelEnabled: false, curveSegments: 40 });
  const ringGeo = new THREE.TorusGeometry(2.3, .03, 8, 60, Math.PI);
  [-6.5, -19.5, -33].forEach(z => {
    const a = new THREE.Mesh(aGeo, M.arch); a.position.set(0, 0, z); scene.add(a);
    const rg = new THREE.Mesh(ringGeo, M.brass); rg.position.set(0, 2.6, z + .62); scene.add(rg);
  });

  const lights = [];
  const pend = (x, y, z, int = 6) => {
    cyl(.004, .004, H - y, M.brass, x, y + (H - y) / 2, z, 4);
    const g = new THREE.Mesh(new THREE.SphereGeometry(.16, 20, 14), M.shade); g.position.set(x, y, z); scene.add(g);
    const l = new THREE.PointLight('#ffc98a', int, 9, 1.6); l.position.set(x, y - .2, z); scene.add(l); lights.push(l);
  };

  // ROOM 1: living (z 0)
  box(5, .02, 3.6, M.rug, 0, .01, 0, 0);
  // sofa left
  { const x = -3.6, z = 0; box(1.1, .42, 3.2, M.ivory, x, .3, z, .12); box(.32, .6, 3.2, M.ivory, x - .42, .62, z, .14); box(1.1, .55, .28, M.ivory, x, .45, z + 1.6, .12); box(1.1, .55, .28, M.ivory, x, .45, z - 1.6, .12);
    box(.18, .42, .55, M.wine, x - .2, .7, z + .7, .08); box(.18, .42, .55, M.forest, x - .2, .7, z - .6, .08); }
  // coffee tables
  cyl(.62, .62, .06, M.marble, -.6, .38, .2, 48); cyl(.5, .5, .34, M.darkwood, -.6, .18, .2, 48);
  cyl(.36, .36, .05, M.brass, .5, .3, -.6, 40); cyl(.05, .05, .28, M.brass, .5, .14, -.6, 12);
  // lounge chairs right
  [[3.2, 1.1], [3.2, -1.1]].forEach(([x, z]) => { box(.9, .32, .85, M.wine, x, .32, z, .1); box(.22, .62, .85, M.wine, x + .38, .62, z, .1); [[.38, .38], [.38, -.38], [-.38, .38], [-.38, -.38]].forEach(([a, b]) => cyl(.025, .02, .18, M.brass, x + a, .09, z + b, 8)); });
  // floor lamp + sideboard
  cyl(.01, .01, 1.6, M.brass, 4.6, .8, -1.9, 8); { const s = new THREE.Mesh(new THREE.ConeGeometry(.3, .35, 32, 1, true), M.shade); s.position.set(4.6, 1.7, -1.9); scene.add(s); }
  box(.5, .8, 2.6, M.walnut, 5.1, .4, 2.8, .02);
  pend(0, 3.4, 0, 7); pend(-.9, 3.7, .6, 3); pend(.8, 3.9, -.4, 3);
  // art panel
  { const art = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), new THREE.MeshStandardMaterial({ map: canvasTex(256, 320, (g, w, h) => { g.fillStyle = '#3b2522'; g.fillRect(0, 0, w, h); g.fillStyle = '#c49a6c'; g.beginPath(); g.arc(w * .5, h * .45, w * .28, 0, 7); g.fill(); g.fillStyle = '#5a1f2a'; g.fillRect(0, h * .62, w, h * .38); }), roughness: .9 })); art.rotation.y = -Math.PI / 2; art.position.set(5.44, 2.4, 2.8); scene.add(art); }

  // ROOM 2: dining (z -13)
  { const z = -13; box(1.3, .08, 4.2, M.marble, 0, .76, z, .03); box(.5, .72, .5, M.darkwood, 0, .36, z + 1.3, .02); box(.5, .72, .5, M.darkwood, 0, .36, z - 1.3, .02);
    for (let i = 0; i < 4; i++) { const cz = z - 1.5 + i; [-1, 1].forEach(s => { box(.5, .1, .5, M.ivory, s * 1.0, .48, cz, .05); box(.08, .55, .48, M.ivory, s * 1.25, .78, cz, .04); [[.2, .2], [.2, -.2], [-.2, .2], [-.2, -.2]].forEach(([a, b]) => cyl(.018, .015, .44, M.darkwood, s * 1.0 + a, .22, cz + b, 6)); }); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, 3.4), M.brass); bar.position.set(0, 2.6, z); scene.add(bar); const gl = new THREE.Mesh(new THREE.BoxGeometry(.03, .02, 3.3), M.glow); gl.position.set(0, 2.56, z); scene.add(gl);
    const l = new THREE.PointLight('#ffc98a', 8, 8, 1.6); l.position.set(0, 2.3, z); scene.add(l); lights.push(l);
    cyl(.004, .004, H - 2.6, M.brass, 0, 2.6 + (H - 2.6) / 2, z - 1.5, 4); cyl(.004, .004, H - 2.6, M.brass, 0, 2.6 + (H - 2.6) / 2, z + 1.5, 4);
    // console + vases
    box(.45, .85, 3, M.walnut, -5.1, .43, z, .02);
    const vg = new THREE.LatheGeometry([[0, 0], [.12, 0], [.18, .15], [.16, .35], [.07, .5], [.09, .58]].map(p => new THREE.Vector2(p[0], p[1])), 32);
    [[-5.1, .86, z - .8, M.ivory], [-5.1, .86, z - .3, M.wine], [-5.1, .86, z + .9, M.brass]].forEach(([x, y, zz, m]) => { const v = new THREE.Mesh(vg, m); v.position.set(x, y, zz); scene.add(v); });
    pend(-3.6, 3.6, z + 2, 2.5); pend(3.6, 3.6, z - 2, 2.5);
  }

  // ROOM 3: suite (z -26)
  { const z = -26, x = 2.8; box(2.4, .4, 2.2, M.walnut, x, .2, z, .04); box(2.2, .25, 2.1, M.ivory, x - .05, .52, z, .1); box(.2, 1.5, 2.6, M.wine, x + 1.3, .95, z, .06);
    box(.5, .28, .7, M.ivory, x + .9, .78, z + .5, .12); box(.5, .28, .7, M.ivory, x + .9, .78, z - .5, .12); box(1.2, .06, 2.15, M.forest, x - .6, .66, z, .03);
    [1, -1].forEach(s => { box(.55, .5, .5, M.darkwood, x + .9, .25, z + s * 1.6, .03); cyl(.01, .01, .4, M.brass, x + .9, .7, z + s * 1.6, 6); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.14, .18, .22, 24, 1, true), M.shade); sh.position.set(x + .9, .95, z + s * 1.6); scene.add(sh); const l = new THREE.PointLight('#ffbf7a', 2.6, 4, 1.8); l.position.set(x + .9, 1, z + s * 1.6); scene.add(l); lights.push(l); });
    box(.45, .45, 1.6, M.ivory, x - 1.7, .26, z, .1);
    box(2, .02, 3, M.rug, x - .4, .01, z, 0);
    // reading chair left
    box(.9, .34, .85, M.forest, -3.4, .33, z + .6, .12); box(.22, .7, .85, M.forest, -3.82, .68, z + .6, .1);
    cyl(.01, .01, 1.5, M.brass, -4.4, .75, z - .5, 8); { const s = new THREE.Mesh(new THREE.ConeGeometry(.26, .3, 32, 1, true), M.shade); s.position.set(-4.4, 1.6, z - .5); scene.add(s); const l = new THREE.PointLight('#ffbf7a', 2.5, 5, 1.8); l.position.set(-4.3, 1.5, z - .5); scene.add(l); lights.push(l); }
    pend(0, 3.8, z, 3);
  }

  // ROOM 4: executive office (z -40)
  { const z = -41; box(2.6, .07, 1.1, M.darkwood, 0, .76, z, .02); box(.1, .72, 1, M.brass, -1.2, .37, z, 0); box(.1, .72, 1, M.brass, 1.2, .37, z, 0);
    box(.66, .12, .62, M.wine, 0, .5, z - 1, .06); box(.62, .75, .12, M.wine, 0, .95, z - 1.32, .06); cyl(.03, .03, .44, M.brass, 0, .22, z - 1, 8);
    // shelving walls
    [-1, 1].forEach(s => { for (let k = 0; k < 5; k++) box(.4, .04, 3, M.walnut, s * 5.2, .5 + k * .75, z + .5, 0); for (let k = 0; k < 4; k++) box(.4, 3.2, .04, M.walnut, s * 5.2, 1.6 + .02, z - 1 + k, 0);
      const r = rnd(5 + s); for (let k = 0; k < 5; k++) for (let b = 0; b < 6; b++) if (r() > .4) box(.26, .2 + r() * .14, .05, [M.wine, M.ivory, M.forest, M.darkwood][(r() * 4) | 0], s * 5.15, .62 + k * .75, z - .6 + b * .4 + r() * .1, 0); });
    // panoramic window with skyline
    const win = new THREE.Mesh(new THREE.PlaneGeometry(W - .4, H - .5), new THREE.MeshBasicMaterial({ map: skylineTex(), fog: false })); win.position.set(0, (H - .5) / 2 + .1, Z0 - L + 1.6); scene.add(win);
    for (let i = -2; i <= 2; i++) box(.06, H, .08, M.darkwood, i * 2.2, H / 2, Z0 - L + 1.7, 0);
    const l = new THREE.PointLight('#ffb36b', 10, 14, 1.4); l.position.set(0, 2.4, z - 4); scene.add(l); lights.push(l);
    pend(0, 3.2, z, 3);
  }
  scene.add(new THREE.HemisphereLight('#f6dcc0', '#2a1712', .55));

  let W0 = 0, H0 = 0;
  function size() {
    const w = jCanvas.clientWidth, h = jCanvas.clientHeight;
    if (w === W0 && h === H0) return; W0 = w; H0 = h;
    renderer.setPixelRatio(DPR()); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w / h < .8 ? 66 : 52; cam.updateProjectionMatrix();
  }
  size();
  return { renderer, scene, cam, size, p: 0, tp: 0 };
}

const caps = $$('.cap'), hero = $('#hero'), jBar = $('#jBar'), jNum = $('#jNum'), hint = $('#scrollHint');
const ranges = [[.1, .245], [.245, .525], [.525, .805], [.805, 1.01]];
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
let jVisible = true;
function journeyProgress() {
  const r = journey.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  return Math.min(1, Math.max(0, -r.top / total));
}
function updateJourneyUI(p) {
  hero.style.opacity = Math.max(0, 1 - p / .09);
  hero.style.transform = `translate3d(0,${-p * 600}px,0)`;
  hero.style.pointerEvents = p > .06 ? 'none' : '';
  hint.style.opacity = p > .02 ? 0 : 1;
  let idx = -1;
  ranges.forEach(([a, b], i) => { const on = p >= a && p < b; caps[i].classList.toggle('on', on); if (on) idx = i; });
  jNum.textContent = idx < 0 ? '00' : '0' + (idx + 1);
  jBar.style.transform = `scaleX(${p})`;
}
let lastT = 0;
function renderJourney(t) {
  if (!J) return;
  const dt = Math.min(.25, Math.max(0, (t - lastT) / 1000)); lastT = t;
  J.size();
  J.tp = journeyProgress();
  J.p += (J.tp - J.p) * (1 - Math.exp(-dt * 5));
  if (Math.abs(J.tp - J.p) < .0005) J.p = J.tp;
  const p = J.p;
  const z = 8 - p * 46.5;
  const sway = Math.sin(p * Math.PI * 4) * .9;
  mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
  const idle = Math.sin(t * .0004) * .08;
  J.cam.position.set(sway * .6 + mouse.x * .35, 1.65 + idle - mouse.y * .12, z);
  J.cam.lookAt(sway * -.4 + mouse.x * .8, 1.35 - mouse.y * .3, z - 6);
  J.renderer.render(J.scene, J.cam);
  updateJourneyUI(p);
}

/* ---------- OBJECT VIEWER ---------- */
const oCanvas = $('#oCanvas'), obStage = $('#obStage');
let O = null, oVisible = false;
function initObject() {
  const renderer = new THREE.WebGLRenderer({ canvas: oCanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(DPR());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(32, 1, .1, 50);
  cam.position.set(3.4, 2.1, 4.2);
  const ctl = new OrbitControls(cam, oCanvas);
  ctl.enableDamping = true; ctl.dampingFactor = .07; ctl.enableZoom = false; ctl.enablePan = false;
  ctl.autoRotate = true; ctl.autoRotateSpeed = 1.4; ctl.minPolarAngle = .5; ctl.maxPolarAngle = 1.45;
  ctl.target.set(0, .62, 0);
  ctl.addEventListener('start', () => { ctl.autoRotate = false; clearTimeout(O && O.ar); });
  ctl.addEventListener('end', () => { O.ar = setTimeout(() => ctl.autoRotate = true, 2500); });

  const key = new THREE.DirectionalLight('#ffe7c9', 2.4); key.position.set(3, 5, 2.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -2; key.shadow.camera.right = key.shadow.camera.top = 2; key.shadow.radius = 6; key.shadow.bias = -.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#c49a6c', 1.6); rim.position.set(-3, 2, -3); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#fff1dd', '#3a2420', .5));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.ShadowMaterial({ opacity: .42 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const disc = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.56, 96), new THREE.MeshBasicMaterial({ color: '#c49a6c', transparent: true, opacity: .45 })); disc.rotation.x = -Math.PI / 2; disc.position.y = .002; scene.add(disc);

  const walnut = new THREE.MeshStandardMaterial({ map: woodTex('#5a3823'), roughness: .42 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a070', metalness: 1, roughness: .25 });
  const fabric = new THREE.MeshStandardMaterial({ color: '#d9cbb5', roughness: .95 });
  const sh = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

  // lounge chair
  const chair = new THREE.Group();
  {
    const rail = new THREE.CatmullRomCurve3([[-.55, .02, 0], [-.1, .02, 0], [.45, .05, 0], [.6, .3, 0], [.52, .55, 0], [.2, .52, 0], [-.35, .48, 0], [-.6, .95, 0], [-.68, 1.2, 0]].map(a => new THREE.Vector3(...a)));
    [-.42, .42].forEach(zz => { const t = new THREE.Mesh(new THREE.TubeGeometry(rail, 120, .035, 14), walnut); t.position.z = zz; chair.add(t); });
    [[-.55, .02], [.45, .05], [-.35, .48], [.2, .52], [-.66, 1.15]].forEach(([x, y]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .84, 12), brass); c.rotation.x = Math.PI / 2; c.position.set(x, y, 0); chair.add(c); });
    const seat = new THREE.Mesh(new RoundedBoxGeometry(.95, .18, .8, 4, .08), fabric); seat.position.set(-.08, .58, 0); seat.rotation.z = -.08; chair.add(seat);
    const back = new THREE.Mesh(new RoundedBoxGeometry(.18, .78, .8, 4, .08), fabric); back.position.set(-.55, .98, 0); back.rotation.z = -.42; chair.add(back);
    const pillow = new THREE.Mesh(new RoundedBoxGeometry(.14, .26, .6, 4, .07), fabric); pillow.position.set(-.44, 1.2, 0); pillow.rotation.z = -.42; chair.add(pillow);
    // arms
    [-.45, .45].forEach(zz => { const a = new THREE.Mesh(new RoundedBoxGeometry(.7, .05, .1, 2, .02), walnut); a.position.set(-.05, .8, zz); a.rotation.z = -.06; chair.add(a); const p = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .28, 10), walnut); p.position.set(.26, .66, zz); chair.add(p); });
    chair.position.y = .02;
  }
  sh(chair);

  // shelving unit
  const shelf = new THREE.Group();
  const swood = new THREE.MeshStandardMaterial({ map: woodTex('#a37c5c'), color: '#8d7361', roughness: .42 });
  {
    const w = 1.5, h = 1.9, d = .4;
    [-w / 2, w / 2].forEach(x => [-d / 2 + .02, d / 2 - .02].forEach(z => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, h, 12), brass); p.position.set(x, h / 2, z); shelf.add(p); }));
    const levels = [.08, .55, 1.0, 1.45, 1.88];
    levels.forEach(y => { const s = new THREE.Mesh(new RoundedBoxGeometry(w + .08, .05, d + .04, 2, .015), swood); s.position.set(0, y, 0); shelf.add(s); });
    const back = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.36, d - .06), swood); back.position.set(.15, .78, 0); shelf.add(back);
    const vg = new THREE.LatheGeometry([[0, 0], [.07, 0], [.11, .08], [.1, .2], [.04, .3], [.05, .34]].map(p => new THREE.Vector2(p[0], p[1])), 40);
    const ceramic = new THREE.MeshStandardMaterial({ color: '#efe6d8', roughness: .35 });
    const terra = new THREE.MeshStandardMaterial({ color: '#8f4f36', roughness: .6 });
    const wineM = new THREE.MeshStandardMaterial({ color: '#5a1f2a', roughness: .7 });
    const green = new THREE.MeshStandardMaterial({ color: '#2b4a40', roughness: .7 });
    const add = (g, m, x, y, z, s = 1) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.setScalar(s); shelf.add(o); return o; };
    add(vg, ceramic, -.45, .575, 0, 1.2); add(vg, terra, -.2, .575, .05, .9);
    add(new THREE.SphereGeometry(.09, 32, 20), brass, .45, 1.115, 0);
    const bk = [wineM, ceramic, green, swood, terra];
    for (let i = 0; i < 7; i++) { const hh = .26 + (i % 3) * .04; add(new RoundedBoxGeometry(.045, hh, .26, 1, .005), bk[i % 5], -.62 + i * .05, 1.025 + hh / 2, 0); }
    const lean = add(new RoundedBoxGeometry(.045, .3, .26, 1, .005), wineM, -.24, 1.17, 0); lean.rotation.z = -.35;
    for (let i = 0; i < 3; i++) add(new RoundedBoxGeometry(.32, .04, .24, 1, .005), [green, ceramic, wineM][i], .45, .1 + .02 + i * .04, 0);
    add(vg, ceramic, .48, .2, 0, .8);
    add(new THREE.TorusGeometry(.1, .025, 16, 48), brass, -.45, 1.575, 0).rotation.y = .4;
    add(new THREE.CylinderGeometry(.07, .06, .14, 32), terra, .45, 1.545, 0);
    const leaf = new THREE.MeshStandardMaterial({ color: '#3d5a3a', roughness: .8 });
    for (let i = 0; i < 7; i++) { const l = add(new THREE.SphereGeometry(.05, 12, 8), leaf, .45 + Math.cos(i) * .06, 1.66 + (i % 3) * .05, Math.sin(i * 2) * .06); l.scale.set(1, 1.8, .5); }
    add(new RoundedBoxGeometry(.28, .2, .02, 2, .008), new THREE.MeshStandardMaterial({ color: '#c49a6c', roughness: .6 }), .5, .67, -.12).rotation.z = .05;
    shelf.position.y = 0;
  }
  sh(shelf);
  shelf.visible = false; shelf.scale.setScalar(.001);
  scene.add(chair, shelf);

  let W0 = 0, H0 = 0;
  function size() {
    const w = oCanvas.clientWidth, h = oCanvas.clientHeight;
    if (w === W0 && h === H0) return; W0 = w; H0 = h;
    renderer.setPixelRatio(DPR()); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  size();
  return { renderer, scene, cam, ctl, size, chair, shelf, fabric, swood, cur: 'chair', ar: 0 };
}
function renderObject() {
  if (!O) return;
  O.size();
  O.ctl.update();
  const tgtC = O.cur === 'chair' ? 1 : .001, tgtS = O.cur === 'shelf' ? 1 : .001;
  const lc = O.chair.scale.x + (tgtC - O.chair.scale.x) * .12, ls = O.shelf.scale.x + (tgtS - O.shelf.scale.x) * .12;
  O.chair.scale.setScalar(lc); O.shelf.scale.setScalar(ls);
  O.chair.visible = lc > .01; O.shelf.visible = ls > .01;
  O.ctl.target.y += ((O.cur === 'chair' ? .62 : .9) - O.ctl.target.y) * .08;
  const asp = O.cam.aspect, want = (O.cur === 'chair' ? 5.9 : 7.6) * (asp < 1 ? Math.min(1.35, 1 / asp) : 1);
  const off = O.cam.position.clone().sub(O.ctl.target), d = off.length();
  O.cam.position.copy(O.ctl.target).add(off.multiplyScalar((d + (want - d) * .08) / d));
  O.renderer.render(O.scene, O.cam);
}
const obLabel = $('#obLabel'), swName = $('#swName');
const FIN = {
  chair: [['#d9cbb5', 'Ivory bouclé'], ['#8a4b2a', 'Cognac leather'], ['#24443a', 'Forest velvet'], ['#5a1f2a', 'Bordeaux velvet']],
  shelf: [['#8d7361', 'Walnut'], ['#ffffff', 'Natural oak'], ['#6e7170', 'Smoked oak'], ['#34302e', 'Ebony']]
};
const SWC = { chair: { '#d9cbb5': '#d9cbb5', '#8a4b2a': '#8a4b2a', '#24443a': '#24443a', '#5a1f2a': '#5a1f2a' }, shelf: { '#8d7361': '#5a3823', '#ffffff': '#a37c5c', '#6e7170': '#3f322a', '#34302e': '#1f1916' } };
const sel = { chair: 0, shelf: 0 };
let curObj = 'chair';
function applyFinish() {
  const [c, n] = FIN[curObj][sel[curObj]];
  swName.textContent = n;
  obLabel.textContent = curObj === 'chair' ? 'Lounge chair / walnut and ' + n.toLowerCase() : 'Shelving unit / ' + n.toLowerCase() + ' and brass';
  if (O) { const [fc] = FIN.chair[sel.chair], [wc] = FIN.shelf[sel.shelf]; O.fabric.color.set(fc); O.swood.color.set(wc); }
}
function buildSw() {
  $$('.sw').forEach((b, i) => { const [c, n] = FIN[curObj][i]; b.dataset.i = i; b.style.setProperty('--c', SWC[curObj][c]); b.setAttribute('aria-label', n); b.classList.toggle('act', i === sel[curObj]); });
  applyFinish();
}
$$('.tab').forEach(b => b.addEventListener('click', () => {
  $$('.tab').forEach(x => x.classList.toggle('act', x === b));
  curObj = b.dataset.p; if (O) O.cur = curObj;
  buildSw();
}));
$$('.sw').forEach(b => b.addEventListener('click', () => { sel[curObj] = +b.dataset.i; buildSw(); }));
buildSw();

/* ---------- visibility + loop ---------- */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.target === journey) jVisible = e.isIntersecting;
  if (e.target === obStage) { oVisible = e.isIntersecting; if (oVisible && !O) { try { O = initObject(); O.cur = curObj; applyFinish(); } catch (err) { console.warn(err); } } }
}), { rootMargin: '300px 0px' });
io.observe(journey); io.observe(obStage);

function loop(t) {
  if (jVisible) renderJourney(t);
  if (oVisible) renderObject();
  requestAnimationFrame(loop);
}
try { J = initJourney(); renderJourney(0); } catch (err) { console.warn(err); }
requestAnimationFrame(() => requestAnimationFrame(finishIntro));
requestAnimationFrame(loop);

/* ---------- UI ---------- */
const top = $('#top');
let lastSc = -1;
window.addEventListener('scroll', () => { const s = window.scrollY > 40; if (s !== lastSc) { top.classList.toggle('sc', s); lastSc = s; } }, { passive: true });
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
$$('#nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu')));

const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { threshold: .15 });
$$('.reveal').forEach(el => rio.observe(el));

$('#ctForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const txt = `Hello D'Tale Design, I would like to discuss a project.\n\nName: ${f.get('name')}\nPhone: ${f.get('phone') || ''}\nProject: ${f.get('type')}\nLocation: ${f.get('loc') || ''}\n\n${f.get('msg') || ''}`;
  window.open('https://wa.me/971503165676?text=' + encodeURIComponent(txt), '_blank', 'noopener');
});
$('#yr').textContent = new Date().getFullYear();

/* cursor: dot inside ring */
if (fine) {
  document.documentElement.classList.add('has-cur');
  const dot = $('#curDot'), ring = $('#curRing');
  let cx = -100, cy = -100, rx = -100, ry = -100;
  window.addEventListener('mousemove', e => { cx = e.clientX; cy = e.clientY; mouse.tx = cx / innerWidth * 2 - 1; mouse.ty = cy / innerHeight * 2 - 1; dot.style.transform = `translate3d(${cx}px,${cy}px,0)`; }, { passive: true });
  document.addEventListener('mouseover', e => ring.classList.toggle('big', !!e.target.closest('a,button,input,select,textarea,#oCanvas')));
  (function rl() { rx += (cx - rx) * .2; ry += (cy - ry) * .2; ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`; requestAnimationFrame(rl); })();
}
