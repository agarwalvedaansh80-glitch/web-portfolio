import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WA = '971507822509';
const HAS_GSAP = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
if (FINE) document.documentElement.classList.add('fine');
$('#yr').textContent = new Date().getFullYear();
if (HAS_GSAP) gsap.registerPlugin(ScrollTrigger);

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!REDUCED && HAS_GSAP && typeof Lenis !== 'undefined') {
  lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); e.preventDefault(); closeMenu();
  const t = id === '#top' || id === '#' ? 0 : $(id);
  if (t === null) return;
  if (lenis) lenis.scrollTo(t, { duration: 1.4 });
  else if (t === 0) scrollTo(0, 0); else t.scrollIntoView();
});

/* ---------- menu ---------- */
const burger = $('#burger');
function closeMenu() { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Open menu'); lenis && lenis.start(); }
burger.addEventListener('click', () => {
  const o = document.body.classList.toggle('menu-open');
  burger.setAttribute('aria-expanded', String(o)); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
  lenis && (o ? lenis.stop() : lenis.start());
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

/* ---------- nav state ---------- */
const nav = $('#nav'); let lastY = 0;
function navState() {
  const y = scrollY;
  nav.classList.toggle('solid', y > 40);
  nav.classList.toggle('hide', y > lastY && y > 600 && !document.body.classList.contains('menu-open'));
  lastY = y;
}
addEventListener('scroll', navState, { passive: true }); navState();

/* ---------- cursor: dot inside ring ---------- */
if (FINE) {
  const cur = $('#cursor'), dot = $('.c-dot'), ring = $('.c-ring');
  const m = { x: innerWidth / 2, y: innerHeight / 2 }, r = { ...m };
  cur.style.opacity = '0';
  let raf = 0;
  const step = () => {
    r.x += (m.x - r.x) * .24; r.y += (m.y - r.y) * .24;
    dot.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
    ring.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
    raf = Math.abs(m.x - r.x) + Math.abs(m.y - r.y) > .2 ? requestAnimationFrame(step) : 0;
  };
  addEventListener('pointermove', e => { m.x = e.clientX; m.y = e.clientY; cur.style.opacity = '1'; if (!raf) raf = requestAnimationFrame(step); }, { passive: true });
  document.addEventListener('pointerover', e => {
    const t = e.target.closest && e.target.closest('a,button,select,input,textarea,label,[data-cursor]');
    cur.classList.toggle('hover', !!t);
  });
  document.addEventListener('pointerleave', () => cur.style.opacity = '0');
  document.addEventListener('pointerenter', () => cur.style.opacity = '1');
}

/* ---------- magnetic buttons ---------- */
if (FINE && HAS_GSAP && !REDUCED) $$('.magnetic').forEach(b => {
  b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .22, y: (e.clientY - r.top - r.height / 2) * .3, duration: .5, ease: 'power3.out' }); });
  b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: .8, ease: 'elastic.out(1,.45)' }));
});

/* ---------- rotating word ---------- */
{
  const words = $$('#rot b'); let i = 0; words[0].classList.add('on');
  if (!REDUCED) setInterval(() => {
    if (document.hidden) return;
    const a = words[i]; i = (i + 1) % words.length; const b = words[i];
    a.classList.remove('on'); a.classList.add('out');
    b.classList.remove('out'); b.style.transition = 'none'; b.style.transform = 'translateY(110%)';
    b.offsetHeight; b.style.transition = ''; b.style.transform = ''; b.classList.add('on');
    setTimeout(() => { a.style.transition = 'none'; a.classList.remove('out'); a.offsetHeight; a.style.transition = ''; }, 800);
  }, 2400);
}

/* =================================================================
   HERO: tilted orbit of framed room panels (WebGL)
   ================================================================= */
const heroEl = $('#hero'), canvas = $('#ring');
const SMALL = Math.min(innerWidth, innerHeight) < 600;
const LOW = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
let tier = LOW ? 1 : 2;
const ring = { ok: false };
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
const hp = { v: 0 }; /* hero scroll progress */
const intro = { v: REDUCED ? 1 : 0 };

function webglOK() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }

if (!webglOK()) heroEl.classList.add('nogl');
else initRing();

