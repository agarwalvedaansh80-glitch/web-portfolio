/* Hero: the real campaign posters hang in space at different depths. The camera flies in once the opening screen lifts,
   leans with the pointer, and pushes forward through the field as the hero scrolls away.
   Renders only when something changes, pauses off screen, and keeps the plain poster columns as the fallback. */
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const root = document.documentElement;
const hero = document.getElementById('hero');
const wall = document.getElementById('wall');
const canvas = document.getElementById('wallGl');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

function hasGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

if (hero && wall && canvas && !reduce && hasGL()) {
  wall.classList.add('gl');
  let settled = false;
  const fallback = () => {
    if (settled) return;
    settled = true;
    wall.classList.remove('gl', 'ready');
    dispatchEvent(new Event('resize'));
  };
  const to = setTimeout(fallback, 8000);
  import(THREE_URL).then((THREE) => {
    if (settled) return;
    try { start(THREE, () => { settled = true; clearTimeout(to); }); } catch (e) { fallback(); }
  }).catch(fallback);
}

function start(THREE, onReady) {
  /* posters in reading order across the three columns, so the nearest are the ones the page already loaded */
  const cols = Array.from(wall.querySelectorAll('.wcol')).map((c) => Array.from(c.querySelectorAll('img')));
  const imgs = [];
  for (let r = 0; r < 8; r++) cols.forEach((c) => { if (c[r]) imgs.push(c[r]); });
  /* phones show the field in a short wide band, so the posters are drawn a little larger there */
  const S = innerWidth < 700 ? 1.5 : 1.25;
  const items = imgs.map((im, i) => {
    const ar = (+im.getAttribute('width') || 1) / (+im.getAttribute('height') || 1);
    const ss = (im.getAttribute('srcset') || '').split(',').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean);
    return { i, ar, sm: ss[0] || im.getAttribute('src'), lg: ss[1] || ss[0] || im.getAttribute('src'), w: Math.sqrt(ar) * S, h: S / Math.sqrt(ar), ready: 0 };
  });
  const N = items.length;
  if (!N) throw new Error('no posters');

  const small = Math.min(innerWidth, innerHeight) < 700;
  const DPR = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(DPR);
  const scene = new THREE.Scene();
  const FOV = 36, TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);

  const vs = `
    varying vec2 vUv; varying float vDist;
    void main(){
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`;
  const fs = `
    precision highp float;
    uniform sampler2D uMap; uniform float uReady; uniform vec2 uSize;
    varying vec2 vUv; varying float vDist;
    float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main(){
      vec2 p = (vUv - 0.5) * uSize;
      if (box(p, uSize * 0.5, 0.03) > 0.0) discard;
      vec3 c = texture2D(uMap, vUv).rgb;
      float far = smoothstep(26.0, 7.0, vDist);
      c *= mix(0.22, 1.0, far);
      float a = uReady * smoothstep(0.7, 2.6, vDist);
      gl_FragColor = vec4(c * a, a);
    }`;

  const group = new THREE.Group();
  scene.add(group);
  const geo = new THREE.PlaneGeometry(1, 1);
  items.forEach((it) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMap: { value: null }, uReady: { value: 0 }, uSize: { value: new THREE.Vector2(it.w, it.h) } }
    });
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(it.w, it.h, 1);
    it.mesh = m;
    group.add(m);
  });

  /* place each poster along a spiral that narrows with depth: near ones at the edges, far ones toward the vanishing point */
  const Z0 = 5.2, DZ = 1.2;
  let W = 1, H = 1, aspect = 1;
  function place() {
    items.forEach((it, i) => {
      const d = Z0 + i * DZ;
      const t = N > 1 ? i / (N - 1) : 0;
      const jit = (((i * 0.6180339) % 1) - 0.5) * 0.16;
      const f = 0.8 - 0.5 * t + jit;
      const a = i * 2.39996 + 0.7;
      const hh = d * TAN, hw = hh * aspect;
      it.mesh.position.set(Math.cos(a) * hw * f, Math.sin(a) * hh * f * 0.92, -d);
    });
  }
  function layout() {
    W = Math.max(1, wall.clientWidth); H = Math.max(1, wall.clientHeight);
    aspect = W / H;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
    place();
    /* use the large file for any poster drawn bigger than 600 device pixels across at rest */
    items.forEach((it, i) => {
      const d = Z0 + i * DZ, px = it.w / (2 * d * TAN * aspect) * W * DPR;
      const want = px > 600 ? it.lg : it.sm;
      if (want !== it.src) { it.src = want; if (it.started) load(it); }
    });
    dirty = true;
  }

  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let loaded = 0;
  const queue = [];
  function load(it) {
    it.started = true;
    const src = it.src;
    loader.load(src, (t) => {
      if (src !== it.src) { t.dispose(); return; }
      t.anisotropy = aniso;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      queue.push([it, t]);
      kick();
    });
  }
  let shown = false;
  function showField() {
    if (shown) return;
    shown = true;
    wall.classList.add('ready');
    onReady();
  }
  setTimeout(() => { if (loaded > 0) showField(); }, 2500);

  /* state */
  let dirty = true, visible = true, running = false;
  let mx = 0, my = 0, cx = 0, cy = 0, push = 0, intro = 0, introStart = -1;
  const scrollP = () => {
    const r = hero.getBoundingClientRect();
    return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)));
  };
  function beginIntro() { if (introStart < 0) { introStart = performance.now(); kick(); } }
  if (root.classList.contains('go')) beginIntro(); else addEventListener('opdone', beginIntro, { once: true });
  setTimeout(beginIntro, 2600);

  if (fine) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; kick(); }, { passive: true });
  addEventListener('scroll', kick, { passive: true });

  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    let moving = false;
    /* intro: a single smooth fly in from further back */
    if (introStart >= 0 && intro < 1) {
      intro = Math.min(1, (now - introStart) / 2200);
      moving = true;
    }
    const ie = 1 - Math.pow(1 - intro, 3);
    const p = scrollP();
    const tp = p * p * (3 - 2 * p);
    if (Math.abs(tp - push) > 1e-4) { push += (tp - push) * 0.14; moving = true; } else push = tp;
    const dx = mx - cx, dy = my - cy;
    if (Math.abs(dx) + Math.abs(dy) > 1e-4) { cx += dx * 0.06; cy += dy * 0.06; moving = true; }

    /* hand textures to the GPU two per frame, so the uploads never pile into one long frame */
    for (let k = 0; k < 2 && queue.length; k++) {
      const [it, t] = queue.shift();
      renderer.initTexture(t);
      const u = it.mesh.material.uniforms, old = u.uMap.value;
      u.uMap.value = t;
      if (old) old.dispose();
      loaded++;
      if (loaded >= Math.min(6, N)) showField();
      moving = true;
    }
    for (let i = 0; i < N; i++) {
      const it = items[i], u = it.mesh.material.uniforms;
      const tr = u.uMap.value ? 1 : 0;
      if (Math.abs(tr - it.ready) > 0.003) { it.ready += (tr - it.ready) * 0.07; moving = true; } else it.ready = tr;
      u.uReady.value = it.ready;
    }

    const z = (1 - ie) * 9 - push * 13;
    camera.position.set(cx * 0.42, -cy * 0.3, z);
    camera.lookAt(cx * 0.1, -cy * 0.07, z - 20);
    camera.rotation.z = (1 - ie) * -0.06 + push * 0.05;

    if (moving || dirty) { renderer.render(scene, camera); dirty = false; }
    if (moving || dirty || queue.length) requestAnimationFrame(frame);
    else running = false;
  }
  function kick() { if (!running && visible && !document.hidden) { running = true; requestAnimationFrame(frame); } }

  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) { dirty = true; kick(); } }, { rootMargin: '5% 0px' }).observe(wall);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { dirty = true; kick(); } });
  new ResizeObserver(() => { layout(); kick(); }).observe(wall);

  layout();
  /* nearest posters first */
  items.forEach((it) => load(it));
  kick();
}
