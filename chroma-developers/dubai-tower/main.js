import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const COARSE = matchMedia('(pointer:coarse)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHONE = COARSE && Math.min(innerWidth, innerHeight) < 600;
const DPR_CAP = PHONE ? 1.5 : 1.75;
if (FINE) document.documentElement.classList.add('fine');
if (REDUCED) document.documentElement.classList.add('still');
$('#yr').textContent = new Date().getFullYear();

/* ---------- cursor: dot inside ring ---------- */
if (FINE) {
  const cur = $('#cursor'), dot = $('.c-dot'), ring = $('.c-ring');
  const m = { x: innerWidth / 2, y: innerHeight / 2 }, r = { ...m };
  cur.style.opacity = '0';
  let raf = 0;
  const step = () => {
    r.x += (m.x - r.x) * .3; r.y += (m.y - r.y) * .3;
    dot.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
    ring.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
    raf = Math.abs(m.x - r.x) + Math.abs(m.y - r.y) > .2 ? requestAnimationFrame(step) : 0;
  };
  addEventListener('pointermove', e => { m.x = e.clientX; m.y = e.clientY; cur.style.opacity = '1'; if (!raf) raf = requestAnimationFrame(step); }, { passive: true });
  document.addEventListener('pointerover', e => {
    const t = e.target.closest && e.target.closest('a,button,[data-cursor]');
    cur.classList.toggle('hover', !!t);
  });
  document.addEventListener('pointerleave', () => cur.style.opacity = '0');
  document.addEventListener('pointerenter', () => cur.style.opacity = '1');
}

/* ---------- menu + anchors ---------- */
const burger = $('#burger'), menu = $('#menu');
function closeMenu() { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-hidden', 'true'); }
burger.addEventListener('click', () => {
  const open = !document.body.classList.contains('menu-open');
  document.body.classList.toggle('menu-open', open);
  burger.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-hidden', String(!open));
});
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); e.preventDefault(); closeMenu();
  const behavior = REDUCED ? 'auto' : 'smooth';
  if (id === '#top' || id === '#') { scrollTo({ top: 0, behavior }); return; }
  const t = $(id); if (t) t.scrollIntoView({ behavior });
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

/* ---------- reveal ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.reveal').forEach(el => io.observe(el));

/* =================================================================
   THE RISE: procedural tower on the Gulf at golden hour (WebGL)
   ================================================================= */
const journey = $('#journey'), stage = $('#stage'), canvas = $('#gl');
const caps = $$('.cap').map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out, on: false }));
const lvlEl = $('#lvl'), railEl = $('#rail'), hintEl = $('.scroll-hint'), tagsEl = $('#tags'), nav = $('#nav');
const tagEls = Object.fromEntries($$('.tag').map(t => [t.dataset.k, t]));

const FLOORS = 62, BASE = 1.7, SLAB = 0.16, SKY_L = 54;
const SUN = new THREE.Vector3(-0.74, 0.075, -0.67).normalize();
const twist = i => (i / FLOORS) * 0.9;
const taper = i => 1 - 0.22 * Math.pow(i / FLOORS, 1.5);
const PHI = twist(SKY_L);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const SKY_GLSL = /* glsl */`
uniform vec3 uSun;
vec3 skyCol(vec3 d){
  float h = d.y;
  vec3 hor = vec3(0.98,0.58,0.37);
  vec3 mid = vec3(0.60,0.40,0.48);
  vec3 top = vec3(0.06,0.09,0.20);
  vec3 c = mix(hor, mid, smoothstep(0.0,0.17,h));
  c = mix(c, top, smoothstep(0.12,0.62,h));
  float s = max(dot(d,uSun),0.0);
  c += vec3(0.34,0.13,0.03)*pow(s,5.0)*(1.0-smoothstep(0.0,0.45,h));
  c += vec3(1.0,0.66,0.40)*pow(s,90.0)*0.45;
  c = min(c, vec3(1.0,0.86,0.70));
  c = mix(c, vec3(1.0,0.88,0.66), smoothstep(0.99972,0.99985,s));
  c = mix(c, vec3(0.42,0.30,0.32), smoothstep(0.0,-0.06,h));
  return c;
}
float hash12(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
vec3 fogSky(vec3 col, vec3 wp, float k){
  vec3 v = wp - cameraPosition;
  float f = 1.0 - exp(-length(v)*k);
  vec3 hv = normalize(vec3(v.x, 0.015, v.z));
  return mix(col, skyCol(hv), f);
}
`;