function initRing() {
  let rr;
  try { rr = new THREE.WebGLRenderer({ canvas, antialias: !SMALL && !LOW, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { heroEl.classList.add('nogl'); return; }
  let lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; heroEl.classList.add('nogl'); stop(); }, false);
  canvas.addEventListener('webglcontextrestored', () => { lost = false; heroEl.classList.remove('nogl'); size(); kick(); }, false);
  rr.setClearColor(0x000000, 0);
  /* tier 2 full, tier 1 capped at 1x with no light sweep or drift, tier 0 renders below 1x at 30 fps */
  const DPR = () => tier === 0 ? .75 : Math.min(devicePixelRatio || 1, tier === 1 ? 1 : (FINE ? 1.75 : 1.5));

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
  const stage = new THREE.Group(), orbit = new THREE.Group();
  stage.add(orbit); scene.add(stage);

  const N = 12, PW = 1, PH = 4 / 3, GAP = .22, R = N * (PW + GAP) / (Math.PI * 2);
  const shared = {
    bg: { value: new THREE.Color('#1c1916') }, cu: { value: new THREE.Color('#d08a68') },
    fogN: { value: 1 }, fogF: { value: 1 }, psz: { value: new THREE.Vector2(PW, PH) }, sweep: { value: -1 }
  };
  const TEX = ['sam', 'pler2D'].join(''); /* GLSL texture type */
  const VERT = `varying vec2 vUv;varying float vD,vL;
  void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);
  vL=dot(n,normalize(vec3(-.4,.35,.85)));vD=-mv.z;gl_Position=projectionMatrix*mv;}`;
  const FRAG = `precision highp float;
  uniform ${TEX} tA,tB;uniform float hA,hB,rise,fogN,fogF,sweep;uniform vec3 bg,cu;uniform vec2 psz;
  varying vec2 vUv;varying float vD,vL;
  void main(){
    vec2 p=(vUv-.5)*psz;float rad=.045;vec2 q=abs(p)-(psz*.5-rad);
    float d=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;
    if(d>0.)discard;
    if(vUv.y>rise)discard;
    bool fr=gl_FrontFacing;vec2 uv=vUv;if(!fr)uv.x=1.-uv.x;
    vec3 c=fr?mix(bg,texture2D(tA,uv).rgb,hA):mix(bg,texture2D(tB,uv).rgb,hB);
    float lit=mix(.9,1.14,clamp(vL*.5+.5,0.,1.));
    c*=lit*(fr?1.:.84);
    c=mix(c,c*vec3(1.06,.98,.9),.5);
    float frame=1.-smoothstep(0.,.0045,abs(d+.038));
    float edge=1.-smoothstep(0.,.01,abs(d));
    c=mix(c,cu*1.05,frame*.85);c=mix(c,cu*.7,edge*.6);
    float sw=exp(-pow((vUv.x*.6+vUv.y-sweep)*7.,2.));c+=vec3(1.,.9,.8)*sw*.07;
    float lip=1.-smoothstep(0.,.02,rise-vUv.y);c=mix(c,cu*1.3,lip*step(rise,.999));
    float fog=smoothstep(fogN,fogF,vD);c=mix(c,bg,fog*.5);
    gl_FragColor=vec4(c,1.);
  }`;

  const SEG = LOW || SMALL ? 10 : 18;
  const geo = new THREE.PlaneGeometry(PW, PH, SEG, 1);
  { const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), a = x / R; pos.setX(k, Math.sin(a) * R); pos.setZ(k, Math.cos(a) * R - R); }
    geo.computeVertexNormals(); }

  const panels = [], texs = new Array(N).fill(null);
  const TL = new THREE.TextureLoader();
  for (let i = 0; i < N; i++) {
    const u = { tA: { value: null }, tB: { value: null }, hA: { value: 0 }, hB: { value: 0 }, rise: { value: REDUCED ? 1.001 : 0 }, ...shared };
    const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: FRAG });
    const mesh = new THREE.Mesh(geo, mat);
    const th = i / N * Math.PI * 2;
    mesh.userData = { u, th, y: Math.sin(th * 3) * .16 };
    mesh.rotation.y = th; mesh.position.set(Math.sin(th) * R, mesh.userData.y, Math.cos(th) * R);
    orbit.add(mesh); panels.push(mesh);
  }
  const BACK = i => (i + 5) % N;
  function setTex(i, t) {
    texs[i] = t;
    panels.forEach((m, k) => {
      if (k === i) { m.userData.u.tA.value = t; m.userData.u.hA.value = 1; }
      if (BACK(k) === i) { m.userData.u.tB.value = t; m.userData.u.hB.value = 1; }
    });
    if (!running) renderOnce();
  }
  const suffix = SMALL ? '-m' : '';
  for (let i = 0; i < N; i++) {
    TL.load(`r/${String(i).padStart(2, '0')}${suffix}.webp`, t => {
      t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = Math.min(4, rr.capabilities.getMaxAnisotropy());
      setTex(i, t);
    });
  }

  /* layout: fit the orbit to the free space */
  let W = 1, H = 1;
  function size() {
    W = heroEl.clientWidth; H = heroEl.clientHeight;
    rr.setPixelRatio(DPR()); rr.setSize(W, H, false);
    cam.aspect = W / H;
    const land = W / H > 1.25, portrait = W / H < .9;
    const span = 2 * R + PW * 1.1, ringH = 3.4; /* projected ring size in world units */
    const tv = Math.tan(cam.fov * Math.PI / 360);
    /* free box for the ring, in CSS px: right of the measured text on wide screens, above the copy otherwise */
    const copy = $('.hero-copy'), hr = heroEl.getBoundingClientRect(), navH = 70;
    let bx0, bx1, by0, by1, kw = 1;
    if (land) {
      let right = 0; const rg = document.createRange();
      const tw = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        if (!n.textContent.trim()) continue; rg.selectNodeContents(n);
        [...rg.getClientRects()].forEach(r => { if (r.width) right = Math.max(right, r.right - hr.left); });
      }
      $$('.btn,.rot', copy).forEach(b => { const r = b.getBoundingClientRect(); right = Math.max(right, r.right - hr.left); });
      bx0 = right + Math.max(16, W * .03); bx1 = W - 8; by0 = navH - 10; by1 = H - 34; kw = .92;
    } else {
      bx0 = 0; bx1 = W; by0 = navH - 4; by1 = Math.max(by0 + 120, copy.offsetTop - 8); kw = portrait && W < 600 ? 1.5 : 1;
    }
    const bw = Math.max(80, bx1 - bx0), bh = by1 - by0;
    const dist = Math.max(span * 1.18 * H / (2 * tv * bw * kw), ringH * H / (2 * tv * bh), 6);
    cam.userData.dist = dist;
    shared.fogN.value = dist - R * .4; shared.fogF.value = dist + R * 1.3;
    const k = 2 * tv * dist / H; /* world units per px */
    const ringPx = ringH / k;
    const cy = land ? (by0 + by1) / 2 : by0 + bh / 2 - Math.max(0, bh - ringPx) * .32;
    stage.position.x = ((bx0 + bx1) / 2 - W / 2) * k;
    stage.position.y = -(cy - H / 2) * k - .25;
    cam.updateProjectionMatrix();
    if (!running) renderOnce();
  }
  addEventListener('resize', () => { clearTimeout(size.t); size.t = setTimeout(size, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => size());

  /* animation state */
  let rot = REDUCED ? .35 : -1.2, vel = 0;
  const clock = new THREE.Clock();
  function update(dt, t) {
    const p = hp.v;
    if (!REDUCED) {
      vel += ((.11 + p * .5) - vel) * Math.min(1, dt * 2);
      rot += vel * dt;
      mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 3); mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 3);
    }
    orbit.rotation.y = rot;
    stage.rotation.x = .2 + mouse.y * .06 - p * .1;
    stage.rotation.z = -.07 + mouse.x * .03;
    stage.rotation.y = mouse.x * .08;
    const d = cam.userData.dist || 10;
    cam.position.set(0, .9 + p * .6, d * (1 - p * .16));
    cam.lookAt(0, 0, 0);
    panels.forEach((m, i) => {
      const local = Math.min(1, Math.max(0, intro.v * 1.6 - i / N * .6));
      m.userData.u.rise.value = REDUCED ? 1.001 : local >= 1 ? 1.001 : local;
      m.position.y = m.userData.y + (REDUCED || tier < 2 ? 0 : Math.sin(t * .6 + m.userData.th * 2) * .04);
    });
    shared.sweep.value = REDUCED || tier < 2 ? -1 : ((t * .18) % 2.6) - .5;
  }
  function renderOnce() { if (lost) return; update(0, clock.elapsedTime); rr.render(scene, cam); }

  /* loop that only runs while the hero is on screen and the tab is visible */
  let running = false, raf = 0, inView = true, acc = 0, frames = 0, last = performance.now();
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (tier === 0 && now - last < 30) return; /* lightest tier: about 30 fps */
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    update(dt, now / 1000); rr.render(scene, cam);
    /* adaptive quality: step down if frames run slow */
    if (tier > 0) {
      acc += dt; frames++;
      if (frames >= 90) {
        const avg = acc / frames * 1000; acc = 0; frames = 0;
        if (avg > 24) { tier--; rr.setPixelRatio(DPR()); rr.setSize(W, H, false); heroEl.dataset.tier = tier; }
      }
    }
  }
  function start() { if (running || REDUCED || lost || !inView || document.hidden) return; running = true; last = performance.now(); acc = 0; frames = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function kick() { REDUCED ? renderOnce() : start(); }
  new IntersectionObserver(es => { inView = es[0].isIntersecting; inView ? start() : stop(); }, { threshold: 0 }).observe(heroEl);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  if (FINE && !REDUCED) heroEl.addEventListener('pointermove', e => { mouse.tx = e.clientX / W * 2 - 1; mouse.ty = e.clientY / H * 2 - 1; }, { passive: true });

  heroEl.dataset.tier = tier;
  window.__ringTier = v => { tier = v; rr.setPixelRatio(DPR()); rr.setSize(W, H, false); heroEl.dataset.tier = tier; };
  size();
  ring.ok = true;
  ring.intro = () => {
    if (REDUCED || !HAS_GSAP) { intro.v = 1; renderOnce(); return; }
    gsap.to(intro, { v: 1, duration: 2.6, ease: 'power3.inOut' });
    gsap.to({ x: 0 }, { x: 1, duration: 2.4, ease: 'power3.out', onUpdate() { rot = -1.2 + this.targets()[0].x * 1.2; } });
  };
  kick();
}

