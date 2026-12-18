import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const hero = document.getElementById('hero');
const canvas = document.getElementById('sea');
const fail = () => { hero.classList.add('no-gl'); };

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}

if (!webglOK()) fail(); else { try { init(); } catch (e) { console.warn('hero', e); fail(); } }

function init() {
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const low = touch && (cores <= 4 || mem <= 3);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dprCap = touch ? 1.5 : 1.75;
  if (low) dprCap = 1;
  let rtScale = low ? 0.35 : 0.5;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 900);

  const sunDir = new THREE.Vector3(-0.55, 0.075, -0.83).normalize();
  const C = (h) => new THREE.Color(h);

  /* sky */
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
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat);
  scene.add(sky);

  /* environment for reflections on the yacht */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat));
  const lowerHemi = new THREE.Mesh(new THREE.SphereGeometry(390, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: C('#1d4b55'), side: THREE.BackSide }));
  envScene.add(lowerHemi);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.9;

  /* lights */
  const sun = new THREE.DirectionalLight(C('#ffe0bd'), 2.4);
  sun.position.copy(sunDir).multiplyScalar(60);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(C('#cfe1ea'), 0.7);
  fill.position.set(20, 12, 30);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(C('#d8e4ea'), C('#24535c'), 0.55));

  /* yacht */
  const yacht = buildYacht();
  yacht.rotation.y = -0.32;
  scene.add(yacht);

  /* water */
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
        n = normalize(mix(n, vec3(0.0,1.0,0.0), smoothstep(50.0, 200.0, dist)*0.85));
        vec3 V = normalize(cameraPosition - vW);
        vec4 uv = vUv; uv.xy += n.xz * 0.045 * uv.w;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        float fres = 0.02 + 0.98*pow(1.0 - max(dot(n,V),0.0), 5.0);
        fres = clamp(0.22 + fres*0.9, 0.0, 0.96);
        vec3 water = mix(deep, shallow, clamp(0.5 + n.x*2.0, 0.0, 1.0)*0.45);
        vec3 col = mix(water, refl, fres);
        vec3 H = normalize(sunDir + V);
        float sp = pow(max(dot(n,H),0.0), 520.0);
        col += sunCol * sp * 7.0 * (1.0 - smoothstep(120.0, 260.0, dist));
        col = mix(col, horizon, smoothstep(70.0, 270.0, dist));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  };
  const water = new Reflector(new THREE.PlaneGeometry(600, 600), {
    shader: waterShader, textureWidth: 512, textureHeight: 512, clipBias: 0.002
  });
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  const wu = water.material.uniforms;

  /* sizing and framing */
  let W = 1, H = 1;
  const camBase = new THREE.Vector3();
  const target = new THREE.Vector3();
  function resize() {
    const r = hero.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const portrait = W / H < 0.9;
    const wide = W / H > 1.5;
    if (portrait) {
      camera.fov = 40;
      const f = THREE.MathUtils.clamp(0.46 / camera.aspect, 0.62, 1.1);
      camBase.set(42 * f, 4.2 * Math.max(f, 0.8), 62 * f);
      target.set(0.5, 2.0, 0);
      camera.setViewOffset(W, H, 0, H * 0.25, W, H);
    } else {
      camera.fov = wide ? 28 : 32;
      camBase.set(25, 5.4, 38);
      target.set(0.0, 2.2, 0);
      camera.setViewOffset(W, H, -W * (wide ? 0.22 : 0.17), H * 0.02, W, H);
    }
    camera.updateProjectionMatrix();
    const pr = renderer.getPixelRatio();
    water.getRenderTarget().setSize(Math.round(W * pr * rtScale), Math.round(H * pr * rtScale));
    dirty = true;
  }

  /* pointer: horizontal parallax only, never vertical */
  let px = 0, pxs = 0;
  if (!touch) window.addEventListener('pointermove', (e) => { px = (e.clientX / window.innerWidth) * 2 - 1; }, { passive: true });

  /* loop control */
  let visible = true, running = false, raf = 0, dirty = true, last = performance.now(), t = 0;
  let slow = 0, frames = 0, acc = 0;
  const io = new IntersectionObserver((en) => { visible = en[0].isIntersecting; kick(); }, { threshold: 0 });
  io.observe(hero);
  document.addEventListener('visibilitychange', kick);
  function kick() {
    const should = visible && !document.hidden && !lost;
    if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!should && running) { running = false; cancelAnimationFrame(raf); }
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!reduce) t += dt;
    wu.time.value = t;
    pxs += (px - pxs) * Math.min(1, dt * 2.5);
    const ang = Math.sin(t * 0.06) * 0.05 + pxs * 0.05;
    const c = Math.cos(ang), s = Math.sin(ang);
    camera.position.set(camBase.x * c - camBase.z * s, camBase.y, camBase.x * s + camBase.z * c);
    camera.lookAt(target);
    renderer.render(scene, camera);
    if (dirty) { dirty = false; canvas.classList.add('on'); }
    // adaptive quality
    frames++; acc += dt;
    if (frames === 90) {
      const avg = acc / frames;
      if (avg > 0.034 && slow < 2) {
        slow++;
        dprCap = Math.max(1, dprCap - 0.5); rtScale = Math.max(0.25, rtScale - 0.12);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
        resize();
      }
      frames = 0; acc = 0;
    }
  }

  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; kick(); fail(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; hero.classList.remove('no-gl'); dirty = true; kick(); });

  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); }, { passive: true });
  resize();
  kick();
}

