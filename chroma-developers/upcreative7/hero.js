import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const wrap = document.getElementById('heroGl');
const canvas = document.getElementById('gl');
const hero = document.getElementById('hero');

function fallback() { wrap.classList.add('fallback'); wrap.classList.remove('ready'); }

const isTouch = matchMedia('(pointer: coarse)').matches;
const small = Math.min(screen.width, screen.height) < 600;
const weak = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3;
const low = weak && (isTouch || small);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: true, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }

if (!renderer) {
  fallback();
} else {
  init();
}

function init() {
  const maxDpr = isTouch || small ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1 : maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xfff1cc, 2.2); key.position.set(4, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb4ff, 1.2); rim.position.set(-6, -2, -4); scene.add(rim);

  /* The 7 from the Up Creative 7 mark */
  const s = new THREE.Shape();
  s.moveTo(-1.0, 1.4); s.lineTo(1.0, 1.4); s.lineTo(1.0, 1.02); s.lineTo(0.06, -1.4);
  s.lineTo(-0.5, -1.4); s.lineTo(0.42, 1.0); s.lineTo(-1.0, 1.0); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.6, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: low ? 1 : 4, curveSegments: 4
  });
  geo.center();
  const mat = low
    ? new THREE.MeshStandardMaterial({ color: 0xfdb912, metalness: 0.55, roughness: 0.28 })
    : new THREE.MeshPhysicalMaterial({ color: 0xfdb912, metalness: 0.55, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
  const seven = new THREE.Mesh(geo, mat);

  const group = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.add(seven);
  group.add(tilt);
  scene.add(group);

  /* orbit of print plates: one instanced draw call, constant rotation */
  const ring = new THREE.Group();
  const count = low ? 46 : 120;
  const plateGeo = new THREE.BoxGeometry(1, 1, 1);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, metalness: 0.2, roughness: 0.35 });
  const plates = new THREE.InstancedMesh(plateGeo, plateMat, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const yellow = new THREE.Color(0xfdb912), paper = new THREE.Color(0xf4f1ea), slate = new THREE.Color(0x3a4556);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.05;
    const r = 2.35 + rnd() * 0.5;
    p.set(Math.cos(a) * r, (rnd() - 0.5) * 0.35, Math.sin(a) * r);
    e.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI); q.setFromEuler(e);
    const k = 0.05 + rnd() * 0.09;
    sc.set(k * 1.4, k, k * 0.25);
    m4.compose(p, q, sc); plates.setMatrixAt(i, m4);
    const c = rnd(); plates.setColorAt(i, c < 0.45 ? yellow : c < 0.8 ? paper : slate);
  }
  plates.instanceMatrix.needsUpdate = true;
  ring.add(plates);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.006, 6, low ? 96 : 200), new THREE.MeshBasicMaterial({ color: 0xfdb912, transparent: true, opacity: 0.55 }));
  halo.rotation.x = Math.PI / 2;
  ring.add(halo);
  ring.rotation.set(0.42, 0, -0.22);
  group.add(ring);

  /* layout */
  let W = 0, H = 0;
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const visW = visH * camera.aspect;
    if (camera.aspect > 1.15) {
      const sH = (visH * 0.62) / 3.0;
      const sW = (visW * 0.36) / 6.0;
      const k = Math.min(sH, sW);
      group.scale.setScalar(k);
      group.position.set(visW * 0.25, visH * 0.06, 0);
    } else {
      const inner = document.querySelector('.hero-inner');
      const top = 64, bottom = Math.max(top + 80, inner.getBoundingClientRect().top - hero.getBoundingClientRect().top - 6);
      const wpp = visH / H;
      const regH = bottom - top, regW = W - 24;
      const k = Math.min((regH * 0.9) / 3.3, (regW * 0.92) / 6.0) * wpp;
      group.scale.setScalar(k);
      group.position.set(0, -((top + bottom) / 2 - H / 2) * wpp, 0);
    }
  }
  layout();
  let rT = 0;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { layout(); kick(); }, 120); });

  /* input */
  let tx = 0, ty = 0, cx = 0, cy = 0, scrollP = 0, sp = 0;
  if (!isTouch) addEventListener('pointermove', (ev) => {
    tx = (ev.clientX / innerWidth) * 2 - 1; ty = (ev.clientY / innerHeight) * 2 - 1; kick();
  }, { passive: true });
  addEventListener('scroll', () => { scrollP = Math.min(1, scrollY / Math.max(1, H)); kick(); }, { passive: true });

  /* visibility: pause offscreen and when hidden */
  let inView = true, running = false, last = performance.now(), spin = 0;
  new IntersectionObserver((en) => { inView = en[0].isIntersecting; kick(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', kick);

  function kick() {
    if (!running && inView && !document.hidden && !lost) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }
  let first = true, lost = false;
  function frame(now) {
    if (!inView || document.hidden || lost) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    cx += (tx - cx) * Math.min(1, dt * 4); cy += (ty - cy) * Math.min(1, dt * 4);
    sp += (scrollP - sp) * Math.min(1, dt * 6);
    if (!reduce) spin += dt * 0.16;
    tilt.rotation.y = -0.38 + cx * 0.42 + sp * 0.9;
    tilt.rotation.x = 0.08 + cy * 0.18;
    ring.rotation.y = spin;
    renderer.render(scene, camera);
    if (first) { first = false; wrap.classList.add('ready'); }
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); lost = true; fallback(); }, false);
  canvas.addEventListener('webglcontextrestored', () => { lost = false; wrap.classList.remove('fallback'); first = true; kick(); }, false);

  window.__uc7snap = () => { renderer.render(scene, camera); return canvas.toDataURL('image/png'); };

  const go = () => kick();
  if (document.documentElement.classList.contains('op-done')) go(); else { addEventListener('opdone', go, { once: true }); setTimeout(go, 2700); }
}
