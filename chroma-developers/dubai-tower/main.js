(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const COARSE = matchMedia('(pointer:coarse)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHONE = COARSE && Math.min(innerWidth, innerHeight) < 600;
const DPR_CAP = PHONE ? 1.5 : 1.75;
const SMALL_TEX = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, DPR_CAP) < 1500;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
if (FINE) document.documentElement.classList.add('fine');
$('#yr').textContent = new Date().getFullYear();
const ready = () => dispatchEvent(new Event('qamira-ready'));
let revealed = document.documentElement.classList.contains('revealed');
let revealAt = revealed ? 0 : -1;
addEventListener('qamira-reveal', () => { revealed = true; revealAt = performance.now(); });
if (revealed) revealAt = performance.now();

/* ---------- cursor: dot inside ring ---------- */
if (FINE) {
  const cur = $('#cursor'), dot = $('.c-dot'), ring = $('.c-ring');
  const m = { x: -100, y: -100 }, r = { ...m };
  cur.style.opacity = '0';
  let raf = 0;
  const step = () => {
    r.x += (m.x - r.x) * .3; r.y += (m.y - r.y) * .3;
    dot.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
    ring.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
    raf = Math.abs(m.x - r.x) + Math.abs(m.y - r.y) > .2 ? requestAnimationFrame(step) : 0;
  };
  addEventListener('pointermove', e => { m.x = e.clientX; m.y = e.clientY; cur.style.opacity = '1'; if (!raf) raf = requestAnimationFrame(step); }, { passive: true });
  document.addEventListener('pointerover', e => { const t = e.target.closest && e.target.closest('a,button,.intro'); cur.classList.toggle('hover', !!t); });
  document.addEventListener('pointerleave', () => cur.style.opacity = '0');
}

/* ---------- nav, menu, anchors ---------- */
const nav = $('#nav'), burger = $('#burger'), menu = $('#menu');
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

/* ---------- reveals ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
$$('.reveal,.reveal-img').forEach(el => io.observe(el));

/* ---------- scroll driven bits (parallax, nav) ---------- */
const parEls = $$('[data-par]');
const scrollHooks = [];
let scrollQueued = false;
function onScroll() {
  scrollQueued = false;
  const vh = innerHeight;
  nav.classList.toggle('solid', scrollY > 30);
  if (!REDUCED) for (const el of parEls) {
    const b = el.parentElement.getBoundingClientRect();
    if (b.bottom < -50 || b.top > vh + 50) continue;
    const t = (b.top + b.height / 2 - vh / 2) / (vh + b.height);
    el.style.transform = `translate3d(0,${(t * -9).toFixed(2)}%,0)`;
  }
  heroScroll = clamp(scrollY / Math.max(1, vh), 0, 1);
  for (const f of scrollHooks) f(vh);
}
let heroScroll = 0;
addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* =================================================================
   WebGL: full screen hero shader (depth parallax and light sweep)
   ================================================================= */
const S2D = 'sam' + 'pler2D';
const VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';
const COMMON = `precision highp float;varying vec2 vUv;uniform vec2 uRes;uniform float uTime;
vec2 coverUv(vec2 uv,float ia,vec2 focus,float zoom){float ca=uRes.x/uRes.y;vec2 s=ca>ia?vec2(1.0,ia/ca):vec2(ca/ia,1.0);vec2 o=(1.0-s)*focus;vec2 b=uv*s+o;vec2 c=0.5*s+o;return (b-c)/zoom+c;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.0,a=0.5;for(int k=0;k<4;k++){v+=a*vnoise(p);p*=2.03;a*=0.5;}return v;}
`;
const HERO_FS = COMMON + `uniform ${S2D} uTex;uniform float uImgA;uniform vec2 uFocus;uniform float uReveal;uniform float uScroll;uniform vec2 uMouse;
void main(){
  float zoom=1.02+0.1*(1.0-uReveal)+0.014*sin(uTime*0.09)+0.08*uScroll;
  vec2 iuv=coverUv(vUv,uImgA,uFocus,zoom);
  float vy=1.0-iuv.y;
  float near=smoothstep(0.62,1.0,vy);
  float tower=smoothstep(0.50,0.56,iuv.x)*(1.0-smoothstep(0.74,0.80,iuv.x))*(1.0-smoothstep(0.84,0.9,vy));
  float palms=smoothstep(0.8,0.92,iuv.x);
  float depth=max(max(near*0.9,tower*0.55),palms*0.75);
  iuv+=uMouse*(depth-0.25)*0.012;
  float water=smoothstep(0.6,0.68,vy)*(1.0-smoothstep(0.42,0.56,iuv.x));
  iuv.x+=sin(vy*260.0-uTime*1.3)*0.0011*water*(0.4+vy);
  iuv.y+=sin(iuv.x*120.0+uTime*0.9)*0.0006*water;
  vec3 col=texture2D(uTex,iuv).rgb;
  float lum=dot(col,vec3(0.299,0.587,0.114));
  float diag=iuv.x*0.75+vy*0.45;
  float pp=mod(uTime*0.05,2.2)-0.5;
  float band=exp(-pow((diag-pp)/0.06,2.0));
  col+=band*smoothstep(0.3,0.85,lum)*vec3(1.0,0.78,0.5)*0.2;
  col=mix(col,col*vec3(1.05,0.99,0.92),0.55);
  col=(col-0.5)*1.04+0.5;
  float vig=length((vUv-0.5)*vec2(1.0,0.85));
  col*=1.0-0.32*smoothstep(0.35,0.9,vig);
  col*=smoothstep(0.0,0.55,uReveal)*(1.0-0.5*uScroll);
  gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
}`;


function loadImg(src) {
  return new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
const PHONE_W = Math.min(innerWidth, innerHeight) <= 640;
const HI_DPR = (devicePixelRatio || 1) >= 2.5;
const texSrc = n => `img/${n}${PHONE_W ? (HI_DPR ? '' : '-l') : SMALL_TEX ? '-m' : ''}.webp`;

function makeStage(canvas, fs, texNames, setUniforms, opts) {
  const st = { canvas, gl: null, prog: null, tex: [], imgs: [], loc: {}, running: false, visible: false, lost: false, raf: 0,
    dpr: Math.min(devicePixelRatio || 1, DPR_CAP), q: 0, acc: 0, n: 0, warm: 0, last: 0, t: 0, ok: false };
  const levels = [1, 0.85, 0.72, 0.6].map(k => Math.max(0.6, st.dpr * k)).filter((v, i, a) => i === 0 || v < a[i - 1] - 0.01);
  function init() {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('no gl');
    st.gl = gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(p); st.prog = p;
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    st.loc = {};
    for (const u of ['uRes', 'uTime', 'uTex', 'uA', 'uB', 'uImgA', 'uFocus', 'uReveal', 'uScroll', 'uMouse', 'uProg']) st.loc[u] = gl.getUniformLocation(p, u);
    st.tex = st.imgs.map(im => upload(im));
  }
  function upload(im) {
    const gl = st.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = levels[st.q];
    const W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }
  function draw(now) {
    if (!st.ok || st.lost) return;
    const gl = st.gl; size();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(st.loc.uRes, canvas.width, canvas.height);
    gl.uniform1f(st.loc.uTime, st.t);
    gl.uniform1f(st.loc.uImgA, st.imgs[0].naturalWidth / st.imgs[0].naturalHeight);
    setUniforms(gl, st, now);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function loop(now) {
    st.raf = 0; if (!st.running) return;
    const dt = Math.min(0.05, st.last ? (now - st.last) / 1000 : 0.016); st.last = now; st.t += dt;
    draw(now);
    if (++st.warm > 40) {
      st.acc += dt; st.n++;
      if (st.n >= 45) { const avg = st.acc / st.n; st.acc = 0; st.n = 0; if (avg > 0.022 && st.q < levels.length - 1) st.q++; }
    }
    st.raf = requestAnimationFrame(loop);
  }
  st.start = () => { if (REDUCED || !st.ok || st.lost || st.running || !st.visible || document.hidden) return; st.running = true; st.last = 0; st.raf = requestAnimationFrame(loop); };
  st.stop = () => { st.running = false; if (st.raf) cancelAnimationFrame(st.raf); st.raf = 0; };
  st.draw = draw;
  st.boot = async () => {
    try {
      st.imgs = await Promise.all(texNames.map(n => loadImg(texSrc(n))));
      init(); st.ok = true; draw(performance.now());
      canvas.classList.add('on'); if (opts && opts.onReady) opts.onReady();
      st.start();
    } catch (e) { st.ok = false; canvas.classList.remove('on'); if (opts && opts.onFail) opts.onFail(); }
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); st.lost = true; st.stop(); canvas.classList.remove('on'); }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    try { st.lost = false; init(); canvas.classList.add('on'); draw(performance.now()); st.start(); } catch (e) { canvas.classList.remove('on'); }
  }, false);
  new IntersectionObserver(es => { st.visible = es[0].isIntersecting; st.visible ? st.start() : st.stop(); }, { rootMargin: '60px 0px' }).observe(opts.observe || canvas);
  return st;
}

