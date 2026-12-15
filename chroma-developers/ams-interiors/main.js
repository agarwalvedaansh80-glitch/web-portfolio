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
   HERO: 3D ring of arched panels
   ================================================================= */
const SPACES = [
  ['Living room', 'Residential'], ['Family lounge', 'Residential'], ['Primary suite', 'Residential'], ['Sitting room', 'Villa'],
  ['Powder room', 'Custom vanity'], ['Formal living', 'Villa'], ['Reception', 'Residential'], ['Guest suite', 'Villa'],
  ['Media lounge', 'Residential'], ['Bedroom', 'Apartment'], ['Vanity and joinery', 'Custom joinery'], ['Dining room', 'Villa']
];
const rc = $('#ring');
const LOW = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
const rr = new THREE.WebGLRenderer({ canvas: rc, antialias: FINE && !LOW, alpha: true, powerPreference: 'high-performance' });
rc.addEventListener('webglcontextlost', e => { e.preventDefault(); $('#hero').classList.add('nogl'); }, false);
rc.addEventListener('webglcontextrestored', () => { $('#hero').classList.remove('nogl'); rSize(); }, false);
rr.setClearColor(0x000000, 0);
const DPR = () => Math.min(devicePixelRatio || 1, LOW ? 1.25 : FINE ? 1.75 : innerWidth > 700 ? 1.25 : 1.4);
rr.setPixelRatio(DPR());
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(32, 1, .1, 100);
const group = new THREE.Group(); scene.add(group);
const N = SPACES.length, PW = 1.32, PH = 1.72, GAP = .34, R = N * (PW + GAP) / (Math.PI * 2);
const intro = { v: 0 };
const TL = new THREE.TextureLoader();
let loadedTex = 0;
const FRAG = `precision highp float;uniform sampler2D tex;uniform vec2 isz,psz;uniform float hov,inn,has;uniform vec3 bg,rim;varying vec2 vUv;varying float vF;
vec2 cover(vec2 uv,vec2 r,vec2 i){float rs=r.x/r.y,is=i.x/i.y;vec2 n=rs<is?vec2(i.x*r.y/i.y,r.y):vec2(r.x,i.y*r.x/i.x);vec2 o=(rs<is?vec2((n.x-r.x)/2.,0.):vec2(0.,(n.y-r.y)/2.))/n;return uv*r/n+o;}
void main(){
  vec2 p=(vUv-.5)*psz;vec2 s=psz*.5;float ar=s.x;float cy=s.y-ar;
  float d=p.y>cy?length(vec2(p.x,p.y-cy))-ar:max(abs(p.x)-s.x,-p.y-s.y);
  float aa=.006;float a=1.-smoothstep(-aa,aa,d);
  float edge=1.-smoothstep(0.,.028,abs(d+.03));
  vec2 uv=cover(vUv,psz,isz);uv=(uv-.5)*(1.-.06*hov)+.5;
  vec3 c=mix(bg*.92,texture2D(tex,uv).rgb,has);
  float f=gl_FrontFacing?smoothstep(-.2,.8,vF):0.;
  c=mix(bg,c,gl_FrontFacing?mix(.3,1.,f):.1);
  c+=rim*edge*(.35+.65*hov)*(gl_FrontFacing?1.:.3);
  float rev=step(1.-inn*1.1,vUv.y+.1);
  gl_FragColor=vec4(c,a*rev*smoothstep(0.,.25,inn));
}`;
const panels = SPACES.map((sp, i) => {
  const g = new THREE.PlaneGeometry(PW, PH, LOW ? 12 : MOBILE() ? 20 : 32, 1);
  const pos = g.attributes.position;
  for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), a = x / R; pos.setX(k, Math.sin(a) * R); pos.setZ(k, Math.cos(a) * R - R); }
  g.computeVertexNormals();
  const u = { tex: { value: null }, has: { value: 0 }, isz: { value: new THREE.Vector2(1, 1) }, psz: { value: new THREE.Vector2(PW, PH) }, hov: { value: 0 }, inn: { value: 0 }, bg: { value: new THREE.Color('#ece6dc') }, rim: { value: new THREE.Color('#c08a55') } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: `uniform float hov;varying vec2 vUv;varying float vF;void main(){vUv=uv;vec3 p=position+normal*hov*.22;vec4 mv=modelViewMatrix*vec4(p,1.);vF=normalize(normalMatrix*normal).z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: FRAG
  });
  const mesh = new THREE.Mesh(g, m);
  const th = i / N * Math.PI * 2;
  mesh.rotation.y = th; mesh.position.set(Math.sin(th) * R, Math.sin(th * 2) * .16, Math.cos(th) * R);
  mesh.userData = { sp, u, th };
  group.add(mesh);
  TL.load(`r/${String(i).padStart(2, '0')}.webp`, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(4, rr.capabilities.getMaxAnisotropy());
    u.tex.value = t; u.isz.value.set(t.image.width, t.image.height); u.has.value = 1; loadedTex++;
  }, undefined, () => loadedTex++);
  return mesh;
});
function rSize() {
  const w = rc.clientWidth, h = rc.clientHeight; rr.setPixelRatio(DPR()); rr.setSize(w, h, false);
  cam.aspect = w / h; cam.fov = w < 600 ? 50 : w < 1000 ? 42 : 32; cam.updateProjectionMatrix();
}
rSize();
let rzT; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { rSize(); ScrollTrigger.refresh(); }, 150); });

const rot = { a: 0, t: 0, v: 0 }, tilt = { x: 0, y: 0 };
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
  labelT = setTimeout(() => { $('#rlName').textContent = sp[0]; $('#rlMeta').textContent = sp[1]; el.classList.remove('swap'); }, 240);
}
function frontPanel() {
  let best = null, bd = 9;
  panels.forEach(pm => { const d = Math.abs(((pm.userData.th - rot.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); if (d < bd) { bd = d; best = pm; } });
  return best;
}
ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom top', onToggle: s => heroOn = s.isActive, onUpdate: s => heroP = s.progress });
let pageVisible = true; document.addEventListener('visibilitychange', () => pageVisible = !document.hidden);

gsap.ticker.add(() => {
  if (!heroOn || !pageVisible) return;
  const v = lenis.velocity || 0;
  if (!dragging) { rot.t += (REDUCED ? .0003 : .0016) + Math.abs(v) * .0004 + rot.v; rot.v *= .94; }
  rot.a += (rot.t - rot.a) * .05;
  group.rotation.y = -rot.a;
  const mx = mouse.x / innerWidth - .5, my = mouse.y / innerHeight - .5;
  tilt.x += ((FINE ? my * .06 : 0) - tilt.x) * .04; tilt.y += ((FINE ? mx * .05 : 0) - tilt.y) * .04;
  const mob = MOBILE(), w = innerWidth;
  group.rotation.x = .16 + tilt.x + heroP * .35;
  group.rotation.z = tilt.y * .3;
  group.position.y = (mob ? (innerHeight < 500 ? .75 : .35) : 1.25) + heroP * 1.4;
  group.position.x = mob ? 0 : (w > 1200 ? .4 : .2);
  const sc = (mob ? 1 : .9) + heroP * .25; group.scale.set(sc, sc, sc);
  cam.position.set(0, 1.5, (w < 600 ? 8.6 : mob ? (innerHeight < 500 ? 8.8 : 9.4) : w > 1700 ? 10.8 : 12.2) - heroP * 2);
  cam.lookAt(0, .45, 0);
  panels.forEach(pm => pm.userData.u.inn.value = gsap.utils.clamp(0, 1, intro.v * 1.7 - (pm.userData.th / (Math.PI * 2)) * .7));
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
  tl.to('#loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.05, ease: 'expo.inOut', onComplete: () => { $('#loader').remove(); document.body.classList.remove('loading'); lenis.start(); ScrollTrigger.refresh(); } })
    .to(intro, { v: 1, duration: 2.4, ease: 'power3.out' }, .45)
    .to('.hero-title .kt', { y: 0, duration: 1.3, ease: 'expo.out', stagger: .1 }, .55)
    .to('.hero-eyebrow', { opacity: 1, duration: .8 }, .8)
    .to('.hero-side > *', { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .08 }, .9)
    .fromTo('.hero-hint', { opacity: 0 }, { opacity: .8, duration: .8 }, 1.6)
    .to('.hero-hint', { opacity: 0, duration: .8 }, 4.2);
}
gsap.set('#loader', { clipPath: 'inset(0 0 0% 0)' });

/* hero copy out on scroll */
gsap.to('.hero-copy', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: '70% top', scrub: true } });
gsap.to('.hero-eyebrow,.ring-label', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: '10% top', end: '40% top', scrub: true } });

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
  gsap.from(s.children[1], { x: 30, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 85%' } });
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

addEventListener('load', () => ScrollTrigger.refresh());

/* warm the services frame images before they are needed */
(function(){var f=document.querySelector('.sv-frame');if(!f||!('IntersectionObserver' in window))return;
var io=new IntersectionObserver(function(e){if(e.some(function(x){return x.isIntersecting})){f.querySelectorAll('img').forEach(function(i){i.loading='eager'});io.disconnect()}},{rootMargin:'900px 0px'});io.observe(f)})();
