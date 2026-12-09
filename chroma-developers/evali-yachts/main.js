const WA_NUMBER = '971504648882'; // Evali Yachts public WhatsApp, from evaliyachts.com

/* Evali Yachts | one WebGL canvas (OGL), Lenis smooth scroll, transform/opacity only DOM motion */
const OGL_URL = 'https://cdn.jsdelivr.net/npm/ogl@1.0.11/+esm';
const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
let small = innerWidth <= 820;
root.classList.add('go');

/* ---------- WhatsApp ---------- */
const waUrl = (msg) => 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg || 'Hello Evali Yachts, I would like to book a yacht.');
$$('.js-wa').forEach((a) => { a.href = waUrl(a.dataset.msg); a.target = '_blank'; a.rel = 'noopener'; });
const yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();

const form = $('#form');
if (form) {
  const dateIn = form.elements.date;
  if (dateIn) dateIn.addEventListener('input', () => { const d = dateIn.value.replace(/\D/g, '').slice(0, 8); dateIn.value = d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements, name = f.name.value.trim();
    const lab = f.name.closest('.fl');
    if (!name) { lab.classList.add('err'); f.name.focus(); $('#fNote').textContent = 'Please add your name so we know who to reply to.'; return; }
    lab.classList.remove('err');
    const lines = ['Hello Evali Yachts, I would like to book a yacht.', 'Name: ' + name];
    const dl = f.date.closest('.fl');
    if (f.date.value) {
      const m = f.date.value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/), dt = m && new Date(+m[3], +m[2] - 1, +m[1]);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const max = new Date(today); max.setFullYear(max.getFullYear() + 2);
      if (!m || dt.getDate() !== +m[1] || dt.getMonth() !== +m[2] - 1 || dt < today || dt > max) { dl.classList.add('err'); f.date.focus(); $('#fNote').textContent = 'Please enter a valid date within the next two years, as DD/MM/YYYY.'; return; }
      dl.classList.remove('err');
      lines.push('Date: ' + f.date.value);
    }
    if (f.guests.value) lines.push('Guests: ' + f.guests.value);
    lines.push('Yacht: ' + f.yacht.value, 'Occasion: ' + f.occasion.value);
    if (f.msg.value.trim()) lines.push('Notes: ' + f.msg.value.trim());
    window.open(waUrl(lines.join('\n')), '_blank', 'noopener');
    $('#fNote').textContent = 'WhatsApp opened with your enquiry. Send it and we will reply with availability.';
  });
}

/* ---------- menu ---------- */
const burger = $('#burger'), menu = $('#menu');
const setMenu = (open) => { root.classList.toggle('menu-open', open); burger.setAttribute('aria-expanded', open); menu.setAttribute('aria-hidden', !open); if (lenis) open ? lenis.stop() : lenis.start(); };
burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));

/* ---------- smooth scroll ---------- */
let lenis = null;
if (window.Lenis && !reduce) {
  lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
  root.classList.add('lenis');
} else root.classList.add('no-lenis');
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const t = $(id); if (!t) return;
  e.preventDefault(); if (root.classList.contains('menu-open')) setMenu(false);
  if (lenis) lenis.scrollTo(id === '#ringsec' ? 0 : t, { duration: 1.6 }); else t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}));

/* ---------- text splitting ---------- */
function splitWords(el) {
  const out = [];
  const wrap = (txt) => txt.split(/(\s+)/).map((w) => (/^\s+$/.test(w) || !w ? w : '<span class="w"><span class="wi">' + w + '</span></span>')).join('');
  el.childNodes.forEach((n) => {
    if (n.nodeType === 3) out.push(wrap(n.textContent));
    else if (n.nodeType === 1) out.push('<' + n.tagName.toLowerCase() + '>' + wrap(n.textContent) + '</' + n.tagName.toLowerCase() + '>');
  });
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  el.innerHTML = out.join('');
  $$('.wi', el).forEach((w, i) => { w.style.transitionDelay = (i * 0.06).toFixed(2) + 's'; w.setAttribute('aria-hidden', 'true'); });
}
$$('.split').forEach(splitWords);
// hero characters
$$('.ht-w').forEach((line, li) => {
  const host = line.querySelector('em') || line;
  const chars = Array.from(host.textContent);
  host.innerHTML = chars.map((c, i) => (c === ' ' ? ' ' : '<span class="ch" style="transition-delay:' + (0.35 + li * 0.12 + i * 0.03).toFixed(2) + 's">' + c + '</span>')).join('');
});
$('#heroTitle').querySelectorAll('.ht-line').forEach((l) => l.setAttribute('aria-hidden', 'true'));
// intro word scrub
const introText = $('#introText');
introText.innerHTML = introText.textContent.trim().split(/\s+/).map((w) => '<span class="iw">' + w + '</span>').join(' ');
const introWords = $$('.iw', introText);
introText.classList.add('ready');
let introLit = -1;