let renderer, scene, camera, uniforms, mats = {}, glassMesh, finsMesh, cityPts, skyGroup, residence, envRT, pmrem, fillLight;
let alive = false, visible = true, lost = false, running = false, raf = 0;
let W = 0, H = 0, dpr = 1, qLevel = 0;
const dprLevels = [DPR_CAP, DPR_CAP * 0.82, 1.0, 0.8];
const cutPlane = new THREE.Plane(new THREE.Vector3(-Math.sin(PHI), 0, -Math.cos(PHI)), 1e4);

function roundedRect(hw, hd, r) {
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd); s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r); s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return s;
}
function prism(shape, depth, segs) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segs });
  g.rotateX(-Math.PI / 2);
  return g;
}

function build() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x141b33, 1);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 0.1, 4000);
  uniforms = { uSun: { value: SUN }, uTime: { value: 0 }, uLights: { value: 0.35 }, uPR: { value: 1 } };

  const segs = PHONE ? 2 : 4;

  /* sky dome */
  const skyMat = new THREE.ShaderMaterial({
    uniforms, depthWrite: false, side: THREE.BackSide,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY_GLSL + `varying vec3 vW;
      void main(){
        vec3 d = normalize(vW - cameraPosition);
        vec3 c = skyCol(d);
        float st = step(0.9965, hash12(floor(d.xz/(d.y+0.4)*260.0))) * smoothstep(0.3,0.7,d.y);
        c += vec3(0.8,0.85,1.0)*st*0.5;
        float band = smoothstep(0.02,0.06,d.y)*(1.0-smoothstep(0.06,0.14,d.y));
        float cl = 0.5+0.5*sin(atan(d.z,d.x)*9.0 + sin(atan(d.z,d.x)*23.0)*0.6);
        c = mix(c, c*vec3(1.08,0.86,0.80), band*cl*0.6);
        gl_FragColor = vec4(c,1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat);
  sky.renderOrder = -1; sky.frustumCulled = false;
  skyGroup = sky; scene.add(sky);

  /* environment for brass and stone (rendered once from a small sky) */
  pmrem = new THREE.PMREMGenerator(renderer);
  makeEnv(skyMat);

  /* lights: no shadow maps */
  scene.add(new THREE.HemisphereLight(0x7d7aa6, 0x4a3628, 1.15));
  const sun = new THREE.DirectionalLight(0xffb27a, 1.7); sun.position.copy(SUN).multiplyScalar(100); scene.add(sun);
  fillLight = new THREE.DirectionalLight(0xffd9b4, 0.55); scene.add(fillLight); scene.add(fillLight.target);

  /* water */
  const waterMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY_GLSL + `uniform float uTime; varying vec3 vW;
      vec2 wv(vec2 p, vec2 dir, float k, float a, float s){ float ph = dot(p,dir)*k + uTime*s; return dir*(a*k*cos(ph)); }
      void main(){
        vec2 p = vW.xz;
        float dist = length(vW - cameraPosition);
        float fade = 1.0/(1.0 + dist*0.02);
        vec2 g = wv(p, vec2(0.80,0.60), 0.21, 0.30, 0.9)
               + wv(p, vec2(-0.45,0.89), 0.37, 0.16, 1.3)
               + wv(p, vec2(0.97,-0.24), 0.83, 0.06, 1.9)
               + wv(p, vec2(-0.71,-0.70), 1.71, 0.022, 2.7)
               + wv(p, vec2(0.30,0.95), 3.10, 0.010, 3.6);
        vec3 N = normalize(vec3(-g.x*fade, 1.0, -g.y*fade));
        vec3 V = normalize(vW - cameraPosition);
        vec3 R = reflect(V, N); R.y = abs(R.y);
        vec3 refl = skyCol(R);
        /* mirrored tower column with lit floors */
        vec2 rx = R.xz; float t = -dot(p, rx)/max(dot(rx,rx),1e-4);
        if (t > 0.0) {
          float d = length(p + rx*t); float y = R.y*t*length(rx)/max(length(rx),1e-4);
          float hy = R.y*t;
          float w = 4.6 - hy*0.016;
          if (d < w && hy > 1.0 && hy < 66.0) {
            float fl = floor(hy - 1.7);
            float lit = step(0.55, hash12(vec2(fl, floor(atan(R.z,R.x)*6.0))));
            vec3 tw = mix(vec3(0.10,0.10,0.15), vec3(1.0,0.70,0.42), lit*0.75);
            refl = mix(refl, tw, 0.85*smoothstep(w, w-0.8, d));
          }
        }
        float fr = 0.03 + 0.97*pow(1.0 - max(dot(-V,N),0.0), 5.0);
        vec3 deep = vec3(0.025,0.07,0.11);
        vec3 col = mix(deep, refl*vec3(0.9,0.82,0.76), clamp(fr,0.0,1.0));
        float sd = max(dot(R, uSun), 0.0);
        col += vec3(1.0,0.74,0.46)*(pow(sd, 260.0)*2.4 + pow(sd, 30.0)*0.1);
        gl_FragColor = vec4(fogSky(col, vW, 0.0014), 1.0);
      }`
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), waterMat);
  water.rotation.x = -Math.PI / 2; water.frustumCulled = false; scene.add(water);

  /* land with a soft coastline */
  const landShape = new THREE.Shape();
  landShape.moveTo(2600, -2600);
  for (let z = -2600; z <= 2600; z += 40) landShape.lineTo(11 + 7 * Math.sin(-z * 0.018), z);
  landShape.lineTo(2600, 2600);
  const landGeo = new THREE.ShapeGeometry(landShape); landGeo.rotateX(-Math.PI / 2);
  const landMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vW; varying vec3 vL; void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY_GLSL + `varying vec3 vW; varying vec3 vL;
      void main(){
        float grid = max(step(0.96, fract(vL.x/30.0)), step(0.96, fract(vL.z/30.0)));
        float dist = length(vW - cameraPosition);
        vec3 c = vec3(0.17,0.14,0.16) + vec3(0.10,0.06,0.03)*grid*(1.0 - smoothstep(80.0,260.0,dist));
        gl_FragColor = vec4(fogSky(c, vW, 0.0024), 1.0);
      }`
  });
  const ground = new THREE.Group(); ground.rotation.y = 0.6435; scene.add(ground);
  const land = new THREE.Mesh(landGeo, landMat); land.position.y = 0.35; land.frustumCulled = false; ground.add(land);

  /* city blocks with procedural windows */
  const nCity = COARSE ? 160 : 320;
  const cityMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vW; varying vec3 vN;
      void main(){ vec4 lp = vec4(position,1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix*lp; n = mat3(instanceMatrix)*n;
        #endif
        vec4 w = modelMatrix*lp; vW = w.xyz; vN = normalize(mat3(modelMatrix)*n); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY_GLSL + `uniform float uLights; varying vec3 vW; varying vec3 vN;
      void main(){
        float dist = length(vW - cameraPosition);
        vec3 c = vec3(0.07,0.08,0.13);
        if (vN.y < 0.5) {
          float u = abs(vN.x) > 0.5 ? vW.z : vW.x;
          vec2 cell = floor(vec2(u*1.4, vW.y*1.5));
          float lit = step(0.86 - uLights*0.16, hash12(cell + floor(vW.xz*0.05)));
          float m = step(0.4, fract(u*1.4))*step(0.45, fract(vW.y*1.5));
          float far = smoothstep(120.0, 420.0, dist);
          float glow = mix(m*lit, 0.06 + uLights*0.04, far);
          c = mix(c, vec3(1.0,0.74,0.46), glow*0.85);
          c += vec3(0.20,0.10,0.06)*max(dot(vN, uSun),0.0);
        }
        gl_FragColor = vec4(fogSky(c, vW, 0.0021), 1.0);
      }`
  });
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const city = new THREE.InstancedMesh(box, cityMat, nCity);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < nCity; i++) {
    let x, z;
    do { z = (rnd() * 2 - 1) * 900; x = 40 + rnd() * rnd() * 700 + 7 * Math.sin(z * 0.018); } while (Math.hypot(x, z) < 130 || (x < 70 && Math.abs(z) < 260));
    const nearDT = Math.exp(-Math.hypot(x - 230, z + 160) / 140);
    const h = 6 + rnd() * 22 + nearDT * (45 + rnd() * 70);
    const w = 6 + rnd() * 10;
    q.setFromAxisAngle(v3.set(0, 1, 0), (rnd() - .5) * .5);
    m4.compose(v3.set(x, 0.3, z), q, sc.set(w, h, w * (0.7 + rnd() * .6)));
    city.setMatrixAt(i, m4);
  }
  city.frustumCulled = false; ground.add(city);

  /* promenade and city lights */
  const nPts = COARSE ? 500 : 1100, pos = new Float32Array(nPts * 3), sz = new Float32Array(nPts);
  for (let i = 0; i < nPts; i++) {
    let x, y, z;
    if (i < 160) { z = -400 + i * 5; x = 12.5 + 7 * Math.sin(z * 0.018); y = 0.9; sz[i] = 1.4; }
    else { z = (rnd() * 2 - 1) * 900; x = 30 + rnd() * 800; y = 0.6 + rnd() * 2.5; sz[i] = 1.0 + rnd() * 1.6; }
    pos.set([x, y, z], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  cityPts = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; uniform float uPR; varying float vF;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
        float d = -mv.z; vF = exp(-d*0.0016);
        gl_PointSize = clamp(size*uPR*260.0/d, 1.0, 7.0*uPR); }`,
    fragmentShader: `uniform float uLights; varying float vF;
      void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d);
        gl_FragColor = vec4(vec3(1.0,0.78,0.52)*a*vF*(0.55+uLights*0.6), 1.0); }`
  }));
  cityPts.frustumCulled = false; ground.add(cityPts);

  /* podium */
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6d6bb, roughness: .72, metalness: 0, envMapIntensity: .7 });
  const podium = new THREE.Mesh(prism(roundedRect(14, 13, 4), 2.2, segs), stoneMat);
  podium.position.y = -0.5; scene.add(podium);
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x1e7d8c, emissive: 0x2aa6b5, emissiveIntensity: .55, roughness: .1, metalness: .2 });
  const pool = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 15), poolMat);
  pool.position.set(-10.2, BASE + 0.02, 0); scene.add(pool);

  /* the tower */
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: .34, metalness: .85, envMapIntensity: 1.1, clippingPlanes: [cutPlane] });
  const slabShape = roundedRect(5, 5, 1.9), glassShape = roundedRect(4.7, 4.7, 1.65), ceilShape = roundedRect(4.6, 4.6, 1.6);
  const slabs = new THREE.InstancedMesh(prism(slabShape, SLAB, segs), stoneMat, FLOORS + 1);
  const glassMat = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, clipping: true, clippingPlanes: [cutPlane],
    vertexShader: `varying vec3 vW; varying vec3 vN; varying vec3 vL;
      #include <common>
      #include <clipping_planes_pars_vertex>
      void main(){
        vec4 lp = vec4(position,1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix*lp; n = mat3(instanceMatrix)*n;
        #endif
        vec4 w = modelMatrix*lp; vW = w.xyz; vN = normalize(mat3(modelMatrix)*n); vL = position;
        vec4 mvPosition = viewMatrix*w;
        gl_Position = projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: SKY_GLSL + `uniform float uLights; varying vec3 vW; varying vec3 vN; varying vec3 vL;
      #include <clipping_planes_pars_fragment>
      void main(){
        #include <clipping_planes_fragment>
        vec3 V = normalize(vW - cameraPosition);
        vec3 N = normalize(vN);
        float fy = vW.y - 1.7;
        float fl = floor(fy);
        float ang = atan(vL.z, vL.x);
        float bf = (ang/6.2831853 + 0.5)*28.0;
        float bay = floor(bf);
        float mull = smoothstep(0.84,0.93,fract(bf));
        float lit = step(0.74 - uLights*0.3, hash12(vec2(fl*1.7, floor(bay/3.0))));
        float r = hash12(vec2(fl, bay));
        vec3 warm = vec3(1.0,0.74,0.48)*(0.5 + 0.35*r);
        vec3 inner = mix(vec3(0.05,0.065,0.10), warm, lit*0.8);
        inner *= 0.7 + 0.3*smoothstep(1.0, 0.2, fract(fy));
        vec3 col;
        if (gl_FrontFacing) {
          vec3 R = reflect(V, N);
          vec3 refl = R.y > 0.0 ? skyCol(R) : mix(vec3(0.08,0.11,0.17), skyCol(normalize(vec3(R.x,0.0,R.z))), 0.35);
          float fr = 0.06 + 0.94*pow(1.0 - max(dot(-V,N),0.0), 4.0);
          col = mix(inner, refl, clamp(fr*0.85 + 0.14, 0.0, 1.0)*(1.0 - lit*0.4));
          col = mix(col, vec3(0.14,0.11,0.08), mull*0.85);
        } else {
          col = skyCol(normalize(vec3(V.x, max(V.y, 0.01), V.z)))*0.9;
          col = mix(col, vec3(0.09,0.08,0.09), mull);
        }
        gl_FragColor = vec4(fogSky(col, vW, 0.0011), 1.0);
      }`
  });
  mats.glass = glassMat;
  glassMesh = new THREE.InstancedMesh(prism(glassShape, 1 - SLAB, segs), glassMat, FLOORS);
  const ceilGeo = new THREE.ShapeGeometry(ceilShape, segs); ceilGeo.rotateX(Math.PI / 2);
  const ceilMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ceils = new THREE.InstancedMesh(ceilGeo, ceilMat, FLOORS);
  const perSide = COARSE ? 2 : 4;
  const finGeo = new THREE.BoxGeometry(0.07, 1 - SLAB, 0.5); finGeo.translate(0, (1 - SLAB) / 2, 0);
  finsMesh = new THREE.InstancedMesh(finGeo, brassMat, FLOORS * perSide * 4);

  const fm = new THREE.Matrix4(), tm = new THREE.Matrix4(), col = new THREE.Color();
  let fi = 0, gi = 0, ci = 0, si = 0;
  for (let i = 0; i <= FLOORS; i++) {
    const s = taper(i), y = BASE + i;
    q.setFromAxisAngle(v3.set(0, 1, 0), twist(i));
    if (i !== SKY_L + 1) { m4.compose(v3.set(0, y, 0), q, sc.set(s, 1, s)); slabs.setMatrixAt(si++, m4); }
    if (i === FLOORS || i === SKY_L + 1) continue;
    const tall = i === SKY_L ? (2 - SLAB) / (1 - SLAB) : 1;
    m4.compose(v3.set(0, y + SLAB, 0), q, sc.set(s, tall, s));
    glassMesh.setMatrixAt(gi++, m4);
    if (i > 0 && i !== SKY_L + 1) {
      m4.compose(v3.set(0, y - 0.01, 0), q, sc.set(s, 1, s)); ceils.setMatrixAt(ci, m4);
      const k = 0.35 + 0.65 * ((i * 37) % 11) / 10;
      ceils.setColorAt(ci++, col.setRGB(1.0 * k, 0.72 * k, 0.45 * k));
    }
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < perSide; k++) {
        const t = perSide === 1 ? 0 : -2.7 + (5.4 * k) / (perSide - 1);
        const a = side * Math.PI / 2;
        tm.makeRotationY(a); tm.setPosition(Math.sin(a) * 5.12 + Math.cos(a) * t, 0, Math.cos(a) * 5.12 - Math.sin(a) * t);
        m4.compose(v3.set(0, y + SLAB, 0), q, sc.set(s, tall, s)); fm.multiplyMatrices(m4, tm);
        finsMesh.setMatrixAt(fi++, fm);
      }
    }
  }
  slabs.count = si; glassMesh.count = gi; ceils.count = ci; finsMesh.count = fi;
  [slabs, glassMesh, ceils, finsMesh].forEach(o => { o.frustumCulled = false; scene.add(o); });

  const core = new THREE.Mesh(new THREE.BoxGeometry(2.5, FLOORS + 0.5, 2.5), new THREE.MeshStandardMaterial({ color: 0xb9a58a, roughness: .8, envMapIntensity: .5 }));
  core.position.y = BASE + (FLOORS + 0.5) / 2; core.rotation.y = PHI; scene.add(core);

  /* crown lantern */
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: .3, metalness: .8, emissive: 0xffa860, emissiveIntensity: .35, envMapIntensity: 1.1 });
  const ts = taper(FLOORS);
  [0.7, 1.6, 2.5, 3.4].forEach((h, k) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2 * ts * (1 - k * 0.16), 0.07, 6, PHONE ? 40 : 64), lanternMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = BASE + FLOORS + h; scene.add(ring);
  });
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.12, 9, 8), lanternMat);
  spire.position.y = BASE + FLOORS + 4.5; scene.add(spire);

  /* a few yachts by the marina */
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: .5, envMapIntensity: .8 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x1a2236, roughness: .2, metalness: .4, emissive: 0xffb070, emissiveIntensity: .25 });
  [[-6, 26, .3], [-14, 34, -.2], [-3, -30, .1], [-24, 18, .5], [-40, -12, -.4]].forEach(([x, z, r]) => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 5.6), hullMat); hull.position.y = 0.2; g.add(hull);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 2.4), cabMat); cab.position.set(0, 0.7, -0.3); g.add(cab);
    g.position.set(x, 0, z); g.rotation.y = r; scene.add(g);
  });

  /* the sky residence interior (simple stylised volumes) */
  residence = buildResidence();
  scene.add(residence);
}

function makeEnv(skyMat) {
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12), skyMat));
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0.04, 0.1, 100);
  scene.environment = envRT.texture;
}

function buildResidence() {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, envMapIntensity: .6, ...o });
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const trav = M(0xeadcc3, { roughness: .5 }), sofa = M(0xcdb999, { roughness: .9 }), walnut = M(0x5a3c28, { roughness: .55 }),
        brass = M(0xc9a46a, { metalness: .85, roughness: .3, envMapIntensity: 1.1 }), ink = M(0x26304a, { roughness: .9 }),
        linen = M(0xefe6d6, { roughness: .9 }), leaf = M(0x5f6c49, { roughness: .9 }),
        water = new THREE.MeshStandardMaterial({ color: 0x1f8797, emissive: 0x35b8c6, emissiveIntensity: .6, roughness: .08, metalness: .2 }),
        glow = new THREE.MeshBasicMaterial({ color: 0xffd29a }), art = new THREE.MeshBasicMaterial({ color: 0xd98c63 });

  add(B(7.0, 0.02, 7.0), trav, 0, 0.01, 0);
  add(B(2.9, 0.015, 1.6), ink, 0.2, 0.03, 3.0);
  add(B(2.3, 0.2, 0.62), sofa, 0.2, 0.12, 2.3);
  add(B(2.3, 0.36, 0.14), sofa, 0.2, 0.28, 2.0);
  add(B(0.62, 0.2, 1.3), sofa, -1.25, 0.12, 2.9);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 28), brass, 0.3, 0.14, 3.05);
  add(B(0.58, 0.3, 0.58), M(0xb4855e, { roughness: .8 }), 1.8, 0.15, 3.3, -0.5);
  /* dining */
  add(B(0.75, 0.05, 1.7), walnut, -2.65, 0.3, -0.2);
  add(B(0.4, 0.27, 1.2), M(0x3e2a1d), -2.65, 0.14, -0.2);
  for (const zz of [-0.75, -0.2, 0.35]) { add(B(0.22, 0.34, 0.22), linen, -3.15, 0.17, zz); add(B(0.22, 0.34, 0.22), linen, -2.15, 0.17, zz); }
  for (const zz of [-0.7, -0.2, 0.3]) { add(new THREE.SphereGeometry(0.07, 12, 8), glow, -2.65, 1.15, zz); add(B(0.01, 0.66, 0.01), brass, -2.65, 1.5, zz); }
  /* kitchen island */
  add(B(0.66, 0.34, 1.75), M(0xf2e9da, { roughness: .35 }), 2.65, 0.17, -0.2);
  add(B(0.68, 0.03, 1.77), brass, 2.65, 0.35, -0.2);
  add(B(0.2, 0.38, 2.8), walnut, 3.45, 0.19, -0.8);
  /* gallery library above the back of the room */
  add(B(7.0, 0.07, 1.9), trav, 0, 0.94, -2.6);
  add(B(7.0, 0.05, 0.03), brass, 0, 1.12, -1.66);
  add(B(3.2, 0.7, 0.14), walnut, -1.6, 1.33, -3.3);
  /* art panel on the core */
  add(B(1.3, 0.75, 0.03), art, 0, 1.15, 1.58);
  add(B(1.42, 0.87, 0.02), brass, 0, 1.15, 1.565);
  /* plunge pool along the glass */
  add(B(3.6, 0.07, 0.42), water, -1.1, 0.045, 4.2);
  add(B(3.8, 0.03, 0.06), brass, -1.1, 0.08, 3.95);
  /* olive tree */
  add(new THREE.CylinderGeometry(0.22, 0.18, 0.34, 16), M(0x8b7457), 3.5, 0.17, 3.6);
  add(new THREE.IcosahedronGeometry(0.48, 1), leaf, 3.5, 0.85, 3.6);
  add(B(0.03, 0.5, 0.03), walnut, 3.5, 0.45, 3.6);

  g.position.set(0, BASE + SKY_L + SLAB, 0);
  g.rotation.y = PHI;
  const s = taper(SKY_L); g.scale.set(s, 1, s);
  g.userData.tags = {
    living: new THREE.Vector3(0.2, 0.6, 2.6), dining: new THREE.Vector3(-2.65, 0.6, -0.2),
    kitchen: new THREE.Vector3(2.65, 0.55, -0.2), pool: new THREE.Vector3(-1.1, 0.12, 4.2)
  };
  return g;
}

/* ---------- camera path driven by scroll ---------- */
const P_A = 0.1, P_B = 0.7, P_C = 0.8;
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
let wideK = 1, resDist = 12, shiftX = 0, shiftY = 0, heroY = 0, heroK = 1;

function layout() {
  const a = W / H;
  camera.fov = a < 0.8 ? 54 : a < 1.2 ? 46 : 36;
  wideK = a < 0.8 ? 1.25 : a < 1.2 ? 1.1 : 1;
  shiftX = a > 1.15 ? 0.13 : 0;
  shiftY = a < 0.8 ? 0.1 : 0;
  heroY = a < 0.8 ? 0.2 : 0;
  heroK = a < 0.8 ? 1.55 : a < 1.2 ? 1.15 : H < 520 ? 1.3 : 1.3;
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const usable = a > 1.15 ? 0.72 : 0.95, need = a < 0.8 ? 7.4 : 8.6;
  resDist = clamp(need / (2 * tanH * a * usable), 9.5, 26);
}

function cameraAt(p) {
  const hk = lerp(heroK, 1, sstep(0, P_A * 2.5, p));
  const R0 = 132 * wideK * hk;
  const yEnd = BASE + SKY_L + 1.1, tEnd = BASE + SKY_L + 0.7;
  let th, r, y, ty;
  if (p < P_A) {
    const e = p / P_A; th = lerp(0.48, 0.6, e); r = lerp(R0, R0 * 0.92, e); y = lerp(3, 5, e); ty = lerp(25, 26, e);
  } else if (p < P_B) {
    const e = ease((p - P_A) / (P_B - P_A));
    th = lerp(0.6, Math.PI * 2 + PHI, e);
    r = lerp(R0 * 0.92, 24 * wideK, Math.pow(e, 0.8));
    const ey = Math.pow(e, 1.15);
    y = lerp(5, yEnd, ey); ty = lerp(26, tEnd, ey);
  } else if (p < P_C) {
    const e = ease((p - P_B) / (P_C - P_B));
    th = Math.PI * 2 + PHI; r = lerp(24 * wideK, Math.max(resDist + 5, 18), e); y = yEnd; ty = tEnd;
  } else {
    const e = ease((p - P_C) / (1 - P_C));
    th = Math.PI * 2 + PHI; r = lerp(Math.max(resDist + 5, 18), resDist, e); y = lerp(yEnd, BASE + SKY_L + 1.05, e); ty = tEnd;
  }
  camPos.set(Math.sin(th) * r, y, Math.cos(th) * r);
  camTgt.set(0, ty, 0);
  const cut = p < P_B ? 1e4 : lerp(30, -0.7, ease(clamp((p - P_B) / (P_C - P_B - 0.02), 0, 1)));
  return cut;
}

/* ---------- scroll + overlays ---------- */
let target = 0, sp = 0;
function readScroll() {
  const r = journey.getBoundingClientRect();
  const span = r.height - stage.clientHeight;
  target = span > 0 ? clamp(-r.top / span, 0, 1) : 0;
  nav.classList.toggle('solid', scrollY > 30);
}
function updateOverlay(p) {
  const w = 0.025;
  for (const c of caps) {
    let o = c.a <= 0 ? 1 - sstep(c.b - w, c.b, p) : sstep(c.a, c.a + w, p) * (1 - sstep(c.b - w, c.b, p));
    if (REDUCED && c.a <= 0) o = 1;
    const on = o > 0.01;
    if (on !== c.on) { c.on = on; c.el.classList.toggle('on', on); }
    if (on) { c.el.style.opacity = o.toFixed(3); c.el.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`; }
  }
  const lv = clamp(Math.round(camPos.y - BASE - 0.6), 0, FLOORS);
  const txt = String(lv).padStart(2, '0');
  if (lvlEl.textContent !== txt) lvlEl.textContent = txt;
  railEl.style.transform = `scaleY(${p.toFixed(4)})`;
  hintEl.style.opacity = p > 0.02 ? '0' : '1';
}
const tv = new THREE.Vector3();
let tagsOn = false;
function updateTags(p) {
  const on = p > 0.9 && !REDUCED;
  if (on !== tagsOn) { tagsOn = on; tagsEl.classList.toggle('on', on); }
  if (!on) return;
  const t = residence.userData.tags, pts = [];
  for (const k in t) {
    tv.copy(t[k]); residence.localToWorld(tv); tv.project(camera);
    pts.push({ k, x: clamp((tv.x * .5 + .5) * W, 20, W - 130), y: clamp((-tv.y * .5 + .5) * H, (nav.offsetHeight || 72) + 28, H - 40), w: tagEls[k].offsetWidth || 110 });
  }
  pts.sort((a, b) => a.y - b.y);
  for (let i = 1; i < pts.length; i++) for (let j = 0; j < i; j++) {
    const a = pts[j], b = pts[i];
    if (Math.abs(a.y - b.y) < 32 && a.x < b.x + b.w + 6 && b.x < a.x + a.w + 6) b.y = a.y + 32;
  }
  for (const q of pts) tagEls[q.k].style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`;
}

/* ---------- render loop with adaptive quality ---------- */
let last = 0, acc = 0, frames = 0, warm = 0, lastStep = 0;
function setDpr(v) { dpr = v; renderer.setPixelRatio(v); renderer.setSize(W, H, false); uniforms.uPR.value = v; }
function resize() {
  if (!alive) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (COARSE && w === W && Math.abs(h - H) < 140 && H) return; // ignore mobile toolbar wobble
  W = w; H = h;
  setDpr(Math.min(window.devicePixelRatio || 1, dprLevels[qLevel]));
  camera.aspect = W / H; layout(); camera.updateProjectionMatrix();
  frame(performance.now(), true);
}
function frame(now, once) {
  if (!alive || lost) return;
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
  if (!REDUCED) uniforms.uTime.value += dt;
  sp = REDUCED ? 0 : (Math.abs(target - sp) < 1e-4 ? target : sp + (target - sp) * (1 - Math.exp(-dt * 7)));
  const cut = cameraAt(sp);
  cutPlane.constant = cut;
  camera.position.copy(camPos); camera.lookAt(camTgt);
  const s = 1 - sstep(P_B, P_C, sp);
  camera.setViewOffset(W, H, -W * shiftX * (0.35 + 0.65 * s), H * lerp(heroY, shiftY, sstep(0, P_A * 2.5, sp)), W, H);
  skyGroup.position.copy(camera.position);
  fillLight.position.copy(camPos).add(tv.set(0, 6, 0)); fillLight.target.position.copy(camTgt);
  uniforms.uLights.value = 0.35 + 0.65 * sstep(0.05, 0.6, sp);
  renderer.render(scene, camera);
  updateOverlay(sp); updateTags(sp);

  if (once) return;
  /* adaptive quality: step down when frames run slow */
  warm++;
  if (warm > 40) {
    acc += dt; frames++;
    if (frames >= 45) {
      const avg = acc / frames; acc = 0; frames = 0;
      if (avg > 0.024 && now - lastStep > 1500) {
        lastStep = now;
        if (qLevel < dprLevels.length - 1) { qLevel++; setDpr(Math.min(window.devicePixelRatio || 1, dprLevels[qLevel])); }
        else if (finsMesh.visible) { finsMesh.visible = false; cityPts.visible = false; }
      }
    }
  }
}
function loop(now) {
  raf = 0;
  if (!running) return;
  frame(now);
  raf = requestAnimationFrame(loop);
}
function start() { if (REDUCED || lost || !alive || running || !visible || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

function fallback() { stop(); stage.classList.add('fallback'); }
function hardFallback() { fallback(); document.documentElement.classList.add('still'); }

try {
  build(); alive = true;
} catch (err) { alive = false; hardFallback(); }

if (alive) {
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fallback(); }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false; stage.classList.remove('fallback');
    try { makeEnv(skyGroup.material); } catch (e) {}
    resize(); frame(performance.now(), true); start();
  }, false);
  readScroll(); sp = target;
  resize();
  new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? start() : stop(); }, { rootMargin: '80px 0px' }).observe(journey);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  addEventListener('scroll', () => { readScroll(); if (REDUCED) frame(performance.now(), true); else if (lost) updateOverlay(target); }, { passive: true });
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => frame(performance.now(), true));
  start();
} else {
  addEventListener('scroll', () => { nav.classList.toggle('solid', scrollY > 30); }, { passive: true });
  caps.forEach(c => { if (c.a <= 0) { c.el.classList.add('on'); c.el.style.opacity = '1'; c.el.style.transform = 'none'; } });
}
