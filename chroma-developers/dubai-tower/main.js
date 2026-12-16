(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const COARSE = matchMedia('(pointer:coarse)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHONE = COARSE && Math.min(innerWidth, innerHeight) < 600;
const DPR_CAP = PHONE ? 1.5 : 1.75;
/* devices without a real GPU render WebGL in software: draw fewer pixels there */
const SOFT = (() => { try { const g = document.createElement('canvas').getContext('webgl'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); const r = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; const lose = g && g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); return /swiftshader|llvmpipe|software|basic render/i.test(r); } catch (e) { return false; } })();
const SMALL_TEX = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, DPR_CAP) < 1500;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
if (FINE) document.documentElement.classList.add('fine');
$('#yr').textContent = new Date().getFullYear();
const ready = () => dispatchEvent(new Event('qamira-ready'));
/* the opening lifts once the hero shader and the first rooms of the flight are on the GPU */
const parts = { hero: false, flight: false };
const part = k => { if (parts[k]) return; parts[k] = true; if (parts.hero && parts.flight) ready(); };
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
  const levels = (SOFT ? [0.45, 0.36, 0.3] : [1, 0.85, 0.72, 0.6].map(k => Math.max(0.6, st.dpr * k))).filter((v, i, a) => i === 0 || v < a[i - 1] - 0.01);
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
  }, { observe: $('#hero'), onReady: () => part('hero'), onFail: () => part('hero') });
  /* compile the hero shader once the opening screen has gone, so the opening stays light */
  heroStage.boot();

  document.addEventListener('visibilitychange', () => {
    document.hidden ? heroStage.stop() : heroStage.start();
  });
} else {
  heroImgEl.complete ? part('hero') : heroImgEl.addEventListener('load', () => part('hero'), { once: true });
}
/* =================================================================
   Shared WebGL helpers for the flight and the ring
   ================================================================= */
function glProgram(gl, vs, fs) {
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); return p;
}
/* decode off the main thread when the browser can, then upload */
async function fetchBitmap(url) {
  if (window.createImageBitmap) {
    try { const b = await (await fetch(url)).blob(); return { src: await createImageBitmap(b, { imageOrientation: 'flipY' }), flip: false }; } catch (e) {}
  }
  const im = await loadImg(url); return { src: im, flip: true };
}
function glTex(gl, bm, mip) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, bm.flip);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bm.src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return t;
}
const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 60));