/* hero */
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
if (FINE) addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });
let heroStage = null;
function heroFocus() { return innerWidth / innerHeight < 0.8 ? [0.8, 0.5] : [0.72, 0.5]; }
const heroImgEl = $('.hero-img');
function readyWhenImg() { if (heroImgEl.complete) ready(); else heroImgEl.addEventListener('load', ready, { once: true }); heroImgEl.addEventListener('error', ready, { once: true }); }

if (!REDUCED) {
  heroStage = makeStage($('#heroGl'), HERO_FS, ['tower-hero'], (gl, st, now) => {
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    const f = heroFocus();
    gl.uniform2f(st.loc.uFocus, f[0], 1 - f[1]);
    const rv = revealAt < 0 ? 0 : clamp((now - revealAt) / 2600, 0, 1);
    gl.uniform1f(st.loc.uReveal, 1 - Math.pow(1 - rv, 3));
    gl.uniform1f(st.loc.uScroll, heroScroll);
    gl.uniform2f(st.loc.uMouse, mouse.x, mouse.y);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.tex[0]); gl.uniform1i(st.loc.uTex, 0);
  }, { observe: $('#hero') });
  readyWhenImg();
  /* compile the hero shader once the opening screen has gone, so the opening stays light */
  if (revealed) heroStage.boot(); else addEventListener('qamira-reveal', () => setTimeout(() => heroStage.boot(), 60), { once: true });

  document.addEventListener('visibilitychange', () => {
    document.hidden ? heroStage.stop() : heroStage.start();
  });
} else {
  readyWhenImg();
}
/* =================================================================
   INTO QAMIRA: one continuous camera flight, marina to pool terrace.
   Pure scale and opacity on composited layers: never warps, never morphs.
   ================================================================= */
{
  const sec = $('#journey'), frames = $$('.jr-frame'), caps = $$('.jcap'), steps = $$('.jr-steps li'), bar = $('#jrBar'), flash = $('#jrFlash');
  const N = frames.length, SPAN = N - 1 + 0.45;
  frames.forEach(fr => {
    const img = fr.firstElementChild, o = `${fr.dataset.fx}% ${fr.dataset.fy}%`;
    img.style.objectPosition = o; img.style.transformOrigin = o;
  });
  let loaded = false;
  const load = () => {
    if (loaded) return; loaded = true;
    frames.forEach(fr => {
      const img = fr.firstElementChild; img.sizes = img.dataset.sizes; img.srcset = img.dataset.srcset; img.src = img.dataset.src;
      /* decode off the main thread ahead of time, so the first zoom into each room never stalls */
      if (img.decode) img.decode().catch(() => {});
    });
  };
  let target = 0, cur = -1, raf = 0, inView = false, capK = -1;
  const read = vh => { const r = sec.getBoundingClientRect(); target = clamp(-r.top / Math.max(1, r.height - vh), 0, 1) * SPAN; };
  const render = f => {
    for (let i = 0; i < N; i++) {
      const fr = frames[i], img = fr.firstElementChild, d = f - i;
      const vis = d >= -0.56 && d <= 1.001;
      if (fr._v !== vis) { fr._v = vis; fr.style.visibility = vis ? 'visible' : 'hidden'; }
      if (!vis) continue;
      let sc, op = 1;
      if (d <= 0.45 || i === N - 1) sc = 1 + 0.16 * (Math.min(d, 0.45) + 0.55);
      else { const e = (d - 0.45) / 0.55; sc = 1.16 * (1 + 1.9 * e * e); op = 1 - sstep(0.1, 0.92, e); }
      img.style.transform = `translate3d(0,0,0) scale(${sc.toFixed(4)})`;
      fr.style.opacity = op.toFixed(3);
    }
    const fi = Math.floor(f), d = f - fi;
    const e = (d > 0.45 && fi < N - 1) ? (d - 0.45) / 0.55 : 0;
    flash.style.opacity = (Math.sin(Math.PI * e) * 0.42).toFixed(3);
    const k = clamp(Math.floor(f + 0.25), 0, N - 1);
    if (k !== capK) { capK = k; caps.forEach((c, i) => c.classList.toggle('on', i === k)); steps.forEach((c, i) => c.classList.toggle('on', i === k)); }
    bar.style.transform = `scaleX(${(f / SPAN).toFixed(4)})`;
  };
  const tick = () => {
    raf = 0;
    if (cur < 0 || REDUCED) cur = target; else cur += (target - cur) * 0.13;
    if (Math.abs(target - cur) < 0.0006) cur = target;
    render(cur);
    if (cur !== target && inView) raf = requestAnimationFrame(tick);
  };
  scrollHooks.push(vh => { if (!inView) return; read(vh); if (!raf) raf = requestAnimationFrame(tick); });
  new IntersectionObserver(es => { if (es[0].isIntersecting) load(); }, { rootMargin: '150% 0px' }).observe(sec);
  new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView) { read(innerHeight); if (!raf) raf = requestAnimationFrame(tick); } }, { rootMargin: '80px 0px' }).observe(sec);
  read(innerHeight); cur = target; render(cur);
}

