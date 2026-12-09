// Evali Yacht Rentals
// WhatsApp number in international format, digits only. Swap this one value to update every button.
const WA_NUMBER = '971500000000';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const isPhone = matchMedia('(max-width:700px)').matches;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mouse = { tx: 0, ty: 0, x: 0, y: 0 };

$('#yr').textContent = new Date().getFullYear();

/* WhatsApp links */
const waLink = msg => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;
$$('.js-wa').forEach(a => {
  a.href = waLink(a.dataset.msg || 'Hello Evali Yachts, I would like to book a yacht.');
  a.target = '_blank';
  a.rel = 'noopener';
});

/* enquiry form opens WhatsApp with the message filled in */
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, note = $('#fNote');
  const name = f.name.value.trim();
  if (!name) { note.textContent = 'Please add your name so we know who to reply to.'; note.classList.add('err'); f.name.focus(); return; }
  note.textContent = 'Opens WhatsApp with your enquiry filled in.'; note.classList.remove('err');
  let d = f.date.value;
  if (d) { const dt = new Date(d + 'T00:00:00'); if (!isNaN(dt)) d = dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
  const lines = ['Hello Evali Yachts, I would like to enquire about a yacht charter.', '', `Name: ${name}`];
  if (d) lines.push(`Date: ${d}`);
  if (f.guests.value) lines.push(`Guests: ${f.guests.value}`);
  lines.push(`Experience: ${f.exp.value}`);
  if (f.msg.value.trim()) lines.push(`Details: ${f.msg.value.trim()}`);
  window.open(waLink(lines.join('\n')), '_blank', 'noopener');
});

/* header, menu */
const top = $('#top');
const onScrollUI = () => top.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onScrollUI, { passive: true }); onScrollUI();
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
$$('#nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu')));

/* reveals */
$$('.sec-head,.yc,.ex,.steps li,.loc-card,.map,.wa-big,.form').forEach(el => el.classList.add('reveal'));
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15, rootMargin: '0px 0px -5% 0px' });
$$('.reveal,.jcard').forEach(el => io.observe(el));