/* ---------- reveals ---------- */
const reveal = (el) => {
  const im = el.classList.contains('curtain') ? el.querySelector('img') : null;
  if (!im || (im.complete && im.naturalWidth)) { el.classList.add('in'); return; }
  if (im.loading === 'lazy') im.loading = 'eager';
  const go = () => el.classList.add('in');
  im.addEventListener('load', () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(go), { once: true });
  im.addEventListener('error', go, { once: true });
};
const io = new IntersectionObserver((ents) => ents.forEach((en) => {
  if (!en.isIntersecting) return;
  reveal(en.target); io.unobserve(en.target);
  const c = en.target.querySelector('[data-count]'); if (c && !reduce) countUp(c);
}), { rootMargin: '0px 0px -12% 0px' });
$$('.rv,.split,.curtain').forEach((el) => io.observe(el));
function countUp(el) {
  const to = +el.dataset.count, k = el.dataset.fmt === 'k', t0 = performance.now();
  const step = (t) => { const p = clamp((t - t0) / 1400, 0, 1), v = Math.round(to * (1 - Math.pow(1 - p, 3))); el.textContent = k ? v.toLocaleString('en-US') : v; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- register filters ---------- */
const rows = $$('.r-row');
$$('.chip').forEach((c) => c.addEventListener('click', () => {
  $$('.chip').forEach((x) => x.classList.toggle('on', x === c));
  rows.forEach((r) => r.classList.toggle('hide', c.dataset.f !== 'all' && r.dataset.band !== c.dataset.f));
  measure();
}));

/* ---------- layout cache (read once per resize, never per frame) ---------- */
const register = $('#register'), contact = $('#contact'), ringsec = $('#ringsec');
const hero = $('#hero'), fleet = $('#fleet'), track = $('#track'), marina = $('#marina'), booking = $('#booking'), foot = $('.foot');
const slides = $$('.slide'), slideNames = slides.map((s) => s.querySelector('.sl-name')), slideMetas = slides.map((s) => s.querySelector('.sl-meta'));
const railItems = $$('#rail li'), fleetBar = $('#fleetBar'), fleetCount = $('#fleetCount');
const N = slides.length;
const stageFallback = $$('#stageFallback img');
const header = $('#top'), waFloat = $('.wa-float');
const themed = $$('[data-theme]');
const par = $$('[data-speed]');
const footLetters = $$('#footWord span');
const heroLines = $$('.ht-line'), heroIn = $('.hero-in');
const mq = $('#mqTrack');
const stepsLine = $('#stepsLine');
const L = { vh: innerHeight, vw: innerWidth, heroH: 0, fleetTop: 0, fleetH: 0, marTop: 0, marH: 0, bookTop: 0, bookH: 0, footTop: 0, footH: 0, introTop: 0, introH: 0, mqW: 0, themes: [], par: [], docH: 0 };
function docTop(el) { let y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
function measure() {
  small = innerWidth <= 820;
  L.vh = innerHeight; L.vw = innerWidth;
  L.heroH = hero.offsetHeight; L.heroTop = docTop(hero);
  L.fleetTop = docTop(fleet); L.fleetH = fleet.offsetHeight;
  L.marTop = docTop(marina); L.marH = marina.offsetHeight;
  L.bookTop = docTop(booking); L.bookH = booking.offsetHeight;
  L.footTop = docTop(foot); L.footH = foot.offsetHeight;
  L.ringTop = docTop(ringsec); L.ringH = ringsec.offsetHeight;
  L.regTop = docTop(register); L.regBot = L.regTop + register.offsetHeight; L.ctTop = docTop(contact);
  L.introTop = docTop(introText); L.introH = introText.offsetHeight;
  L.mqW = mq.scrollWidth / 2;
  L.themes = themed.map((s) => ({ top: docTop(s), bot: docTop(s) + s.offsetHeight, th: s.dataset.theme }));
  L.par = par.map((el) => ({ el, top: docTop(el), h: el.offsetHeight, k: +el.dataset.speed }));
  L.docH = document.documentElement.scrollHeight;
  if (gl) gl.resize();
}
let rto; addEventListener('resize', () => { clearTimeout(rto); rto = setTimeout(measure, 120); });
new ResizeObserver(() => { clearTimeout(rto); rto = setTimeout(measure, 120); }).observe(document.body);

/* ---------- cursor, magnet, peek (DOM transforms only) ---------- */
const M = { x: innerWidth / 2, y: innerHeight / 2, nx: 0.5, ny: 0.5 };
const cur = { rx: M.x, ry: M.y }, curDot = $('#curDot'), curRing = $('#curRing'), curLabel = $('#curLabel');
const peek = $('#peek'), peekImgs = [$('#peekA'), $('#peekB')];
const pk = { x: 0, y: 0, vx: 0, on: false, which: 0, src: '' };
addEventListener('pointermove', (e) => { M.x = e.clientX; M.y = e.clientY; M.nx = e.clientX / innerWidth; M.ny = 1 - e.clientY / innerHeight; }, { passive: true });
if (fine) {
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor],a,button,select,label');
    curRing.classList.toggle('big', !!(t && t.dataset.cursor));
    curRing.classList.toggle('link', !!(t && !t.dataset.cursor));
    curLabel.textContent = t && t.dataset.cursor ? t.dataset.cursor : '';
  });
  document.addEventListener('pointerleave', () => $('#cursor').classList.add('hide'));
  document.addEventListener('pointerenter', () => $('#cursor').classList.remove('hide'));
  $$('.magnet').forEach((b) => {
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = 'translate3d(' + ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + 'px,0)'; });
    b.addEventListener('pointerleave', () => { b.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)'; b.style.transform = ''; setTimeout(() => (b.style.transition = ''), 600); });
  });
  const showPeek = (src, wide) => {
    if (small) return;
    if (src !== pk.src) { pk.which ^= 1; const im = peekImgs[pk.which]; im.src = src; im.classList.add('on'); peekImgs[pk.which ^ 1].classList.remove('on'); pk.src = src; }
    peek.classList.toggle('wide', wide); peek.classList.add('on'); pk.on = true;
  };
  const hidePeek = () => { peek.classList.remove('on'); pk.on = false; };
  $$('.oc').forEach((r) => { r.addEventListener('pointerenter', () => showPeek(r.dataset.img, false)); r.addEventListener('pointerleave', hidePeek); });
  $$('.r-row').forEach((r) => { r.addEventListener('pointerenter', () => showPeek(r.dataset.img, true)); r.addEventListener('pointerleave', hidePeek); });
}