/* =================================================================
   INTO QAMIRA: a camera flight through the building.
   Plain optical zoom only (no depth displacement), so straight lines stay straight.
   Each step ends on a real opening in the photograph: the camera flies
   through the doorway, the opening lift doors or the open terrace doors,
   and the next room is already there behind it. Where a photograph has
   no opening, the camera drifts and dips through dark instead.
   ================================================================= */
{
  const sec = $('#journey'), canvas = $('#jrGl'), fb = $('#jrFallback'), caps = $$('.jcap'), steps = $$('.jr-steps li'), bar = $('#jrBar');
  const PORTRAIT = innerHeight > innerWidth * 1.15;
  /* rects are the real openings (x0, y0, x1, y1 in image uv, y down); w and p are wide and portrait files */
  const STILLS = [
    { w: 'j-aerial-w', p: 'j-aerial-p', kind: 'portal', t: [0.66, 0.64], tp: [0.5, 0.68], pa: 0.62 },
    { w: 'j-entrance-w', p: 'j-entrance-p', kind: 'portal', t: [0.5, 0.58], tp: [0.5, 0.6], pa: 0.62 },
    { w: 'lobby', kind: 'drift', t: [0.5, 0.55], pan: 0.035, e: [0.5, 0.6] },
    { w: 'j-liftlobby-w', p: 'j-liftlobby-p', kind: 'lift', r: [0.4, 0.26, 0.6, 0.82], rp: [0.31, 0.32, 0.69, 0.68] },
    { w: 'j-lift-w', p: 'j-lift-p', kind: 'through', r: [0.305, 0.1, 0.785, 0.93], rp: [0.22, 0.17, 0.8, 0.82] },
    { w: 'living', kind: 'drift', t: [0.6, 0.5], pan: 0.04, e: [0.55, 0.55] },
    { w: 'j-suite2-w', p: 'j-suite2-p', kind: 'drift', t: [0.62, 0.45], tp: [0.45, 0.4], pan: 0.04 },
    { w: 'j-threshold-w', p: 'j-threshold-p', kind: 'through', r: [0.245, 0.18, 0.755, 0.62], rp: [0.15, 0.28, 0.9, 0.6] },
    { w: 'pool', kind: 'end', t: [0.79, 0.52], e: [0.5, 0.45] }
  ];
  STILLS.forEach(s => {
    const port = PORTRAIT && s.p;
    s.file = `img/${port ? s.p : s.w}.webp`;
    if (port && s.tp) s.t = s.tp;
    if (port && s.rp) s.r = s.rp;
    if (s.r) s.t = [(s.r[0] + s.r[2]) / 2, (s.r[1] + s.r[3]) / 2];
    if (!s.e) s.e = s.t;
  });
  const N = STILLS.length, TAIL = 0.5, SPAN = N - 1 + TAIL;
  const KIND = { portal: 0, rect: 1, lift: 2, drift: 3, through: 3, end: 4 };
  const FS = `precision highp float;varying vec2 vUv;
uniform vec2 uRes;uniform float uAA;uniform float uAB;uniform ${S2D} uA;uniform ${S2D} uB;
uniform vec2 uFA;uniform float uZA;uniform vec2 uPan;uniform vec2 uFB;uniform float uZB;
uniform float uKind;uniform vec4 uRect;uniform float uGap;uniform float uMix;uniform float uDip;
uniform float uRev;uniform float uPortA;uniform vec2 uPanB;uniform float uBrA;uniform float uBrB;
vec2 coverS(float ia){float ca=uRes.x/uRes.y;return ca>ia?vec2(1.0,ia/ca):vec2(ca/ia,1.0);}
vec2 img(vec2 uv,vec2 f,float z,float ia){vec2 s=coverS(ia);vec2 o=(1.0-s)*f;vec2 b=uv*s+o;return f+(b-f)/z;}
float sdBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;}
vec3 tA(vec2 p){return texture2D(uA,clamp(p,0.001,0.999)).rgb;}
void main(){
  vec2 uv=vUv;float ca=uRes.x/uRes.y;
  vec2 pA=img(uv,uFA,uZA,uAA)+uPan;
  vec3 a=tA(pA);
  vec3 b=texture2D(uB,clamp(img(uv,uFB,uZB,uAB)+uPanB,0.001,0.999)).rgb;
  vec3 col=a;
  if(uKind<0.5){
    /* portal: an opening grows from the doorway the camera is heading into */
    if(uRev>0.0){
      vec2 c=mix(uFA,vec2(0.5),smoothstep(0.0,1.0,uRev));
      float h=mix(0.07,1.75,uRev*uRev);
      vec2 q=(uv-c)*vec2(ca,1.0);vec2 hb=vec2(h*uPortA*0.5,h*0.5);
      float d=sdBox(q,hb,0.01*h);
      float inside=(1.0-smoothstep(-0.004,0.004+0.01*uRev,d))*smoothstep(0.0,0.14,uRev);
      vec3 bb=b*(1.0-0.4*exp(-pow(max(-d,0.0)/(0.02+0.05*uRev),2.0))*(1.0-uRev));
      col=mix(a*(1.0-0.25*smoothstep(0.2,0.9,uRev)),bb,inside);
    }
  } else if(uKind<2.5){
    /* rect or lift: the real opening in the photograph, B seen through it */
    vec4 r=uRect;
    float inR=step(r.x,pA.x)*step(pA.x,r.z)*step(r.y,pA.y)*step(pA.y,r.w);
    float x0=r.x,x1=r.z;
    if(uKind>1.5){
      float xm=(r.x+r.z)*0.5,hw=(r.z-r.x)*0.5*uGap;
      if(inR>0.5){
        if(pA.x<xm-hw)a=tA(pA+vec2(hw,0.0));
        else if(pA.x>xm+hw)a=tA(pA-vec2(hw,0.0));
      }
      x0=xm-hw;x1=xm+hw;
    }
    vec2 e=min(pA-vec2(x0,r.y),vec2(x1,r.w)-pA);
    float de=min(e.x,e.y);
    float fe=0.0015/uZA;
    float inside=smoothstep(-fe,fe,de)*uMix;
    vec3 bb=b*(1.0-0.42*exp(-de*uZA/0.035));
    col=mix(a,bb,inside);
  } else if(uKind<3.5){
    /* dip: the camera drifts, the room falls into shadow, the next one rises out of it */
    col=uMix>0.5?b*uBrB:a*uBrA;
  }
  float vig=length((uv-0.5)*vec2(1.0,0.85));
  col*=1.0-0.28*smoothstep(0.35,0.95,vig);
  gl_FragColor=vec4(col,1.0);
}`;
  let gl = null, prog = null, loc = {}, tex = [], asp = [], bms = [], ok = false, lost = false;
  let target = 0, cur = 0, raf = 0, inView = false, capK = -1, q = 0, W = 0, H = 0;
  const levels = (SOFT ? [0.6, 0.45, 0.34] : [1, 0.85, 0.72, 0.6].map(k => Math.max(0.55, Math.min(devicePixelRatio || 1, DPR_CAP) * k)));
  let acc = 0, nfr = 0, tPrev = 0;
  const read = () => { const r = sec.getBoundingClientRect(); target = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1) * SPAN; };
  const state = f => { let i = Math.floor(f), u = f - i; if (i >= N - 1) { i = N - 1; u = f - (N - 1); } return { i, u }; };
  const sm = (a, b, x) => sstep(a, b, x);
  const setCaps = f => {
    const s = state(f), th = { drift: 0.6, through: 0.84 }[STILLS[s.i].kind] || 0.8, k = clamp(s.i + (s.i < N - 1 && s.u > th ? 1 : 0), 0, N - 1);
    if (k === capK) return; capK = k;
    caps.forEach((c, i) => c.classList.toggle('on', i === k)); steps.forEach((c, i) => c.classList.toggle('on', i === k));
    if (!ok) fb.src = STILLS[k].file;
  };
  function size() {
    const d = levels[q], w = canvas.clientWidth, h = canvas.clientHeight;
    const cw = Math.max(1, Math.round(w * d)), ch = Math.max(1, Math.round(h * d));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    W = cw; H = ch;
  }
  /* zoom at which an opening (image rect) covers the whole screen */
  function coverZoom(s, ia) {
    const ca = W / H, sx = ca > ia ? 1 : ca / ia, sy = ca > ia ? ia / ca : 1;
    const fx = (s.r[0] + s.r[2]) / 2, fy = 1 - (s.r[1] + s.r[3]) / 2;
    const ws = (s.r[2] - s.r[0]) / sx, hs = (s.r[3] - s.r[1]) / sy;
    return 1.04 * Math.max(2 * Math.max(fx, 1 - fx) / ws, 2 * Math.max(fy, 1 - fy) / hs, 1);
  }
  function draw(f) {
    if (!ok || lost) return;
    const s = state(f), A = STILLS[s.i], bi = Math.min(s.i + 1, N - 1), B = STILLS[bi];
    if (!tex[s.i] || !tex[bi]) return;
    size();
    const u = s.u, kind = s.i === N - 1 ? 'end' : A.kind;
    let zA = 1, pan = 0, gap = 0, mix = 0, dip = 0, rev = 0, panB = 0, brA = 1, brB = 1;
    const zMax = PHONE_W ? 1.5 : 1.7;
    if (kind === 'portal') { zA = 1 + (zMax - 1) * (0.45 * u + 0.55 * u * u); rev = Math.pow(clamp((u - 0.5) / 0.5, 0, 1), 2); }
    else if (kind === 'rect') { const zE = coverZoom(A, asp[s.i]); zA = Math.pow(zE, Math.pow(u, 1.35)); mix = sm(0.02, 0.25, u); }
    else if (kind === 'lift') {
      const zE = coverZoom(A, asp[s.i]);
      gap = sm(0.15, 0.48, u); mix = sm(0.15, 0.25, u);
      const z1 = 1.12; zA = u < 0.5 ? 1 + (z1 - 1) * (u / 0.5) : z1 * Math.pow(zE / z1, Math.pow((u - 0.5) / 0.5, 1.35));
    }
    else if (kind === 'drift') {
      /* a sideways drift along the glass, a brief low light moment (never black), the next room drifts in */
      zA = 1.04 + 0.08 * u; pan = (A.pan || 0) * sm(0, 0.62, u);
      brA = 1 - 0.62 * sm(0.38, 0.6, u); mix = u >= 0.6 ? 1 : 0;
      brB = 0.38 + 0.62 * sm(0.6, 0.84, u); panB = -(A.pan || 0) * 0.8 * (1 - sm(0.6, 1, u));
    }
    else if (kind === 'through') {
      /* fly all the way through the real opening until its own view fills the frame, then a short soft dip */
      const zE = coverZoom(A, asp[s.i]); zA = Math.pow(zE, Math.pow(Math.min(u / 0.72, 1), 1.3));
      brA = 1 - 0.6 * sm(0.72, 0.84, u); mix = u >= 0.84 ? 1 : 0; brB = 0.4 + 0.6 * sm(0.84, 1, u);
    }
    else { zA = 1 + 0.25 * clamp(u / TAIL, 0, 1); }
    const fA = [A.t[0], 1 - A.t[1]], fB = [B.e[0], 1 - B.e[1]];
    gl.viewport(0, 0, W, H);
    gl.uniform2f(loc.uRes, W, H); gl.uniform1f(loc.uAA, asp[s.i]); gl.uniform1f(loc.uAB, asp[bi]);
    gl.uniform2f(loc.uFA, fA[0], fA[1]); gl.uniform1f(loc.uZA, zA); gl.uniform2f(loc.uPan, pan, 0);
    gl.uniform2f(loc.uFB, fB[0], fB[1]); gl.uniform1f(loc.uZB, kind === 'drift' ? 1.04 : 1);
    gl.uniform1f(loc.uKind, KIND[kind]);
    if (A.r) gl.uniform4f(loc.uRect, A.r[0], 1 - A.r[3], A.r[2], 1 - A.r[1]);
    gl.uniform1f(loc.uGap, gap); gl.uniform1f(loc.uMix, mix); gl.uniform1f(loc.uDip, dip);
    gl.uniform1f(loc.uRev, rev); gl.uniform1f(loc.uPortA, A.pa || 0.6); gl.uniform2f(loc.uPanB, panB, 0); gl.uniform1f(loc.uBrA, brA); gl.uniform1f(loc.uBrB, brB);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[s.i]); gl.uniform1i(loc.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[bi]); gl.uniform1i(loc.uB, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const tick = now => {
    raf = 0;
    const dt = Math.min(0.05, tPrev ? (now - tPrev) / 1000 : 0.016); tPrev = now;
    cur = REDUCED ? target : cur + (target - cur) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - cur) < 0.0005) cur = target;
    draw(cur); setCaps(cur); bar.style.transform = `scaleX(${(cur / SPAN).toFixed(4)})`;
    acc += dt; nfr++; if (nfr >= 12) { if (acc / nfr > 0.022 && q < levels.length - 1) q++; acc = 0; nfr = 0; }
    if (inView && cur !== target) raf = requestAnimationFrame(tick); else tPrev = 0;
  };
  const kick = () => { if (inView && !raf) raf = requestAnimationFrame(tick); };
  function init() {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no gl');
    prog = glProgram(gl, VS, FS); gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = {}; ['uRes', 'uAA', 'uAB', 'uA', 'uB', 'uFA', 'uZA', 'uPan', 'uFB', 'uZB', 'uKind', 'uRect', 'uGap', 'uMix', 'uDip', 'uRev', 'uPortA', 'uPanB', 'uBrA', 'uBrB'].forEach(n => loc[n] = gl.getUniformLocation(prog, n));
    /* draw once so the driver finishes compiling now, not on the first scroll */
    canvas.width = 2; canvas.height = 2; gl.viewport(0, 0, 2, 2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const up = i => { tex[i] = glTex(gl, bms[i], false); asp[i] = bms[i].src.width / bms[i].src.height; if (bms[i].src.close) bms[i].src.close(); bms[i] = null; };
  async function boot() {
    if (REDUCED) { part('flight'); return; }
    try {
      init();
      /* the first two rooms are ready before the opening lifts */
      /* every room is decoded and on the GPU while the opening is still up */
      const all = STILLS.map(s => fetchBitmap(s.file));
      for (let i = 0; i < N; i++) {
        bms[i] = await all[i]; up(i);
        if (i === 1) { ok = true; canvas.classList.add('on'); read(); cur = target; draw(cur); }
        if (performance.now() > 2300) { part('flight'); await new Promise(r => idle(r)); }
      }
      part('flight');
      dispatchEvent(new Event('qamira-flight-done'));
    } catch (e) { ok = false; canvas.classList.remove('on'); part('flight'); dispatchEvent(new Event('qamira-flight-done')); }
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; ok = false; canvas.classList.remove('on'); }, false);
  canvas.addEventListener('webglcontextrestored', () => { location.reload(); }, false);
  scrollHooks.push(() => { if (!inView) return; read(); kick(); });
  new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView) { read(); kick(); } }, { rootMargin: '60px 0px' }).observe(sec);
  read(); setCaps(target);
  boot();
}

