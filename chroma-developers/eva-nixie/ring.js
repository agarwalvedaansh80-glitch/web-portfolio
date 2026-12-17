import * as THREE from 'three';

// A slowly turning ring of the creator's own EVA photographs. It follows scroll and can be dragged.
export function start(PHOTOS, preloaded) {
  const root = document.documentElement;
  const canvas = document.getElementById('heroGL');
  const hero = document.getElementById('top');
  const touch = matchMedia('(pointer: coarse)').matches;
  const fallback = () => { root.classList.add('no-hero3d'); };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { fallback(); return; }
  // without a GPU every frame costs the CPU: keep the still arrangement instead
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name) && !/[?&]gl=force/.test(location.search)) { renderer.dispose(); fallback(); return; }
  } catch (e) {}

  // every photo is at least 594 px tall; a panel is never drawn taller than that in device pixels (see maxPanel)
  const dpr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const group = new THREE.Group();
  scene.add(group);

  const corner = (() => {
    const c = document.createElement('canvas'); c.width = 260; c.height = 300;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 260, 300); g.fillStyle = '#fff';
    const r = 12; g.beginPath(); g.moveTo(r, 0); g.arcTo(260, 0, 260, 300, r); g.arcTo(260, 300, 0, 300, r); g.arcTo(0, 300, 0, 0, r); g.arcTo(0, 0, 260, 0, r); g.fill();
    return new THREE.CanvasTexture(c);
  })();

  const N = PHOTOS.length, PW = 1.3, PH = 1.5, GAP = 0.16, R = N * (PW + GAP) / (Math.PI * 2);
  const geo = new THREE.PlaneGeometry(PW, PH, 16, 1);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), a = x / R; pos.setX(k, Math.sin(a) * R); pos.setZ(k, Math.cos(a) * R - R); }
  geo.computeVertexNormals();
  const bitmaps = typeof createImageBitmap === 'function';
  const loader = bitmaps ? new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' }) : new THREE.TextureLoader();
  const panels = PHOTOS.map((name, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: corner, alphaTest: 0.5, side: THREE.FrontSide });
    // the inside of the ring shows the same photograph, dimmed into the dark
    const backMat = new THREE.MeshBasicMaterial({ color: 0x2c2520, alphaMap: corner, alphaTest: 0.5, side: THREE.BackSide });
    const th = (i / N) * Math.PI * 2;
    const front = new THREE.Mesh(geo, mat), back = new THREE.Mesh(geo, backMat);
    for (const m of [front, back]) { m.rotation.y = th; m.position.set(Math.sin(th) * R, 0, Math.cos(th) * R); group.add(m); }
    const apply = res => {
      const t = bitmaps ? new THREE.Texture(res) : res;
      if (bitmaps) { t.flipY = false; t.needsUpdate = true; }
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const ia = (t.image.width || 4) / (t.image.height || 3), pa = PW / PH;
      if (ia > pa) { t.repeat.set(pa / ia, 1); t.offset.set((1 - pa / ia) / 2, 0); } else { t.repeat.set(1, ia / pa); t.offset.set(0, (1 - ia / pa) / 2); }
      mat.map = t; mat.needsUpdate = true; backMat.map = t; backMat.needsUpdate = true;
      if (renderer.initTexture) renderer.initTexture(t);
    };
    const ready = preloaded && preloaded[i];
    if (ready) apply(ready); else loader.load(`img/${name}.webp`, apply);
    return { mat, th };
  });

  // fit the ring between the name and the copy below it, on every screen
  let W = 1, H = 1, baseY = 0, baseZ = 12;
  const word = document.querySelector('.hero-word'), foot = document.querySelector('.hero-foot');
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W / H < 1 ? 44 : 34;
    camera.updateProjectionMatrix();
    const hr = hero.getBoundingClientRect(), wr = word.getBoundingClientRect(), fr = foot.getBoundingClientRect();
    const portrait = W < H;
    const top = (wr.bottom - hr.top) - (portrait ? -6 : wr.height * 0.28);
    const bottom = (fr.top - hr.top) - 12;
    const gap = Math.max(60, bottom - top);
    const pts = [];
    for (let k = 0; k < 24; k++) { const t = (k / 24) * Math.PI * 2; for (const yy of [-PH / 2, PH / 2]) pts.push(new THREE.Vector3(Math.sin(t) * R, yy, Math.cos(t) * R)); }
    const v = new THREE.Vector3();
    const bounds = () => {
      group.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9;
      for (const q of pts) { v.copy(q).applyMatrix4(group.matrixWorld).project(camera); const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H; y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); }
      return { y0, y1, w: x1 - x0 };
    };
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    group.rotation.set(0.12, 0, -0.03);
    // on a 2x screen a 594 px photo is sharp up to 297 css px tall
    const maxPanel = 594 / Math.min(2, devicePixelRatio || 1);
    const maxW = portrait ? W * 1.7 : W * 0.66;
    let z = 12, y = 0;
    for (let it = 0; it < 6; it++) {
      camera.position.set(0, 0, z); group.position.y = y;
      const bb = bounds();
      const scale = Math.max((bb.y1 - bb.y0) / gap, bb.w / maxW);
      z = Math.min(48, Math.max(6, z * scale));
      camera.position.set(0, 0, z);
      const bb2 = bounds();
      y += (((bb2.y0 + bb2.y1) / 2) - (top + bottom) / 2) * (2 * z * tanH / H);
    }
    // nearest panel height on screen
    const ph = PH / (2 * (z - R) * tanH) * H;
    if (ph > maxPanel) {
      z = z * ph / maxPanel;
      // smaller ring: centre it again in the space
      for (let it = 0; it < 3; it++) {
        camera.position.set(0, 0, z); group.position.y = y;
        const bb = bounds();
        y += (((bb.y0 + bb.y1) / 2) - (top + bottom) / 2) * (2 * z * tanH / H);
      }
    }
    baseZ = z; baseY = y;
  }

  const rot = { a: -0.5, t: -0.5, v: 0.05 };
  let dragging = false, dragX = 0, lastY = scrollY, heroP = 0;
  canvas.addEventListener('pointerdown', e => { dragging = true; dragX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - dragX; dragX = e.clientX; rot.t -= dx * 0.0042; rot.v = -dx * 0.0016; });
  const up = () => { dragging = false; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  let running = false, raf = 0, last = 0, lastDraw = 0, inView = true, lost = false;
  const tick = now => {
    raf = requestAnimationFrame(tick);
    if (touch && now - lastDraw < 32) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; lastDraw = now;
    const y = scrollY, vel = y - lastY; lastY = y;
    const r = hero.getBoundingClientRect();
    heroP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
    if (!dragging) { rot.t += dt * 0.1 + vel * 0.0015 + rot.v; rot.v *= 0.95; }
    rot.a += (rot.t - rot.a) * 0.06;
    group.rotation.set(0.12 + heroP * 0.3, -rot.a, -0.03);
    group.position.y = baseY + heroP * 1.4;
    camera.position.set(0, 0, baseZ + heroP * 2.2);
    for (const p of panels) { const f = Math.cos(p.th - rot.a); p.mat.color.setScalar(0.5 + 0.5 * Math.max(0, f)); }
    renderer.render(scene, camera);
    if (!canvas.classList.contains('on')) { canvas.classList.add('on'); root.classList.add('hero3d-on'); }
  };
  function setRunning(on) {
    on = on && inView && !document.hidden && !lost;
    if (on === running) return; running = on;
    if (on) { last = 0; lastY = scrollY; raf = requestAnimationFrame(tick); } else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  new IntersectionObserver(es => { inView = es[0].isIntersecting; setRunning(true); }).observe(hero);
  document.addEventListener('visibilitychange', () => setRunning(true));
  addEventListener('resize', resize, { passive: true });
  if (document.fonts) document.fonts.ready.then(resize);
  addEventListener('load', resize);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; setRunning(false); canvas.classList.remove('on'); root.classList.remove('hero3d-on'); fallback(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; root.classList.remove('no-hero3d'); panels.forEach(p => { if (p.mat.map) p.mat.map.needsUpdate = true; }); setRunning(true); });
  resize();
  setRunning(true);
}
