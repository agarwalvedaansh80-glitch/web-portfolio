/* Campaigns in the round: a three.js cylinder of real campaign posters that turns with scroll and drag.
   A faint colour split and bend show only while it is being moved and settle to zero within 0.3 s of the last input,
   so posters are sharp at rest. Opens the case study on tap, pauses off screen. */
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const root = document.documentElement;
const sec = document.getElementById('reel');
const strip = document.getElementById('reelStrip');
const stage = document.getElementById('reelStage');
const canvas = document.getElementById('reelGl');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

function goStatic() {
  if (!sec) return;
  sec.classList.add('static');
  strip.querySelectorAll('img').forEach((im) => { if (im.dataset.ss) { im.setAttribute('srcset', im.dataset.ss); im.removeAttribute('data-ss'); } });
  sec.classList.remove('gl', 'ready');
  const t = sec.querySelector('.rh-t');
  if (t) t.textContent = 'Swipe to browse, tap a poster to open its case';
}

function hasGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

function openCase(id) { if (window.__uc7case) window.__uc7case(id); }

if (sec) {
  /* the plain strip always opens cases, with or without WebGL */
  strip.querySelectorAll('.rs').forEach((b) => b.addEventListener('click', () => openCase(b.dataset.case)));
  if (reduce || !hasGL()) goStatic();
  else {
    sec.classList.add('gl');
    /* the buttons only serve keyboards while WebGL runs, so keep their images small */
    strip.querySelectorAll('img').forEach((im) => { im.dataset.ss = im.getAttribute('srcset') || ''; im.removeAttribute('srcset'); });
    const near = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      near.disconnect();
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; goStatic(); } }, 12000);
      import(THREE_URL).then((THREE) => {
        if (done) return;
        done = true; clearTimeout(to);
        try { start(THREE); } catch (e) { goStatic(); }
      }).catch(() => { if (!done) { done = true; clearTimeout(to); goStatic(); } });
    }, { rootMargin: '160% 0px' });
    near.observe(sec);
  }
}

