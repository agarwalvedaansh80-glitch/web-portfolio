import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = () => innerWidth <= 900;
const WA = '971558554133';
if (FINE) document.documentElement.classList.add('fine');
$('#yr').textContent = new Date().getFullYear();

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); e.preventDefault(); closeMenu();
  if (id === '#top' || id === '#') return lenis.scrollTo(0, { duration: 1.6 });
  const t = $(id); if (t) lenis.scrollTo(t, { duration: 1.6, offset: id === '#contact' || id === '#spaces' ? 0 : -40 });
});

/* ---------- menu ---------- */
const burger = $('#burger');
function closeMenu() { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); }
burger.addEventListener('click', () => {
  const o = document.body.classList.toggle('menu-open'); burger.setAttribute('aria-expanded', String(o));
});

/* ---------- nav state ---------- */
const nav = $('#nav'); let lastY = 0;
const darkSecs = $$('.spaces,.materials,.contact,.foot');
function navState(y) {
  nav.classList.toggle('solid', y > 60);
  nav.classList.toggle('hide', y > lastY && y > 500 && !document.body.classList.contains('menu-open'));
  lastY = y;
  const probe = 34; let dark = false;
  for (const s of darkSecs) { const r = s.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) { dark = true; break; } }
  nav.classList.toggle('dark', dark);
}
lenis.on('scroll', ({ scroll }) => navState(scroll));

/* ---------- cursor: dot inside ring ---------- */
const cur = $('#cursor'), dot = $('.c-dot'), ring = $('.c-ring'), lab = $('#cLabel');
const mouse = { x: innerWidth / 2, y: innerHeight / 2 }, rp = { ...mouse };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
if (FINE) {
  gsap.ticker.add(() => {
    rp.x += (mouse.x - rp.x) * .22; rp.y += (mouse.y - rp.y) * .22;
    dot.style.transform = `translate3d(${mouse.x}px,${mouse.y}px,0)`;
    ring.style.transform = `translate3d(${rp.x}px,${rp.y}px,0)`;
  });
  document.addEventListener('pointerover', e => setCursor(e.target));
}
function setCursor(el, forced) {
  if (!FINE) return;
  const t = el && el.closest && el.closest('[data-cursor],a,button,select,input,textarea,.sp-card');
  cur.classList.toggle('hover', !!t || !!forced);
  const l = forced || (t && (t.getAttribute('data-cursor') || (t.classList.contains('sp-card') ? 'View' : '')));
  if (l) { lab.textContent = l; cur.classList.add('label'); } else cur.classList.remove('label');
  cur.classList.toggle('inv', !!(el && el.closest && el.closest('.spaces,.materials,.contact,.foot,.lb,.menu')));
}

/* ---------- magnetic ---------- */
if (FINE) $$('.magnetic').forEach(b => {
  b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .25, y: (e.clientY - r.top - r.height / 2) * .3, duration: .5, ease: 'power3.out' }); });
  b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.4)' }));
});

/* =================================================================
   HERO: 3D ring of arched room panels on a polished floor
   ================================================================= */