/* ---------- WebGL (single canvas) ---------- */
const COMMON = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<OCT;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}
vec2 cover(vec2 uv,vec2 img,vec2 c,float z){float rs=uRes.x/uRes.y,ri=img.x/img.y;vec2 s=rs>ri?vec2(1.,ri/rs):vec2(rs/ri,1.);s/=z;c=clamp(c,s*.5,1.-s*.5);return c+(uv-.5)*s;}
vec3 grade(vec3 c,vec2 uv){float v=smoothstep(1.25,.3,length((uv-.5)*vec2(1.,1.15)));c*=mix(.7,1.,v);return c;}
`;
const VERT = `attribute vec2 uv;attribute vec2 position;varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,0.,1.);}`;
const HERO = `
uniform sampler2D uTex;uniform sampler2D uMask;uniform vec2 uImg;uniform vec2 uFocus;uniform vec2 uMouse;
uniform float uScroll;uniform float uIntro;uniform float uVel;uniform float uHz;uniform float uFit;uniform float uOffH;uniform vec4 uR0;uniform vec4 uR1;uniform vec4 uR2;uniform vec4 uR3;uniform vec4 uR4;uniform vec4 uR5;
vec2 mir(vec2 p){if(p.y<0.)p.y=.15-abs(mod(-p.y,.3)-.15);return clamp(p,.001,.999);}
vec2 rip(vec4 r,vec2 iuv,float t){float age=t-r.z;if(r.w<=0.||age<0.||age>4.5)return vec2(0.);vec2 dv=iuv-r.xy;dv.y*=2.8;float len=length(dv)+1e-4;float fr=age*.07;float env=exp(-pow((len-fr)*26.,2.))*exp(-age*.85)*r.w;return (dv/len)*sin((len-fr)*150.)*env;}
void main(){
  vec2 uv=vec2(vUv.x,vUv.y+uOffH);
  uv.y+=sin(uv.x*3.1416)*uVel*.03;
  float z=1.+.08*(1.-uIntro)+.12*uScroll;
  vec2 iuv;
  if(uFit>0.){float ri=uImg.x/uImg.y,rs=uRes.x/uRes.y;vec2 s=vec2(uFit,uFit*ri/rs)/z;iuv=vec2(uFocus.x,.66)+(uv-vec2(.5,.55))*s;}
  else iuv=cover(uv,uImg,uFocus,z);
  float depth=smoothstep(uHz+.2,0.,iuv.y);
  iuv+=(uMouse-.5)*vec2(-.014,-.008)*(.2+depth);
  float yacht=texture2D(uMask,mir(iuv)).r;
  float dist=max(uHz-iuv.y,0.);
  float water=smoothstep(0.,.018,dist)*(1.-yacht);
  float pz=1./(dist+.05);
  vec2 P=vec2((iuv.x-.5)*pz*2.2,pz*.9);
  float t=uTime;
  float n1=fbm(P*vec2(1.,2.)+vec2(t*.06,-t*.32));
  float n2=fbm(P*vec2(1.6,3.2)+vec2(-t*.05,-t*.45)+9.2);
  vec2 d=vec2(n1-.5,(n2-.5)*1.8)*(.003+dist*.045);
  vec2 rd=rip(uR0,iuv,t)+rip(uR1,iuv,t)+rip(uR2,iuv,t)+rip(uR3,iuv,t);
#ifndef MOBILE
  rd+=rip(uR4,iuv,t)+rip(uR5,iuv,t);
#endif
  d+=rd*.009*(.4+dist*3.);
  vec3 col=texture2D(uTex,mir(iuv+d*water)).rgb;
  col=mix(col,vec3(.04,.067,.1),smoothstep(0.,-.35,iuv.y)*.7);
  if(uFit>0.){vec3 sc=(texture2D(uTex,vec2(.2,.985)).rgb+texture2D(uTex,vec2(.5,.985)).rgb+texture2D(uTex,vec2(.8,.985)).rgb)/3.;col=mix(col,sc*mix(1.,.78,smoothstep(1.,1.8,iuv.y)),smoothstep(.9,1.,iuv.y));}
  col*=1.+(n1-.5)*.18*water;
  float lum=dot(col,vec3(.299,.587,.114));
  #ifndef MOBILE
  float g=pow(noise(P*vec2(5.,11.)+vec2(0.,-t*1.4)),14.)*smoothstep(.55,.9,lum)*water;
  col+=vec3(1.,.88,.72)*g*.9;
#endif
  vec2 sp=(iuv-vec2(.74,.26))*vec2(1.,1.6);
  col+=vec3(1.,.7,.5)*exp(-length(sp)*7.)*(.05+.02*sin(t*.7));
  col=grade(col,vUv);
  col=mix(col,vec3(.04,.067,.1),uScroll*.55);
  col=mix(vec3(.04,.067,.1),col,uIntro);
#ifndef MOBILE
  col+=(hash(vUv*uRes+fract(t)*91.)-.5)*.03;
#endif
  gl_FragColor=vec4(col,1.);
}`;
const FLEET = `
uniform sampler2D uA;uniform sampler2D uB;uniform vec2 uSA;uniform vec2 uSB;uniform vec2 uFA;uniform vec2 uFB;uniform vec2 uMouse;uniform float uProg;uniform float uVel;uniform float uBox;uniform float uOff;
vec2 coverB(vec2 uv,vec2 img,vec2 c,float z){vec2 r=vec2(uRes.x,uRes.y*(1.-uBox));float rs=r.x/r.y,ri=img.x/img.y;vec2 s=rs>ri?vec2(1.,ri/rs):vec2(rs/ri,1.);s/=z;c=clamp(c,s*.5,1.-s*.5);vec2 l=vec2(uv.x,(uv.y-uBox)/(1.-uBox));return c+(l-.5)*s;}
void main(){
  vec2 sv=vec2(vUv.x,vUv.y+uOff);
  vec2 uv=sv;
  uv.y+=sin(uv.x*3.1416)*uVel*.035;
  vec2 q=uv*vec2(uRes.x/uRes.y,1.);
  float n=fbm(q*1.6+vec2(uTime*.05,0.));
  float p=uProg;
  float f=(1.-uv.x)*.78+n*.32;
  float e=mix(-.15,1.25,p);
  float m=1.-smoothstep(e-.09,e+.09,f);
  float band=1.-abs(m-.5)*2.;
  vec2 pr=(uMouse-.5)*vec2(-.01,-.007);
  float br=.012*sin(uTime*.2);
  vec2 w=vec2(.03,(n-.5)*.06)*band;
  vec2 ua=coverB(uv+vec2(p*.05,0.)+w,uSA,uFA,1.12+p*.06+br)+pr;
  vec2 ub=coverB(uv-vec2((1.-p)*.05,0.)-w,uSB,uFB,1.24-p*.12+br)+pr;
  ua.y=max(ua.y,.002);ub.y=max(ub.y,.002);
#ifdef MOBILE
  vec3 a=texture2D(uA,ua).rgb;vec3 b=texture2D(uB,ub).rgb;
#else
  float ca=band*.008+abs(uVel)*.005;vec2 o=vec2(ca,0.);
  vec3 a=vec3(texture2D(uA,ua+o).r,texture2D(uA,ua).g,texture2D(uA,ua-o).b);
  vec3 b=vec3(texture2D(uB,ub+o).r,texture2D(uB,ub).g,texture2D(uB,ub-o).b);
#endif
  vec3 col=mix(a,b,m);
  col+=vec3(.79,.64,.42)*band*band*band*.14;
  col=grade(col,sv);
  col=mix(vec3(.04,.067,.1),col,smoothstep(uBox-.02,uBox+.16,sv.y));
#ifndef MOBILE
  col+=(hash(vUv*uRes+fract(uTime)*91.)-.5)*.03;
#endif
  gl_FragColor=vec4(col,1.);
}`;
const MARINA = `
uniform sampler2D uTex;uniform vec2 uImg;uniform vec2 uMouse;uniform float uProgS;uniform float uOff;uniform float uHz;
void main(){
  vec2 uv=vec2(vUv.x,vUv.y+uOff);
  vec2 base=cover(uv,uImg,vec2(.5,.5),1.07);
  vec2 off=(uMouse-.5)*vec2(-.03,-.018)+vec2(0.,(uProgS-.5)*.06);
  vec2 p=base;
  for(int i=0;i<PIT;i++){float dd=smoothstep(.6,0.,p.y);p=base+off*dd;}
  float lum=dot(texture2D(uTex,p).rgb,vec3(.3,.59,.11));
  float water=smoothstep(uHz-.005,uHz-.04,p.y)*smoothstep(.8,.6,lum);
  float n=fbm(vec2(p.x*24.,p.y*70.)+vec2(uTime*.25,-uTime*.8));
  vec3 col=texture2D(uTex,p+vec2(0.,(n-.5)*.008)*water).rgb;
  col*=1.+(n-.5)*.12*water;
  col=grade(col,uv);
  gl_FragColor=vec4(col,1.);
}`;

let gl = null;
const HZ = 0.21; // hero image horizon (image uv, bottom up)
const HERO_IMG = [1536, 1024];
const NR = 6;

async function initGL() {
  const canvas = $('#gl');
  try { const t = document.createElement('canvas'); if (!(t.getContext('webgl') || t.getContext('experimental-webgl'))) return false; } catch (e) { return false; }
  let O;
  try { O = await import(OGL_URL); } catch (e) { return false; }
  const { Renderer, Program, Mesh, Triangle, Texture } = O;
  let renderer;
  try {
    renderer = new Renderer({ canvas, dpr: 1, alpha: false, antialias: false, depth: true, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  } catch (e) { return false; }
  const g = renderer.gl;
  if (!g) return false;
  g.clearColor(0.04, 0.067, 0.1, 1);
  const defs = (small ? '#define MOBILE\n#define OCT 2\n#define PIT 2\n' : '#define OCT 3\n#define PIT 3\n') + '#define NR ' + NR + '\n';
  const geo = new Triangle(g);
  const res = { value: [innerWidth, innerHeight] }, time = { value: 0 }, mouse = { value: [0.5, 0.5] };
  const blank = new Texture(g, { image: new Uint8Array([10, 17, 25, 255]), width: 1, height: 1, generateMipmaps: false });
  const mk = (frag, uniforms) => {
    const program = new Program(g, { vertex: VERT, fragment: defs + COMMON + frag, uniforms: Object.assign({ uRes: res, uTime: time }, uniforms), depthTest: false, depthWrite: false, cullFace: null });
    return new Mesh(g, { geometry: geo, program });
  };
  const tex = () => new Texture(g, { generateMipmaps: false, minFilter: g.LINEAR, magFilter: g.LINEAR });
  const imgs = {};
  const getImg = (src) => imgs[src] || (imgs[src] = new Promise((r) => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => r(im)); im.onerror = () => r(null); im.src = src; }));
  const load = (src, t) => getImg(src).then((im) => { if (!im) return null; t.image = im; t._w = im.naturalWidth; t._h = im.naturalHeight; uploadQ.push(t); return t; });
  const uploadQ = [];

  // hero
  const hTex = tex(), hMask = tex();
  const R = [0, 1, 2, 3, 4, 5].map(() => ({ value: [0, 0, -10, 0] }));
  const hero = mk(HERO, { uTex: { value: hTex }, uMask: { value: hMask }, uImg: { value: HERO_IMG }, uFocus: { value: [0.5, 0.5] }, uMouse: mouse, uScroll: { value: 0 }, uIntro: { value: 0 }, uVel: { value: 0 }, uHz: { value: HZ }, uFit: { value: small ? 0.78 : 0 }, uOffH: { value: 0 }, uR0: R[0], uR1: R[1], uR2: R[2], uR3: R[3], uR4: R[4], uR5: R[5] });
  // fleet
  const sd = JSON.parse($('#stage').dataset.slides);
  const ids = sd.map((s) => s[0]), foc = sd.map((s) => [s[1], s[2]]);
  const fTex = ids.map(() => tex());
  const fSize = ids.map(() => [1600, 1067]);
  const fleetM = mk(FLEET, { uA: { value: blank }, uB: { value: blank }, uSA: { value: [1, 1] }, uSB: { value: [1, 1] }, uFA: { value: foc[0] }, uFB: { value: foc[0] }, uMouse: mouse, uProg: { value: 0 }, uVel: { value: 0 }, uBox: { value: small ? 0.44 : 0 }, uOff: { value: 0 } });
  // marina
  const mTex = tex();
  const marinaM = mk(MARINA, { uTex: { value: blank }, uOff: { value: 0 }, uHz: { value: small ? 0.384 : 0.229 }, uImg: { value: [1600, 950] }, uMouse: mouse, uProgS: { value: 0.5 } });

  const ready = { hero: false, fleet: ids.map(() => false), marina: false };
  let heroGo; const heroGate = new Promise((r) => (heroGo = r));
  const heroP = heroGate.then(() => Promise.all([load('img/hero.webp', hTex), load('img/hero-mask.png', hMask)])).then((r) => { if (r[0] && r[1]) { hTex.update(); hMask.update(); ready.hero = true; } return ready.hero; });
  let restQueued = false;
  const loadRest = () => {
    if (restQueued) return; restQueued = true;
    ids.reduce((p, id, i) => p.then(() => load('img/' + (small ? 'fm-' : 'f-') + id + '.webp', fTex[i]).then((t) => { if (t) { fSize[i][0] = t._w; fSize[i][1] = t._h; ready.fleet[i] = true; } })), Promise.resolve())
      .then(() => load(small ? 'img/loc-harbour-m.webp' : 'img/loc-harbour.webp', mTex)).then((t) => { if (t) { marinaM.program.uniforms.uTex.value = mTex; marinaM.program.uniforms.uImg.value = [t._w, t._h]; ready.marina = true; } });
  };

  // full fleet ring: curved panels on a cylinder, real 3D perspective, same canvas and renderer
  const ring = (() => {
    if (reduce) return null;
    const items = $$('#ringStrip .rc').filter((li) => !small || li.dataset.phone === '1');
    const n = items.length, PW = small ? 1.9 : 1.9, PH = small ? 1.32 : 1.3, GAP = small ? 0.24 : 0.26, RAD = n * (PW + GAP) / (Math.PI * 2), SEG = 20;
    const pos = [], uvs = [], nrm = [], idx = [];
    for (let iy = 0; iy <= 1; iy++) for (let ix = 0; ix <= SEG; ix++) {
      const u = ix / SEG, x = (u - 0.5) * PW, a = x / RAD;
      pos.push(Math.sin(a) * RAD, (iy - 0.5) * PH, Math.cos(a) * RAD - RAD); uvs.push(u, iy); nrm.push(Math.sin(a), 0, Math.cos(a));
    }
    for (let ix = 0; ix < SEG; ix++) { const a = ix, b = ix + 1, c = ix + SEG + 1, d = ix + SEG + 2; idx.push(a, b, c, b, d, c); }
    const pgeo = new O.Geometry(g, { position: { size: 3, data: new Float32Array(pos) }, uv: { size: 2, data: new Float32Array(uvs) }, normal: { size: 3, data: new Float32Array(nrm) }, index: { data: new Uint16Array(idx) } });
    const pu = { tMap: { value: blank }, uImg: { value: [1, 1] }, uPan: { value: [PW, PH] } };
    const prog = new Program(g, {
      vertex: 'attribute vec3 position;attribute vec2 uv;attribute vec3 normal;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;uniform mat3 normalMatrix;varying vec2 vUv;varying float vF;void main(){vUv=uv;vF=normalize(normalMatrix*normal).z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragment: 'precision highp float;uniform sampler2D tMap;uniform vec2 uImg;uniform vec2 uPan;varying vec2 vUv;varying float vF;void main(){float rp=uPan.x/uPan.y,ri=uImg.x/uImg.y;vec2 s=rp>ri?vec2(1.,ri/rp):vec2(rp/ri,1.);vec3 c=texture2D(tMap,.5+(vUv-.5)*s).rgb;vec3 ink=vec3(.04,.067,.1);float f=gl_FrontFacing?smoothstep(-.1,.85,vF):0.;c=mix(ink,c,gl_FrontFacing?mix(.2,1.,f):.07);vec2 q=abs((vUv-.5)*uPan)-uPan*.5+.07;float d=length(max(q,0.))-.07;gl_FragColor=vec4(c,1.-smoothstep(-.008,.008,d));}',
      uniforms: pu, transparent: true, cullFace: null, depthTest: true, depthWrite: true,
    });
    const cam = new O.Camera(g, { fov: small ? 50 : 34, near: 0.1, far: 60 });
    const group = new O.Transform();
    group.rotation.order = 'XYZ'; // spin about the ring's own axis, then tilt the whole ring
    const mips = !!renderer.isWebgl2;
    const panels = items.map((li, i) => {
      const th = (i / n) * Math.PI * 2;
      const t = new Texture(g, { generateMipmaps: mips, minFilter: mips ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR, magFilter: g.LINEAR });
      const m = new O.Mesh(g, { geometry: pgeo, program: prog });
      m.position.set(Math.sin(th) * RAD, 0, Math.cos(th) * RAD); m.rotation.y = th; m.setParent(group);
      const P = { li, th, t, ok: false, name: li.dataset.name, meta: li.dataset.meta, msg: li.dataset.msg, src: li.dataset.srcm };
      m.onBeforeRender(() => { pu.tMap.value = P.ok ? P.t : blank; pu.uImg.value = P.ok ? P.size : [1, 1]; });
      return P;
    });
    // reuse images the page already loaded (fleet slides, hero); fetch only the rest, one at a time
    // front panels first (0, 1, last, 2, second last...), each file fetched once and shared with the rest of the page
    const order = []; for (let k = 0; order.length < n; k++) { order.push(k % 2 ? (k + 1) / 2 : (n - k / 2) % n); }
    let firstRes; const first = new Promise((r) => (firstRes = r)); let firstLeft = Math.min(3, n);
    const loadPanels = () => order.reduce((p, k, j) => p.then(() => getImg(panels[k].src).then((im) => {
      const P = panels[k]; if (!im) { if (j < 3 && --firstLeft === 0) firstRes(true); return; }
      P.t.image = im; P.size = [im.naturalWidth, im.naturalHeight]; uploadQ.push(P.t);
      P.t._ready = () => { P.ok = true; if (j < 3 && --firstLeft === 0) firstRes(true); };
    })), Promise.resolve());
    const label = $('#ringLabel'), rlName = $('#rlName'), rlMeta = $('#rlMeta');
    let shown = null, swapT = 0;
    const show = (P) => { if (P === shown) return; shown = P; label.classList.add('swap'); clearTimeout(swapT); swapT = setTimeout(() => { rlName.textContent = P.name; rlMeta.innerHTML = P.meta; label.classList.remove('swap'); }, 240); };
    const wrap = (x) => ((x % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const R = { a: 0, t: 0, drag: 0, v: 0, tx: 0, ty: 0, down: false, x: 0, moved: 0, drift: 0, started: false };
    const front = () => { let b = null, bd = 9; panels.forEach((P) => { const d = Math.abs(wrap(P.th - R.a)); if (d < bd) { bd = d; b = P; } }); return b; };
    // tap: cast a ray onto the cylinder and open WhatsApp for the panel that was hit
    const pick = (cx, cy) => {
      const W = res.value[0], H = res.value[1], nx = (cx / W) * 2 - 1, ny = 1 - (cy / H) * 2, th2 = Math.tan((cam.fov * Math.PI) / 360);
      const C = cam.position, L = [0, -0.1, 0];
      let f = [L[0] - C[0], L[1] - C[1], L[2] - C[2]]; const fl = Math.hypot(f[0], f[1], f[2]); f = f.map((v) => v / fl);
      let r = [-f[2], 0, f[0]]; const rl = Math.hypot(r[0], r[2]); r = [r[0] / rl, 0, r[2] / rl];
      const up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const asp = W / H;
      let d = [0, 1, 2].map((k) => f[k] + nx * th2 * asp * r[k] + ny * th2 * up[k]);
      // into group space: undo the x tilt, then the y turn
      const ax = -group.rotation.x, ay = -group.rotation.y;
      const rx = (v) => [v[0], v[1] * Math.cos(ax) - v[2] * Math.sin(ax), v[1] * Math.sin(ax) + v[2] * Math.cos(ax)];
      const ry = (v) => [v[0] * Math.cos(ay) + v[2] * Math.sin(ay), v[1], -v[0] * Math.sin(ay) + v[2] * Math.cos(ay)];
      const o = ry(rx([C[0] - group.position.x, C[1] - group.position.y, C[2] - group.position.z])); d = ry(rx(d));
      const A = d[0] * d[0] + d[2] * d[2], B = 2 * (o[0] * d[0] + o[2] * d[2]), Cc = o[0] * o[0] + o[2] * o[2] - RAD * RAD, disc = B * B - 4 * A * Cc;
      if (disc < 0) return null;
      const tt = (-B - Math.sqrt(disc)) / (2 * A); if (tt <= 0) return null;
      const p = [o[0] + tt * d[0], o[1] + tt * d[1], o[2] + tt * d[2]];
      if (Math.abs(p[1]) > PH / 2) return null;
      const ang = Math.atan2(p[0], p[2]);
      let best = null; panels.forEach((P) => { if (Math.abs(wrap(ang - P.th)) * RAD < PW / 2) best = P; });
      return best;
    };
    const stage = $('#ringStage');
    stage.addEventListener('pointerdown', (e) => { R.down = true; R.x = e.clientX; R.moved = 0; try { stage.setPointerCapture(e.pointerId); } catch (err) { /* pointer already released */ } stage.style.cursor = 'grabbing'; });
    stage.addEventListener('pointermove', (e) => { if (!R.down) return; const dx = e.clientX - R.x; R.x = e.clientX; R.moved += Math.abs(dx); R.drag -= dx * (small ? 0.009 : 0.0045); R.v = -dx * (small ? 0.004 : 0.002); });
    const up = (e) => { if (!R.down) return; R.down = false; stage.style.cursor = ''; if (R.moved < 6 && e.type === 'pointerup') { const P = pick(e.clientX, e.clientY); if (P) window.open(waUrl(P.msg), '_blank', 'noopener'); } };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    return {
      started: () => R.started,
      first,
      start() { if (R.started) return; R.started = true; loadPanels(); },
      resize() { cam.perspective({ fov: small ? 50 : 34, aspect: res.value[0] / res.value[1] }); },
      frame(dt, st) {
        if (!R.down) { R.drag += R.v; R.v *= 0.94; R.drift += dt * 0.035; }
        R.t = st.ringP * Math.PI * 2 * 0.96 + R.drag + R.drift;
        R.a += (R.t - R.a) * (1 - Math.pow(0.9, dt * 60));
        R.tx += ((fine ? (M.ny - 0.5) * -0.08 : 0) - R.tx) * 0.04; R.ty += ((fine ? (M.nx - 0.5) * 0.06 : 0) - R.ty) * 0.04;
        group.rotation.y = -R.a; group.rotation.x = 0.1 + R.tx; group.rotation.z = -0.035 + R.ty * 0.4;
        group.position.y = small ? -0.65 : -0.08;
        cam.position.set(0, 0.25, small ? 10.2 : 12.4); cam.lookAt([0, -0.1, 0]);
        cam.projectionMatrix[9] = (2 * (st.top > 0 ? st.top : Math.min(0, st.bot - res.value[1]))) / res.value[1];
        const F = front(); if (F) show(F);
        return { group, cam };
      },
    };
  })();
  if (ring) root.classList.add('ring-on');
  // the ring's front panels load first; the water section's photo follows
  (ring ? Promise.race([ring.first, new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve()).then(() => heroGo());
  if (ring) ring.start();

  const resize = () => { canvas.style.width = ''; canvas.style.height = ''; const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight; renderer.dpr = Math.max(1, Math.min(devicePixelRatio || 1, small ? 1.5 : 1.5, Math.sqrt((small ? 0.8e6 : 2.2e6) / (W * H)))); fleetM.program.uniforms.uBox.value = small ? 0.44 : 0; hero.program.uniforms.uFit.value = small ? 0.78 : 0; marinaM.program.uniforms.uHz.value = small ? 0.384 : 0.229; renderer.setSize(W, H); res.value[0] = W; res.value[1] = H; if (ring) ring.resize(); };
  resize();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); root.classList.remove('gl-on', 'ring-on'); gl = null; measure(); });

  // ripples
  let ri = 0;
  const ripple = (sx, sy, amp) => {
    const W = res.value[0], H = res.value[1]; const rs = W / H, rim = HERO_IMG[0] / HERO_IMG[1];
    const z = 1 + 0.12 * U.heroScroll, fit = hero.program.uniforms.uFit.value, f = hero.program.uniforms.uFocus.value;
    let u, v;
    if (fit > 0) { u = f[0] + (sx / W - 0.5) * fit / z; v = 0.66 + (1 - sy / H - 0.55) * fit * rim / rs / z; }
    else { let s0 = rs > rim ? 1 : rs / rim, s1 = rs > rim ? rim / rs : 1; s0 /= z; s1 /= z; const cx = clamp(f[0], s0 / 2, 1 - s0 / 2), cy = clamp(f[1], s1 / 2, 1 - s1 / 2); u = cx + (sx / W - 0.5) * s0; v = cy + (0.5 - sy / H) * s1; }
    if (v > HZ - 0.006) return;
    const r = R[ri].value; r[0] = u; r[1] = v; r[2] = time.value; r[3] = amp; ri = (ri + 1) % (small ? 4 : NR);
  };
  let lastRip = 0, lx = 0, ly = 0;
  if (!reduce) {
    $('#hero').addEventListener('pointermove', (e) => { const now = performance.now(); if (now - lastRip > 140 && Math.hypot(e.clientX - lx, e.clientY - ly) > 40) { lastRip = now; lx = e.clientX; ly = e.clientY; ripple(e.clientX, e.clientY, 0.9); } }, { passive: true });
    $('#hero').addEventListener('pointerdown', (e) => ripple(e.clientX, e.clientY, 1.2), { passive: true });
  }

  const U = { heroScroll: 0 };
  let nextAuto = 2, cleared = '', fc = 0, lastSig = '';
  gl = {
    resize,
    heroReady: heroP,
    firstReady: ring ? Promise.race([ring.first, new Promise((r) => setTimeout(() => r(true), 3500))]) : heroP,
    loadRest,
    U,
    ring,
    frame(dt, st, first) {
      if (first) time.value += reduce ? 0 : dt;
      const t = time.value;
      if (first && uploadQ.length) { const q = uploadQ.shift(); q.update(); if (q._ready) q._ready(); } // at most one texture upload per frame
      mouse.value[0] = lerp(mouse.value[0], M.nx, 0.06); mouse.value[1] = lerp(mouse.value[1], M.ny, 0.06);
      let mesh = null, top = 0, bot = 0, camR;
      if (st.scene === 'hero' && ready.hero) {
        const u = hero.program.uniforms; U.heroScroll = st.heroP;
        u.uScroll.value = st.heroP; u.uVel.value = st.vel; u.uIntro.value = st.intro; u.uOffH.value = Math.max(0, st.top) / res.value[1];
        if (small) { u.uFocus.value[0] = 0.45 + 0.04 * Math.sin(t * 0.08); u.uFocus.value[1] = 0.5; } else { u.uFocus.value[0] = 0.5; u.uFocus.value[1] = 0.5; }
        if (!reduce && t > nextAuto) { nextAuto = t + 2.6 + Math.random() * 2; ripple(res.value[0] * (0.15 + Math.random() * 0.7), res.value[1] * (0.82 + Math.random() * 0.15), 0.6); }
        mesh = hero; top = st.top; bot = st.bot;
      } else if (st.scene === 'fleet') {
        const i = Math.min(st.idx, N - 1), j = Math.min(i + 1, N - 1), u = fleetM.program.uniforms;
        if (ready.fleet[i]) {
        u.uA.value = fTex[i]; u.uSA.value = fSize[i]; u.uFA.value = foc[i];
        const okB = ready.fleet[j]; u.uB.value = okB ? fTex[j] : fTex[i]; u.uSB.value = okB ? fSize[j] : fSize[i]; u.uFB.value = okB ? foc[j] : foc[i];
        u.uProg.value = okB ? st.frac : 0; u.uVel.value = st.vel;
        u.uOff.value = (st.top > 0 ? st.top : Math.min(0, st.bot - res.value[1])) / res.value[1];
        mesh = fleetM; top = st.top; bot = st.bot; }
      } else if (st.scene === 'ring' && ring) {
        ring.start(); const r = ring.frame(dt, st); mesh = r.group; camR = r.cam; top = st.top; bot = st.bot;
      } else if (st.scene === 'marina' && ready.marina) {
        marinaM.program.uniforms.uProgS.value = st.marP; marinaM.program.uniforms.uOff.value = Math.max(0, st.top) / res.value[1]; mesh = marinaM; top = st.top; bot = st.bot;
      }
      // phones: when nothing is moving, the ambient motion renders at half rate
      fc++;
      const sig = st.scene + (st.idx + st.frac).toFixed(4) + st.heroP.toFixed(4) + st.top.toFixed(0) + mouse.value[0].toFixed(3) + mouse.value[1].toFixed(3);
      const still = sig === lastSig && Math.abs(st.vel) < 0.002; lastSig = sig;
      if (mesh && small && still && (fc & 1) && !st.multi) return;
      // only shade the visible band of the window section
      const H = res.value[1], d = renderer.dpr, pad = st.multi ? 0 : 90;
      if (!mesh) { top = st.top; bot = st.bot; }
      const y0 = clamp(top - pad, 0, H), y1 = clamp(bot + pad, 0, H);
      if (y1 - y0 < 1) return;
      g.enable(g.SCISSOR_TEST);
      g.scissor(0, Math.floor((H - y1) * d), Math.ceil(res.value[0] * d), Math.ceil((y1 - y0) * d));
      if (mesh) renderer.render(camR ? { scene: mesh, camera: camR } : { scene: mesh }); else g.clear(g.COLOR_BUFFER_BIT);
      g.disable(g.SCISSOR_TEST);
    },
  };
  return true;
}

/* ---------- main loop ---------- */
const setT = (el, v) => { if (el._t !== v) { el._t = v; el.style.transform = v; } };
const setO = (el, v) => { if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const WS = [0, 1, 2, 3].map(() => ({ scene: '', top: 0, bot: 0 }));
const S = { multi: false, ringP: 0, y: 0, lastY: 0, vel: 0, fPos: 0, intro: 0, introT0: 0, mqX: 0, headerAway: false, lastTheme: '', railOn: -1, fbOn: -1, scene: '', heroP: 0, top: 0, bot: 0, idx: 0, frac: 0, marP: 0 };
let lastT = performance.now(), started = false, loadedAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - lastT) / 1000, 0.05); lastT = now;
  if (lenis) lenis.raf(now);
  const y = lenis ? lenis.scroll : window.scrollY;
  const vh = L.vh, vw = L.vw;
  const dy = y - S.lastY; S.lastY = y;
  S.vel = lerp(S.vel, clamp((dy / Math.max(dt, 0.001)) / vh / 3, -1, 1), 0.12);
  if (reduce) S.vel = 0;
  if (loadedAt) S.intro = reduce ? 1 : clamp((now - loadedAt) / 2200, 0, 1);

  // hero
  const hp = clamp((y - L.heroTop) / L.heroH, 0, 1); S.heroP = hp;
  if (y + vh > L.heroTop && hp < 1) setO(heroIn, clamp(1 - hp * 2.2, 0, 1).toFixed(2));

  // intro words
  if (!reduce) {
    const p = clamp((y + vh * 0.85 - L.introTop) / (L.introH + vh * 0.35), 0, 1);
    const lit = Math.floor(p * introWords.length);
    if (lit !== introLit) { for (let i = 0; i < introWords.length; i++) { const on = i < lit; if (introWords[i]._on !== on) { introWords[i]._on = on; introWords[i].classList.toggle('on', on); } } introLit = lit; }
  }
  // parallax figures
  for (let i = 0; i < L.par.length; i++) { const o = L.par[i]; const c = o.top + o.h / 2 - (y + vh / 2); if (Math.abs(c) < vh * 1.5) setT(o.el, 'translate3d(0,' + (c * o.k).toFixed(0) + 'px,0)'); }
  // marquee
  if (!reduce && L.mqW) {
    S.mqX -= (40 + Math.abs(S.vel) * 900) * dt * (dy < 0 ? -1 : 1);
    if (S.mqX <= -L.mqW) S.mqX += L.mqW; if (S.mqX > 0) S.mqX -= L.mqW;
    if (y + vh > L.introTop && y < L.fleetTop) setT(mq, 'translate3d(' + S.mqX.toFixed(1) + 'px,0,0) skewX(' + (S.vel * -10).toFixed(1) + 'deg)');
  }

  // fleet pinned horizontal
  const travel = Math.max(L.fleetH - vh, 1);
  const fp = clamp((y - L.fleetTop) / travel, 0, 1) * (N - 1);
  const fi = Math.min(Math.floor(fp), N - 1), ff = fp - fi;
  const eased = fi + ease(clamp((ff - 0.12) / 0.76, 0, 1));
  S.fPos = reduce ? Math.round(eased) : lerp(S.fPos, eased, 1 - Math.pow(0.84, dt * 60));
  if (Math.abs(S.fPos - eased) < 0.0005) S.fPos = eased;
  const inFleet = y + vh > L.fleetTop && y < L.fleetTop + L.fleetH;
  if (inFleet) {
    // the type moves while the liquid wipe crosses the screen (about 25% to 80% of each step)
    const ti = Math.floor(S.fPos), tf = S.fPos - ti, tPos = ti + ease(clamp((tf - 0.25) / 0.55, 0, 1));
    setT(track, 'translate3d(' + (-tPos * vw).toFixed(1) + 'px,0,0)');
    for (let i = 0; i < N; i++) {
      const d = i - tPos, ad = Math.abs(d);
      if (ad > 1.2) continue;
      setT(slideNames[i], 'translate3d(' + (ad * vw * 0.06).toFixed(1) + 'px,0,0)'); // outgoing type lags behind, incoming arrives from beyond the edge
      setO(slideMetas[i], clamp(1 - ad * 3.2, 0, 1).toFixed(2));
      setT(slideMetas[i], 'translate3d(0,' + (ad * 40).toFixed(0) + 'px,0)');
    }
    const on = Math.round(S.fPos);
    if (on !== S.railOn) { S.railOn = on; railItems.forEach((r, k) => r.classList.toggle('on', k === on)); fleetCount.textContent = String(on + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0'); }
    setT(fleetBar, 'scaleX(' + (S.fPos / (N - 1)).toFixed(3) + ')');
    if (!gl && on !== S.fbOn) { S.fbOn = on; stageFallback.forEach((im, k) => { if (k === on && im.loading === 'lazy') im.loading = 'eager'; im.classList.toggle('on', k === on); }); }
  }

  // booking line
  const bp = clamp((y + vh * 0.7 - L.bookTop) / (L.bookH * 0.7), 0, 1);
  setT(stepsLine, 'scaleX(' + bp.toFixed(3) + ')');
  // footer wordmark
  const fpp = clamp((y + vh - L.footTop) / L.footH, 0, 1);
  if (y + vh > L.footTop - 50) for (let i = 0; i < footLetters.length; i++) setT(footLetters[i], 'translate3d(0,' + ((1 - fpp) * (70 + i * 18)).toFixed(1) + '%,0)');

  // header theme and visibility
  const probe = y + 34; let th = 'dark';
  for (let i = 0; i < L.themes.length; i++) { const s = L.themes[i]; if (probe >= s.top && probe < s.bot) th = s.th; }
  const inPin = inFleet && y > L.fleetTop + 10 && y < L.fleetTop + travel - 10;
  if (inPin) th = 'dark';
  if (th !== S.lastTheme) { S.lastTheme = th; header.dataset.theme = th; }
  const solid = y > 20 && !inPin;
  if (solid !== S.solid) { S.solid = solid; header.classList.toggle('solid', solid); }
  const pastHero = y > L.heroTop + L.heroH || y + vh < L.heroTop;
  if (pastHero !== S.pastHero) { S.pastHero = pastHero; root.classList.toggle('past-hero', pastHero); }
  const away = y > vh && dy > 2 ? true : dy < -2 || y < vh ? false : S.headerAway;
  if (away !== S.headerAway && !root.classList.contains('menu-open')) { S.headerAway = away; header.classList.toggle('away', away); }
  const wf = y > vh * 0.8 && !inFleet && !(y + vh > L.ringTop && y < L.ringTop + L.ringH) && !(y + vh > L.marTop && y < L.marTop + L.marH) && !(y + vh > L.regTop + 80 && y < L.regBot - 40) && y + vh < L.ctTop + 60;
  if (waFloat && wf !== S.wf) { S.wf = wf; waFloat.classList.toggle('show', wf); }

  // cursor
  if (fine) {
    cur.rx = lerp(cur.rx, M.x, reduce ? 1 : 0.28); cur.ry = lerp(cur.ry, M.y, reduce ? 1 : 0.28);
    setT(curDot, 'translate3d(' + M.x + 'px,' + M.y + 'px,0)');
    setT(curRing, 'translate3d(' + cur.rx.toFixed(1) + 'px,' + cur.ry.toFixed(1) + 'px,0)');
    if (pk.on || peek.classList.contains('on')) {
      const nx = lerp(pk.x, M.x + 28, 0.14), ny = lerp(pk.y, M.y - 120, 0.14); pk.vx = lerp(pk.vx, nx - pk.x, 0.2); pk.x = nx; pk.y = ny;
      peek.style.transform = 'translate3d(' + pk.x.toFixed(1) + 'px,' + pk.y.toFixed(1) + 'px,0) rotate(' + clamp(pk.vx * 0.5, -8, 8).toFixed(2) + 'deg)';
    } else { pk.x = M.x + 28; pk.y = M.y - 120; }
  }

  // WebGL: pick the one window section on screen
  if (gl) {
    // every window section on screen is shaded in its own band (two only while one hands over to the next)
    let n = 0;
    S.idx = Math.floor(S.fPos); S.frac = S.fPos - S.idx;
    S.marP = clamp((y + vh - L.marTop) / (L.marH + vh), 0, 1);
    S.ringP = clamp((y - L.ringTop) / Math.max(L.ringH - vh, 1), 0, 1);
    const win = (name, a, h) => { if (y + vh > a && y < a + h) { WS[n].scene = name; WS[n].top = a - y; WS[n].bot = a + h - y; n++; } };
    win('hero', L.heroTop, L.heroH);
    if (inFleet) win('fleet', L.fleetTop, L.fleetH);
    if (gl.ring) win('ring', L.ringTop, L.ringH);
    win('marina', L.marTop, L.marH);
    S.multi = n > 1;
    for (let i = 0; i < n; i++) { S.scene = WS[i].scene; S.top = WS[i].top; S.bot = WS[i].bot; gl.frame(dt, S, i === 0); }
    if (y > 8) gl.loadRest();
  }
}

/* ---------- boot ---------- */
const ldNum = $('#ldNum');
function boot() {
  measure();
  requestAnimationFrame(frame);
  const t0 = performance.now();
  let shown = 0;
  const tick = () => { const p = Math.min((performance.now() - t0) / 1100, 1); const v = Math.floor(ease(p) * 100); if (v !== shown) { shown = v; ldNum.textContent = String(v).padStart(3, '0'); } if (p < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const fonts = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  const glP = initGL().then((ok) => (ok && gl ? gl.firstReady.then((h) => { if (h) root.classList.add('gl-on'); else { gl = null; root.classList.remove('ring-on'); } return h; }) : false)).catch(() => { gl = null; root.classList.remove('ring-on'); return false; });
  const minWait = new Promise((r) => setTimeout(r, 1150));
  const maxWait = new Promise((r) => setTimeout(r, 4000));
  Promise.race([Promise.all([fonts, glP, minWait]), maxWait]).then(() => {
    measure();
    root.classList.add('loaded'); loadedAt = performance.now();
  });
}
boot();