function start(THREE) {
  const items = Array.from(strip.querySelectorAll('.rs')).map((b, i) => ({
    btn: b, i, id: b.dataset.case, ar: parseFloat(b.dataset.ar) || 1, sm: b.dataset.sm, lg: b.dataset.lg
  }));
  const N = items.length;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const DPR = Math.min(window.devicePixelRatio || 1, Math.min(innerWidth, innerHeight) < 700 ? 1.5 : 2);
  renderer.setPixelRatio(DPR);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const ring = new THREE.Group();
  scene.add(ring);

  /* equal area cards: portrait posters stand taller, landscape spreads wider, nothing is cropped */
  const GAP = 0.13;
  items.forEach((it) => { it.w = Math.sqrt(it.ar); it.h = 1 / Math.sqrt(it.ar); });
  const C = items.reduce((s, it) => s + it.w + GAP, 0);
  const R = C / (Math.PI * 2);
  let acc = 0;
  items.forEach((it) => { it.span = it.w / R; it.a = (acc + it.w / 2) / R; acc += it.w + GAP; });

  const vs = `
    uniform float uBend;
    varying vec2 vUv; varying float vFace;
    void main(){
      vUv = uv;
      vec3 n = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vFace = -dot(n, normalize(mv.xyz));
      mv.y += uBend * mv.x * mv.x;
      gl_Position = projectionMatrix * mv;
    }`;
  const fs = `
    precision highp float;
    uniform sampler2D uMap; uniform float uReady, uHover, uShift, uDim; uniform vec2 uSize;
    varying vec2 vUv; varying float vFace;
    float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main(){
      vec2 p = (vUv - 0.5) * uSize;
      if (box(p, uSize * 0.5, 0.022) > 0.0) discard;
      vec2 uv = (vUv - 0.5) / (1.0 + 0.045 * uHover) + 0.5;
      vec2 o = vec2(uShift, 0.0);
      vec3 c = vec3(texture2D(uMap, uv + o).r, texture2D(uMap, uv).g, texture2D(uMap, uv - o).b);
      c = mix(vec3(0.122, 0.122, 0.11), c, uReady);
      if (gl_FrontFacing) {
        float lit = 0.38 + 0.62 * smoothstep(0.05, 0.85, vFace);
        c *= mix(lit, 1.0, uHover * 0.6) * uDim;
      } else {
        float g = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(0.047, 0.047, 0.043), vec3(g), 0.16);
      }
      gl_FragColor = vec4(c, 1.0);
    }`;

  const meshes = items.map((it) => {
    const geo = new THREE.CylinderGeometry(R, R, it.h, Math.max(10, Math.ceil(it.span * 40)), 1, true, it.a - it.span / 2, it.span);
    const mat = new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide,
      uniforms: { uMap: { value: null }, uReady: { value: 0 }, uHover: { value: 0 }, uShift: { value: 0 }, uBend: { value: 0 }, uDim: { value: 1 }, uSize: { value: new THREE.Vector2(it.w, it.h) } }
    });
    const m = new THREE.Mesh(geo, mat);
    m.userData.it = it; it.mesh = m; it.ready = 0; it.hov = 0;
    ring.add(m);
    return m;
  });

  /* layout: fit the cards into the free band between the heading and the caption */
  const pin = sec.querySelector('.reel-pin');
  const topEl = sec.querySelector('.reel-top'), footEl = sec.querySelector('.reel-foot');
  let W = 1, H = 1, kPx = 300, dist = 6;
  function layout() {
    W = stage.clientWidth || innerWidth; H = stage.clientHeight || innerHeight;
    const pr = pin.getBoundingClientRect();
    const top = topEl.getBoundingClientRect().bottom - pr.top + 10;
    const bot = footEl.getBoundingClientRect().top - pr.top - 10;
    const band = Math.max(180, bot - top);
    const maxW = Math.max(...items.map((i) => i.w)), maxH = Math.max(...items.map((i) => i.h));
    kPx = Math.min(band * 0.84 / maxH, W * (W < 700 ? 0.86 : 0.34) / maxW);
    const visH = H / kPx;
    dist = visH / (2 * Math.tan(THREE.MathUtils.degToRad(15)));
    camera.aspect = W / H;
    const off = (top + bot) / 2 - H / 2;
    camera.setViewOffset(W, H, 0, -off, W, H);
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
    /* texture size: the 1280 file only where the card is shown large */
    /* the 640 file only where it is shown at 600 device pixels or less (hover adds 5%), otherwise the 1280 file */
    items.forEach((it) => { it.src = (it.w * kPx * DPR * 1.05 > 600 && it.lg) ? it.lg : it.sm; });
    dirty = true;
  }

  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function loadTex(it) {
    if (it.loading === it.src) return;
    it.loading = it.src;
    loader.load(it.src, (t) => {
      t.anisotropy = maxAniso;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      const old = it.mesh.material.uniforms.uMap.value;
      it.mesh.material.uniforms.uMap.value = t;
      if (old) old.dispose();
      dirty = true;
    });
  }

  /* state */
  let visible = false, running = false, dirty = true, lastEase = 0, swapT = 0;
  let rot = 0, dragOff = 0, dragVel = 0, prevRot = 0, vel = 0, scrollP = 0, lastInput = performance.now();
  const SPAN = Math.PI * 2 * (1 - 1 / N);
  let dragging = false, downX = 0, downY = 0, lastX = 0, downT = 0, moved = 0, pointerId = null;
  const mouse = new THREE.Vector2(9, 9); let hoverIt = null, mouseDirty = false;
  const ray = new THREE.Raycaster();
  const wn = new THREE.Vector3();
  /* only the printed side of a poster counts as a hit */
  function pick() {
    const hits = ray.intersectObjects(meshes, false);
    for (const h of hits) { wn.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (wn.dot(ray.ray.direction) < 0) return h; }
    return null;
  }
  let front = -1;

  const rnK = document.getElementById('rnK'), rnT = document.getElementById('rnT'), rnD = document.getElementById('rnD');
  const bar = document.getElementById('reelBar');
  const track = sec.querySelector('.rb-track');
  const caseOrder = Array.from(document.querySelectorAll('.case')).map((c) => c.dataset.case);
  const pad = (n) => (n < 10 ? '0' : '') + n;

  function wrap(a) { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; }
  function setFront(i) {
    if (i === front) return;
    front = i;
    const it = items[i], t = document.getElementById('t-' + it.id);
    const ci = caseOrder.indexOf(it.id);
    rnK.textContent = 'Case ' + pad(ci + 1) + ' of ' + pad(caseOrder.length);
    if (t) {
      /* the new name replaces the old one at once; the soft rise only plays when the ring is not spinning fast */
      rnT.textContent = t.dataset.name; rnD.textContent = t.dataset.disc;
      const n = performance.now();
      if (n - swapT > 220) { rnT.parentNode.classList.remove('swap'); void rnT.offsetWidth; rnT.parentNode.classList.add('swap'); }
      swapT = n;
    }
  }

  function readScroll() {
    const r = sec.getBoundingClientRect();
    const range = Math.max(1, r.height - innerHeight);
    return Math.max(0, Math.min(1, -r.top / range));
  }

  function frame(now) {
    if (!visible) { running = false; return; }
    const p = readScroll();
    if (Math.abs(p - scrollP) > 1e-5) { scrollP = p; lastInput = now; }
    if (!dragging) {
      dragOff += dragVel; dragVel *= 0.93;
      if (Math.abs(dragVel) < 1e-5) dragVel = 0;
      /* rest: settle the nearest poster square to the viewer */
      if (now - lastInput > 420 && dragVel === 0) {
        const target0 = -scrollP * SPAN + dragOff;
        let best = 0, bd = 9;
        for (let i = 0; i < N; i++) { const d = wrap(items[i].a + target0); if (Math.abs(d) < Math.abs(bd)) { bd = d; best = i; } }
        if (Math.abs(bd) > 1e-4) dragOff -= bd * 0.08;
      }
    }
    const target = -scrollP * SPAN + dragOff;
    rot += (target - rot) * 0.085;
    vel += ((rot - prevRot) - vel) * 0.25;
    prevRot = rot;
    const moving = Math.abs(target - rot) > 1e-5 || Math.abs(vel) > 1e-6;

    ring.rotation.y = rot;
    /* motion effects fade out over 0.3 s after the last scroll or drag, whatever the ring is still doing */
    const calm = dragging ? 1 : Math.max(0, 1 - (now - lastInput) / 300);
    const ease = calm * calm * (3 - 2 * calm);
    const shift = Math.max(-0.0035, Math.min(0.0035, vel * 0.1)) * ease;
    const bend = Math.max(-0.018, Math.min(0.018, vel * 0.4)) * ease;
    if (ease > 0 || lastEase > 0) dirty = true;
    lastEase = ease;

    /* hover by raycast, fine pointers only */
    if (fine && mouseDirty && !dragging) {
      mouseDirty = false;
      ray.setFromCamera(mouse, camera);
      const hit = pick();
      const nh = hit ? hit.object.userData.it : null;
      if (nh !== hoverIt) { hoverIt = nh; if (window.__uc7cursor) window.__uc7cursor(nh ? 'View' : null); stage.classList.toggle('hot', !!nh); }
    }

    let anim = false;
    let bi = 0, bd = 9;
    for (let i = 0; i < N; i++) {
      const it = items[i], u = it.mesh.material.uniforms;
      const d = wrap(it.a + rot);
      if (Math.abs(d) < Math.abs(bd)) { bd = d; bi = i; }
      /* load textures for the cards that can be seen, the rest a moment later */
      if (it.loading !== it.src && (Math.abs(d) < 1.9 || now > t0 + 1500)) loadTex(it);
      const hasTex = !!u.uMap.value;
      const tr = hasTex ? 1 : 0;
      if (Math.abs(tr - it.ready) > 0.002) { it.ready += (tr - it.ready) * 0.08; anim = true; } else it.ready = tr;
      const th = (hoverIt === it || focusIt === it) ? 1 : 0;
      if (Math.abs(th - it.hov) > 0.002) { it.hov += (th - it.hov) * 0.12; anim = true; } else it.hov = th;
      u.uReady.value = it.ready; u.uHover.value = it.hov;
      u.uShift.value = shift; u.uBend.value = bend;
      u.uDim.value = hoverIt && hoverIt !== it ? 0.7 : 1;
    }
    setFront(bi);
    const f = ((-rot / (Math.PI * 2)) % 1 + 1) % 1;
    bar.style.transform = 'scaleX(' + Math.max(0.02, f).toFixed(4) + ')';
    if (track) track.style.transform = 'translate3d(' + (-scrollP * 38 - 6).toFixed(3) + '%,0,0)';

    if (moving || anim || dirty) {
      camera.position.set(0, 0.62, R + dist);
      camera.lookAt(0, 0.04, R);
      renderer.render(scene, camera);
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  const t0 = performance.now();
  function run() { if (!running && visible && !document.hidden) { running = true; requestAnimationFrame(frame); } }

  /* pause when off screen or in a background tab */
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) { dirty = true; run(); } }, { rootMargin: '10% 0px' }).observe(sec);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { dirty = true; run(); } });
  new ResizeObserver(() => layout()).observe(stage);
  layout();

  /* drag: horizontal turns the ring, vertical scrolls the page (touch-action: pan-y) */
  function toNDC(e) { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pointerId = e.pointerId; downX = lastX = e.clientX; downY = e.clientY; downT = performance.now(); moved = 0; dragVel = 0;
    dragging = true; lastInput = downT;
  });
  addEventListener('pointermove', (e) => {
    if (fine && e.pointerType === 'mouse') { toNDC(e); mouseDirty = true; dirty = true; }
    if (!dragging || e.pointerId !== pointerId) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    moved = Math.max(moved, Math.abs(e.clientX - downX), Math.abs(e.clientY - downY));
    const d = dx / (kPx * R) * 1.15;
    dragOff += d; dragVel = d * 0.9; lastInput = performance.now();
    if (moved > 6) stage.classList.add('drag');
  }, { passive: true });
  function up(e) {
    if (!dragging || (e && e.pointerId !== pointerId)) return;
    dragging = false; stage.classList.remove('drag'); lastInput = performance.now();
    if (e && e.type === 'pointerup' && moved < 7 && performance.now() - downT < 600) {
      toNDC(e); ray.setFromCamera(mouse, camera);
      const hit = pick();
      if (hit) { dragVel = 0; openCase(hit.object.userData.it.id); }
    }
  }
  addEventListener('pointerup', up);
  addEventListener('pointercancel', (e) => { if (e.pointerId === pointerId) { dragging = false; stage.classList.remove('drag'); } });
  canvas.addEventListener('pointerleave', () => { if (hoverIt) { hoverIt = null; if (window.__uc7cursor) window.__uc7cursor(null); stage.classList.remove('hot'); dirty = true; } mouse.set(9, 9); });

  /* keyboard: focusing a poster button turns it to the front */
  let focusIt = null;
  items.forEach((it) => {
    it.btn.addEventListener('focus', () => {
      focusIt = it;
      const d = wrap(it.a + (-scrollP * SPAN + dragOff));
      dragOff -= d; lastInput = performance.now(); dirty = true;
    });
    it.btn.addEventListener('blur', () => { if (focusIt === it) focusIt = null; dirty = true; });
  });
  document.getElementById('reelOpen').addEventListener('click', () => { if (front >= 0) openCase(items[front].id); });

  sec.classList.add('ready');
  run();
}