const SPACES = [
  ['Living room', 'Residential'], ['Family lounge', 'Residential'], ['Primary suite', 'Residential'], ['Sitting room', 'Villa'],
  ['Powder room', 'Custom vanity'], ['Formal living', 'Villa'], ['Reception', 'Residential'], ['Guest suite', 'Villa'],
  ['Media lounge', 'Residential'], ['Bedroom', 'Apartment'], ['Vanity and joinery', 'Custom joinery'], ['Dining room', 'Villa']
];
const rc = $('#ring'), heroEl = $('#hero');
const LOW = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
let tier = LOW ? 1 : 2; /* 2 full, 1 lighter, 0 minimal */
const rr = new THREE.WebGLRenderer({ canvas: rc, antialias: FINE && !LOW, alpha: true, powerPreference: 'high-performance' });
let glLost = false;
rc.addEventListener('webglcontextlost', e => { e.preventDefault(); glLost = true; heroEl.classList.add('nogl'); }, false);
rc.addEventListener('webglcontextrestored', () => { glLost = false; heroEl.classList.remove('nogl'); rSize(); }, false);
rr.setClearColor(0x000000, 0);
const DPR = () => Math.min(devicePixelRatio || 1, tier === 0 ? 1 : LOW || tier === 1 ? 1.25 : FINE ? 1.75 : innerWidth > 700 ? 1.25 : 1.5);
rr.setPixelRatio(DPR());
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(32, 1, .1, 100);
const stage = new THREE.Group(), group = new THREE.Group(), mirror = new THREE.Group();
stage.add(mirror, group); scene.add(stage);
const N = SPACES.length, PW = 1.32, PH = 1.72, GAP = .34, R = N * (PW + GAP) / (Math.PI * 2);
const FY = -PH / 2 - .2; /* floor height under the panels */
mirror.position.y = FY * 2; mirror.scale.y = -1;
const intro = { v: 0 };
const TL = new THREE.TextureLoader();
let loadedTex = 0;
const BG = new THREE.Color('#ece6dc'), RIM = new THREE.Color('#c08a55'), KEY = new THREE.Color('#fff1dc');
const shared = { time: { value: 0 }, sweep: { value: -1 }, fogN: { value: 6 }, fogF: { value: 12 }, bg: { value: BG }, rim: { value: RIM }, key: { value: KEY } };
const VERT = `uniform float hov;varying vec2 vUv;varying float vL,vD;
void main(){vUv=uv;vec3 p=position+normal*hov*.22;vec4 mv=modelViewMatrix*vec4(p,1.);
vec3 n=normalize(normalMatrix*normal);vL=dot(n,normalize(vec3(-.55,.25,.8)));vD=-mv.z;gl_Position=projectionMatrix*mv;}`;
const FRAG = `precision highp float;uniform sampler2D tex;uniform vec2 isz,psz;uniform float hov,inn,has,refl,vis,sweep,fogN,fogF;uniform vec3 bg,rim,key;varying vec2 vUv;varying float vL,vD;
vec2 cover(vec2 uv,vec2 r,vec2 i){float rs=r.x/r.y,is=i.x/i.y;vec2 n=rs<is?vec2(i.x*r.y/i.y,r.y):vec2(r.x,i.y*r.x/i.x);vec2 o=(rs<is?vec2((n.x-r.x)/2.,0.):vec2(0.,(n.y-r.y)/2.))/n;return uv*r/n+o;}
void main(){
  vec2 p=(vUv-.5)*psz;vec2 s=psz*.5;float ar=s.x;float cy=s.y-ar;
  float d=p.y>cy?length(vec2(p.x,p.y-cy))-ar:max(abs(p.x)-s.x,-p.y-s.y);
  float aa=max(fwidth(d)*1.5,.002);float a=1.-smoothstep(-aa*1.5,0.,d);
  bool fr=gl_FrontFacing;
  vec2 tu=vUv;if(!fr)tu.x=1.-tu.x;
  vec2 uv=cover(tu,psz,isz);uv=(uv-.5)*(1.-.06*hov)+.5;
  float fog=smoothstep(fogN,fogF,vD);
  vec3 c=mix(bg*.9,texture2D(tex,uv,fog*2.2).rgb,has);
  float lit=mix(.8,1.08,clamp(vL*.5+.5,0.,1.));
  c*=lit*(fr?1.:.86);c*=vec3(1.03,1.,.95);
  c+=key*smoothstep(.55,1.,vUv.y)*.05;
  float sw=exp(-pow((vUv.x*.5+vUv.y-sweep)*8.,2.));c+=key*sw*.08;
  float fl=1.-smoothstep(0.,.012,abs(d+.004));
  float il=1.-smoothstep(0.,.006,abs(d+.055));
  c=mix(c,rim*1.08,fl*.9);c=mix(c,rim*1.15,il*(.32+.5*hov));
  c=mix(c,bg,fog*.55);
  float rev=step(1.-inn*1.1,vUv.y+.1);
  float al=a*rev*smoothstep(0.,.25,inn);
  if(refl>.5){c=mix(c,bg,.35);al*=.3*pow(1.-vUv.y,2.6)*vis;}
  gl_FragColor=vec4(c,al);
}`;
const SEG = LOW ? 12 : MOBILE() ? 20 : 28;
const panels = [], mirrors = [], mirVis = { value: 1 };
SPACES.forEach((sp, i) => {
  const g = new THREE.PlaneGeometry(PW, PH, SEG, 1);
  const pos = g.attributes.position;
  for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), a = x / R; pos.setX(k, Math.sin(a) * R); pos.setZ(k, Math.cos(a) * R - R); }
  g.computeVertexNormals();
  const u = { tex: { value: null }, has: { value: 0 }, isz: { value: new THREE.Vector2(1, 1) }, psz: { value: new THREE.Vector2(PW, PH) }, hov: { value: 0 }, inn: { value: 0 }, refl: { value: 0 }, vis: { value: 1 }, ...shared };
  const mk = uu => new THREE.ShaderMaterial({ uniforms: uu, transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: VERT, fragmentShader: FRAG, extensions: { derivatives: true } });
  const th = i / N * Math.PI * 2, y = Math.sin(th * 2) * .12;
  const mesh = new THREE.Mesh(g, mk(u));
  mesh.userData = { sp, u, th, y };
  const mm = new THREE.Mesh(g, mk({ ...u, refl: { value: 1 }, vis: mirVis }));
  mm.renderOrder = -1; mm.userData = { th, y };
  group.add(mesh); mirror.add(mm); panels.push(mesh); mirrors.push(mm);
  TL.load(`r/${String(i).padStart(2, '0')}.webp`, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(4, rr.capabilities.getMaxAnisotropy());
    u.tex.value = t; u.isz.value.set(t.image.width, t.image.height); u.has.value = 1; loadedTex++;
  }, undefined, () => loadedTex++);
});
/* floor: soft contact shade, bronze dial ring and a warm pool of light, one draw call */
const FS = R + 1.6;
const floorU = { rot: { value: 0 }, inn: { value: 0 }, vis: { value: 1 }, R: { value: R }, ink: { value: new THREE.Color('#3a2a1c') }, ...shared };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(FS * 2, FS * 2), new THREE.ShaderMaterial({
  uniforms: floorU, transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `precision highp float;uniform float rot,inn,vis,R;uniform vec3 ink,rim,key;varying vec2 vP;
  void main(){float r=length(vP);float an=atan(vP.y,vP.x)+rot;
  float sh=exp(-pow((r-R)/.5,2.))*.13+exp(-pow(r/(R*.9),2.))*.05;
  float rl=R+.62;float ln=exp(-pow((r-rl)/.01,2.));
  float tw=abs(fract(an/6.2831853*96.)-.5)*2.;float tk=smoothstep(.93,.97,tw)*step(.03,r-rl)*(1.-step(.12,r-rl));
  float big=smoothstep(.975,.99,abs(fract(an/6.2831853*12.)-.5)*2.)*step(.03,r-rl)*(1.-step(.22,r-rl));
  float fade=1.-smoothstep(R+.9,R+1.55,r);
  float glow=exp(-pow(r/(R*.8),2.))*.14;
  vec3 c=ink;float a=sh;
  float b=(ln*.6+tk*.28+big*.55)*inn;
  c=mix(c,rim,b/(a+b+1e-4));a+=b;
  c=mix(c,key,glow/(a+glow+1e-4));a+=glow*inn;
  gl_FragColor=vec4(c,a*fade*inn*vis);}`
}));
floor.rotation.x = -Math.PI / 2; floor.position.y = FY; floor.renderOrder = -2; stage.add(floor);

