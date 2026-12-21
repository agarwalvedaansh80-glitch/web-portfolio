/* index hover: the project image follows the pointer with a soft liquid distortion that reacts to speed (desktop only) */
(function () {
  'use strict';
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth >= 900;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var list = document.getElementById('ixList');
  if (!fine || !list) return;
  var rows = Array.from(list.querySelectorAll('.ix'));
  var canvas = document.getElementById('ixGl');
  var fbWrap = document.getElementById('ixFb'), fbImg = document.getElementById('ixFbImg');
  var SIZE = 420, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var gl = null;
  if (!reduce) {
    try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true }); } catch (e) { gl = null; }
  }

  var mx = 0, my = 0, px = 0, py = 0, vel = 0, alpha = 0, target = 0, active = null, running = false;

  /* fallback: a plain image that follows the pointer */
  if (!gl) {
    fbWrap.style.display = 'block';
    rows.forEach(function (r) {
      r.addEventListener('pointerenter', function () { fbImg.src = r.dataset.src; fbWrap.classList.add('on'); });
      r.addEventListener('pointerleave', function () { fbWrap.classList.remove('on'); });
    });
    var fl = function () {
      px += (mx - px) * 0.18; py += (my - py) * 0.18;
      fbWrap.style.transform = 'translate3d(' + (px + 30).toFixed(1) + 'px,' + (py - fbWrap.offsetHeight / 2).toFixed(1) + 'px,0)';
      requestAnimationFrame(fl);
    };
    addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
    requestAnimationFrame(fl);
    return;
  }

  canvas.style.display = 'block';
  canvas.width = SIZE * dpr; canvas.height = SIZE * dpr;

  var vs = 'attribute vec2 p;uniform vec2 s;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p*s,0.,1.);}';
  var fs = [
    'precision mediump float;',
    'varying vec2 v;uniform sampler2D t;uniform float a,k,tm;uniform vec2 dir;',
    'void main(){',
    ' vec2 uv=v;',
    ' float w=sin(uv.y*9.+tm*2.4)*.5+sin(uv.x*7.-tm*1.7)*.5;',
    ' uv+=dir*w*.022*k;',
    ' float c=(uv.x-.5)*(uv.x-.5)+(uv.y-.5)*(uv.y-.5);',
    ' uv=(uv-.5)*(1.-.06*k*c)+.5;',
    ' vec2 o=dir*.012*k;',
    ' vec4 col=texture2D(t,uv);',
    ' col.r=texture2D(t,uv+o).r;col.b=texture2D(t,uv-o).b;',
    ' float e=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);',
    ' gl_FragColor=vec4(col.rgb,1.)*a*e;',
    '}'
  ].join('\n');
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.style.display = 'none'; return; }
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uS = gl.getUniformLocation(prog, 's'), uA = gl.getUniformLocation(prog, 'a'), uK = gl.getUniformLocation(prog, 'k'),
      uT = gl.getUniformLocation(prog, 'tm'), uD = gl.getUniformLocation(prog, 'dir');
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);

  var cache = {}, cur = null;
  function tex(src, cb) {
    if (cache[src]) { if (cache[src].ready) cb(cache[src]); else cache[src].wait.push(cb); return; }
    var o = cache[src] = { ready: false, wait: [cb], tx: null, ar: 1 };
    var im = new Image();
    im.decoding = 'async';
    im.onload = function () {
      o.tx = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, o.tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      o.ar = im.naturalWidth / im.naturalHeight; o.ready = true;
      o.wait.forEach(function (f) { f(o); }); o.wait = [];
    };
    im.src = src;
  }

  rows.forEach(function (r) {
    r.addEventListener('pointerenter', function () {
      active = r;
      tex(r.dataset.src, function (o) { if (active === r) { cur = o; target = 1; start(); } });
    });
    r.addEventListener('pointerleave', function () { if (active === r) { active = null; target = 0; start(); } });
  });
  /* hide while a dialog is open */
  document.addEventListener('click', function () { setTimeout(function () { if (document.querySelector('dialog[open]')) { active = null; target = 0; alpha = 0; start(); } }, 0); });

  addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; if (running) return; px = mx; py = my; }, { passive: true });
  addEventListener('scroll', function () { if (active && !active.matches(':hover')) { active = null; target = 0; start(); } }, { passive: true });

  var t0 = performance.now(), lx = 0, ly = 0;
  function start() { if (!running) { running = true; requestAnimationFrame(draw); } }
  function draw(now) {
    var dx = mx - px, dy = my - py;
    px += dx * 0.16; py += dy * 0.16;
    var sp = Math.min(1, Math.hypot(px - lx, py - ly) / 40);
    lx = px; ly = py;
    vel += (sp - vel) * 0.12;
    alpha += (target - alpha) * 0.14;
    var cx = Math.max(-40, Math.min(innerWidth - SIZE + 40, px - SIZE / 2 + 150)), cy = Math.max(-40, Math.min(innerHeight - SIZE + 40, py - SIZE / 2));
    canvas.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (cur && alpha > 0.005) {
      var sx = cur.ar >= 1 ? 1 : cur.ar, sy = cur.ar >= 1 ? 1 / cur.ar : 1;
      var grow = 0.86 + 0.14 * alpha;
      gl.bindTexture(gl.TEXTURE_2D, cur.tx);
      gl.uniform2f(uS, sx * grow, sy * grow);
      gl.uniform1f(uA, Math.min(1, alpha));
      gl.uniform1f(uK, vel * 1.6);
      gl.uniform1f(uT, (now - t0) / 1000);
      var len = Math.hypot(dx, dy) || 1;
      gl.uniform2f(uD, dx / len, dy / len);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    if (target === 0 && alpha < 0.005) { running = false; gl.clear(gl.COLOR_BUFFER_BIT); return; }
    requestAnimationFrame(draw);
  }
})();
