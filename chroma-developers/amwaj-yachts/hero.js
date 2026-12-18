import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const hero = document.getElementById('hero');
const canvas = document.getElementById('sea');
const fail = () => { hero.classList.add('no-gl'); };
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 50));

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}

function start() {
  if (!webglOK()) { fail(); return; }
  try { init(); } catch (e) { console.warn('hero', e); fail(); }
}
// heavy WebGL setup waits until the opening page has finished, so the intro never stutters
if (document.documentElement.classList.contains('ready')) idle(start);
else window.addEventListener('op:done', () => setTimeout(() => idle(start), 120), { once: true });

function init() {
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const low = touch && (cores <= 4 || mem <= 3);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dev = window.devicePixelRatio || 1;
  // phones: 1.25 to 1.5 (never below 1.25 so edges stay clean); desktop: 1 to 1.75
  const dprMax = touch ? Math.min(dev, low ? 1.25 : 1.5) : Math.min(dev, 1.75);
  const dprMin = touch ? Math.min(dev, 1.25) : 1;
  let dpr = dprMax;
  let rtScale = 0.75;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 1200);

  const sunDir = new THREE.Vector3(-0.55, 0.075, -0.83).normalize();
  const C = (h) => new THREE.Color(h);

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      sunDir: { value: sunDir }, zenith: { value: C('#4d7489') }, mid: { value: C('#a9bcc4') },
      horizon: { value: C('#f1d2b0') }, sunCol: { value: C('#ffd9a8') }
    },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 sunDir,zenith,mid,horizon,sunCol; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = max(d.y,0.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0,0.16,h)); c = mix(c, zenith, smoothstep(0.14,0.7,h));
        float s = max(dot(d,sunDir),0.0);
        c += sunCol*(pow(s,14.0)*0.2 + pow(s,500.0)*0.45) + vec3(1.0,0.93,0.8)*smoothstep(0.99975,0.99988,s)*2.6;
        gl_FragColor = vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat);
  scene.add(sky);

  const sun = new THREE.DirectionalLight(C('#ffe6c8'), 2.2);
  sun.position.copy(sunDir).multiplyScalar(60);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(C('#d6e6f0'), 0.9);
  fill.position.set(20, 12, 30);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(C('#dfe9ef'), C('#24535c'), 0.6));

  const built = buildYacht(touch);
  const yacht = built.g;
  yacht.rotation.y = 0.3;
  scene.add(yacht);
  yacht.updateMatrixWorld(true);
  // known extents of the finished yacht (local space), so framing works before every part exists
  const corners = [];
  for (const x of [-12.3, 11.7]) for (const y of [0, 7.6]) for (const z of [-2.8, 2.8]) corners.push(new THREE.Vector3(x, y, z).applyMatrix4(yacht.matrixWorld));

  let water = null, wu = null;
  const waterShader = {
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      time: { value: 0 }, sunDir: { value: sunDir }, sunCol: { value: C('#ffe2b8') },
      deep: { value: C('#0e3b46') }, shallow: { value: C('#2e7378') }, horizon: { value: C('#e9d2b6') }
    },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
      void main(){ vUv = textureMatrix*vec4(position,1.0); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform vec3 sunDir,sunCol,deep,shallow,horizon;
      varying vec4 vUv; varying vec3 vW;
      vec2 wv(vec2 p, vec2 d, float f, float a, float s){ float ph = dot(p,d)*f + time*s; return d*cos(ph)*a*f; }
      void main(){
        vec2 p = vW.xz;
        vec2 dh = wv(p, normalize(vec2(1.0,0.35)), 0.32, 0.16, 0.7)
                + wv(p, normalize(vec2(-0.45,1.0)), 0.57, 0.09, 0.95)
                + wv(p, normalize(vec2(0.75,-0.6)), 1.25, 0.035, 1.4)
                + wv(p, normalize(vec2(-0.9,-0.25)), 2.7, 0.013, 1.9)
                + wv(p, normalize(vec2(0.2,0.95)), 4.3, 0.006, 2.3);
        float dist = length(cameraPosition - vW);
        vec3 n = normalize(vec3(-dh.x, 1.0, -dh.y));
        n = normalize(mix(n, vec3(0.0,1.0,0.0), smoothstep(60.0, 260.0, dist)*0.85));
        vec3 V = normalize(cameraPosition - vW);
        vec2 dl = wv(p, normalize(vec2(1.0,0.35)), 0.32, 0.16, 0.7) + wv(p, normalize(vec2(-0.45,1.0)), 0.57, 0.09, 0.95);
        vec4 uv = vUv; uv.xy += vec2(-dl.x, -dl.y) * 0.03 * uv.w;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        float fres = 0.02 + 0.98*pow(1.0 - max(dot(n,V),0.0), 5.0);
        fres = clamp(0.22 + fres*0.9, 0.0, 0.96);
        vec3 water = mix(deep, shallow, clamp(0.5 + n.x*2.0, 0.0, 1.0)*0.45);
        vec3 col = mix(water, refl, fres);
        vec3 H = normalize(sunDir + V);
        float sp = pow(max(dot(n,H),0.0), 520.0);
        col += sunCol * sp * 7.0 * (1.0 - smoothstep(160.0, 340.0, dist));
        col = mix(col, horizon, smoothstep(90.0, 380.0, dist));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  };

  /* framing: keep the yacht inside the free area beside (or above) the copy */
  let W = 1, H = 1;
  const target = new THREE.Vector3(0, 2.2, 0);
  const dir = new THREE.Vector3(25, 3.2, 38).normalize();
  let dist = 50;
  const tmp = new THREE.Vector3();
  function measure(d) {
    camera.position.copy(target).addScaledVector(dir, d);
    camera.lookAt(target); camera.clearViewOffset(); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const c of corners) { tmp.copy(c).project(camera); const px = (tmp.x + 1) / 2 * W, py = (1 - tmp.y) / 2 * H; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  function resize() {
    const hr = hero.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W / H < 0.9 ? 36 : 30;
    const cr = document.querySelector('.hero-copy').getBoundingClientRect();
    const fe = document.querySelector('.hero-facts');
    const fr = fe && getComputedStyle(fe).display !== 'none' ? fe.getBoundingClientRect() : null;
    const top = 76, copyR = cr.right - hr.left, copyT = cr.top - hr.top;
    const gut = Math.max(16, Math.min(72, W * 0.045));
    let rx0, rx1, ry0, ry1;
    if (W / H >= 0.9 && W - copyR >= W * 0.34) { rx0 = copyR + 36; rx1 = W - gut; ry0 = top; ry1 = (fr ? fr.top - hr.top : H) - 28; }
    else { rx0 = gut; rx1 = W - gut; ry0 = top; ry1 = copyT - 22; }
    const side = W / H >= 0.9 && W - copyR >= W * 0.34;
    const maxW = Math.min(Math.max(60, (rx1 - rx0) * 1.0), side ? Math.max(520, W * 0.4) : 1e9, side ? 860 : 1e9), maxH = Math.max(40, (ry1 - ry0) * 0.9);
    dist = 60;
    for (let i = 0; i < 3; i++) { const m = measure(dist); dist *= Math.max(m.w / maxW, m.h / maxH); }
    dist = THREE.MathUtils.clamp(dist, 24, 260);
    const m = measure(dist);
    const tx = (rx0 + rx1) / 2, ty = (ry0 + ry1) / 2 + Math.min(10, (ry1 - ry0) * 0.04);
    camera.setViewOffset(W, H, m.cx - tx, m.cy - ty, W, H);
    camera.updateProjectionMatrix();
    if (water && water.isReflector) water.getRenderTarget().setSize(Math.round(W * dpr * rtScale), Math.round(H * dpr * rtScale));
  }

  let px = 0, pxs = 0;
  if (!touch) window.addEventListener('pointermove', (e) => { px = (e.clientX / window.innerWidth) * 2 - 1; }, { passive: true });

  let visible = true, running = false, raf = 0, last = performance.now(), t = 0, lost = false, readyGL = false;
  let frames = 0, acc = 0, shown = false;
  const io = new IntersectionObserver((en) => { visible = en[0].isIntersecting; kick(); }, { threshold: 0 });
  io.observe(hero);
  document.addEventListener('visibilitychange', kick);
  function kick() {
    const should = readyGL && visible && !document.hidden && !lost;
    if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!should && running) { running = false; cancelAnimationFrame(raf); }
  }
  const axis = new THREE.Vector3(0, 1, 0);
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!reduce) t += dt;
    if (wu) wu.time.value = t;
    pxs += (px - pxs) * Math.min(1, dt * 2.5);
    const ang = Math.sin(t * 0.06) * 0.035 + pxs * 0.035; // horizontal only
    camera.position.copy(dir).applyAxisAngle(axis, ang).multiplyScalar(dist).add(target);
    camera.lookAt(target);
    renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.classList.add('on'); }
    frames++; acc += dt;
    if (frames === 90) {
      if (acc / frames > 0.034 && dpr > dprMin) {
        dpr = Math.max(dprMin, dpr - 0.25); rtScale = Math.max(0.3, rtScale - 0.1);
        renderer.setPixelRatio(dpr); resize();
      }
      frames = 0; acc = 0;
    }
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; kick(); fail(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; hero.classList.remove('no-gl'); kick(); });
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); }, { passive: true });
  resize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);

  // spread the expensive steps over idle frames: one yacht part, environment, water and compile per idle slot
  const queue = built.steps.map((fn) => () => { fn(); renderer.compile(scene, camera); });
  queue.push(() => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), skyMat));
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(390, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: C('#1d4b55'), side: THREE.BackSide })));
    scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    pmrem.dispose();
  });
  queue.push(() => {
    if (!touch) {
      water = new Reflector(new THREE.PlaneGeometry(900, 900), { shader: waterShader, textureWidth: 512, textureHeight: 512, clipBias: 0.002, multisample: 4 });
      wu = water.material.uniforms;
    } else {
      // phones: no second render pass; a mirrored copy of the yacht seen through semi transparent water
      const mirror = yacht.clone();
      mirror.scale.y = -1;
      scene.add(mirror);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { time: { value: 0 }, sunDir: { value: sunDir }, sunCol: { value: C('#ffe2b8') }, deep: { value: C('#0e3b46') }, shallow: { value: C('#2e7378') }, horizon: { value: C('#e9d2b6') }, skyc: { value: C('#c9c6bb') } },
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform float time; uniform vec3 sunDir,sunCol,deep,shallow,horizon,skyc; varying vec3 vW;
          vec2 wv(vec2 p, vec2 d, float f, float a, float s){ float ph = dot(p,d)*f + time*s; return d*cos(ph)*a*f; }
          void main(){
            vec2 p = vW.xz;
            vec2 dh = wv(p, normalize(vec2(1.0,0.35)), 0.32, 0.16, 0.7) + wv(p, normalize(vec2(-0.45,1.0)), 0.57, 0.09, 0.95) + wv(p, normalize(vec2(0.75,-0.6)), 1.25, 0.035, 1.4);
            float dist = length(cameraPosition - vW);
            vec3 n = normalize(vec3(-dh.x, 1.0, -dh.y));
            vec3 V = normalize(cameraPosition - vW);
            float fres = clamp(0.25 + 0.9*pow(1.0 - max(dot(n,V),0.0), 5.0), 0.0, 0.95);
            vec3 col = mix(mix(deep, shallow, clamp(0.5 + n.x*2.0, 0.0, 1.0)*0.45), skyc, fres*0.8);
            vec3 H = normalize(sunDir + V);
            col += sunCol * pow(max(dot(n,H),0.0), 520.0) * 7.0;
            col = mix(col, horizon, smoothstep(90.0, 380.0, dist));
            float a = clamp(0.5 + n.x*1.2 + smoothstep(25.0, 90.0, dist)*0.5, 0.35, 1.0);
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat);
      wu = mat.uniforms;
    }
    water.rotation.x = -Math.PI / 2;
    scene.add(water);
    resize();
  });
  queue.push(() => {
    const go = () => { readyGL = true; kick(); };
    if (renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync(scene, camera).then(go, go); else { renderer.compile(scene, camera); go(); }
  });
  const runNext = () => { const fn = queue.shift(); if (!fn) return; try { fn(); } catch (e) { console.warn('hero', e); fail(); return; } if (queue.length) idle(runNext); };
  idle(runNext);
}