function fadeOut(obj, uni) {
  if (!obj.visible) return;
  gsap.to(uni, { value: 0, duration: .6, ease: 'power2.out', onComplete: () => { obj.visible = false; } });
}
function setTier(t, first) {
  tier = t;
  if (t < 1) { if (first) { mirror.visible = false; mirVis.value = 0; } else fadeOut(mirror, mirVis); }
  if (t < 1 && MOBILE()) { if (first) { floor.visible = false; floorU.vis.value = 0; } else fadeOut(floor, floorU.vis); }
  rr.setPixelRatio(DPR()); rr.setSize(rc.clientWidth, rc.clientHeight, false);
  heroEl.dataset.tier = t;
}
setTier(tier, true);
const LAY = { camZ: 10, camY: 1.4, lookY: .4, gx: 0, gy: 0, sc: 1 };
function layout() {
  const w = rc.clientWidth, h = rc.clientHeight, asp = w / h, mob = MOBILE();
  if (mob && innerHeight < 500) Object.assign(LAY, { fov: 40, camZ: 9.2, camY: 1.6, lookY: -.12, gx: 0, gy: .55, sc: 1 });
  else if (mob) Object.assign(LAY, { fov: asp < .8 ? 52 : 40, camZ: asp < .8 ? 8.4 : 8.6, camY: 1.35, lookY: asp < .8 ? -.05 : -.4, gx: 0, gy: .05, sc: 1 });
  else Object.assign(LAY, { fov: 30, camZ: asp > 1.7 ? 12.2 : 13.2, camY: 1.9, lookY: -.72, gx: 0, gy: .55, sc: 1 });
  cam.fov = LAY.fov; cam.aspect = asp; cam.updateProjectionMatrix();
  fitRing(w, h, mob && innerHeight >= 500 ? 1.75 : .94);
}
/* frame the ring so its panels and floor dial sit in the free space between the top labels and the hero copy */
const FIT_PTS = [], fitCam = new THREE.PerspectiveCamera(30, 1, .1, 100), fitM = new THREE.Matrix4(), fv = new THREE.Vector3();
for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; FIT_PTS.push(new THREE.Vector3(Math.sin(a) * R, PH / 2 + .14, Math.cos(a) * R), new THREE.Vector3(Math.sin(a) * (R + .9), FY, Math.cos(a) * (R + .9))); }
function bottomOf(el) { return el && el.offsetParent ? el.offsetTop + el.offsetHeight : 0; }
function fitRing(w, h, wide) {
  const copy = $('.hero-copy'), title = $('.hero-title'), side = $('.hero-side');
  const top = Math.max(bottomOf($('.hero-eyebrow')), bottomOf($('.hero-rule')), bottomOf($('#ringLabel'))) + 18 - rc.offsetTop;
  const titleTop = copy.offsetTop + title.offsetTop - 14 - rc.offsetTop;
  const sideTop = copy.offsetTop + side.offsetTop - 14 - rc.offsetTop, sideLeft = copy.offsetLeft + side.offsetLeft;
  const gut = parseFloat(getComputedStyle($('.hero-eyebrow')).left) || 16;
  fitM.makeRotationX(.1).setPosition(0, LAY.gy, 0);
  fitCam.fov = LAY.fov; fitCam.aspect = w / h; fitCam.updateProjectionMatrix();
  let pitch = .156;
  const box = (z, ly) => {
    fitCam.position.set(0, z * pitch, z); fitCam.lookAt(0, ly, 0); fitCam.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of FIT_PTS) { fv.copy(p).applyMatrix4(fitM).project(fitCam); const px = (fv.x + 1) / 2 * w, py = (1 - fv.y) / 2 * h; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    return { w: x1 - x0, h: y1 - y0, c: (y0 + y1) / 2 };
  };
  const solve = (bw, bot) => {
    const bh = (bot - top) * .94, cy = (top + bot) / 2;
    if (bh < 60 || bw < 60) return null;
    let ly = LAY.lookY, z = LAY.camZ;
    for (let it = 0; it < 4; it++) {
      let lo = 6, hi = 60;
      for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2, b = box(m, ly); if (b.w <= bw && b.h <= bh) hi = m; else lo = m; }
      z = Math.max(hi, 9);
      const b = box(z, ly), wpp = 2 * z * Math.tan(LAY.fov * Math.PI / 360) / h;
      ly += (cy - b.c) * wpp;
    }
    return { z, ly, pitch };
  };
  /* either keep clear of all the copy, or, when the side column sits to the right, only of the headline while staying left of the side column */
  const opts = [];
  for (const pt of [.156, .1]) {
    pitch = pt;
    opts.push(solve((w - gut * 2) * wide, Math.min(titleTop, sideTop)));
    if (sideLeft > w / 2 + 60 && sideTop < titleTop) opts.push(solve((sideLeft - 20 - w / 2) * 2 * .97, titleTop));
  }
  /* a flatter camera only when it gives a clearly bigger ring */
  const best = opts.filter(Boolean).sort((a, b) => a.z * (a.pitch < .15 ? 1.1 : 1) - b.z * (b.pitch < .15 ? 1.1 : 1))[0];
  if (!best) return;
  const z = best.z, ly = best.ly;
  LAY.camZ = z; LAY.camY = z * best.pitch; LAY.lookY = ly;
}
function rSize() {
  const w = rc.clientWidth, h = rc.clientHeight; rr.setPixelRatio(DPR()); rr.setSize(w, h, false); layout();
}
rSize();
let rzT; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { rSize(); ScrollTrigger.refresh(); }, 150); });