/* =================================================================
   THE RING: rotating 3D wheel of the residence photographs
   ================================================================= */
{
  const sec = $('#gallery'), stage = $('#ringStage'), ring = $('#ring3d'), panels = $$('.rp', ring), labN = $('#rlN'), labK = $('#rlK');
  const shades = panels.map(p => $('.rp-shade', p));
  const N = panels.length, TAU = Math.PI * 2;
  let R = 0, a = 0, va = 0, drag = false, lastX = 0, lastT = 0, moved = 0, inView = false, raf = 0, front = -1, lastY = scrollY, tPrev = 0;
  const layout = () => {
    const W = panels[0].offsetWidth, gap = innerWidth < 640 ? 14 : 28;
    R = Math.round(N * (W + gap) / TAU);
    panels.forEach((p, i) => { p.style.transform = `rotateY(${(i * 360 / N).toFixed(3)}deg) translateZ(${R}px)`; });
  };
  layout(); addEventListener('resize', layout);
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { panels.forEach(p => { const im = p.firstElementChild; im.loading = 'eager'; if (im.decode) im.decode().catch(() => {}); }); o.disconnect(); } }, { rootMargin: '120% 0px' }).observe(sec);
  const draw = () => {
    ring.style.transform = `translateZ(${-R}px) rotateX(-11deg) rotateY(${(-a * 180 / Math.PI).toFixed(3)}deg)`;
    let best = 0, bd = 9;
    for (let i = 0; i < N; i++) {
      const th = i * TAU / N - a, c = Math.cos(th);
      shades[i].style.opacity = (0.78 * (1 - c) / 2).toFixed(3);
      const dd = Math.abs(Math.atan2(Math.sin(th), c)); if (dd < bd) { bd = dd; best = i; }
    }
    if (best !== front) { front = best; panels.forEach((p, i) => p.classList.toggle('front', i === best)); labK.textContent = panels[best].dataset.k; labN.textContent = panels[best].dataset.n; }
  };
  const tick = now => {
    raf = 0; if (!inView) return;
    const dt = Math.min(0.05, tPrev ? (now - tPrev) / 1000 : 0.016); tPrev = now;
    if (!drag) { a += ((REDUCED ? 0 : 0.1) + va) * dt; va *= Math.pow(0.06, dt); }
    draw();
    raf = requestAnimationFrame(tick);
  };
  stage.addEventListener('pointerdown', e => { drag = true; moved = 0; lastX = e.clientX; lastT = performance.now(); va = 0; stage.setPointerCapture(e.pointerId); stage.classList.add('grab'); });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const now = performance.now(), dx = e.clientX - lastX, dts = Math.max(0.008, (now - lastT) / 1000);
    lastX = e.clientX; lastT = now; moved += Math.abs(dx);
    a -= dx / R; va = clamp((-dx / R) / dts, -4, 4);
    if (!raf && inView) draw();
  });
  const end = () => { drag = false; stage.classList.remove('grab'); };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  scrollHooks.push(() => { const d = scrollY - lastY; lastY = scrollY; if (inView && !drag && !REDUCED) va = clamp(va + d * 0.0012, -2.5, 2.5); });
  new IntersectionObserver(es => { inView = es[0].isIntersecting; tPrev = 0; if (inView && !raf) raf = requestAnimationFrame(tick); }, { rootMargin: '60px 0px' }).observe(sec);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { inView = false; } else { const r = sec.getBoundingClientRect(); inView = r.bottom > 0 && r.top < innerHeight; tPrev = 0; if (inView && !raf) raf = requestAnimationFrame(tick); } });
  draw();
}