/* =================================================================
   SCROLL MOTION
   ================================================================= */
function splitWords(el) {
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
          const o = document.createElement('span'); o.className = 'w';
          const i = document.createElement('span'); i.textContent = w; o.appendChild(i); frag.appendChild(o);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(el);
}

if (HAS_GSAP && !REDUCED) {
  /* hero intro */
  gsap.from('.hero-title .ln>span', { yPercent: 110, duration: 1.3, ease: 'power4.out', stagger: .1, delay: .25 });
  gsap.from('.eyebrow,.hero-row,.hero-meta', { opacity: 0, y: 20, duration: 1, ease: 'power3.out', stagger: .12, delay: .7 });
  gsap.from('.hero-word span', { yPercent: 40, opacity: 0, duration: 1.8, ease: 'power3.out', stagger: .08, delay: .1 });
  ring.intro && ring.intro();

  /* hero scroll: kinetic letters drift apart, copy lifts, orbit speeds up */
  ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true, onUpdate: s => { hp.v = s.progress; } });
  $$('.hero-word span').forEach((s, i) => gsap.to(s, { yPercent: [-30, 20, -50, 10][i], xPercent: (i - 1.5) * 18, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } }));
  gsap.to('.hero-copy', { y: -80, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: '20% top', end: '80% top', scrub: true } });

  /* split headings */
  $$('.split').forEach(h => {
    splitWords(h);
    gsap.from($$('.w>span', h), { yPercent: 110, duration: 1.1, ease: 'power4.out', stagger: .06, scrollTrigger: { trigger: h, start: 'top 85%' } });
  });

  /* statement: words light up with scroll */
  const st = $('#statement');
  st.innerHTML = st.textContent.trim().split(/\s+/).map(w => `<span class="sw">${w}</span>`).join(' ');
  const sws = $$('.sw', st);
  ScrollTrigger.create({ trigger: st, start: 'top 80%', end: 'bottom 45%', scrub: true, onUpdate: s => {
    const n = Math.round(s.progress * sws.length); sws.forEach((w, i) => { w.style.opacity = i < n ? 1 : .16; });
  } });

  gsap.fromTo('.studio-img', { clipPath: 'inset(18% 12% 18% 12%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '.studio-img', start: 'top 90%', end: 'top 35%', scrub: true } });
  gsap.fromTo('.studio-img img', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.studio-img', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.fact', { y: 30, opacity: 0, duration: .9, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: '.studio-facts', start: 'top 88%' } });

  /* services: horizontal track on wide screens */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    const track = $('#svcTrack');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#svcPin', start: 'top 12%', end: () => '+=' + dist(), pin: true, scrub: .6, invalidateOnRefresh: true, anticipatePin: 1 } });
  });
  mm.add('(max-width: 900px)', () => {
    $$('.svc').forEach(s => gsap.from(s, { y: 50, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 88%' } }));
  });

  /* offer: count up */
  const cnt = $('#count'), cv = { v: 0 };
  gsap.to(cv, { v: 30, duration: 1.8, ease: 'power2.out', onUpdate: () => { cnt.textContent = Math.round(cv.v); }, scrollTrigger: { trigger: '.offer', start: 'top 70%' } });
  gsap.from('.offer-copy>*', { y: 30, opacity: 0, duration: .9, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: '.offer-copy', start: 'top 85%' } });

  /* work: staggered reveal */
  $$('.wk').forEach((w, i) => {
    gsap.from(w, { y: 70, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: w, start: 'top 92%' } });
  });

  /* process bar */
  gsap.to('#procFill', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 70%', end: 'bottom 60%', scrub: true } });
  $$('.step').forEach(s => gsap.from(s, { opacity: 0, x: 30, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 88%' } }));

  /* contact + footer */
  gsap.from('.ct-form', { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.ct-form', start: 'top 90%' } });
  gsap.fromTo('.foot-big', { yPercent: 35 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  addEventListener('load', () => ScrollTrigger.refresh());
} else {
  ring.intro && ring.intro();
  $('#procFill').style.transform = 'scaleX(1)';
}

/* ---------- form: opens WhatsApp once, in a new tab ---------- */
const form = $('#ctForm'), note = $('#ctNote');
form.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(form); let ok = true;
  [['name', '#fName'], ['phone', '#fPhone'], ['type', '#fType']].forEach(([k, sel]) => {
    const v = (f.get(k) || '').toString().trim();
    const bad = !v || (k === 'phone' && v.replace(/\D/g, '').length < 7);
    $(sel).closest('.fl').classList.toggle('err', bad); $(sel).setAttribute('aria-invalid', String(bad)); if (bad) ok = false;
  });
  if (!ok) {
    const first = $('.fl.err input,.fl.err select', form); if (first) first.focus({ preventScroll: true });
    note.textContent = 'Please add your name, a valid phone number and the project type.'; note.className = 'ct-note bad'; return;
  }
  const area = (f.get('area') || '').toString().trim(), msgT = (f.get('message') || '').toString().trim();
  const msg = `Hello Make Studio, I would like to discuss a project.\nName: ${f.get('name')}\nPhone: ${f.get('phone')}\nProject: ${f.get('type')}${area ? '\nArea: ' + area + ' sq ft' : ''}${msgT ? '\nDetails: ' + msgT : ''}`;
  const url = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
  let w = null;
  try { w = window.open(url, '_blank'); } catch (err) { w = null; }
  if (w) { try { w.opener = null; } catch (err) {} }
  else location.href = url;
  note.textContent = 'Thank you. Your enquiry is ready in WhatsApp, just press send.'; note.className = 'ct-note ok';
});
$$('.fl input,.fl select').forEach(i => ['input', 'change'].forEach(ev => i.addEventListener(ev, () => { i.closest('.fl').classList.remove('err'); i.removeAttribute('aria-invalid'); })));

/* ---------- map: loads on tap ---------- */
$('#mapBtn').addEventListener('click', () => {
  const box = $('#ctMap'); if ($('iframe', box)) return;
  const f = document.createElement('iframe');
  f.title = 'Make Studio Interiors on Google Maps';
  f.src = 'https://maps.google.com/maps?q=25.2544415,55.337373&z=16&output=embed';
  f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
  box.prepend(f); $('#mapBtn').remove();
});
