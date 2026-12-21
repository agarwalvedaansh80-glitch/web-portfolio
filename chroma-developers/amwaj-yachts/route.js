/* The Amwaj route as a night chart of the Dubai coast: dark water, the coastline, Palm Jumeirah,
   Bluewaters, Atlantis and Burj Al Arab drawn as simple lines, and a brass route that draws itself
   as you scroll while the camera glides along it. Runs only while on screen. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const doc = document.documentElement;
const sec = document.getElementById('route');

function fallback() {
  doc.classList.remove('rgl');
  window.dispatchEvent(new Event('route:off'));
}

if (doc.classList.contains('rgl') && sec) {
  try { init(); } catch (e) { fallback(); }
}

function init() {
  const track = sec.querySelector('.route-track');
  const stage = sec.querySelector('.route-stage');
  const canvas = sec.querySelector('.route-gl');
  const labelsEl = sec.querySelector('.route-labels');
  const panel = sec.querySelector('.route-panel');
  const stopsOl = sec.querySelector('.stops');
  const stopLis = Array.from(sec.querySelectorAll('.stops li'));
  const countB = sec.querySelector('.route-count b');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const FOG = new THREE.Color('#0a2630');
  renderer.setClearColor(FOG, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FOG, 70, 210);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 700);

  /* geography, 1 unit = 100 m, x east, z south */
  const ll = (lat, lon) => new THREE.Vector2((lon - 55.15) * 1008.6, -(lat - 25.10) * 1105.7);
  const COAST = new THREE.Vector2(0.66, -0.75).normalize();   /* along the shore, towards Burj Al Arab */
  const SEA = new THREE.Vector2(COAST.y, -COAST.x);           /* out to sea, north west */
  const BASE = new THREE.Vector2(5.2, 1.0);                   /* where the Palm trunk meets the shore */
  const C = ll(25.1124, 55.1390);                             /* centre of Palm Jumeirah */
  const A = new THREE.Vector2(-0.743, -0.669).normalize();     /* Palm axis, towards Atlantis */
  const B = new THREE.Vector2(-A.y, A.x);                     /* across the Palm, north east */
  const v2 = (x, y) => new THREE.Vector2(x, y);
  const add = (...vs) => vs.reduce((s, v) => s.add(v), v2(0, 0));
  const sc = (v, k) => v.clone().multiplyScalar(k);
  const coastAt = (t, d = 0) => add(BASE.clone(), sc(COAST, t), sc(SEA, d + 0.7 * Math.sin(t * 0.09) + 0.4 * Math.sin(t * 0.23)));
  const outer = (deg, R) => { const f = deg * Math.PI / 180; return add(C.clone(), sc(A, Math.cos(f) * R), sc(B, Math.sin(f) * R)); };

  const H = ll(25.0922, 55.1419);
  const JBR = ll(25.0780, 55.1340);
  const WHEEL = ll(25.0796, 55.1202);
  const ATL = add(C.clone(), sc(A, 27));
  const BURJ = ll(25.1412, 55.1853);

  /* materials */
  const M = {
    land: new THREE.MeshBasicMaterial({ color: '#0f2d37', side: THREE.DoubleSide }),
    palm: new THREE.MeshBasicMaterial({ color: '#16404b', side: THREE.DoubleSide }),
    edge: new THREE.LineBasicMaterial({ color: '#e9dfcd', transparent: true, opacity: 0.42 }),
    faint: new THREE.LineBasicMaterial({ color: '#e9dfcd', transparent: true, opacity: 0.2 }),
    icon: new THREE.LineBasicMaterial({ color: '#f1e6d2', transparent: true, opacity: 0.75 }),
  };

  const toShape = (pts) => new THREE.Shape(pts.map((p) => v2(p.x, -p.y)));
  const flat = (geo, y) => { geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0); return geo; };
  function fill(shapes, mat, y) {
    const g = flat(new THREE.ShapeGeometry(shapes, 6), y);
    const m = new THREE.Mesh(g, mat); scene.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), M.edge); e.position.y = 0.01; scene.add(e);
    return m;
  }
  /* a strip of land following a path */
  function strip(pts, w) {
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const t = b.clone().sub(a).normalize(), n = v2(-t.y, t.x).multiplyScalar(w / 2);
      L.push(pts[i].clone().add(n)); R.push(pts[i].clone().sub(n));
    }
    return toShape(L.concat(R.reverse()));
  }

  /* sea */
  const water = new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 },
      uDeep: { value: new THREE.Color('#071d26') },
      uLift: { value: new THREE.Color('#14414d') },
      uGlow: { value: new THREE.Color('#d9b98c') },
      uFog: { value: FOG },
      uL: { value: new THREE.Vector3(0.75, 0.32, 0.66).normalize() },
      uFogR: { value: new THREE.Vector2(70, 210) },
      uLights: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, 9999)) },
    },
    vertexShader: `varying vec3 vW;varying float vD;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uT;uniform vec3 uDeep,uLift,uGlow,uFog,uL;uniform vec3 uLights[8];uniform vec2 uFogR;varying vec3 vW;varying float vD;
      void main(){
        vec2 p=vW.xz;vec2 g=vec2(0.);
        vec2 d1=normalize(vec2(1.,.35));g+=d1*.55*.5*cos(dot(p,d1)*.55+uT*.55);
        vec2 d2=normalize(vec2(-.4,1.));g+=d2*.9*.28*cos(dot(p,d2)*.9-uT*.7);
        vec2 d3=normalize(vec2(.8,-.6));g+=d3*1.9*.1*cos(dot(p,d3)*1.9+uT*1.1);
        vec2 d4=normalize(vec2(-.9,-.3));g+=d4*3.7*.04*cos(dot(p,d4)*3.7+uT*1.6);
        vec3 n=normalize(vec3(-g.x*.35,1.,-g.y*.35));
        vec3 V=normalize(cameraPosition-vW);
        float fr=pow(1.-max(dot(n,V),0.),4.);
        vec3 c=mix(uDeep,uLift,clamp(fr*.9+.12,0.,1.));
        /* the tallest towers' lights on the water: thin, crisp columns from the shore towards the viewer, broken by the waves */
        vec2 toF=vW.xz-cameraPosition.xz;float dF=length(toF);vec2 uF=toF/dF;
        vec2 vd=normalize(vec2(V.x,V.z));float wv=dot(g,-vd);
        float sp=0.;
        for(int k=0;k<8;k++){
          vec2 toL=uLights[k].xz-cameraPosition.xz;float dL=length(toL);
          float a=abs(uF.x*toL.y-uF.y*toL.x)/dL;
          float run=dL-dF;
          float col=smoothstep(.0045,.0012,a)*step(0.,run)*(1.-smoothstep(4.,26.,run));
          sp+=col*smoothstep(.06,.2,wv+.04*sin(dF*3.1+uT*1.7));
        }
        c+=uGlow*min(sp,1.)*.5;
        vec2 q=p/10.;vec2 w=max(fwidth(q),vec2(1e-4));vec2 gl2=abs(fract(q-.5)-.5)/w;
        c+=vec3(.75,.68,.55)*(1.-min(min(gl2.x,gl2.y),1.))*.045;
        gl_FragColor=vec4(mix(c,uFog,smoothstep(uFogR.x,uFogR.y,vD)),1.);
      }`,
  });
  water.extensions = { derivatives: true };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(800, 800, 1, 1).rotateX(-Math.PI / 2), water);
  sea.position.set(0, 0, -10);
  scene.add(sea);

  /* mainland */
  const coastPts = [];
  for (let t = -130; t <= 150; t += 2) coastPts.push(coastAt(t));
  const landPoly = coastPts.concat([add(coastAt(150), sc(SEA, -260)), add(coastAt(-130), sc(SEA, -260))]);
  scene.add(new THREE.Mesh(flat(new THREE.ShapeGeometry(toShape(landPoly), 2), 0.03), M.land));
  const coastLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(coastPts.map((p) => new THREE.Vector3(p.x, 0.06, p.y))), M.edge);
  scene.add(coastLine);

  /* Palm Jumeirah: trunk, fronds and crescent */
  const palm = [];
  const tEnd = add(C.clone(), sc(A, 9.5)), tStart = add(BASE.clone(), sc(SEA, -1.5));
  palm.push(strip([tStart, tEnd], 1.5));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const root = add(C.clone(), sc(A, -9 + k * 2.6));
      const th = (88 - k * 7) * Math.PI / 180;
      const d = add(sc(A, Math.cos(th)), sc(B, s * Math.sin(th))).normalize();
      const r0 = root.clone().sub(C), bd = r0.dot(d), R = 20.5;
      const len = -bd + Math.sqrt(bd * bd - r0.lengthSq() + R * R);
      palm.push(strip([root, add(root.clone(), sc(d, len))], 0.85));
    }
  }
  const arc = [];
  for (let f = -100; f <= 100; f += 4) arc.push(outer(f, 27));
  palm.push(strip(arc, 1.3));
  fill(palm, M.palm, 0.05);

  /* Dubai Harbour breakwaters */
  const hb1 = [coastAt(-11.5), coastAt(-11.5, 3.5), coastAt(-12.8, 6.1), coastAt(-14, 6.6)];
  const hb2 = [coastAt(-19.5), coastAt(-19.5, 3.2), coastAt(-17, 5.8)];
  fill([strip(hb1, 0.7), strip(hb2, 0.7)], M.palm, 0.05);

  /* Bluewaters island, its bridge, and Ain Dubai as a line drawing */
  const isl = [];
  for (let i = 0; i < 40; i++) { const f = i / 40 * Math.PI * 2; isl.push(add(WHEEL.clone(), sc(COAST, Math.cos(f) * 3.4), sc(SEA, Math.sin(f) * 2.2 - 0.6))); }
  fill([toShape(isl), strip([add(WHEEL.clone(), sc(SEA, -2.2)), add(JBR.clone(), sc(COAST, -1.5))], 0.5)], M.palm, 0.05);
  function plane(origin, u, pts, mat = M.icon) {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map(([a, y]) => new THREE.Vector3(origin.x + u.x * a, y, origin.y + u.y * a)));
    const l = new THREE.LineSegments(g, mat); scene.add(l); return l;
  }
  {
    const RW = 2.5, cy = 3.1, seg = [];
    for (let i = 0; i < 64; i++) {
      const a0 = i / 64 * Math.PI * 2, a1 = (i + 1) / 64 * Math.PI * 2;
      seg.push([Math.cos(a0) * RW, cy + Math.sin(a0) * RW], [Math.cos(a1) * RW, cy + Math.sin(a1) * RW]);
    }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; seg.push([0, cy], [Math.cos(a) * RW, cy + Math.sin(a) * RW]); }
    seg.push([-1.2, 0.05], [0, cy], [1.2, 0.05], [0, cy]);
    plane(WHEEL, COAST, seg);
  }

  /* Atlantis The Palm, outline */
  plane(ATL, COAST, (() => {
    const s = [], box = (a, b, h) => s.push([a, .05], [a, h], [a, h], [b, h], [b, h], [b, .05]);
    box(-3.6, -1.9, 1.0); box(1.9, 3.6, 1.0); box(-1.9, -0.8, 2.4); box(0.8, 1.9, 2.4);
    let px = -0.8, py = 2.4;
    for (let i = 1; i <= 12; i++) { const f = i / 12, x = -0.8 + 1.6 * f, y = 2.4 + Math.sin(f * Math.PI) * 0.9; s.push([px, py], [x, y]); px = x; py = y; }
    return s;
  })());

  /* Burj Al Arab: island, bridge and the sail */
  {
    const bi = [];
    for (let i = 0; i < 28; i++) { const f = i / 28 * Math.PI * 2; bi.push(add(BURJ.clone(), sc(COAST, Math.cos(f) * 1.3), sc(SEA, Math.sin(f) * 1.3))); }
    const shoreNear = add(BURJ.clone(), sc(SEA, -8.5));
    fill([toShape(bi), strip([add(BURJ.clone(), sc(SEA, -1.2)), shoreNear], 0.35)], M.palm, 0.05);
    const back = [[-1, 0.05], [-0.92, 2], [-0.78, 4], [-0.6, 6.2]];
    const front = [[1.7, 0.05], [1.76, 1.5], [1.56, 3.2], [1.1, 4.8], [0.4, 6], [-0.6, 6.2]];
    const s = [];
    for (const line of [back, front]) for (let i = 1; i < line.length; i++) s.push(line[i - 1], line[i]);
    s.push([-0.6, 6.2], [-0.45, 7.1], [1.3, 4.4], [2.5, 4.4], [-0.3, 1.2], [1.6, 1.2], [-0.5, 2.6], [1.62, 2.6]);
    plane(BURJ, COAST, s);
  }

  /* skyline: Dubai Marina and JBR towers, lower blocks along Jumeirah */
  {
    let seed = 7;
    const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const boxes = [];
    for (let i = 0; i < 48; i++) boxes.push([-(24 + rnd() * 24), 1.2 + rnd() * 8, 3 + rnd() * 5.5, 0.7 + rnd() * 0.5]);
    for (let i = 0; i < 16; i++) boxes.push([-(5 + rnd() * 17), 2 + rnd() * 6, 1.2 + rnd() * 2, 0.8 + rnd() * 0.5]);
    for (let i = 0; i < 16; i++) boxes.push([8 + rnd() * 60, 2 + rnd() * 9, 0.6 + rnd() * 1.4, 0.8 + rnd() * 0.6]);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#0c2731', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), boxes.length);
    const edges = [], tops = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-COAST.y, COAST.x));
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    boxes.forEach(([t, inland, h, w], i) => {
      const c = coastAt(t, -inland);
      m4.compose(new THREE.Vector3(c.x, h / 2 + 0.03, c.y), q, new THREE.Vector3(w, h, w));
      inst.setMatrixAt(i, m4);
      const P = corners.map(([a, b]) => add(c.clone(), sc(COAST, a * w / 2), sc(SEA, b * w / 2)));
      for (let k = 0; k < 4; k++) {
        const p = P[k], n = P[(k + 1) % 4];
        edges.push(p.x, h + 0.03, p.y, n.x, h + 0.03, n.y, p.x, 0.03, p.y, p.x, h + 0.03, p.y);
      }
      tops.push(c.x, h + 0.25, c.y);
    });
    scene.add(inst);
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
    scene.add(new THREE.LineSegments(eg, M.faint));
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tops, 3));
    scene.add(new THREE.Points(tg, new THREE.PointsMaterial({ color: '#e7c995', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8 })));
    /* the eight tallest towers cast their light on the water */
    boxes.map((b, i) => [b[2], i]).sort((x, y) => y[0] - x[0]).slice(0, 8).forEach(([, i], k) => {
      water.uniforms.uLights.value[k].set(tops[i * 3], tops[i * 3 + 1], tops[i * 3 + 2]);
    });
  }

  /* the route */
  const way = [
    H, v2(-12.5, 5.5), v2(-19.5, 15.5), v2(-25.5, 18.8), v2(-34.5, 15.5),
    outer(-80, 34), outer(-45, 34), outer(0, 34), outer(45, 34), outer(85, 34),
    v2(22, -50), v2(31.5, -49.5),
  ];
  const curve = new THREE.CatmullRomCurve3(way.map((p) => new THREE.Vector3(p.x, 0.16, p.y)), false, 'centripetal');
  const SEG = 700;
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, SEG, 0.17, 6, false), new THREE.MeshBasicMaterial({ color: '#e6c995', fog: false }));
  const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, SEG, 0.6, 6, false), new THREE.MeshBasicMaterial({ color: '#d9b98c', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  scene.add(glow, core);
  const PER = 6 * 6;
  const ghostG = new THREE.BufferGeometry().setFromPoints(curve.getSpacedPoints(500));
  const ghost = new THREE.Line(ghostG, new THREE.LineDashedMaterial({ color: '#f6f1e8', transparent: true, opacity: 0.26, dashSize: 0.55, gapSize: 0.6 }));
  ghost.computeLineDistances(); scene.add(ghost);

  const dotTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,240,214,1)'); g.addColorStop(0.25, 'rgba(230,201,149,.55)'); g.addColorStop(1, 'rgba(230,201,149,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  head.scale.set(3.2, 3.2, 1); scene.add(head);
  const headDot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff6e6', fog: false }));
  scene.add(headDot);

  /* stops: marker on the route, a pin and an HTML label */
  const along = curve.getSpacedPoints(1000);
  const nearestU = (p) => { let bi = 0, bd = Infinity; along.forEach((s, i) => { const d = (s.x - p.x) ** 2 + (s.z - p.y) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi / 1000; };
  const anchors = [H, JBR, WHEEL, ATL, BURJ];
  const stops = anchors.map((a, i) => {
    const u = i === 0 ? 0 : nearestU(a);
    const p = curve.getPointAt(u);
    const ringM = new THREE.MeshBasicMaterial({ color: '#e6c995', transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false });
    const ring = new THREE.Mesh(flat(new THREE.RingGeometry(0.62, 0.78, 40), 0.2), ringM); ring.position.set(p.x, 0, p.z);
    const pinM = new THREE.LineBasicMaterial({ color: '#e6c995', transparent: true, opacity: 0.3 });
    const pin = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.x, 0.2, p.z), new THREE.Vector3(p.x, 2.3, p.z)]), pinM);
    scene.add(ring, pin);
    const li = stopLis[i];
    const el = document.createElement('div'); el.className = 'rl';
    el.innerHTML = '<div><i></i><b></b></div>';
    el.querySelector('i').textContent = String(i + 1).padStart(2, '0');
    el.querySelector('b').textContent = li ? li.querySelector('b').textContent : '';
    labelsEl.appendChild(el);
    return { u, at: new THREE.Vector3(p.x, 2.3, p.z), ringM, pinM, el, x: -1, y: -1, vis: true };
  });
  const geoLabels = [['Palm Jumeirah', add(C.clone(), sc(A, 4)), 0.4], ['Arabian Gulf', add(C.clone(), sc(A, 48), sc(B, -14)), 0]].map(([t, p, y]) => {
    const el = document.createElement('div'); el.className = 'rl geo'; el.innerHTML = '<div><b></b></div>'; el.querySelector('b').textContent = t;
    labelsEl.appendChild(el);
    return { at: new THREE.Vector3(p.x, y, p.y), el, x: -1, y: -1, vis: true };
  });

  /* layout, scroll and camera */
  let W = 0, Hh = 0, trackTop = 0, trackH = 1, portrait = false, shift = 0;
  const camPos = new THREE.Vector3(), look = new THREE.Vector3();
  let uS = 0, started = false, curIdx = -1, dotTops = [], lineLen = 1;
  function measure() {
    const r = track.getBoundingClientRect();
    trackTop = r.top + (window.scrollY || 0); trackH = track.offsetHeight;
  }
  function measurePanel() {
    if (!stopsOl || !stopLis.length) return;
    dotTops = stopLis.map((li) => li.offsetTop + 22);
    const last = dotTops[dotTops.length - 1];
    lineLen = Math.max(1, last - dotTops[0]);
    stopsOl.style.setProperty('--le', (stopsOl.offsetHeight - last) + 'px');
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    W = w; Hh = h; portrait = w / h < 0.85;
    const pr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (w * h)));
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = portrait ? 52 : 40;
    shift = (w > 760 && panel) ? Math.min(220, (panel.offsetWidth + 40) / 2) : 0;
    if (shift) camera.setViewOffset(w, h, -shift, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    measure(); measurePanel();
  }
  function progress() {
    const y = window.scrollY || 0;
    const p = (y - trackTop) / Math.max(1, trackH - Hh);
    const q = Math.min(1, Math.max(0, (p - 0.04) / 0.9));
    /* every stop gets the same share of the scroll, and the camera lingers at each one */
    const n = stops.length - 1, seg = Math.min(n - 1e-6, q * n), i = Math.floor(seg), f = seg - i;
    const e = f * f * f * (f * (f * 6 - 15) + 10);
    return stops[i].u + (stops[i + 1].u - stops[i].u) * e;
  }
  function between(u) {
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i].u, b = stops[i + 1].u;
      if (u <= b) return b > a ? Math.sin(Math.PI * Math.min(1, Math.max(0, (u - a) / (b - a)))) : 0;
    }
    return 0;
  }
  const tmpA = new THREE.Vector3(), tan = new THREE.Vector3(), goalPos = new THREE.Vector3(), goalLook = new THREE.Vector3();
  function cameraFor(u, outPos, outLook) {
    curve.getPointAt(u, tmpA); curve.getTangentAt(u, tan);
    const yaw = 0.38 - 0.62 * u;
    const sx = SEA.x * Math.cos(yaw) - SEA.y * Math.sin(yaw), sz = SEA.x * Math.sin(yaw) + SEA.y * Math.cos(yaw);
    const z = 1 + 0.32 * between(u);
    const dist = (portrait ? 40 : 30) * z, hgt = (portrait ? 38 : 25) * z;
    outLook.set(tmpA.x - SEA.x * 5 + tan.x * 3, 0, tmpA.z - SEA.y * 5 + tan.z * 3);
    outPos.set(outLook.x + sx * dist, hgt, outLook.z + sz * dist);
  }
  let reached = -1;
  function setStop(i, r = i) {
    if (i === curIdx && r === reached) return;
    curIdx = i; reached = r;
    stopLis.forEach((li, k) => { li.classList.toggle('cur', k === i); li.classList.toggle('on', k <= r); });
    stops.forEach((s, k) => s.el.classList.toggle('cur', k === i));
    if (countB) countB.textContent = String(i + 1).padStart(2, '0');
    measurePanel();
  }
  const v = new THREE.Vector3();
  function place(o) {
    v.copy(o.at).project(camera);
    const vis = v.z < 1 && v.x > -1.2 && v.x < 1.2 && v.y > -1.2 && v.y < 1.2;
    if (vis !== o.vis) { o.vis = vis; o.el.classList.toggle('off', !vis); }
    if (!vis) return;
    const x = Math.round((v.x * 0.5 + 0.5) * W * 2) / 2, y = Math.round((-v.y * 0.5 + 0.5) * Hh * 2) / 2;
    if (x !== o.x || y !== o.y) { o.x = x; o.y = y; o.el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; }
  }

  let raf = 0, last = 0, onScreen = false;
  function tick(now) {
    raf = 0;
    const dt = Math.max(0, Math.min(0.05, (now - (last || now)) / 1000)); last = now;
    const u = progress();
    const k = 1 - Math.exp(-dt * 4);
    if (!started) { uS = u; cameraFor(uS, camPos, look); started = true; }
    else {
      uS = Math.min(1, Math.max(0, uS + (u - uS) * (1 - Math.exp(-dt * 3.4))));
      cameraFor(uS, goalPos, goalLook);
      camPos.lerp(goalPos, k); look.lerp(goalLook, k);
    }
    camera.position.copy(camPos); camera.lookAt(look);

    const n = Math.max(1, Math.round(uS * SEG));
    core.geometry.setDrawRange(0, n * PER); glow.geometry.setDrawRange(0, n * PER);
    const hp = curve.getPointAt(uS);
    head.position.set(hp.x, 0.5, hp.z); headDot.position.set(hp.x, 0.3, hp.z);

    let ci = 0, best = Infinity, ri = 0;
    stops.forEach((s, i) => {
      const dd = Math.abs(uS - s.u);
      if (dd < best) { best = dd; ci = i; }
      if (uS + 0.012 >= s.u) ri = i;
      const on = uS + 0.012 >= s.u ? 1 : 0.35;
      s.ringM.opacity += (on - s.ringM.opacity) * k; s.pinM.opacity += (on * 0.7 - s.pinM.opacity) * k;
    });
    setStop(ci, ri);
    if (stopsOl && dotTops.length) {
      const a = stops[ri].u, b = ri < stops.length - 1 ? stops[ri + 1].u : a;
      const f = b > a ? Math.min(1, Math.max(0, (uS - a) / (b - a))) : 0;
      const y = dotTops[ri] + (ri < stops.length - 1 ? (dotTops[ri + 1] - dotTops[ri]) * f : 0) - dotTops[0];
      stopsOl.style.setProperty('--rp', (y / lineLen).toFixed(4));
    }

    water.uniforms.uT.value = now / 1000;
    renderer.render(scene, camera);
    stops.forEach(place); geoLabels.forEach(place);
    if (!canvas.classList.contains('live')) canvas.classList.add('live');
    if (onScreen && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && onScreen && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }

  resize();
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => { resize(); start(); }).observe(stage);
    new ResizeObserver(() => measure()).observe(document.body);
  } else window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('load', () => { measure(); measurePanel(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); measurePanel(); });
  new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; if (onScreen) start(); else started = false; }, { rootMargin: '80px 0px' }).observe(track);
  document.addEventListener('visibilitychange', start);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onScreen = false; fallback(); });
  window.__routeOK = true;
  setStop(0);
}