/* =================================================================
   FLOWING STRIP: two rows of photographs that drift and speed up with scroll
   ================================================================= */
{
  const sec = $('#strip'), rows = $$('.strip-track', sec);
  const st = rows.map((el, i) => ({ el, x: 0, w: 0, dir: i % 2 ? 1 : -1 }));
  const measure = () => st.forEach(o => { o.w = o.el.scrollWidth / 2; if (o.dir > 0) o.x = -o.w; });
  addEventListener('load', measure); addEventListener('resize', measure); measure();
  let inView = false, raf = 0, last = 0, boost = 0, lastY = scrollY;
  scrollHooks.push(() => { const d = scrollY - lastY; lastY = scrollY; boost = clamp(boost + Math.abs(d) * 0.5, 0, 700); });
  const tick = now => {
    raf = 0; if (!inView) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    const sp = (REDUCED ? 0 : 34) + boost; boost *= Math.pow(0.08, dt);
    for (const o of st) {
      if (!o.w) continue;
      o.x += o.dir * sp * dt;
      if (o.x < -o.w) o.x += o.w; else if (o.x > 0) o.x -= o.w;
      o.el.style.transform = `translate3d(${o.x.toFixed(1)}px,0,0)`;
    }
    raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(es => { inView = es[0].isIntersecting; last = 0; if (inView) { if (!st[0].w) measure(); if (!raf) raf = requestAnimationFrame(tick); } }).observe(sec);
}

/* =================================================================
   ARCH ZOOM: the pool opens from an arched window to full screen
   ================================================================= */
{
  const wrap = $('#poolZoom'), frame = $('#poolFrame'), img = $('img', frame), txt = $('#poolTxt');
  const upd = vh => {
    const r = wrap.getBoundingClientRect(); if (r.bottom < -10 || r.top > vh + 10) return;
    const p = clamp(-r.top / Math.max(1, r.height - vh), 0, 1), e = REDUCED ? 1 : sstep(0, 0.8, p);
    const narrow = innerWidth < 640, ix = (1 - e) * (narrow ? 9 : 22), iy = (1 - e) * (narrow ? 16 : 14), rr = (1 - e) * 600;
    frame.style.clipPath = `inset(${iy.toFixed(2)}% ${ix.toFixed(2)}% ${iy.toFixed(2)}% ${ix.toFixed(2)}% round ${rr.toFixed(0)}px ${rr.toFixed(0)}px 6px 6px)`;
    img.style.transform = `translate3d(0,0,0) scale(${(1.22 - 0.22 * e).toFixed(4)})`;
    txt.style.opacity = sstep(0.55, 0.95, p).toFixed(3);
    txt.style.transform = `translate3d(0,${((1 - sstep(0.55, 0.95, p)) * 24).toFixed(1)}px,0)`;
  };
  scrollHooks.push(upd); upd(innerHeight);
}
})();