/* =================================================================
   THE RING: curved photo panels on a turning wheel (WebGL), tap to open
   ================================================================= */
{
  const sec = $('#gallery'), canvas = $('#ringGl'), stage = $('#ringStage'), labN = $('#rlN'), labK = $('#rlK');
  const PANELS = $$('.ring-data li').map(li => ({ src: li.dataset.src, big: li.dataset.big, k: li.dataset.k, n: li.dataset.n }));
  const N = PANELS.length, TAU = Math.PI * 2;
  const PW = 1.0, PH = 1.32, GAP = 0.82, R = N * (PW + GAP) / TAU, ARC = PW / R, SEG = 32;
  const VSR = `attribute vec2 aL;uniform float uTh;uniform float uRot;uniform float uR;uniform float uArc;uniform float uPH;uniform float uTilt;uniform float uCam;uniform float uY;uniform vec2 uProj;
varying vec2 vUv;varying float vFace;
void main(){vUv=aL+0.5;float an=uTh-uRot+aL.x*uArc;vec3 p=vec3(sin(an)*uR,aL.y*uPH,cos(an)*uR);vFace=cos(an);
  float c=cos(uTilt),s=sin(uTilt);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);p.y+=uY;
  gl_Position=vec4(p.x*uProj.x,p.y*uProj.y,0.0,uCam-p.z);}`;
  const FSR = `precision highp float;varying vec2 vUv;varying float vFace;uniform ${S2D} uT;uniform float uImgA;uniform float uPA;uniform float uFront;uniform vec2 uPx;
void main(){vec2 s=uPA>uImgA?vec2(1.0,uImgA/uPA):vec2(uPA/uImgA,1.0);vec2 uv=(vUv-0.5)*s+0.5;
  vec3 c=texture2D(uT,uv).rgb;float f=smoothstep(-0.2,0.85,vFace);
  c*=gl_FrontFacing?mix(0.3,1.0,f):0.3;
  vec2 q=abs(vUv-0.5)*uPx;vec2 b=uPx*0.5;float r=uPx.y*0.012;vec2 k=q-b+r;float d=length(max(k,0.0))+min(max(k.x,k.y),0.0)-r;
  float a=1.0-smoothstep(-1.0,0.5,d);
  float edge=(1.0-smoothstep(0.0,1.6,abs(d+1.0)))*uFront;
  c=mix(c,vec3(0.79,0.64,0.42),edge*0.85);
  gl_FragColor=vec4(c*a,a);}`;
  let gl = null, prog = null, loc = {}, buf = null, tex = [], ok = false, inView = false, raf = 0, tPrev = 0, isGL2 = false;
  let rot = 0, va = 0, drag = false, lastX = 0, lastT = 0, moved = 0, front = -1, lastY = scrollY, booted = false;
  let W = 0, H = 0, proj = [1, 1], cam = 0, yOff = 0, tilt = 0;
  let dpr = SOFT ? 0.55 : Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2), rAcc = 0, rN = 0;
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight; W = Math.round(w * dpr); H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const a = w / h, fov = (a < 0.8 ? 60 : a < 1.3 ? 44 : 34) * Math.PI / 180, f = 1 / Math.tan(fov / 2);
    proj = [f / a, f]; cam = a < 0.8 ? R + 2.5 : a < 1.3 ? R + 3.5 : R + 3.6; tilt = 0.24; yOff = a < 0.8 ? 0.6 : 0.72;
  }
  /* project a point on the wheel to screen pixels (same maths as the shader) */
  function toScreen(an, y) {
    let p = [Math.sin(an) * R, y, Math.cos(an) * R];
    const c = Math.cos(tilt), s = Math.sin(tilt); p = [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; p[1] += yOff;
    const z = cam - p[2];
    return [(p[0] * proj[0] / z * 0.5 + 0.5) * canvas.clientWidth, (0.5 - p[1] * proj[1] / z * 0.5) * canvas.clientHeight, z];
  }
  function pick(x, y) {
    let best = -1, bz = 1e9;
    for (let i = 0; i < N; i++) {
      const th = i * TAU / N - rot; if (Math.cos(th) < 0.2) continue;
      const l = toScreen(i * TAU / N - ARC / 2, 0), r = toScreen(i * TAU / N + ARC / 2, 0);
      const tp = toScreen(i * TAU / N, PH / 2), bt = toScreen(i * TAU / N, -PH / 2);
      const x0 = Math.min(l[0], r[0]), x1 = Math.max(l[0], r[0]);
      if (x >= x0 && x <= x1 && y >= tp[1] && y <= bt[1] && l[2] < bz) { bz = l[2]; best = i; }
    }
    return best;
  }
  function init() {
    const opts = { antialias: !SOFT, alpha: true, premultipliedAlpha: true, depth: false, powerPreference: 'high-performance' };
    gl = canvas.getContext('webgl2', opts); isGL2 = !!gl;
    if (!gl) gl = canvas.getContext('webgl', opts);
    if (!gl) throw new Error('no gl');
    prog = glProgram(gl, VSR, FSR); gl.useProgram(prog);
    const v = [];
    for (let i = 0; i < SEG; i++) { const x0 = i / SEG - 0.5, x1 = (i + 1) / SEG - 0.5; v.push(x0, -0.5, x1, -0.5, x0, 0.5, x0, 0.5, x1, -0.5, x1, 0.5); }
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'aL'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = {}; ['uTh', 'uRot', 'uR', 'uArc', 'uPH', 'uTilt', 'uCam', 'uY', 'uProj', 'uT', 'uImgA', 'uPA', 'uFront', 'uPx'].forEach(n => loc[n] = gl.getUniformLocation(prog, n));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  }
  function draw() {
    if (!ok) return;
    layout(); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(loc.uRot, rot); gl.uniform1f(loc.uR, R); gl.uniform1f(loc.uArc, ARC); gl.uniform1f(loc.uPH, PH);
    gl.uniform1f(loc.uTilt, tilt); gl.uniform1f(loc.uCam, cam); gl.uniform1f(loc.uY, yOff); gl.uniform2f(loc.uProj, proj[0], proj[1]);
    gl.uniform1f(loc.uPA, PW / PH);
    const order = [...Array(N).keys()].sort((a, b) => Math.cos(a * TAU / N - rot) - Math.cos(b * TAU / N - rot));
    let best = 0, bd = 9;
    for (const i of order) {
      const th = i * TAU / N - rot, dd = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))); if (dd < bd) { bd = dd; best = i; }
    }
    const fpx = toScreen(best * TAU / N + ARC / 2, 0)[0] - toScreen(best * TAU / N - ARC / 2, 0)[0];
    for (const i of order) {
      if (!tex[i]) continue;
      const pw = i === best ? Math.abs(fpx) * dpr : 400, ph = pw * PH / PW;
      gl.uniform1f(loc.uTh, i * TAU / N); gl.uniform1f(loc.uFront, i === best ? 1 : 0); gl.uniform2f(loc.uPx, pw, ph);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform1i(loc.uT, 0); gl.uniform1f(loc.uImgA, tex[i]._a);
      gl.drawArrays(gl.TRIANGLES, 0, SEG * 6);
    }
    if (best !== front) { front = best; labK.textContent = PANELS[best].k; labN.textContent = PANELS[best].n; }
  }
  const tick = now => {
    raf = 0; if (!inView) return;
    const dt = Math.min(0.05, tPrev ? (now - tPrev) / 1000 : 0.016); tPrev = now;
    if (!drag) { rot += ((REDUCED ? 0 : 0.09) + va) * dt; va *= Math.pow(0.06, dt); }
    draw();
    rAcc += dt; rN++; if (rN >= 12) { if (rAcc / rN > 0.022 && dpr > 0.5) dpr = Math.max(0.5, dpr * 0.8); rAcc = 0; rN = 0; }
    raf = requestAnimationFrame(tick);
  };
  async function boot() {
    if (booted) return; booted = true;
    try {
      init();
      for (let i = 0; i < N; i++) {
        const bm = await fetchBitmap(PANELS[i].src);
        await new Promise(r => idle(r));
        tex[i] = glTex(gl, bm, isGL2); tex[i]._a = bm.src.width / bm.src.height;
        if (i === 0) { ok = true; canvas.classList.add('on'); }
        if (!raf && inView) raf = requestAnimationFrame(tick);
      }
    } catch (e) { ok = false; canvas.classList.remove('on'); }
  }
  stage.addEventListener('pointerdown', e => { drag = true; moved = 0; lastX = e.clientX; lastT = performance.now(); va = 0; stage.setPointerCapture(e.pointerId); stage.classList.add('grab'); });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const now = performance.now(), dx = e.clientX - lastX, dts = Math.max(0.008, (now - lastT) / 1000);
    lastX = e.clientX; lastT = now; moved += Math.abs(dx);
    const k = 1.4 / Math.max(300, canvas.clientWidth * 0.5);
    rot -= dx * k; va = clamp(-dx * k / dts, -4, 4);
  });
  const end = e => {
    if (!drag) return; drag = false; stage.classList.remove('grab');
    if (moved < 6 && e.type === 'pointerup') { const b = canvas.getBoundingClientRect(); const i = pick(e.clientX - b.left, e.clientY - b.top); openView(i >= 0 ? i : front); }
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openView(front); } if (e.key === 'ArrowLeft') va -= 1.2; if (e.key === 'ArrowRight') va += 1.2; });
  scrollHooks.push(() => { const d = scrollY - lastY; lastY = scrollY; if (inView && !drag && !REDUCED) va = clamp(va + d * 0.0011, -2.2, 2.2); });
  addEventListener('resize', () => { if (ok) draw(); });
  addEventListener('qamira-flight-done', () => idle(boot), { once: true });
  new IntersectionObserver(es => { if (es[0].isIntersecting) boot(); }, { rootMargin: '60% 0px' }).observe(sec);
  new IntersectionObserver(es => { inView = es[0].isIntersecting; tPrev = 0; if (inView && !raf) raf = requestAnimationFrame(tick); }, { rootMargin: '40px 0px' }).observe(sec);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { inView = false; } else { const r = sec.getBoundingClientRect(); inView = r.bottom > 0 && r.top < innerHeight; tPrev = 0; if (inView && !raf) raf = requestAnimationFrame(tick); } });

  /* full screen view */
  const lb = $('#lb'), lbImg = $('#lbImg'), lbK = $('#lbK'), lbN = $('#lbN');
  let lbI = 0, lastFocus = null;
  function show(i) {
    lbI = (i + N) % N; const p = PANELS[lbI]; resetZoom();
    lbImg.classList.remove('in');
    lbImg.onload = () => lbImg.classList.add('in');
    lbImg.src = innerHeight > innerWidth && PHONE_W && !(devicePixelRatio >= 2.5) ? p.src : p.big; lbImg.alt = p.n;
    lbK.textContent = p.k; lbN.textContent = p.n;
  }
  function openView(i) {
    if (i < 0) return; lastFocus = document.activeElement; show(i);
    lb.hidden = false; requestAnimationFrame(() => lb.classList.add('open'));
    document.documentElement.classList.add('lb-on'); $('#lbClose').focus();
  }
  function closeView() {
    lb.classList.remove('open'); document.documentElement.classList.remove('lb-on');
    setTimeout(() => { lb.hidden = true; }, 450); if (lastFocus) lastFocus.focus();
  }
  $('#lbClose').addEventListener('click', closeView);
  $('#lbPrev').addEventListener('click', () => show(lbI - 1));
  $('#lbNext').addEventListener('click', () => show(lbI + 1));
  lb.addEventListener('click', e => { if (e.target === lb) closeView(); });
  addEventListener('keydown', e => { if (lb.hidden) return; if (e.key === 'Escape') closeView(); if (e.key === 'ArrowLeft') show(lbI - 1); if (e.key === 'ArrowRight') show(lbI + 1); });
  /* pinch to zoom, drag to pan when zoomed, swipe to change photo, double tap to toggle zoom */
  const zs = { s: 1, x: 0, y: 0 }, pts = new Map();
  let pinch0 = 0, s0 = 1, swipeX = 0, lastTap = 0;
  const apply = () => { lbImg.style.transform = zs.s > 1.001 ? `translate3d(${zs.x}px,${zs.y}px,0) scale(${zs.s})` : ''; };
  const resetZoom = () => { zs.s = 1; zs.x = 0; zs.y = 0; apply(); };
  lbImg.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); lbImg.setPointerCapture(e.pointerId);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); s0 = zs.s; }
    if (pts.size === 1) { swipeX = e.clientX; const now = performance.now(); if (now - lastTap < 300) { zs.s > 1 ? resetZoom() : (zs.s = 2.2, apply()); } lastTap = now; }
  });
  lbImg.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; zs.s = clamp(s0 * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch0), 1, 4); apply(); }
    else if (zs.s > 1) { zs.x += dx; zs.y += dy; apply(); }
  });
  const up = e => {
    if (pts.size === 1 && zs.s <= 1.001) { const dx = e.clientX - swipeX; if (Math.abs(dx) > 50) show(lbI + (dx < 0 ? 1 : -1)); }
    pts.delete(e.pointerId); if (zs.s < 1.02) resetZoom();
  };
  lbImg.addEventListener('pointerup', up); lbImg.addEventListener('pointercancel', up);
}

/* =================================================================
   Private brochure request: a calm, local confirmation
   ================================================================= */
{
  const form = $('#brochure'), done = $('#brochureDone');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const name = (form.elements.name.value || '').trim().split(' ')[0];
    $('#bdName').textContent = name ? `Thank you, ${name}.` : 'Thank you.';
    form.classList.add('sent'); done.hidden = false; requestAnimationFrame(() => done.classList.add('in'));
  });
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
