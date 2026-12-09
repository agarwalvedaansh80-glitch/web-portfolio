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
const start = () => import('three').then(THREE => initScene(THREE)).catch(err => { console.warn('3D unavailable', err); hideLoader(); });
if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });

/* ---------- 3D: yacht on the water, Dubai Marina skyline at golden hour ---------- */
function initScene(THREE) {
  const canvas = $('#sea');
  const dpr = Math.min(devicePixelRatio || 1, isPhone ? 1.5 : 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isPhone, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isPhone ? 55 : 40, 1, 0.1, 1500);

  const sun = new THREE.Vector3(-0.35, 0.07, -1).normalize();
  const U = { uTime: { value: 0 }, uSun: { value: sun }, uDusk: { value: 0 }, uLights: { value: .3 } };

  const SKY = `
  uniform vec3 uSun; uniform float uDusk;
  vec3 skyCol(vec3 d){
    float h = d.y;
    vec3 zen = mix(vec3(.13,.19,.36), vec3(.05,.08,.19), uDusk);
    vec3 mid = mix(vec3(.80,.47,.50), vec3(.48,.27,.40), uDusk);
    vec3 hor = mix(vec3(1.,.72,.44), vec3(.96,.52,.34), uDusk);
    vec3 c = mix(hor, mid, smoothstep(0.0,.2,h));
    c = mix(c, zen, smoothstep(.16,.62,h));
    float s = max(dot(d,uSun),0.);
    c += vec3(1.,.6,.3)*pow(s,8.)*.42 + vec3(1.,.8,.55)*pow(s,70.)*.6;
    c += vec3(1.,.95,.85)*smoothstep(.9986,.9993,s);
    if(h<0.) c = mix(hor*.7, vec3(.05,.1,.16), smoothstep(0.,-.25,h));
    return c;
  }`;

  /* sky */
  const skyMat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: SKY + `varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(normalize(vD)),1.); }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat);
  sky.renderOrder = -1;
  scene.add(sky);

  /* environment reflections from the sky */
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  scene.environment = pm.fromScene(envScene, 0, 1, 500).texture;

  /* water */
  const seg = isPhone ? 150 : 220, half = 650;
  const wg = new THREE.PlaneGeometry(2, 2, seg, seg);
  wg.rotateX(-Math.PI / 2);
  const wp = wg.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const u = wp.getX(i), v = wp.getZ(i);
    wp.setX(i, Math.sign(u) * u * u * half);
    wp.setZ(i, Math.sign(v) * v * v * half);
  }
  wg.computeBoundingSphere();
  const WAVES = `
  uniform float uTime;
  float wv(vec2 p, float a, vec2 d, float k, float w, inout vec2 g){ float ph = dot(d,p)*k + uTime*w; g += a*k*d*cos(ph); return a*sin(ph); }
  float waves(vec2 p, out vec2 g){
    g = vec2(0.); float h = 0.;
    h += wv(p,.16,normalize(vec2(1.,.3)),.35,1.1,g);
    h += wv(p,.10,normalize(vec2(-.4,1.)),.55,1.5,g);
    h += wv(p,.06,normalize(vec2(.7,-.8)),.9,2.0,g);
    h += wv(p,.035,normalize(vec2(-1.,-.2)),1.4,2.6,g);
    return h;
  }`;
  const waterMat = new THREE.ShaderMaterial({
    uniforms: U, toneMapped: false,
    vertexShader: WAVES + `varying vec3 vW; varying vec3 vN;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vec2 g; float d = length(w.xz); float att = 1.-smoothstep(60.,220.,d); w.y += waves(w.xz,g)*att; g*=att; vN = normalize(vec3(-g.x,1.,-g.y)); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY + `uniform float uTime; uniform float uLights; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 V = normalize(vW-cameraPosition);
        float dist = length(vW.xz-cameraPosition.xz);
        float near = 1.-smoothstep(15.,140.,dist);
        vec2 p = vW.xz; float t = uTime;
        vec2 rg = vec2(cos(p.x*2.3+t*2.4+p.y*.7), cos(p.y*3.1-t*2.9+p.x*.4))*.09 + vec2(cos(p.x*4.7-p.y*1.3+t*3.7), cos(p.y*5.3+p.x*2.1+t*3.3))*.05;
        vec3 N = normalize(vN + vec3(rg.x,0.,rg.y)*(.35+.65*near));
        vec3 R = reflect(V,N); R.y = abs(R.y);
        float fr = .04+.96*pow(1.-max(dot(-V,N),0.),5.);
        vec3 deep = mix(vec3(.04,.12,.19), vec3(.03,.07,.13), uDusk);
        vec3 col = mix(deep, skyCol(R), clamp(fr*.85+.1,0.,1.));
        float s = max(dot(R,uSun),0.);
        col += vec3(1.,.82,.58)*pow(s,260.)*2.6 + vec3(1.,.6,.32)*pow(s,30.)*.22;
        // city light shimmer near the skyline
        float shore = smoothstep(-110.,-150.,vW.z)*(1.-smoothstep(-150.,-162.,vW.z));
        col += vec3(1.,.7,.4)*shore*uLights*.12*(.5+.5*sin(p.x*1.7+t*1.3));
        vec3 fogc = skyCol(normalize(vec3(V.x,.015,V.z)));
        col = mix(col, fogc, smoothstep(90.,260.,dist)*.9);
        gl_FragColor = vec4(col,1.);
      }`
  });
  const water = new THREE.Mesh(wg, waterMat);
  scene.add(water);

  /* skyline */
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const towers = [];
  const add = (x, z, w, d, h) => towers.push([x, z, w, d, h]);
  for (let i = 0; i < 80; i++) { // Dubai Marina cluster
    const x = -90 + rnd() * 200, z = -185 - rnd() * 50;
    add(x, z, 5 + rnd() * 6, 5 + rnd() * 6, 14 + Math.pow(rnd(), 1.8) * 52);
  }
  for (let i = 0; i < 36; i++) add(-260 + rnd() * 160, -170 - rnd() * 25, 6 + rnd() * 6, 6 + rnd() * 6, 10 + rnd() * 26); // JBR row
  for (let i = 0; i < 60; i++) add(120 + rnd() * 260, -280 - rnd() * 120, 7 + rnd() * 8, 7 + rnd() * 8, 12 + rnd() * 45); // far city
  for (let i = 0; i < 40; i++) add(-460 + rnd() * 220, -260 - rnd() * 100, 7 + rnd() * 8, 7 + rnd() * 8, 8 + rnd() * 26);
  // tall spire on the horizon
  [[15, 52], [12, 40], [9, 34], [6.5, 28], [4.5, 24], [2.6, 20], [1, 30]].reduce((y, [w, h]) => { towers.push([230, -430, w, w, h, y]); return y + h; }, 0);
  // signature tall towers in the marina
  add(-20, -195, 7, 7, 78); add(12, -205, 7.5, 7.5, 84); add(40, -198, 6.5, 6.5, 70); add(-50, -210, 7, 7, 74); add(70, -215, 7, 7, 66);
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  const cityMat = new THREE.ShaderMaterial({
    uniforms: U, toneMapped: false,
    vertexShader: `varying vec3 vW; varying vec3 vN; varying float vSeed;
      void main(){ mat4 m = modelMatrix*instanceMatrix; vec4 w = m*vec4(position,1.); vN = normalize(mat3(m)*normal); vW = w.xyz; vSeed = instanceMatrix[3].x*.131+instanceMatrix[3].z*.717; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY + `uniform float uLights; varying vec3 vW; varying vec3 vN; varying float vSeed;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec3 N = normalize(vN);
        float up = clamp(vW.y/80.,0.,1.);
        vec3 c = mix(vec3(.07,.07,.13), vec3(.2,.15,.24), up);
        c += vec3(.95,.5,.3)*max(dot(N,normalize(vec3(uSun.x,0.,uSun.z))),0.)*.22*(1.-uDusk*.6);
        if(abs(N.y)<.5){
          vec2 q = vec2(abs(N.x)>.5 ? vW.z : vW.x, vW.y);
          vec2 cs = vec2(1.9,1.5);
          vec2 cell = floor(q/cs); vec2 f = fract(q/cs);
          float win = step(.2,f.x)*step(f.x,.8)*step(.28,f.y)*step(f.y,.78);
          float r = hash(cell+vSeed);
          float lit = step(1.-uLights*.6, r);
          vec3 wc = mix(vec3(1.,.74,.42), vec3(.86,.9,1.), step(.82,hash(cell*1.7+vSeed)));
          c += vec3(.05,.06,.09)*win;
          c += wc*win*lit*(.55+.75*uLights);
        } else c *= .7;
        vec3 V = normalize(vW-cameraPosition);
        float d = length(vW.xz-cameraPosition.xz);
        c = mix(c, skyCol(normalize(vec3(V.x,.04,V.z))), smoothstep(150.,560.,d)*.85);
        gl_FragColor = vec4(c,1.);
      }`
  });
  const city = new THREE.InstancedMesh(box, cityMat, towers.length);
  const mtx = new THREE.Matrix4();
  towers.forEach((t, i) => { mtx.makeScale(t[2], t[4], t[3]); mtx.setPosition(t[0], t[5] || 0, t[1]); city.setMatrixAt(i, mtx); });
  scene.add(city);
  const land = new THREE.Mesh(new THREE.BoxGeometry(1400, 2.4, 560), new THREE.MeshBasicMaterial({ color: 0x1a1220 }));
  land.position.set(0, 0, -440); scene.add(land);

  /* observation wheel by the marina */
  const wheel = new THREE.Group();
  const wheelMat = new THREE.MeshBasicMaterial({ color: 0x24182a });
  const R = 22;
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, .45, 6, 90), wheelMat));
  const spokes = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; spokes.push(0, 0, 0, Math.cos(a) * R, Math.sin(a) * R, 0); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(spokes, 3));
  wheel.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x6a4a5a, transparent: true, opacity: .7 })));
  const lp = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; lp.push(Math.cos(a) * R, Math.sin(a) * R, 0); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lightsMat = new THREE.PointsMaterial({ color: 0xffd7a6, size: 1.1, sizeAttenuation: true, transparent: true, opacity: .5 });
  wheel.add(new THREE.Points(lg, lightsMat));
  const legG = new THREE.CylinderGeometry(.5, .8, R + 4, 6);
  [-1, 1].forEach(s => { const l = new THREE.Mesh(legG, wheelMat); l.position.set(s * 6, -(R + 4) / 2, 0); l.rotation.z = s * .25; wheel.add(l); });
  wheel.position.set(-150, R + 4, -168); wheel.rotation.y = .5;
  scene.add(wheel);

  /* yacht */
  const yacht = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: .28, metalness: .05 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1724, roughness: .06, metalness: .9 });
  const teak = new THREE.MeshStandardMaterial({ color: 0x9a6640, roughness: .65 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: .2, metalness: 1 });
  const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22, metalness: .1 });

  const topShape = (x0, x1, hb, bow) => {
    const s = new THREE.Shape();
    s.moveTo(x0, -hb);
    s.lineTo(x1 - bow, -hb);
    s.quadraticCurveTo(x1 - bow * .25, -hb * .8, x1, 0);
    s.quadraticCurveTo(x1 - bow * .25, hb * .8, x1 - bow, hb);
    s.lineTo(x0, hb);
    s.quadraticCurveTo(x0 - .25, 0, x0, -hb);
    return s;
  };
  const extrudeUp = (shape, h, steps = 1, bevel = .06) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, steps, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 18 });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  // hull
  const HL = 1.7;
  const hg = extrudeUp(topShape(-7, 7.4, 1.8, 4.2), HL, 10, .08);
  const hp = hg.attributes.position, cols = [];
  const cNavy = new THREE.Color(0x0e2236), cGold = new THREE.Color(0xc89a62), cWhite = new THREE.Color(0xf4f2ee);
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const t = 1 - THREE.MathUtils.clamp(y / HL, 0, 1);
    z *= 1 - .5 * t * t;
    if (x > 2) y += t * (x - 2) * .32;
    if (x > 3) y += (x - 3) * .05;
    hp.setXYZ(i, x, y, z);
    const c = y < .62 ? cNavy : (y < .74 ? cGold : cWhite);
    cols.push(c.r, c.g, c.b);
  }
  hg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  hg.computeVertexNormals();
  const hull = new THREE.Mesh(hg, hullMat);
  yacht.add(hull);
  // teak deck
  const deck = new THREE.Mesh(extrudeUp(topShape(-6.85, 7.1, 1.66, 4), .05, 1, 0), teak);
  deck.position.y = HL + .06 + .02; yacht.add(deck);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(1.1, .12, 3.2), teak);
  plat.position.set(-7.5, .75, 0); yacht.add(plat);
  // levels
  const level = (x0, x1, hb, h, y, slope) => {
    const g = extrudeUp(topShape(x0, x1, hb, 1.2), h, 1, .05);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i); if (yy > h * .5 && p.getX(i) > x1 - slope) p.setX(i, x1 - slope + (p.getX(i) - (x1 - slope)) * .25); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, white); m.position.y = y; return m;
  };
  const bandOf = (x0, x1, hb, h, y, slope) => { const m = level(x0, x1, hb, h, y, slope); m.material = glass; m.scale.set(1.005, 1, 1.04); return m; };
  const y1 = HL + .1;
  yacht.add(level(-5.6, 3.4, 1.45, 1.05, y1, 1.8));
  yacht.add(bandOf(-5.3, 3.1, 1.45, .45, y1 + .38, 1.6));
  const y2 = y1 + 1.12;
  yacht.add(level(-4.0, 1.6, 1.32, .75, y2, 1.2));
  yacht.add(bandOf(-3.6, 1.45, 1.32, .32, y2 + .28, 1.1));
  // windscreen wedge
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.6, .6, 2.5), glass);
  ws.position.set(2.0, y1 + .78, 0); ws.rotation.z = -.55; yacht.add(ws);
  // hardtop on posts
  const y3 = y2 + .8;
  const roof = new THREE.Mesh(extrudeUp(topShape(-4.6, .9, 1.42, .9), .08, 1, .04), white);
  roof.position.y = y3 + .85; yacht.add(roof);
  const postG = new THREE.CylinderGeometry(.05, .05, .85, 8);
  [[-4.2, 1.1], [-4.2, -1.1], [-.4, 1.1], [-.4, -1.1]].forEach(([x, z]) => { const p = new THREE.Mesh(postG, steel); p.position.set(x, y3 + .42, z); yacht.add(p); });
  // radar arch and dome
  const arch = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, 1.6), white); arch.position.set(-2.4, y3 + 1.2, 0); arch.rotation.z = .25; yacht.add(arch);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 10), white); dome.position.set(-2.3, y3 + 1.55, 0); yacht.add(dome);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .8, 6), steel); mast.position.set(-2.7, y3 + 1.7, 0); yacht.add(mast);
  // rails
  const railPts = []; for (let i = 0; i <= 40; i++) { const a = i / 40; const x = 2.4 + a * 4.6; const hb = 1.62 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 2.4) / 5.0, 2))); railPts.push(new THREE.Vector3(x, 0, hb)); }
  [1, -1].forEach(s => { const pts = railPts.map(p => new THREE.Vector3(p.x, HL + .55 + (p.x - 2.4) * .05, p.z * s)); const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .025, 6), steel); yacht.add(tube); });
  // portholes
  const portG = new THREE.CircleGeometry(.09, 12);
  [1, -1].forEach(s => { for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(portG, glass); p.position.set(-1.5 + i * .9, 1.15, s * (1.8 - .02)); if (s < 0) p.rotation.y = Math.PI; yacht.add(p); } });
  yacht.position.y = -.55;
  scene.add(yacht);

  /* lights */
  scene.add(new THREE.HemisphereLight(0xffd2b0, 0x0d2438, .9));
  const key = new THREE.DirectionalLight(0xffc28a, 2.4); key.position.copy(sun).multiplyScalar(60).add(new THREE.Vector3(0, 18, 0)); scene.add(key);
  const fill = new THREE.DirectionalLight(0x8fb2ff, .5); fill.position.set(20, 15, 30); scene.add(fill);

  /* camera path driven by scroll */
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const K = isPhone ? [
    { p: V3(0, 6, 36), l: V3(0, -8.6, 0) },
    { p: V3(7, 4, 20), l: V3(-3, 9, -200) },
    { p: V3(-11, 5, 12), l: V3(10, 9, -200) },
    { p: V3(0, 11, 38), l: V3(0, 14, -200) },
    { p: V3(30, 18, 26), l: V3(-10, 8, -160) }
  ] : [
    { p: V3(3, 3.8, 22), l: V3(-6, 1.6, 0) },
    { p: V3(11, 3.2, 15), l: V3(-8, 10, -200) },
    { p: V3(-15, 4.8, 8), l: V3(16, 9, -200) },
    { p: V3(0, 10, 32), l: V3(0, 16, -200) },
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
    renderer.setSize(w, h, false);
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
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!reduced) time += dt;
    U.uTime.value = time;
    camSample();
    U.uDusk.value = THREE.MathUtils.smoothstep(prog, .15, 1);
    U.uLights.value = .25 + .75 * THREE.MathUtils.smoothstep(prog, .2, .95);
    sun.set(-.35, .07 - .05 * U.uDusk.value, -1).normalize();
    lightsMat.opacity = .35 + .65 * U.uLights.value;
    veil.style.opacity = (1 - THREE.MathUtils.smoothstep(prog, 0, .3)).toFixed(3);

    mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
    camPos.lerp(tgtPos, .08); camLook.lerp(tgtLook, .08);
    camera.position.set(camPos.x + mouse.x * .8, camPos.y - mouse.y * .35, camPos.z);
    camera.lookAt(camLook);
    sky.position.copy(camera.position);

    if (!dragging) { yawVel *= .93; yaw += yawVel + (reduced ? 0 : dt * .12); }
    yacht.rotation.y = yaw;
    yacht.position.y = -.55 + Math.sin(time * 1.1) * .07 + Math.sin(time * .7 + 1) * .04;
    yacht.rotation.z = Math.sin(time * .9) * .018;
    yacht.rotation.x = Math.sin(time * .6 + .5) * .014;
    wheel.rotation.z = time * .02;

    renderer.render(scene, camera);
    if (!loaderDone) hideLoader();
  }
  update();
  setTimeout(measure, 800);
}