/* ---------- yacht geometry: built from tapered extrusions ---------- */
function buildYacht() {
  const g = new THREE.Group();

  const white = new THREE.MeshPhysicalMaterial({ color: 0xf3f1ec, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 });
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xebe6dc, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const navy = new THREE.MeshPhysicalMaterial({ color: 0x14283a, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x081620, roughness: 0.08, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e4e6, roughness: 0.18, metalness: 1 });
  const teak = new THREE.MeshStandardMaterial({ color: 0xa8835a, roughness: 0.7 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x1c3548, roughness: 0.8 });

  // subdivide straight segments so tapered extrusions stay smooth
  function dense(pts) { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.5)); for (let k = 0; k < n; k++) out.push(new THREE.Vector2(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)); } return new THREE.Shape(out); }
  function extrude(shape, depth, bevel, taper, mat, segs) {
    shape = dense(shape.getPoints(segs || 24));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0 ? 3 : 1, curveSegments: 4, steps: 1
    });
    geo.translate(0, 0, -depth / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * taper(p.getX(i), p.getY(i)));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }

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
  // stripes hugging the hull
  g.add(new THREE.Mesh(loft(XS + 0.02, 10.6, 0.80, 0.87, 80, 2, 1.01, [1, -1]), navy));
  g.add(new THREE.Mesh(loft(XS + 0.02, 9.2, 0.205, 0.255, 80, 2, 1.01, [1, -1]), navy));
  g.add(new THREE.Mesh(loft(-1.4, 1.6, 0.66, 0.73, 12, 2, 1.012, [1, -1]), glass));
  g.add(new THREE.Mesh(loft(2.0, 4.6, 0.67, 0.735, 12, 2, 1.012, [1, -1]), glass));
  const sheer = (t) => { const x = XS + (XB - XS) * t; return new THREE.Vector2(x, ys(x)); };
  const hullW = (x) => wt(x) / BEAM;

  // teak swim platform
  const plat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, BEAM * 2 - 0.1), teak);
  plat.position.set(XS - 0.6, 0.5, 0);
  g.add(plat);

  // main superstructure
  const ss = new THREE.Shape();
  ss.moveTo(-8.2, 1.5); ss.lineTo(-8.2, 3.45); ss.lineTo(1.4, 3.45);
  ss.quadraticCurveTo(3.4, 3.4, 5.4, 1.9); ss.lineTo(5.4, 1.5); ss.lineTo(-8.2, 1.5);
  const cabW = (x) => 1 - THREE.MathUtils.clamp((x - 0.5) / 5, 0, 1) * 0.3;
  g.add(extrude(ss, 4.1, 0.16, (x) => cabW(x), white, 24));

  // window band and windscreen
  const ws = new THREE.Shape();
  ws.moveTo(-7.7, 2.42); ws.lineTo(-7.7, 3.08); ws.lineTo(1.7, 3.08);
  ws.quadraticCurveTo(2.9, 3.05, 4.55, 2.42); ws.lineTo(-7.7, 2.42);
  g.add(extrude(ws, 4.1 + 0.36, 0, (x) => cabW(x) * 1.005, glass, 16));

  // flybridge deck
  const fb = new THREE.Shape();
  fb.moveTo(-8.6, 3.42); fb.lineTo(-8.6, 3.72); fb.lineTo(1.2, 3.72); fb.quadraticCurveTo(2.4, 3.7, 2.9, 3.42); fb.lineTo(-8.6, 3.42);
  g.add(extrude(fb, 4.5, 0.08, () => 1, white, 12));

  // helm console and low screen
  const hc = new THREE.Shape();
  hc.moveTo(-1.6, 3.7); hc.lineTo(-1.6, 4.25); hc.lineTo(-0.2, 4.25); hc.lineTo(0.7, 3.7); hc.lineTo(-1.6, 3.7);
  g.add(extrude(hc, 2.4, 0.06, () => 1, white, 4));
  const scr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 2.2), glass);
  scr.position.set(0.25, 4.1, 0); scr.rotation.z = -0.9;
  g.add(scr);

  // hardtop with posts
  const ht = new THREE.Shape();
  ht.moveTo(-7.0, 5.28); ht.lineTo(-7.0, 5.42); ht.lineTo(0.2, 5.42); ht.quadraticCurveTo(0.9, 5.4, 1.1, 5.28); ht.lineTo(-7.0, 5.28);
  g.add(extrude(ht, 4.0, 0.06, () => 1, ivory, 8));
  const postG = new THREE.CylinderGeometry(0.055, 0.055, 1.58, 10);
  [[-6.6, 1.85], [-6.6, -1.85], [0.4, 1.85], [0.4, -1.85]].forEach(([x, z]) => {
    const p = new THREE.Mesh(postG, chrome); p.position.set(x, 4.5, z); g.add(p);
  });
  // radar mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 10), chrome);
  mast.position.set(-3.6, 5.9, 0); g.add(mast);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 24), white);
  dome.position.set(-3.6, 6.38, 0); g.add(dome);

  // flybridge seating hint
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 0.7), ivory);
  seat.position.set(-4.6, 3.92, 1.4); g.add(seat);
  const seat2 = seat.clone(); seat2.position.z = -1.4; g.add(seat2);

  // foredeck sun pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.6), ivory);
  pad.position.set(6.6, sheer(0.78).y + 0.08, 0); pad.rotation.z = 0.035; g.add(pad);

  // stainless rails along the foredeck
  for (const side of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const tt = 0.56 + i / 16 * 0.42;
      const q = sheer(tt);
      const hw = wt(q.x) - 0.16;
      pts.push(new THREE.Vector3(q.x, q.y + 0.62, side * Math.max(hw, 0.05)));
    }
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.035, 6, false), chrome);
    g.add(rail);
    for (let i = 0; i < 6; i++) {
      const tt = 0.58 + i / 6 * 0.38; const q = sheer(tt);
      const hw = wt(q.x) - 0.16;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), chrome);
      st.position.set(q.x, q.y + 0.31, side * Math.max(hw, 0.05)); g.add(st);
    }
    // flybridge rail
    const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 8.6, 6), chrome);
    fr.rotation.z = Math.PI / 2; fr.position.set(-3.9, 4.32, side * 2.2); g.add(fr);
  }
  g.position.set(0, 0, 0);
  return g;
}
