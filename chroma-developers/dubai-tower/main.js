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

/* ---------- scroll driven bits (parallax, nav, story captions) ---------- */
const parEls = $$('[data-par]');
const story = $('#sky'), storyStage = $('#storyStage'), caps = $$('.scap'), fbImgs = $$('.story-fallback img'), storyN = $('#storyN');
let storyP = 0, storyIdx = -1;
function storyState() {
  const f = clamp((storyP - 0.04) / 0.9 * 2, 0, 2);
  const i = Math.min(Math.floor(f), 1), local = f - i;
  const m = f >= 2 ? 1 : sstep(0.4, 0.9, local);
  return { i, m, idx: m > 0.5 ? i + 1 : i };
}
let scrollQueued = false;
function onScroll() {
  scrollQueued = false;
  const vh = innerHeight;
  nav.classList.toggle('solid', scrollY > 30);
  const r = story.getBoundingClientRect();
  storyP = clamp(-r.top / (r.height - vh), 0, 1);
  const st = storyState();
  if (st.idx !== storyIdx) {
    storyIdx = st.idx;
    caps.forEach((c, k) => c.classList.toggle('on', k === st.idx));
    fbImgs.forEach((c, k) => c.classList.toggle('on', k === st.idx));
    storyN.textContent = '0' + (st.idx + 1);
  }
  if (!REDUCED) for (const el of parEls) {
    const b = el.parentElement.getBoundingClientRect();
    if (b.bottom < -50 || b.top > vh + 50) continue;
    const t = (b.top + b.height / 2 - vh / 2) / (vh + b.height);
    el.style.transform = `translate3d(0,${(t * -9).toFixed(2)}%,0)`;
  }
  heroScroll = clamp(scrollY / Math.max(1, vh), 0, 1);
}
let heroScroll = 0;
addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* =================================================================
   WebGL: full screen image shaders (hero depth and light, story liquid transitions)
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
const STORY_FS = COMMON + `uniform ${S2D} uA;uniform ${S2D} uB;uniform float uImgA;uniform float uProg;
void main(){
  float ca=uRes.x/uRes.y;
  vec2 q=vUv*vec2(ca,1.0);
  float n=fbm(q*2.0+vec2(uTime*0.03,0.0));
  float n2=fbm(q*2.0+7.3);
  float m=smoothstep(n-0.09,n+0.09,uProg*1.25-0.12);
  vec2 dir=vec2(n-0.5,n2-0.5);
  vec2 ua=coverUv(vUv,uImgA,vec2(0.5),1.04+0.05*uProg)+dir*0.07*m;
  vec2 ub=coverUv(vUv,uImgA,vec2(0.5),1.12-0.08*uProg)-dir*0.07*(1.0-m);
  vec3 a=texture2D(uA,ua).rgb,b=texture2D(uB,ub).rgb;
  vec3 col=mix(a,b,m);
  float edge=1.0-abs(m*2.0-1.0);
  col+=edge*edge*vec3(1.0,0.8,0.55)*0.12;
  col=mix(col,col*vec3(1.04,0.99,0.93),0.5);
  float vig=length((vUv-0.5)*vec2(1.0,0.85));
  col*=1.0-0.28*smoothstep(0.35,0.9,vig);
  gl_FragColor=vec4(col,1.0);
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
let heroStage = null, storyStageGL = null;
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

  const sCanvas = $('#storyGl');
  storyStageGL = makeStage(sCanvas, STORY_FS, ['tower-aerial', 'living', 'suite'], (gl, st) => {
    const s = storyState();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.tex[s.i]); gl.uniform1i(st.loc.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, st.tex[s.i + 1]); gl.uniform1i(st.loc.uB, 1);
    gl.uniform1f(st.loc.uProg, s.m);
  }, { observe: storyStage, onReady: () => storyStage.classList.add('gl-ok') });
  /* load story textures once the hero is settled, so the opening stays light */
  let storyBooted = false;
  const bootStory = () => { if (storyBooted) return; storyBooted = true; storyStageGL.boot(); };
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { bootStory(); o.disconnect(); } }, { rootMargin: '150% 0px' }).observe(story);
  document.addEventListener('visibilitychange', () => {
    for (const s of [heroStage, storyStageGL]) document.hidden ? s.stop() : s.start();
  });
} else {
  readyWhenImg();
}
/* ---------- walkthrough: scroll scrubbed on desktop, autoplay in view on touch ---------- */
{
  const walk = $('#walk'), vid = $('#walkVid'), wcaps = $$('.wcap'), steps = $$('.walk-steps li'), wbar = $('#walkBar');
  const SCRUB = FINE && !REDUCED && innerWidth >= 900;
  if (SCRUB) document.documentElement.classList.add('scrub');
  if (REDUCED) vid.controls = true;
  else vid.loop = !SCRUB;
  let loaded = false, inView = false, cur = 0, raf = 0, capK = -1;
  const loadVid = () => {
    if (loaded) return; loaded = true;
    vid.preload = SCRUB ? 'auto' : 'metadata';
    vid.src = SCRUB ? vid.dataset.hd : vid.dataset.sd;
    vid.load();
  };
  const setCaps = t => {
    let k = wcaps.findIndex(c => t >= +c.dataset.a && t < +c.dataset.b); if (k < 0) k = 0;
    if (k === capK) return; capK = k;
    wcaps.forEach((c, i) => c.classList.toggle('on', i === k));
    steps.forEach((x, i) => x.classList.toggle('on', i === k));
  };
  setCaps(0);
  vid.addEventListener('loadeddata', () => { vid.classList.add('on'); if (!SCRUB && inView && !REDUCED) vid.play().catch(() => {}); });
  const walkP = () => { const r = walk.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1); };
  const tick = () => {
    raf = 0; if (!inView) return;
    const d = vid.duration || 20, target = walkP() * (d - 0.06);
    cur += (target - cur) * 0.14; if (Math.abs(target - cur) < 0.003) cur = target;
    if (vid.readyState >= 2 && !vid.seeking && Math.abs(vid.currentTime - cur) > 0.015) vid.currentTime = cur;
    setCaps(cur); wbar.style.transform = `scaleX(${(cur / d).toFixed(4)})`;
    if (cur !== target || vid.seeking) raf = requestAnimationFrame(tick);
  };
  if (SCRUB) {
    addEventListener('scroll', () => { if (inView && !raf) raf = requestAnimationFrame(tick); }, { passive: true });
    vid.addEventListener('seeked', () => { if (inView && !raf) raf = requestAnimationFrame(tick); });
  } else {
    vid.addEventListener('timeupdate', () => { const d = vid.duration || 20; setCaps(vid.currentTime); wbar.style.transform = `scaleX(${(vid.currentTime / d).toFixed(4)})`; });
  }
  new IntersectionObserver(es => { if (es[0].isIntersecting) loadVid(); }, { rootMargin: '100% 0px' }).observe(walk);
  new IntersectionObserver(es => {
    inView = es[0].isIntersecting;
    if (SCRUB) { if (inView && !raf) raf = requestAnimationFrame(tick); }
    else if (!REDUCED) { if (inView && !document.hidden) { loadVid(); const pr = vid.play(); if (pr) pr.catch(() => {}); } else vid.pause(); }
  }, { threshold: 0.15 }).observe(walk);
  document.addEventListener('visibilitychange', () => { if (document.hidden) vid.pause(); else if (inView && !SCRUB && !REDUCED && vid.readyState >= 2) vid.play().catch(() => {}); });
}
})();