/* cursor: dot inside ring */
if (fine) {
  document.documentElement.classList.add('has-cur');
  const dot = $('#curDot'), ring = $('#curRing');
  let cx = -100, cy = -100, rx = -100, ry = -100;
  addEventListener('mousemove', e => { cx = e.clientX; cy = e.clientY; mouse.tx = cx / innerWidth * 2 - 1; mouse.ty = cy / innerHeight * 2 - 1; dot.style.transform = `translate3d(${cx}px,${cy}px,0)`; }, { passive: true });
  document.addEventListener('mouseover', e => ring.classList.toggle('big', !!e.target.closest('a,button,input,select,textarea,#sea')));
  (function rl() { rx += (cx - rx) * .2; ry += (cy - ry) * .2; ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`; requestAnimationFrame(rl); })();
}

/* loader */
const ldBar = $('#ldBar'), loader = $('#loader');
ldBar.style.width = '40%';
let loaderDone = false;
const hideLoader = () => { if (loaderDone) return; loaderDone = true; ldBar.style.width = '100%'; setTimeout(() => loader.classList.add('done'), 250); };
setTimeout(hideLoader, 3500);

/* lazy 3D */
const start = () => Promise.all([
  import('three'),
  import('three/addons/postprocessing/EffectComposer.js'),
  import('three/addons/postprocessing/RenderPass.js'),
  import('three/addons/postprocessing/UnrealBloomPass.js'),
  import('three/addons/postprocessing/OutputPass.js'),
  import('three/addons/postprocessing/ShaderPass.js'),
  import('three/addons/objects/Water.js')
]).then(([THREE, a, b, c, d, e, f]) => initScene(THREE, { ...a, ...b, ...c, ...d, ...e, ...f })).catch(err => { console.warn('3D unavailable', err); hideLoader(); });
if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });


/* ---------- 3D: yacht on the water, Dubai Marina skyline at golden hour ---------- */
function initScene(THREE, A) {
  const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, Water } = A;
  const canvas = $('#sea');
  const dpr = Math.min(devicePixelRatio || 1, isPhone ? 1.5 : 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (!isPhone) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isPhone ? 55 : 40, 1, 0.1, 2500);

  const sun = new THREE.Vector3(-0.35, 0.07, -1).normalize();
  const U = { uTime: { value: 0 }, uSun: { value: sun }, uDusk: { value: 0 }, uLights: { value: .3 } };

  // sky colours authored in display space, converted to linear for the HDR pipeline
  const SKY = `
  uniform vec3 uSun; uniform float uDusk;
  vec3 skyD(vec3 d){
    float h = d.y;
    vec3 zen = mix(vec3(.16,.22,.40), vec3(.06,.09,.21), uDusk);
    vec3 mid = mix(vec3(.82,.50,.52), vec3(.50,.29,.42), uDusk);
    vec3 hor = mix(vec3(1.,.74,.47), vec3(.97,.55,.36), uDusk);
    vec3 c = mix(hor, mid, smoothstep(0.0,.2,h));
    c = mix(c, zen, smoothstep(.16,.62,h));
    float s = max(dot(d,uSun),0.);
    c += vec3(1.,.6,.3)*pow(s,8.)*.4 + vec3(1.,.8,.55)*pow(s,70.)*.55;
    if(h<0.) c = mix(hor*.7, vec3(.05,.1,.16), smoothstep(0.,-.25,h));
    return c;
  }
  vec3 skyCol(vec3 d){
    vec3 c = pow(skyD(d), vec3(2.2));
    float s = max(dot(d,uSun),0.);
    c += vec3(1.,.82,.6)*smoothstep(.9986,.9993,s)*5.;
    return c;
  }`;

  /* sky */
  const skyMat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: SKY + `varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(normalize(vD)),1.); }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), skyMat);
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);

  /* environment reflections from the sky */
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  scene.environment = pm.fromScene(envScene, 0, 1, 500).texture;

  const fogA = new THREE.Color(0xe9a173), fogB = new THREE.Color(0xc06a58);
  scene.fog = new THREE.Fog(fogA.clone(), 320, 1500);

  /* water with real planar reflections */
  const normals = new THREE.TextureLoader().load('img/waternormals.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  const water = new Water(new THREE.PlaneGeometry(4000, 4000), {
    textureWidth: isPhone ? 384 : 1024, textureHeight: isPhone ? 384 : 1024,
    waterNormals: normals, sunDirection: sun.clone(), sunColor: 0xffc890, waterColor: 0x062033,
    distortionScale: 2.2, fog: true
  });
  water.rotation.x = -Math.PI / 2;
  water.material.uniforms.size.value = 3.2;
  scene.add(water);

  /* skyline: varied towers, twisted and round forms, lit windows and glass reflections */
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const boxes = [], rounds = [];
  const add = (x, z, w, d, h, opt = {}) => (opt.round ? rounds : boxes).push({ x, z, w, d, h, y: opt.y || 0, tw: opt.tw || 0 });
  for (let i = 0; i < 70; i++) {
    const x = -90 + rnd() * 200, z = -185 - rnd() * 50, w = 5 + rnd() * 5, h = 14 + Math.pow(rnd(), 1.8) * 52;
    const r = rnd(); add(x, z, w, r < .5 ? w * (.7 + rnd() * .6) : w, h, { round: r > .8, tw: r > .72 && r <= .8 ? .02 : 0 });
  }
  for (let i = 0; i < 34; i++) add(-260 + rnd() * 160, -170 - rnd() * 25, 6 + rnd() * 6, 6 + rnd() * 6, 10 + rnd() * 26);
  for (let i = 0; i < 56; i++) add(110 + rnd() * 270, -280 - rnd() * 120, 7 + rnd() * 8, 7 + rnd() * 8, 12 + rnd() * 45, { round: rnd() > .85 });
  for (let i = 0; i < 40; i++) add(-460 + rnd() * 220, -260 - rnd() * 100, 7 + rnd() * 8, 7 + rnd() * 8, 8 + rnd() * 26);
  [[15, 52], [12, 40], [9, 34], [6.5, 28], [4.5, 24], [2.6, 20], [1, 30]].reduce((y, [w, h]) => { add(230, -430, w, w, h, { y, round: true }); return y + h; }, 0);
  add(-20, -195, 7, 7, 82, { tw: .022 }); add(12, -205, 8, 8, 88, { round: true }); add(40, -198, 6.5, 6.5, 72); add(-50, -210, 7, 7, 76, { tw: .015 }); add(70, -215, 7, 7, 66, { round: true }); add(-5, -225, 6, 6, 92);

  const cityV = `attribute float aTw; attribute float aRound; varying vec3 vW; varying vec3 vN; varying vec2 vQ; varying float vSeed; varying float vTop;
    void main(){
      vec3 p = position; vec3 n = normal;
      vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      float a = aTw * p.y * s.y; float ca = cos(a), sa = sin(a);
      p.xz = mat2(ca,-sa,sa,ca)*p.xz; n.xz = mat2(ca,-sa,sa,ca)*n.xz;
      float u = aRound > .5 ? atan(position.z, position.x)*.5*s.x : (abs(normal.x)>.5 ? position.z*s.z : position.x*s.x);
      vQ = vec2(u, position.y*s.y); vTop = s.y - position.y*s.y;
      mat4 m = modelMatrix*instanceMatrix; vec4 w = m*vec4(p,1.);
      vN = normalize(mat3(m)*n); vW = w.xyz;
      vSeed = instanceMatrix[3].x*.131+instanceMatrix[3].z*.717;
      gl_Position = projectionMatrix*viewMatrix*w;
    }`;
  const cityF = SKY + `uniform float uLights; varying vec3 vW; varying vec3 vN; varying vec2 vQ; varying float vSeed; varying float vTop;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec3 N = normalize(vN);
      vec3 V = normalize(vW-cameraPosition);
      float up = clamp(vW.y/80.,0.,1.);
      vec3 c = mix(vec3(.035,.04,.07), vec3(.10,.08,.13), up);
      if(abs(N.y)<.5){
        float style = hash(vec2(vSeed,1.3));
        vec2 cs = style < .5 ? vec2(1.7,1.4) : vec2(3.2,1.2);
        vec2 cell = floor(vQ/cs); vec2 f = fract(vQ/cs);
        float win = smoothstep(.08,.14,f.x)*smoothstep(.92,.86,f.x)*smoothstep(.16,.24,f.y)*smoothstep(.9,.82,f.y);
        float mull = step(.5,style)*(1.-smoothstep(.0,.04,abs(f.x-.5)));
        win *= 1.-mull;
        // glass reflects the sunset sky
        vec3 R = reflect(V,N); R.y = abs(R.y)*.6+.02;
        float fr = .08+.92*pow(1.-max(dot(-V,N),0.),4.);
        vec3 refl = skyCol(normalize(R));
        c = mix(c, refl*.55, win*fr*(1.-uDusk*.5));
        c += vec3(.9,.45,.25)*max(dot(N,normalize(vec3(uSun.x,0.,uSun.z))),0.)*.05*(1.-uDusk);
        float r = hash(cell+vSeed);
        float lit = step(1.-uLights*.6, r);
        vec3 wc = mix(vec3(1.,.66,.32), vec3(.8,.86,1.), step(.8,hash(cell*1.7+vSeed)));
        c += wc*win*lit*(.5+1.6*uLights)*(.6+.4*hash(cell*3.1));
        // crown light near the top
        c += vec3(1.,.75,.45)*(1.-smoothstep(0.,.5,vTop))*step(.4,hash(vec2(vSeed,7.)))*uLights*1.5;
      } else c *= .6;
      float d = length(vW.xz-cameraPosition.xz);
      c = mix(c, skyCol(normalize(vec3(V.x,.04,V.z))), smoothstep(150.,600.,d)*.85);
      gl_FragColor = vec4(c,1.);
    }`;
  const cityMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: cityV, fragmentShader: cityF });
  const mkCity = (geo, list, round) => {
    const m = new THREE.InstancedMesh(geo, cityMat, list.length);
    const tw = new Float32Array(list.length), rd = new Float32Array(list.length).fill(round ? 1 : 0);
    const mtx = new THREE.Matrix4();
    list.forEach((t, i) => { mtx.makeScale(t.w, t.h, t.d); mtx.setPosition(t.x, t.y, t.z); m.setMatrixAt(i, mtx); tw[i] = t.tw; });
    geo.setAttribute('aTw', new THREE.InstancedBufferAttribute(tw, 1));
    geo.setAttribute('aRound', new THREE.InstancedBufferAttribute(rd, 1));
    m.frustumCulled = false; scene.add(m);
  };
  const bg = new THREE.BoxGeometry(1, 1, 1, 1, isPhone ? 8 : 16, 1); bg.translate(0, .5, 0);
  const cg = new THREE.CylinderGeometry(.5, .5, 1, isPhone ? 14 : 24, 1); cg.translate(0, .5, 0);
  mkCity(bg, boxes, false); mkCity(cg, rounds, true);
  const land = new THREE.Mesh(new THREE.BoxGeometry(1600, 2.4, 560), new THREE.MeshBasicMaterial({ color: 0x150f1b }));
  land.position.set(0, 0, -440); scene.add(land);

  /* observation wheel, placed right of the marina so it never sits behind the headline */
  const wheel = new THREE.Group();
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2a2230, metalness: .8, roughness: .35 });
  const R = 22;
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, .45, 8, 120), wheelMat));
  const spokes = []; for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; spokes.push(0, 0, 0, Math.cos(a) * R, Math.sin(a) * R, 0); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(spokes, 3));
  wheel.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x8a6a7a, transparent: true, opacity: .6 })));
  const lp = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; lp.push(Math.cos(a) * R, Math.sin(a) * R, 0); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lightsMat = new THREE.PointsMaterial({ color: 0xffd7a6, size: 1.2, sizeAttenuation: true, transparent: true, opacity: .5 });
  wheel.add(new THREE.Points(lg, lightsMat));
  const legG = new THREE.CylinderGeometry(.5, .8, R + 4, 8);
  [-1, 1].forEach(s => { const l = new THREE.Mesh(legG, wheelMat); l.position.set(s * 6, -(R + 4) / 2, 0); l.rotation.z = s * .25; wheel.add(l); });
  wheel.position.set(150, R + 4, -170); wheel.rotation.y = -.5;
  scene.add(wheel);

  /* yacht: lofted hull, layered decks, tinted glass, chrome rails */
  const yacht = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf6f4f0, roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .08 });
  const hullMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .2, metalness: .05, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0f1a24, roughness: .04, metalness: .6, clearcoat: 1, envMapIntensity: 1.6 });
  const teak = new THREE.MeshStandardMaterial({ color: 0x9a6640, roughness: .6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .08, metalness: 1, envMapIntensity: 1.4 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0xece4d6, roughness: .85 });

  const NS = isPhone ? 48 : 80, M = isPhone ? 14 : 22;
  const X0 = -7, X1 = 7.4;
  const station = x => {
    const fw = x < 1.5 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((x - 1.5) / (X1 - 1.5), 2.2)));
    const hb = 1.85 * Math.max(fw, .0001) * (x < -6 ? 1 - Math.pow((x + 6) / -1, 2) * .06 : 1);
    const sh = 1.72 + .32 * Math.pow(Math.max(0, (x - 1.5) / (X1 - 1.5)), 2);
    const kb = .02 + 1.25 * Math.pow(Math.max(0, (x - 2.2) / (X1 - 2.2)), 1.7);
    return { hb, sh, kb };
  };
  const pos = [], col = [], idx = [];
  const cNavy = new THREE.Color(0x0b1c2e), cGold = new THREE.Color(0xd2a46c), cWhite = new THREE.Color(0xf6f4f0);
  for (let i = 0; i <= NS; i++) {
    const x = X0 + (X1 - X0) * i / NS, { hb, sh, kb } = station(x);
    for (let j = -M; j <= M; j++) {
      const s = Math.abs(j) / M;
      const y = kb + (sh - kb) * Math.pow(s, 1.7);
      const z = Math.sign(j) * hb * (1 - Math.pow(1 - s, 2.4)) * (1 + .04 * s);
      pos.push(x, y, z);
      const boot = .58 + (x > 2 ? (x - 2) * .03 : 0);
      const c = y < boot ? cNavy : (y < boot + .08 ? cGold : cWhite);
      col.push(c.r, c.g, c.b);
    }
  }
  const W = 2 * M + 1;
  for (let i = 0; i < NS; i++) for (let j = 0; j < W - 1; j++) {
    const a = i * W + j, b = a + W;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // transom cap
  const base = pos.length / 3, st0 = station(X0);
  pos.push(X0, (st0.kb + st0.sh) / 2, 0); col.push(1, 1, 1);
  for (let j = 0; j < W - 1; j++) idx.push(base, j + 1, j);
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  hg.setIndex(idx); hg.computeVertexNormals();
  const hull = new THREE.Mesh(hg, hullMat); yacht.add(hull);
  // teak deck following the sheer
  const dp = [], di = [];
  for (let i = 0; i <= NS; i++) { const x = X0 + (X1 - X0) * i / NS, { hb, sh } = station(x); dp.push(x, sh + .01, -hb * .97, x, sh + .01, hb * .97); }
  for (let i = 0; i < NS; i++) { const a = i * 2; di.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals();
  const deck = new THREE.Mesh(dg, teak); yacht.add(deck);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(1.0, .1, 3.4), teak); plat.position.set(-7.45, .62, 0); yacht.add(plat);

  // rounded deck levels
  const plan = (x0, x1, hb, nose) => {
    const s = new THREE.Shape(), r = .45;
    s.moveTo(x0 + r, -hb);
    s.lineTo(x1 - nose, -hb);
    s.bezierCurveTo(x1 - nose * .3, -hb, x1, -hb * .45, x1, 0);
    s.bezierCurveTo(x1, hb * .45, x1 - nose * .3, hb, x1 - nose, hb);
    s.lineTo(x0 + r, hb);
    s.quadraticCurveTo(x0, hb, x0, hb - r);
    s.lineTo(x0, -hb + r);
    s.quadraticCurveTo(x0, -hb, x0 + r, -hb);
    return s;
  };
  const level = (x0, x1, hb, h, y, slope, mat, bevel = .08) => {
    const g = new THREE.ExtrudeGeometry(plan(x0, x1, hb, 1.6), { depth: h, steps: 1, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 28 });
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i), xx = p.getX(i), k = THREE.MathUtils.clamp(yy / h, 0, 1.2);
      if (xx > x1 - slope - 1) p.setX(i, xx - k * slope * THREE.MathUtils.clamp((xx - (x1 - slope - 1)) / (slope + 1), 0, 1));
      p.setZ(i, p.getZ(i) * (1 - k * .05));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.position.y = y; return m;
  };
  const y1 = 1.78;
  yacht.add(level(-5.4, 3.6, 1.5, 1.05, y1, 1.9, white));
  yacht.add(level(-5.0, 3.45, 1.53, .55, y1 + .3, 1.75, glass, .02));
  const y2 = y1 + 1.15;
  yacht.add(level(-4.2, 1.8, 1.38, .1, y2 - .02, .2, white, .05));          // overhang lip
  yacht.add(level(-3.7, 1.5, 1.3, .72, y2 + .08, 1.3, white));
  yacht.add(level(-3.35, 1.38, 1.33, .36, y2 + .26, 1.15, glass, .02));
  const y3 = y2 + .88;
  yacht.add(level(-3.3, .6, 1.22, .3, y3, .6, white, .06));                 // flybridge coaming
  const roof = level(-4.8, .4, 1.45, .06, y3 + 1.05, .3, white, .05); yacht.add(roof);
  const postG = new THREE.CylinderGeometry(.035, .035, 1.0, 10);
  [[-4.4, 1.15], [-4.4, -1.15], [-.2, 1.1], [-.2, -1.1]].forEach(([x, z]) => { const p = new THREE.Mesh(postG, chrome); p.position.set(x, y3 + .55, z); yacht.add(p); });
  const arch = new THREE.Mesh(new THREE.CapsuleGeometry(.16, 1.3, 6, 12), white); arch.rotation.x = Math.PI / 2; arch.position.set(-2.2, y3 + 1.22, 0); yacht.add(arch);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.24, 24, 16), white); dome.position.set(-2.2, y3 + 1.42, .35); yacht.add(dome);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .7, 8), chrome); mast.position.set(-2.4, y3 + 1.6, -.3); yacht.add(mast);
  // loungers on the bow and sun deck
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.4, .14, 2.0), cushion); pad.position.set(4.6, 2.0, 0); pad.rotation.z = -.05; yacht.add(pad);
  const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.2, .22, 2.2), cushion); sofa.position.set(-5.9, y2 - .05, 0); yacht.add(sofa);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.9, .2, 1.8), cushion); seat.position.set(-2.4, y3 + .38, 0); yacht.add(seat);
  // chrome rails with stanchions along the sheer
  const stanG = new THREE.CylinderGeometry(.02, .02, .5, 6);
  [1, -1].forEach(sd => {
    const pts = [];
    for (let i = 0; i <= 30; i++) { const x = -6.6 + i / 30 * 13.2, { hb, sh } = station(x); pts.push(new THREE.Vector3(x, sh + .5, sd * hb * .93)); }
    yacht.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, .028, 8), chrome));
    for (let i = 0; i <= 12; i++) { const x = -6.4 + i / 12 * 12.6, { hb, sh } = station(x); const s = new THREE.Mesh(stanG, chrome); s.position.set(x, sh + .25, sd * hb * .93); yacht.add(s); }
  });
  // hull windows
  [1, -1].forEach(sd => {
    const g = new THREE.CapsuleGeometry(.08, 1.6, 4, 10); g.rotateZ(Math.PI / 2);
    for (let i = 0; i < 2; i++) { const w = new THREE.Mesh(g, glass); const x = -2.2 + i * 2.2, { hb } = station(x); w.position.set(x, 1.12, sd * hb * 1.035); w.scale.z = .3; yacht.add(w); }
  });
  yacht.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  yacht.position.y = -.45;
  scene.add(yacht);

  /* soft contact shadow under the hull */
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d'); const gr = sx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,8,16,.55)'); gr.addColorStop(1, 'rgba(0,8,16,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(17, 6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .03; scene.add(shadow);

  /* lights */
  scene.add(new THREE.HemisphereLight(0xffd2b0, 0x0d2438, .7));
  const key = new THREE.DirectionalLight(0xffc28a, 2.6);
  key.position.set(sun.x * 40, 14, sun.z * 40 + 6);
  if (!isPhone) {
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.bias = -.0005;
    Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 90 });
  }
  scene.add(key); scene.add(key.target);
  const fill = new THREE.DirectionalLight(0x9fbcff, .45); fill.position.set(20, 15, 30); scene.add(fill);

  /* post: bloom, ACES output, grain and vignette */
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), isPhone ? .35 : .45, .55, .9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grain = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmt: { value: isPhone ? .035 : .045 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uAmt; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec4 c = texture2D(tDiffuse,vUv); float n = h(vUv*vec2(1731.,977.)+fract(uTime)*91.)-.5; c.rgb += n*uAmt; float v = smoothstep(1.15,.35,length(vUv-.5)*1.25); c.rgb *= mix(.78,1.,v); gl_FragColor = c; }`
  });
  composer.addPass(grain);

  /* camera path driven by scroll */
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const K = isPhone ? [
    { p: V3(0, 6, 36), l: V3(0, -8.6, 0) },
    { p: V3(9, 9, 26), l: V3(0, -3, -10) },
    { p: V3(-12, 10, 22), l: V3(2, -6.5, -14) },
    { p: V3(0, 14, 40), l: V3(0, -8, -20) },
    { p: V3(30, 18, 26), l: V3(-10, 8, -160) }
  ] : [
    { p: V3(3, 3.8, 22), l: V3(-6, 1.6, 0) },
    { p: V3(-7, 3.6, 19), l: V3(-6, 8, -200) },
    { p: V3(10, 5, 26), l: V3(8, 8, -200) },
    { p: V3(0, 10, 32), l: V3(-42, 16, -200) },
    { p: V3(32, 18, 18), l: V3(-14, 8, -160) }
  ];
  let anchors = [0, 1, 2, 3, 4];
  const measure = () => {
    const y = el => el.getBoundingClientRect().top + scrollY;
    const js = $$('.jstep'), loc = $('#location');
    anchors = [0, y(js[0]), y(js[1]), y(js[2]), y(loc) + loc.offsetHeight / 2 - innerHeight / 2];
  };
  const camPos = K[0].p.clone(), camLook = K[0].l.clone();
  const tgtPos = new THREE.Vector3(), tgtLook = new THREE.Vector3();
  let prog = 0;
  const ease = t => t * t * (3 - 2 * t);
  const camSample = () => {
    const y = scrollY;
    let i = 0; while (i < anchors.length - 2 && y > anchors[i + 1]) i++;
    const span = Math.max(1, anchors[i + 1] - anchors[i]);
    const t = ease(THREE.MathUtils.clamp((y - anchors[i]) / span, 0, 1));
    tgtPos.lerpVectors(K[i].p, K[i + 1].p, t);
    tgtLook.lerpVectors(K[i].l, K[i + 1].l, t);
    prog = THREE.MathUtils.clamp((i + t) / 3, 0, 1);
  };

  /* drag to turn the yacht */
  let yaw = -.5, yawVel = 0, dragging = false, lastX = 0, lastY = 0, dragAxis = null;
  const hint = $('#hint');
  canvas.addEventListener('pointerdown', e => { dragging = true; dragAxis = e.pointerType === 'mouse' ? 'x' : null; lastX = e.clientX; lastY = e.clientY; });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (!dragAxis && Math.abs(dx) + Math.abs(dy) > 6) dragAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (dragAxis === 'x') { yawVel = dx * .006; yaw += dx * .006; hint.classList.add('gone'); }
    lastX = e.clientX; lastY = e.clientY;
  }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { dragging = false; }));

  /* resize */
  let lastW = 0, lastH = 0;
  const resize = () => {
    const w = innerWidth, h = innerHeight;
    if (w === lastW && Math.abs(h - lastH) < 120 && lastW) { measure(); return; }
    lastW = w; lastH = h;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    measure();
  };
  resize();
  addEventListener('resize', resize);

  /* render only while a see-through section is on screen */
  const visible = new Set();
  let running = false, raf = 0, last = performance.now(), time = 0;
  const vio = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
    update();
  }, { rootMargin: '10% 0px' });
  $$('.see').forEach(el => vio.observe(el));
  const update = () => {
    const should = visible.size > 0 && !document.hidden;
    if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!should && running) { running = false; cancelAnimationFrame(raf); }
  };
  document.addEventListener('visibilitychange', update);

  const veil = $('#veil');
  const wU = water.material.uniforms;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!reduced) time += dt;
    U.uTime.value = time; wU.time.value = time * .45; grain.uniforms.uTime.value = time;
    camSample();
    U.uDusk.value = THREE.MathUtils.smoothstep(prog, .15, 1);
    U.uLights.value = .25 + .75 * THREE.MathUtils.smoothstep(prog, .2, .95);
    sun.set(-.35, .07 - .05 * U.uDusk.value, -1).normalize();
    wU.sunDirection.value.copy(sun);
    scene.fog.color.copy(fogA).lerp(fogB, U.uDusk.value);
    lightsMat.opacity = .35 + .65 * U.uLights.value;
    veil.style.opacity = (1 - THREE.MathUtils.smoothstep(prog, 0, .3)).toFixed(3);

    mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
    camPos.lerp(tgtPos, .08); camLook.lerp(tgtLook, .08);
    camera.position.set(camPos.x + mouse.x * .8, camPos.y - mouse.y * .35, camPos.z);
    camera.lookAt(camLook);
    sky.position.copy(camera.position);

    if (!dragging) { yawVel *= .93; yaw += yawVel + (reduced ? 0 : dt * .12); }
    yacht.rotation.y = yaw; shadow.rotation.z = yaw;
    yacht.position.y = -.45 + Math.sin(time * 1.1) * .05 + Math.sin(time * .7 + 1) * .03;
    yacht.rotation.z = Math.sin(time * .9) * .014;
    yacht.rotation.x = Math.sin(time * .6 + .5) * .01;
    wheel.rotation.z = time * .02;

    composer.render();
    if (!loaderDone) hideLoader();
  }
  update();
  setTimeout(measure, 800);
}
