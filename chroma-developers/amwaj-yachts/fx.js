/* Photo shaders for Amwaj: a liquid transition between the experience photos, and a soft water ripple
   over the fleet gallery photos on hover. Real photos only, drawn on demand, nothing runs at rest. */
(function(){
  'use strict';
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var DPR=Math.min(window.devicePixelRatio||1,2);

  var VS='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';

  function ctx(canvas){
    var o={alpha:true,premultipliedAlpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false};
    var gl=null;try{gl=canvas.getContext('webgl',o)||canvas.getContext('experimental-webgl',o)}catch(e){}
    return gl;
  }
  function program(gl,fs){
    function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
    var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error('link');
    gl.useProgram(pr);
    var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    var loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    var u={};
    return{pr:pr,u:function(n){return u[n]||(u[n]=gl.getUniformLocation(pr,n))}};
  }
  function texture(gl,img){
    var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    return t;
  }
  /* object-fit: cover as a uv scale and offset (y measured from the bottom, the texture is flipped) */
  function cover(cw,ch,iw,ih,px,py){
    var ca=cw/ch,ia=iw/ih,sx=1,sy=1;
    if(ca>ia)sy=ia/ca;else sx=ca/ia;
    return[sx,sy,(1-sx)*px,(1-sy)*(1-py)];
  }
  function pos(img){
    var s=(img.getAttribute('data-pos')||'50% 50%').split(' ');
    return[parseFloat(s[0])/100,parseFloat(s[1])/100];
  }
  function ready(img){return img.complete&&img.naturalWidth>0}
  function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}

  /* 1. experiences: liquid transition */
  (function(){
    var frame=document.querySelector('.exp-frame');if(!frame)return;
    var imgs={};frame.querySelectorAll('img[data-k]').forEach(function(im){imgs[im.getAttribute('data-k')]=im});
    var cv=document.createElement('canvas');cv.className='exp-gl';cv.setAttribute('aria-hidden','true');
    var gl=ctx(cv);if(!gl)return;
    var P;
    try{P=program(gl,[
      'precision mediump float;varying vec2 v;',
      'uniform sampler2D uA,uB;uniform vec4 mA,mB;uniform float uP,uT;uniform vec2 uR;',
      'float n(vec2 q,float t){return .5+.5*(sin(q.x*5.3+t*.9)*sin(q.y*4.1-t*.7)*.6+sin((q.x-q.y)*9.7+t*1.3)*.4);}',
      'void main(){',
      ' vec2 q=vec2(v.x*uR.x/uR.y,v.y);',
      ' float w=n(q,uT);',
      ' vec2 d=vec2(sin(q.y*11.+uT*1.4+w*3.),cos(q.x*9.-uT*1.1+w*3.))*.5;',
      ' float m=smoothstep(0.,1.,clamp(uP*1.7-w*.5+v.x*.2-.2,0.,1.));',
      ' float s=sin(3.14159*uP);',
      ' vec2 a=v+d*.045*s*(1.-m)+d*.02*s;',
      ' vec2 b=v-d*.045*s*m+d*.02*s;',
      ' vec4 ca=texture2D(uA,clamp(a,0.,1.)*mA.xy+mA.zw);',
      ' vec4 cb=texture2D(uB,clamp(b,0.,1.)*mB.xy+mB.zw);',
      ' gl_FragColor=vec4(mix(ca.rgb,cb.rgb,m),1.);',
      '}'].join('\n'))}catch(e){return}
    frame.appendChild(cv);
    var tex={},cur=null,from=null,to=null,p=1,t0=0,raf=0,W=0,H=0,armed=false;
    function size(){
      var r=frame.getBoundingClientRect(),w=Math.max(1,Math.round(r.width*DPR)),h=Math.max(1,Math.round(r.height*DPR));
      if(w!==W||h!==H){W=w;H=h;cv.width=w;cv.height=h;gl.viewport(0,0,w,h);if(to)draw(performance.now())}
    }
    function get(k){
      var im=imgs[k];if(!im||!ready(im))return null;
      if(!tex[k])tex[k]={t:texture(gl,im),w:im.naturalWidth,h:im.naturalHeight,p:pos(im)};
      return tex[k];
    }
    function map(o){return cover(W,H,o.w,o.h,o.p[0],o.p[1])}
    function draw(now){
      if(!to)return;
      var a=from||to,ma=map(a),mb=map(to);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,a.t);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,to.t);
      gl.uniform1i(P.u('uA'),0);gl.uniform1i(P.u('uB'),1);
      gl.uniform4f(P.u('mA'),ma[0],ma[1],ma[2],ma[3]);gl.uniform4f(P.u('mB'),mb[0],mb[1],mb[2],mb[3]);
      gl.uniform1f(P.u('uP'),ease(p));gl.uniform1f(P.u('uT'),now/1000);gl.uniform2f(P.u('uR'),W,H);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    function loop(now){
      p=Math.min(1,(now-t0)/1150);draw(now);
      if(p<1)raf=requestAnimationFrame(loop);else{raf=0;from=null;draw(now)}
    }
    function go(k){
      var n=get(k);
      if(!n){cv.classList.remove('on');cur=k;var im=imgs[k];if(im)im.addEventListener('load',function(){if(cur===k){var x=get(k);if(x){from=null;to=x;p=1;size();draw(performance.now());cv.classList.add('on')}}},{once:true});return}
      size();
      if(!to||!cv.classList.contains('on')){from=null;to=n;p=1;cur=k;draw(performance.now());cv.classList.add('on');return}
      if(n===to&&!from)return;
      from=(from&&p<.5)?from:to;to=n;cur=k;p=0;t0=performance.now();
      if(!raf)raf=requestAnimationFrame(loop);
    }
    frame.addEventListener('exp:show',function(e){if(armed)go(e.detail.k);else cur=e.detail.k});
    if('ResizeObserver' in window)new ResizeObserver(function(){if(armed)size()}).observe(frame);
    /* load every experience photo once the section is near, then hand over to the shader */
    function arm(){
      if(armed)return;armed=true;
      Object.keys(imgs).forEach(function(k){imgs[k].loading='eager'});
      size();
      var k=cur||frame.__k||'dinner';
      go(k);
    }
    if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(en){if(en[0].isIntersecting){io.disconnect();arm()}},{rootMargin:'600px 0px'});io.observe(frame);
    }else arm();
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();cv.remove();armed=false});
  })();

  /* 2. fleet galleries: a soft water ripple that follows the pointer (mouse only) */
  (function(){
    if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return;
    var figs=document.querySelectorAll('.y-gallery figure');if(!figs.length)return;
    var cv=document.createElement('canvas');cv.className='rip-gl';cv.setAttribute('aria-hidden','true');
    var gl=ctx(cv);if(!gl)return;
    var P;
    try{P=program(gl,[
      'precision mediump float;varying vec2 v;',
      'uniform sampler2D uT0;uniform vec4 mA;uniform vec2 uM,uR;uniform float uI,uT;',
      'void main(){',
      ' vec2 asp=vec2(uR.x/uR.y,1.);',
      ' vec2 d=(v-uM)*asp;float r=length(d);',
      ' float w=sin(r*46.-uT*5.2)*exp(-r*5.5);',
      ' vec2 dir=d/(r+1e-4);',
      ' vec2 sw=vec2(sin(v.y*8.+uT*1.3),cos(v.x*7.-uT*1.1))*.0025;',
      ' vec2 uv=v+(dir*w*.0065+sw)*uI;',
      ' vec3 c=texture2D(uT0,clamp(uv,0.,1.)*mA.xy+mA.zw).rgb;',
      ' c+=vec3(.06,.055,.05)*w*uI*smoothstep(.0,.2,r)*(1.-smoothstep(.2,.55,r));',
      ' gl_FragColor=vec4(c,1.);',
      '}'].join('\n'))}catch(e){return}
    var cache=[],host=null,img=null,tx=null,I=0,goal=0,mx=.5,my=.5,tmx=.5,tmy=.5,raf=0,W=0,H=0,last=0;
    function texFor(im){
      for(var i=0;i<cache.length;i++)if(cache[i].im===im){var c=cache.splice(i,1)[0];cache.push(c);return c}
      if(!ready(im))return null;
      var c2={im:im,t:texture(gl,im),w:im.naturalWidth,h:im.naturalHeight};
      cache.push(c2);
      if(cache.length>4){var old=cache.shift();gl.deleteTexture(old.t)}
      return c2;
    }
    function place(fig){
      var im=fig.querySelector('img');var c=texFor(im);if(!c)return false;
      host=fig;img=im;tx=c;
      if(cv.parentNode!==fig)fig.appendChild(cv);
      var w=im.offsetWidth,h=im.offsetHeight;
      cv.style.left=im.offsetLeft+'px';cv.style.top=im.offsetTop+'px';cv.style.width=w+'px';cv.style.height=h+'px';
      W=Math.max(1,Math.round(w*DPR));H=Math.max(1,Math.round(h*DPR));
      if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
      gl.viewport(0,0,W,H);
      return true;
    }
    function draw(now){
      var m=cover(W,H,tx.w,tx.h,.5,.5);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx.t);gl.uniform1i(P.u('uT0'),0);
      gl.uniform4f(P.u('mA'),m[0],m[1],m[2],m[3]);gl.uniform2f(P.u('uM'),mx,my);gl.uniform2f(P.u('uR'),W,H);
      gl.uniform1f(P.u('uI'),I);gl.uniform1f(P.u('uT'),now/1000);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    function loop(now){
      var dt=Math.min(.05,(now-(last||now))/1000);last=now;
      I+=(goal-I)*(1-Math.exp(-dt*(goal?5:7)));
      mx+=(tmx-mx)*(1-Math.exp(-dt*9));my+=(tmy-my)*(1-Math.exp(-dt*9));
      if(tx)draw(now);
      if(goal===0&&I<.01){I=0;raf=0;last=0;cv.classList.remove('on');return}
      raf=requestAnimationFrame(loop);
    }
    function at(e){var r=img.getBoundingClientRect();tmx=(e.clientX-r.left)/r.width;tmy=1-(e.clientY-r.top)/r.height}
    figs.forEach(function(fig){
      var im=fig.querySelector('img');if(!im)return;
      im.addEventListener('pointerenter',function(e){
        if(e.pointerType!=='mouse')return;
        if(!place(fig))return;
        at(e);mx=tmx;my=tmy;goal=1;cv.classList.add('on');
        if(!raf){last=0;raf=requestAnimationFrame(loop)}
      });
      im.addEventListener('pointermove',function(e){if(host===fig&&e.pointerType==='mouse')at(e)});
      im.addEventListener('pointerleave',function(){if(host===fig)goal=0});
    });
    /* a gallery scroll or drag ends the ripple so the photo never sits under a stale layer */
    document.querySelectorAll('.y-gallery').forEach(function(g){g.addEventListener('scroll',function(){goal=0;I=0;cv.classList.remove('on')},{passive:true})});
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();cv.remove()});
  })();
})();