const rot = { a: -1.1, t: -1.1, v: 0 }, tilt = { x: 0, y: 0 }, camOff = { x: 0, y: 0 };
let dragging = false, dragX = 0, dragMoved = 0, heroOn = true, heroP = 0, hovered = null, overCanvas = false, tick = 0;
rc.addEventListener('pointerenter', () => overCanvas = true);
rc.addEventListener('pointerleave', () => { overCanvas = false; setHover(null); });
rc.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; dragging = true; dragX = e.clientX; dragMoved = 0; rc.setPointerCapture(e.pointerId); });
rc.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - dragX; dragX = e.clientX; dragMoved += Math.abs(dx); rot.t -= dx * .004; rot.v = -dx * .0022; });
rc.addEventListener('pointerup', () => { dragging = false; });
rc.addEventListener('pointercancel', () => dragging = false);
/* touch: horizontal swipe turns the ring, vertical scroll passes through */
let tx = 0, ty = 0, tLock = 0;
rc.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; tLock = 0; }, { passive: true });
rc.addEventListener('touchmove', e => {
  const x = e.touches[0].clientX, y = e.touches[0].clientY, dx = x - tx, dy = y - ty;
  if (!tLock) tLock = Math.abs(dx) > Math.abs(dy) + 3 ? 1 : (Math.abs(dy) > 6 ? 2 : 0);
  if (tLock === 1) { rot.t -= dx * .006; rot.v = -dx * .003; }
  tx = x; ty = y;
}, { passive: true });

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function setHover(m) {
  if (m === hovered) return;
  if (hovered) gsap.to(hovered.userData.u.hov, { value: 0, duration: 1, ease: 'power3.out' });
  hovered = m;
  if (m) { gsap.to(m.userData.u.hov, { value: 1, duration: 1, ease: 'power3.out' }); showLabel(m.userData.sp); setCursor(null, 'Drag'); }
  else if (overCanvas) setCursor(null, 'Drag'); else setCursor(null);
}
let labelSp = null, labelT = 0;
function showLabel(sp) {
  if (sp === labelSp) return; labelSp = sp; const el = $('#ringLabel'); el.classList.add('swap'); clearTimeout(labelT);
  labelT = setTimeout(() => { $('#rlName').textContent = sp[0]; $('#rlMeta').textContent = sp[1]; $('#rlIdx').textContent = String(SPACES.indexOf(sp) + 1).padStart(2, '0'); el.classList.remove('swap'); }, 240);
}
function frontPanel() {
  let best = null, bd = 9;
  panels.forEach(pm => { const d = Math.abs(((pm.userData.th - rot.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); if (d < bd) { bd = d; best = pm; } });
  return best;
}
ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom top', onUpdate: s => heroP = s.progress });
/* the loop runs whenever any part of the hero is on screen, including at scroll 0 and after instant jumps */
new IntersectionObserver(es => es.forEach(e => { heroOn = e.isIntersecting; if (heroOn) heroP = gsap.utils.clamp(0, 1, -heroEl.getBoundingClientRect().top / heroEl.offsetHeight); }), { threshold: 0 }).observe(heroEl);
let pageVisible = !document.hidden; document.addEventListener('visibilitychange', () => pageVisible = !document.hidden);

/* adaptive quality: watch real frame times after the intro and step down if the device struggles */
const perf = { on: false, last: 0, d: [] };
function perfWatch(now) {
  if (!perf.on) return;
  if (perf.last) { const dt = now - perf.last; if (dt < 250) perf.d.push(dt); }
  perf.last = now;
  if (perf.d.length >= 90) {
    const s = perf.d.slice().sort((a, b) => a - b), med = s[s.length >> 1];
    perf.d.length = 0;
    if (med > 24 && tier > 0) setTier(tier - 1); else if (tier === 0 || med <= 24) perf.on = false;
  }
}

let introDone = false;
gsap.ticker.add((time) => {
  if (!heroOn || !pageVisible || glLost) { perf.last = 0; return; }
  perfWatch(performance.now());
  const v = lenis.velocity || 0, e = intro.v;
  if (!dragging) { rot.t += (REDUCED ? 0 : .0014 + Math.abs(v) * .0004) + rot.v; rot.v *= .94; }
  rot.a += (rot.t - rot.a) * .05;
  group.rotation.y = mirror.rotation.y = -rot.a;
  floorU.rot.value = rot.a; floorU.inn.value = e;
  const mx = mouse.x / innerWidth - .5, my = mouse.y / innerHeight - .5;
  const drift = FINE || REDUCED ? 0 : 1;
  tilt.x += ((FINE ? my * .05 : 0) - tilt.x) * .04; tilt.y += ((FINE ? mx * .05 : 0) - tilt.y) * .04;
  camOff.x += ((REDUCED ? 0 : FINE ? mx * .9 : Math.sin(time * .23) * .35 * drift) - camOff.x) * .04;
  camOff.y += ((REDUCED ? 0 : FINE ? -my * .45 : Math.sin(time * .17) * .12 * drift) - camOff.y) * .04;
  stage.rotation.x = .1 + tilt.x + heroP * .3;
  stage.rotation.z = tilt.y * .25;
  stage.position.set(LAY.gx, LAY.gy + heroP * 1.6, 0);
  const sc = LAY.sc + heroP * .2; stage.scale.set(sc, sc, sc);
  /* camera eases in from a high wide view during the intro */
  const ie = 1 - e;
  cam.position.set(camOff.x, LAY.camY + camOff.y + ie * 2.6, LAY.camZ + ie * 5 - heroP * 2);
  cam.lookAt(camOff.x * .3, LAY.lookY, 0);
  /* panels rise and gather into the ring */
  for (let i = 0; i < N; i++) {
    const pm = panels[i], ud = pm.userData;
    const k = gsap.utils.clamp(0, 1, e * 1.7 - (ud.th / (Math.PI * 2)) * .7);
    ud.u.inn.value = k;
    const q = 1 - k, kq = q * q, r = R + kq * 1.8, y = ud.y - kq * .5;
    pm.position.set(Math.sin(ud.th) * r, y, Math.cos(ud.th) * r); pm.rotation.y = ud.th + kq * .6;
    const m2 = mirrors[i]; m2.position.copy(pm.position); m2.rotation.y = pm.rotation.y;
  }
  shared.time.value = time;
  /* slow light sweep across the panels every few seconds */
  const sp = (time * .22) % 3; shared.sweep.value = REDUCED ? -9 : sp * 1.4 - .6;
  const camD = cam.position.length(); shared.fogN.value = camD - R * .2; shared.fogF.value = camD + R * 1.1;
  if (e >= 1 && !introDone) { introDone = true; perf.on = true; perf.last = 0; }
  if (FINE && !dragging && overCanvas && (++tick % 3 === 0)) {
    const r = rc.getBoundingClientRect();
    ndc.set((mouse.x - r.left) / r.width * 2 - 1, -((mouse.y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObjects(panels, false).find(h => h.face && h.object.userData.u.inn.value > .5);
    setHover(hit ? hit.object : null);
  }
  if (!hovered) { const f = frontPanel(); if (f) showLabel(f.userData.sp); }
  rr.render(scene, cam);
});

/* =================================================================
   LOADER + INTRO
   ================================================================= */
/* kinetic headline: each word rises out of its own mask */
$$('.hero-title .kt').forEach(kt => {
  const out = document.createDocumentFragment();
  [...kt.childNodes].forEach(n => {
    const em = n.nodeName === 'EM';
    (n.textContent || '').split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { out.appendChild(document.createTextNode(' ')); return; }
      const w = document.createElement(em ? 'em' : 'span'); w.className = 'kw'; w.textContent = part; out.appendChild(w);
    });
  });
  kt.textContent = ''; kt.appendChild(out);
});
gsap.set('.hero-title .kw', { y: 0, yPercent: 112, rotate: 4 });
const ldNum = $('#ldNum'); const t0 = performance.now(); const lo = { v: 0 };
function loaderStep() {
  const el = performance.now() - t0;
  const target = Math.min(100, (loadedTex / N) * 100 * .85 + Math.min(15, el / 60));
  lo.v += (target - lo.v) * .15; ldNum.textContent = Math.round(lo.v);
  if ((loadedTex >= N && el > 900) || el > 2600) return finishLoad();
  requestAnimationFrame(loaderStep);
}
requestAnimationFrame(loaderStep);
let finished = false;
function finishLoad() {
  if (finished) return; finished = true; ldNum.textContent = '100';
  const tl = gsap.timeline();
  tl.to('#loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.05, ease: 'expo.inOut', onComplete: () => { $('#loader').remove(); document.body.classList.remove('loading'); lenis.start(); ScrollTrigger.refresh(); } });
  if (REDUCED) {
    /* reduced motion: final state at once, no fly in, no word rise, no light sweep */
    intro.v = 1; gsap.set('.hero-title .kw', { yPercent: 0, rotate: 0 }); gsap.set('.hero-rule', { scaleX: 1 });
    gsap.set('.hero-eyebrow', { opacity: 1 }); gsap.set('.hero-side > *', { opacity: 1, y: 0 });
    return;
  }
  tl.to(intro, { v: 1, duration: 3, ease: 'power3.out' }, .35)
    .to('.hero-title .kw', { yPercent: 0, rotate: 0, duration: 1.4, ease: 'expo.out', stagger: .07 }, .75)
    .to('.hero-rule', { scaleX: 1, duration: 1.6, ease: 'expo.inOut' }, 1.0)
    .fromTo('.hero-sweep', { xPercent: -120 }, { xPercent: 120, duration: 2.4, ease: 'power2.inOut' }, 1.1)
    .to('.hero-eyebrow', { opacity: 1, duration: .8 }, .8)
    .to('.hero-side > *', { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .08 }, .9)
    .fromTo('.hero-hint', { opacity: 0 }, { opacity: .8, duration: .8 }, 1.6)
    .to('.hero-hint', { opacity: 0, duration: .8 }, 4.2);
}
gsap.set('#loader', { clipPath: 'inset(0 0 0% 0)' });

/* hero copy out on scroll */
gsap.to('.hero-copy', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: '70% top', scrub: true } });
gsap.fromTo('.hero-eyebrow,.ring-label,.hero-rule', { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '#hero', start: '10% top', end: '40% top', scrub: true } });

/* =================================================================
   SCROLL ANIMATION
   ================================================================= */
/* statement: word by word */
$$('.scrub').forEach(el => {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map(w => `<span class="sw">${w}</span>`).join(' ');
  gsap.to($$('.sw', el), { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 45%', scrub: true } });
});
/* headings: word mask reveal */
$$('.split-h, .sp-head .h2, .pr-head .h2, .ct-title').forEach(el => {
  const frag = document.createDocumentFragment();
  [...el.childNodes].forEach(n => {
    const isEm = n.nodeName === 'EM';
    (n.textContent || '').split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
      const w = document.createElement('span'); w.className = 'w'; w.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.08em';
      const i = document.createElement(isEm ? 'em' : 'span'); i.style.display = 'inline-block'; i.textContent = part; w.appendChild(i); frag.appendChild(w);
    });
  });
  el.innerHTML = ''; el.appendChild(frag);
  gsap.from($$('.w > *', el), { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: .05, scrollTrigger: { trigger: el, start: 'top 85%' } });
});
/* clip reveals + inner parallax */
$$('.rv-clip').forEach(f => {
  gsap.to(f, { clipPath: 'inset(0% 0 0 0)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: f, start: 'top 88%' } });
  const img = $('img', f);
  if (img) gsap.fromTo(img, { scale: 1.18, yPercent: -4 }, { scale: 1.02, yPercent: 4, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
});
/* year count */
$$('.count').forEach(c => {
  const to = +c.dataset.to, from = +(c.dataset.from || 0), o = { v: from }; c.textContent = from;
  gsap.to(o, { v: to, duration: 1.8, ease: 'power3.out', onUpdate: () => c.textContent = Math.round(o.v), scrollTrigger: { trigger: c, start: 'top 90%' } });
});
gsap.from('.fact', { y: 30, opacity: 0, stagger: .1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.facts', start: 'top 90%' } });
/* since: kinetic horizontal */
gsap.fromTo('.since-track', { xPercent: 0 }, { xPercent: -38, ease: 'none', scrollTrigger: { trigger: '.since', start: 'top bottom', end: 'bottom top', scrub: true } });

/* services: sticky image swap */
const svImgs = $$('.sv-frame img'), svN = $('#svN');
$$('.sv').forEach((s, i) => {
  ScrollTrigger.create({ trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: st => { if (st.isActive) { svImgs.forEach((im, k) => im.classList.toggle('on', k === i)); svN.textContent = String(i + 1).padStart(2, '0'); } } });
  gsap.from($$('h3,p,ul', s), { y: 40, opacity: 0, duration: 1.1, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 78%' } });
});

/* spaces: horizontal on desktop */
const mm = gsap.matchMedia();
mm.add('(min-width: 901px)', () => {
  const row = $('#spRow'), pin = $('.sp-pin');
  const dist = () => Math.max(0, row.scrollWidth + parseFloat(getComputedStyle(pin).paddingLeft) - innerWidth);
  const tw = gsap.to(row, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: { trigger: '.spaces', start: 'top top', end: () => '+=' + dist(), pin: '.sp-pin', scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: s => gsap.set('#spBar', { scaleX: s.progress }) }
  });
  $$('.sp-img img').forEach(img => gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.closest('.sp-card'), containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } }));
  return () => {};
});
mm.add('(max-width: 900px)', () => {
  $$('.sp-card').forEach(c => gsap.from(c, { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 90%' } }));
});

/* materials */
$$('.mt-col').forEach(c => gsap.fromTo($('img', c), { yPercent: -+c.dataset.speed }, { yPercent: +c.dataset.speed, ease: 'none', scrollTrigger: { trigger: '.materials', start: 'top bottom', end: 'bottom top', scrub: true } }));
$$('.mw').forEach(w => gsap.fromTo(w, { xPercent: +w.dataset.x, opacity: .15 }, { xPercent: -+w.dataset.x * .4, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.materials', start: 'top 85%', end: 'center 40%', scrub: true } }));
gsap.from('.mt-note', { y: 30, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.mt-note', start: 'top 92%' } });

/* process */
gsap.to('#prLine', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.pr-steps', start: 'top 70%', end: 'bottom 60%', scrub: true } });
$$('.pr-step').forEach(s => {
  ScrollTrigger.create({ trigger: s, start: 'top 68%', onEnter: () => s.classList.add('on'), onLeaveBack: () => s.classList.remove('on') });
  gsap.from(s.children[1], { y: 30, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 85%' } });
});

/* contact */
gsap.from('.ct-form', { y: 50, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.ct-form', start: 'top 88%' } });
gsap.fromTo('.ct-bg img', { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'bottom top', scrub: true } });
gsap.from('.foot-big', { yPercent: 40, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'top 40%', scrub: true } });

/* ---------- form: sends to WhatsApp ---------- */
const form = $('#ctForm'), note = $('#ctNote');
form.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(form); let ok = true;
  [['name', '#fName'], ['phone', '#fPhone'], ['type', '#fType']].forEach(([k, sel]) => {
    const v = (f.get(k) || '').toString().trim(); const bad = !v || (k === 'phone' && v.replace(/\D/g, '').length < 7);
    $(sel).closest('.fl').classList.toggle('err', bad); $(sel).setAttribute('aria-invalid', String(bad)); if (bad) ok = false;
  });
  if (!ok) { const first = $('.fl.err input,.fl.err select', form); if (first) first.focus({ preventScroll: true }); note.textContent = 'Please add your name, a valid phone number and the project type.'; note.className = 'ct-note bad'; return; }
  const msg = `Hello AMS, I would like to discuss a project.\nName: ${f.get('name')}\nPhone: ${f.get('phone')}\nProject: ${f.get('type')}${(f.get('message') || '').toString().trim() ? '\nDetails: ' + f.get('message') : ''}`;
  const url = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
  /* open exactly once in a new tab; only fall back to this tab if the popup was truly blocked */
  let w = null;
  try { w = window.open(url, '_blank'); } catch (err) { w = null; }
  if (w) { try { w.opener = null; } catch (err) {} }
  else location.href = url;
  note.textContent = 'Thank you. Your enquiry is ready in WhatsApp, just press send.'; note.className = 'ct-note ok';
});
$$('.fl input,.fl select').forEach(i => ['input', 'change'].forEach(ev => i.addEventListener(ev, () => { i.closest('.fl').classList.remove('err'); i.removeAttribute('aria-invalid'); })));

/* ---------- map: loads on tap, or once the visitor pauses near it ---------- */
const mapBox = $('.ct-map'); let mapDone = false, mapIdle = 0;
function loadMap() {
  if (mapDone) return; mapDone = true; mapBox.classList.add('loading');
  const f = document.createElement('iframe');
  f.title = 'AMS Interior Design and Contracting on Google Maps';
  f.src = 'https://maps.google.com/maps?q=25.1849235,55.2769027&z=16&output=embed';
  f.referrerPolicy = 'no-referrer-when-downgrade';
  /* keep the placeholder up a little after load so the cream tile backdrop never shows */
  f.addEventListener('load', () => setTimeout(() => { mapBox.classList.add('on'); mapBox.classList.remove('loading'); }, 1400));
  mapBox.prepend(f);
}
$('#mapLoad').addEventListener('click', loadMap);
new IntersectionObserver(es => es.forEach(e => {
  clearTimeout(mapIdle);
  if (e.isIntersecting) { const wait = () => { mapIdle = setTimeout(() => Math.abs(lenis.velocity || 0) < .1 ? loadMap() : wait(), 1500); }; wait(); }
}), { threshold: .4 }).observe(mapBox);

/* ---------- ticker: only animates while on screen ---------- */
const ticker = $('.ticker');
if (ticker && !REDUCED) new IntersectionObserver(es => es.forEach(e => ticker.classList.toggle('on', e.isIntersecting)), { rootMargin: '60px 0px' }).observe(ticker);

/* ---------- lightbox ---------- */
const lb = $('#lb'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
$$('.sp-card').forEach(c => c.addEventListener('click', () => {
  lbImg.src = c.dataset.full; lbImg.alt = c.dataset.cap; lbCap.textContent = c.dataset.cap;
  lb.classList.add('on'); lb.setAttribute('aria-hidden', 'false'); lenis.stop();
}));
function closeLb() { lb.classList.remove('on'); lb.setAttribute('aria-hidden', 'true'); lenis.start(); }
$('#lbX').addEventListener('click', closeLb);
lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { closeLb(); closeMenu(); } });

addEventListener('load', () => { rSize(); ScrollTrigger.refresh(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => rSize());

/* warm the services frame images before they are needed */
(function(){var f=document.querySelector('.sv-frame');if(!f||!('IntersectionObserver' in window))return;
var io=new IntersectionObserver(function(e){if(e.some(function(x){return x.isIntersecting})){f.querySelectorAll('img').forEach(function(i){i.loading='eager'});io.disconnect()}},{rootMargin:'900px 0px'});io.observe(f)})();
