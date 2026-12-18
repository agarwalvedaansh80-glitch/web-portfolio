import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const wrap = document.getElementById('heroGl');
const canvas = document.getElementById('gl');
const hero = document.getElementById('hero');
const fallback = () => { wrap.classList.add('fallback'); wrap.classList.remove('ready'); };

const isTouch = matchMedia('(pointer: coarse)').matches;
const small = Math.min(screen.width, screen.height) < 600;
const weak = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3;
const low = weak && (isTouch || small);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
if (!renderer) fallback(); else init();

function init() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1 : (isTouch || small ? 1.5 : 2)));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const camBase = new THREE.Vector3(0, 0.55, 10.5);
  camera.position.copy(camBase);

  /* studio environment (art directed studio plate, equirect) */
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envReady = false;
  new THREE.TextureLoader().load('img/env-studio.webp', (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    scene.environment = pmrem.fromEquirectangular(t).texture;
    t.dispose(); pmrem.dispose(); envReady = true; kick();
  }, undefined, () => { envReady = true; kick(); });

  const key = new THREE.SpotLight(0xffe2a8, 60, 30, 0.5, 0.6, 1.6);
  key.position.set(3.5, 7, 5); scene.add(key); scene.add(key.target);
  const rim = new THREE.DirectionalLight(0x9fb8ff, 1.4); rim.position.set(-6, 2, -5); scene.add(rim);
  scene.add(new THREE.AmbientLight(0x404858, 0.6));

  /* liquid gold 7: a continuous tube along the numeral, gently rippling surface */
  const path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(new THREE.Vector3(-1.05, 1.32, 0), new THREE.Vector3(0.62, 1.32, 0)));
  path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.62, 1.32, 0), new THREE.Vector3(1.12, 1.32, 0), new THREE.Vector3(0.86, 0.86, 0)));
  path.add(new THREE.CubicBezierCurve3(new THREE.Vector3(0.86, 0.86, 0), new THREE.Vector3(0.25, -0.1, 0.06), new THREE.Vector3(-0.12, -0.7, 0), new THREE.Vector3(-0.22, -1.42, 0)));
  const tubeGeo = new THREE.TubeGeometry(path, low ? 90 : 260, 0.27, low ? 16 : 48, false);
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc23d, metalness: 1, roughness: 0.12, clearcoat: low ? 0 : 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6 });
  const uni = { uT: { value: 0 } };
  if (!low && !reduce) {
    gold.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uni.uT;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n float w = sin(position.x*5.0 + uT*0.9) * sin(position.y*4.0 - uT*0.7) * 0.022 + sin(position.y*9.0 + uT*1.3) * 0.008;\n transformed += normal * w;');
    };
  }
  const seven = new THREE.Group();
  seven.add(new THREE.Mesh(tubeGeo, gold));
  const capGeo = new THREE.SphereGeometry(0.27, low ? 16 : 40, low ? 12 : 28);
  const c1 = new THREE.Mesh(capGeo, gold); c1.position.set(-1.05, 1.32, 0); seven.add(c1);
  const c2 = new THREE.Mesh(capGeo, gold); c2.position.set(-0.22, -1.42, 0); seven.add(c2);
  seven.position.y = 0.25;

  /* slate plinth */
  const stone = new THREE.MeshPhysicalMaterial({ color: 0x1b222c, roughness: 0.42, metalness: 0.15, clearcoat: low ? 0 : 0.4, clearcoatRoughness: 0.4 });
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(2.9, 0.42, 1.3, low ? 2 : 5, 0.06), stone);
  plinth.position.y = -1.62;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.018, 1.32), new THREE.MeshStandardMaterial({ color: 0xfdb912, metalness: 1, roughness: 0.25 }));
  trim.position.y = -1.42;

  /* contact shadow */
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const g = sc.getContext('2d'); const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.65)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.83;

  const group = new THREE.Group();
  const turn = new THREE.Group();
  turn.add(seven);
  group.add(turn, plinth, trim, shadow);
  scene.add(group);
  key.target = seven;

  /* layout */
  let W = 0, H = 0;
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const dist = camBase.z;
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    const visW = visH * camera.aspect;
    const wpp = visH / H;
    if (camera.aspect > 1.15) {
      const k = Math.min((visH * 0.56) / 3.8, (visW * 0.3) / 3.0);
      group.scale.setScalar(k);
      group.position.set(visW * 0.25, visH * 0.05, 0);
    } else {
      const inner = document.querySelector('.hero-top');
      const top = 70, bottom = Math.max(top + 90, inner.getBoundingClientRect().top - hero.getBoundingClientRect().top - 4);
      const k = Math.min(((bottom - top) * 0.86) / 4.1, ((W - 24) * 0.9) / 3.0) * wpp;
      group.scale.setScalar(k);
      group.position.set(0, camBase.y - ((top + bottom) / 2 - H / 2) * wpp, 0);
    }
  }
  layout();
  let rT = 0;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { layout(); kick(); }, 120); });

  let tx = 0, ty = 0, cx = 0, cy = 0, scrollP = 0, sp = 0;
  if (!isTouch) addEventListener('pointermove', (ev) => { tx = (ev.clientX / innerWidth) * 2 - 1; ty = (ev.clientY / innerHeight) * 2 - 1; kick(); }, { passive: true });
  addEventListener('scroll', () => { scrollP = Math.min(1, scrollY / Math.max(1, H)); kick(); }, { passive: true });

  let inView = true, running = false, last = performance.now(), t = 0, first = true, lost = false;
  new IntersectionObserver((en) => { inView = en[0].isIntersecting; kick(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', kick);
  function kick() { if (!running && inView && !document.hidden && !lost && envReady) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function frame(now) {
    if (!inView || document.hidden || lost) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduce) t += dt;
    uni.uT.value = t;
    cx += (tx - cx) * Math.min(1, dt * 3); cy += (ty - cy) * Math.min(1, dt * 3);
    sp += (scrollP - sp) * Math.min(1, dt * 5);
    turn.rotation.y = -0.32 + cx * 0.38 + sp * 0.8;
    camera.position.set(camBase.x + cx * 0.35, camBase.y - cy * 0.25, camBase.z);
    camera.lookAt(camera.position.x, camera.position.y - 0.05, 0);
    renderer.render(scene, camera);
    if (first) { first = false; wrap.classList.add('ready'); }
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); lost = true; fallback(); }, false);
  canvas.addEventListener('webglcontextrestored', () => { lost = false; wrap.classList.remove('fallback'); first = true; kick(); }, false);
  window.__uc7snap = () => { renderer.render(scene, camera); return canvas.toDataURL('image/png'); };
  const go = () => kick();
  if (document.documentElement.classList.contains('op-done')) go(); else { addEventListener('opdone', go, { once: true }); setTimeout(go, 2600); }
}