/* ---------- yacht: lofted hull plus layered superstructure ---------- */
function buildYacht(mobile) {
  const g = new THREE.Group();
  const steps = [];
  const PM = (o) => { if (mobile) { delete o.clearcoat; delete o.clearcoatRoughness; return new THREE.MeshStandardMaterial(o); } return new THREE.MeshPhysicalMaterial(o); };
  const white = PM({ color: 0xf6f5f1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.35 });
  const ivory = PM({ color: 0xece8e0, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const navy = PM({ color: 0x163a6b, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x0a1f42, emissiveIntensity: 0.55, envMapIntensity: 0.35 });
  const glass = PM({ color: 0x0a1824, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x050d16, emissiveIntensity: 0.6, envMapIntensity: 0.55 });
  const sideGlass = new THREE.MeshStandardMaterial({ color: 0x0c1c2a, roughness: 0.3, metalness: 0, emissive: 0x07121c, emissiveIntensity: 0.8, envMapIntensity: 0.18, side: THREE.DoubleSide });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe4e6e8, roughness: 0.16, metalness: 1 });
  const tc = document.createElement('canvas'); tc.width = 256; tc.height = 64;
  const tx = tc.getContext('2d'); tx.fillStyle = '#a2734a'; tx.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 8; i++) { tx.fillStyle = i % 2 ? '#9a6c44' : '#a8784e'; tx.fillRect(0, i * 8, 256, 7); tx.fillStyle = '#3b2a1c'; tx.fillRect(0, i * 8 + 7, 256, 1); }
  const teakTex = new THREE.CanvasTexture(tc); teakTex.colorSpace = THREE.SRGBColorSpace; teakTex.anisotropy = 4;
  const teak = new THREE.MeshStandardMaterial({ map: teakTex, roughness: 0.7, envMapIntensity: 0.5 });

  function dense(pts) { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.4)); for (let k = 0; k < n; k++) out.push(new THREE.Vector2(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)); } return new THREE.Shape(out); }
  function extrude(shape, depth, bevel, taper, mat, segs, keep) {
    if (!keep) shape = dense(shape.getPoints(segs || 24));
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0 ? 3 : 1, curveSegments: 12, steps: 1 });
    geo.translate(0, 0, -depth / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * taper(p.getX(i), p.getY(i)));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }
  const one = () => 1;

  // ---- lofted hull ----
  const XS = -11.2, XB = 11.6, BEAM = 2.75;
  const ys = (x) => 1.7 + 0.85 * Math.pow((x - XS) / (XB - XS), 2.2);           // sheer height
  const yk = (x) => x < 8.0 ? -0.6 : -0.6 + (ys(XB) + 0.6) * Math.pow((x - 8.0) / (XB - 8.0), 2.0); // keel / stem
  const wt = (x) => { const tb = THREE.MathUtils.clamp((x - 0.0) / (XB - 0.0), 0, 1); return BEAM * Math.max(0, 1 - Math.pow(tb, 2.1)) * (x < -10.4 ? 0.97 + 0.03 * (x - XS) / 0.8 : 1); };
  const ex = (x) => THREE.MathUtils.lerp(0.32, 0.9, THREE.MathUtils.clamp((x + 2) / 13, 0, 1)); // vee exponent
  // point on hull: x, v (0 keel .. 1 sheer), side (+1/-1), grow (outward offset factor)
  const hp = (x, v, side, grow) => {
    const y = yk(x) + (ys(x) - yk(x)) * v;
    const z = side * wt(x) * Math.pow(v, ex(x)) * (grow || 1);
    return [x, y, z];
  };
  function loft(x0, x1, v0, v1, nx, nv, grow, sides) {
    const pos = [], idx = [];
    let base = 0;
    for (const side of sides) {
      for (let i = 0; i <= nx; i++) {
        const x = x0 + (x1 - x0) * i / nx;
        for (let j = 0; j <= nv; j++) {
          const v = v0 + (v1 - v0) * j / nv;
          pos.push(...hp(x, v, side, grow));
        }
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < nv; j++) {
        const a = base + i * (nv + 1) + j, b = a + nv + 1;
        if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
      base += (nx + 1) * (nv + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }
  steps.push(() => {
  g.add(new THREE.Mesh(loft(XS, XB, 0, 1, 90, 24, 1, [1, -1]), white));
  // deck surface
  {
    const pos = [], idx = []; const nx = 60, nz = 8;
    for (let i = 0; i <= nx; i++) { const x = XS + (XB - XS) * i / nx; for (let j = 0; j <= nz; j++) { const f = -1 + 2 * j / nz; pos.push(x, ys(x) + 0.06 * (1 - f * f), f * wt(x)); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, white));
  }
  // transom
  {
    const pts = [];
    for (let j = 24; j >= 0; j--) pts.push(new THREE.Vector2(hp(XS, j / 24, 1)[2], hp(XS, j / 24, 1)[1]));
    for (let j = 1; j <= 24; j++) pts.push(new THREE.Vector2(hp(XS, j / 24, -1)[2], hp(XS, j / 24, -1)[1]));
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts));
    const tm = white.clone(); tm.side = THREE.DoubleSide; const m = new THREE.Mesh(geo, tm); m.rotation.y = -Math.PI / 2; m.position.x = XS; g.add(m);
  }

  });
  steps.push(() => {
  // stripes and hull glazing hugging the hull
  g.add(new THREE.Mesh(loft(XS + 0.01, 10.6, 0.80, 0.87, 90, 2, 1.008, [1, -1]), navy));
  g.add(new THREE.Mesh(loft(XS + 0.01, 9.2, 0.205, 0.25, 90, 2, 1.008, [1, -1]), navy));
  g.add(new THREE.Mesh(loft(-1.2, 1.8, 0.64, 0.72, 14, 2, 1.01, [1, -1]), sideGlass));
  g.add(new THREE.Mesh(loft(2.2, 4.6, 0.65, 0.725, 14, 2, 1.01, [1, -1]), sideGlass));
  // portholes with chrome rims
  const portG = new THREE.CircleGeometry(0.17, 24), rimG = new THREE.TorusGeometry(0.18, 0.03, 8, 28);
  for (const side of [1, -1]) for (const x of [-7.4, -6.3, -5.2, 6.0, 6.9]) {
    const v = x > 0 ? 0.68 : 0.62; const q = hp(x, v, side, 1.012);
    const port = new THREE.Mesh(portG, glass); port.position.set(q[0], q[1], q[2]); port.rotation.y = side > 0 ? 0 : Math.PI; g.add(port);
    const rim = new THREE.Mesh(rimG, chrome); rim.position.copy(port.position); rim.rotation.y = port.rotation.y; g.add(rim);
  }
  // teak swim platform fixed to the transom, on a white step
  const pw = Math.abs(hp(XS, (0.45 - yk(XS)) / (ys(XS) - yk(XS)), 1)[2]) - 0.05;
  const plat = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, pw * 2), teak);
  plat.position.set(XS - 0.66, 0.56, 0); g.add(plat);
  const riser = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.26, pw * 2 - 0.1), white);
  riser.position.set(XS - 0.62, 0.36, 0); g.add(riser);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, pw * 2), chrome);
  lip.position.set(XS - 1.34, 0.6, 0); g.add(lip);
  // aft cockpit bulwark rail
  for (const side of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const x = XS + 0.15 + i / 10 * 2.8; pts.push(new THREE.Vector3(x, ys(x) + 0.85, side * (wt(x) - 0.12))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.035, 6, false), chrome));
    for (let i = 0; i < 4; i++) { const x = XS + 0.2 + i * 0.9; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), chrome); st.position.set(x, ys(x) + 0.42, side * (wt(x) - 0.12)); g.add(st); }
  }

  });
  steps.push(() => {
  // main deck saloon
  const ss = new THREE.Shape();
  ss.moveTo(-8.2, 1.5); ss.lineTo(-8.2, 3.45); ss.lineTo(1.4, 3.45);
  ss.quadraticCurveTo(3.4, 3.4, 5.4, 1.9); ss.lineTo(5.4, 1.5); ss.lineTo(-8.2, 1.5);
  const cabW = (x) => 1 - THREE.MathUtils.clamp((x - 0.5) / 5, 0, 1) * 0.3;
  g.add(extrude(ss, 4.1, 0.16, (x) => cabW(x), white, 32));
  // side glazing
  const sw = new THREE.Shape();
  sw.moveTo(-7.6, 2.45); sw.lineTo(-7.6, 3.08); sw.lineTo(0.9, 3.08); sw.lineTo(2.6, 2.45); sw.lineTo(-7.6, 2.45);
  {
    const sg = new THREE.Shape(); sg.moveTo(-7.6, 2.45); sg.lineTo(0.42, 2.45); sg.lineTo(0.42, 3.08); sg.lineTo(-7.6, 3.08); sg.lineTo(-7.6, 2.45);
    const sgeo = new THREE.ShapeGeometry(sg);
    for (const side of [1, -1]) {
      const m = new THREE.Mesh(sgeo, sideGlass); m.position.z = side * (2.05 + 0.16 + 0.012); if (side < 0) m.rotation.y = Math.PI; if (side < 0) m.scale.x = -1; g.add(m);
      for (const x of [-5.0, -2.4]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.63, 0.02), white); bar.position.set(x, 2.765, side * (2.05 + 0.16 + 0.02)); g.add(bar); }
    }
  }
  // wraparound tinted windscreen following the front slope, set just proud of the saloon
  const wsS = new THREE.Shape();
  const P0 = [1.45, 3.64], CP = [3.56, 3.6], P2 = [5.58, 2.0];
  const qb = (t) => [(1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * CP[0] + t * t * P2[0], (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * CP[1] + t * t * P2[1]];
  const a0 = qb(0.18);
  wsS.moveTo(a0[0], a0[1]);
  for (let i = 1; i <= 16; i++) { const q = qb(0.18 + 0.72 * i / 16); wsS.lineTo(q[0], q[1]); }
  const qe = qb(0.9);
  wsS.lineTo(qe[0] - 0.25, qe[1] - 0.12);
  for (let i = 16; i >= 0; i--) { const q = qb(0.18 + 0.72 * i / 16); wsS.lineTo(q[0] - 0.22, q[1] - 0.2); }
  g.add(extrude(wsS, 4.1 + 0.3, 0, (x) => cabW(x), glass, 8));
  g.children[g.children.length - 1].geometry.computeVertexNormals();

  });
  steps.push(() => {
  // flybridge deck, extended aft as a shade over the cockpit (layered decks)
  const fb = new THREE.Shape();
  fb.moveTo(-10.3, 3.42); fb.lineTo(-10.3, 3.7); fb.lineTo(1.2, 3.7); fb.quadraticCurveTo(2.4, 3.68, 2.95, 3.42); fb.lineTo(-10.3, 3.42);
  g.add(extrude(fb, 4.6, 0.08, one, white, 16));
  for (const z of [1.95, -1.95]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 10), chrome); p.position.set(-10.0, 2.55, z); g.add(p); }
  // flybridge side bulwark band in navy
  const fbb = new THREE.Shape();
  fbb.moveTo(-10.3, 3.52); fbb.lineTo(-10.3, 3.6); fbb.lineTo(1.6, 3.6); fbb.lineTo(2.5, 3.52); fbb.lineTo(-10.3, 3.52);
  g.add(extrude(fbb, 4.78, 0, one, navy, 4));

  // helm console with tinted screen
  const hc = new THREE.Shape();
  hc.moveTo(-1.6, 3.7); hc.lineTo(-1.6, 4.25); hc.lineTo(-0.2, 4.25); hc.lineTo(0.7, 3.7); hc.lineTo(-1.6, 3.7);
  g.add(extrude(hc, 2.4, 0.06, one, white, 4));
  const scr = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 2.3), glass);
  scr.material = sideGlass; scr.position.set(0.15, 4.28, 0); scr.rotation.z = -0.75; g.add(scr);

  // hardtop with posts
  const ht = new THREE.Shape();
  ht.moveTo(-7.2, 5.28); ht.lineTo(-7.2, 5.42); ht.lineTo(0.2, 5.42); ht.quadraticCurveTo(0.9, 5.4, 1.15, 5.28); ht.lineTo(-7.2, 5.28);
  g.add(extrude(ht, 4.1, 0.06, one, ivory, 12));
  const postG = new THREE.CylinderGeometry(0.055, 0.055, 1.58, 10);
  [[-6.8, 1.85], [-6.8, -1.85], [0.4, 1.85], [0.4, -1.85]].forEach(([x, z]) => { const p = new THREE.Mesh(postG, chrome); p.position.set(x, 4.5, z); g.add(p); });

  // radar arch over the hardtop
  const arch = new THREE.Shape();
  arch.moveTo(-1.95, 0); arch.lineTo(-1.45, 1.0); arch.lineTo(1.45, 1.0); arch.lineTo(1.95, 0); arch.lineTo(-1.95, 0);
  const hole = new THREE.Path();
  hole.moveTo(-1.6, 0); hole.lineTo(1.6, 0); hole.lineTo(1.22, 0.74); hole.lineTo(-1.22, 0.74); hole.lineTo(-1.6, 0);
  arch.holes.push(hole);
  const archM = extrude(arch, 0.55, 0.05, one, white, 4, true);
  archM.rotation.y = Math.PI / 2; archM.rotation.z = 0; archM.position.set(-3.9, 5.42, 0);
  const archLean = new THREE.Group(); archLean.add(archM); archLean.rotation.z = 0; g.add(archLean);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 28), white);
  dome.position.set(-3.9, 6.55, 0); g.add(dome);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 1.2, 6), chrome);
  ant.position.set(-3.9, 7.0, 1.1); g.add(ant);
  const ant2 = ant.clone(); ant2.position.z = -1.1; g.add(ant2);

  });
  steps.push(() => {
  // flybridge seating and foredeck sun pad
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 0.7), ivory);
  seat.position.set(-4.8, 3.9, 1.4); g.add(seat);
  const seat2 = seat.clone(); seat2.position.z = -1.4; g.add(seat2);
  const padX = 6.6;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 2.4), ivory);
  pad.position.set(padX, ys(padX) + 0.12, 0); pad.rotation.z = 0.05; g.add(pad);
  const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), chrome);
  anchor.position.set(10.9, ys(10.9) + 0.06, 0); g.add(anchor);

  // stainless rails: foredeck and flybridge
  for (const side of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 18; i++) { const x = -0.5 + i / 18 * 11.2; pts.push(new THREE.Vector3(x, ys(x) + 0.62, side * Math.max(wt(x) - 0.16, 0.04))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.035, 6, false), chrome));
    for (let i = 0; i < 7; i++) { const x = -0.3 + i * 1.65; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 6), chrome); st.position.set(x, ys(x) + 0.31, side * Math.max(wt(x) - 0.16, 0.04)); g.add(st); }
    const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 10.6, 6), chrome);
    fr.rotation.z = Math.PI / 2; fr.position.set(-4.7, 4.42, side * 2.24); g.add(fr);
    for (let i = 0; i < 6; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 6), chrome); st.position.set(-9.9 + i * 2.05, 4.07, side * 2.24); g.add(st); }
  }
  });
  return { g, steps };
}
