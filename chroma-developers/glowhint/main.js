/* GlowHint, page behaviour */
(() => {
  const root = document.documentElement;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const KS_END = Date.UTC(2026, 11, 24, 10, 38); // Thu 24 December 2026, 5:38 AM EST

  /* campaign state: once Kickstarter closes, the calls to action read correctly */
  const closed = Date.now() > KS_END;
  if (closed) {
    $$('[data-ks-long]').forEach(a => { a.textContent = 'See GlowHint on Kickstarter'; });
    $$('[data-ks-short]').forEach(a => { a.textContent = 'Kickstarter'; });
    $$('[data-ks-rewards]').forEach(a => { a.textContent = 'See the pledge levels on Kickstarter'; });
    $$('[data-state-live],[data-end-live]').forEach(el => { el.hidden = true; });
    $$('[data-state-closed],[data-end-closed]').forEach(el => { el.hidden = false; });
    const t = $('[data-pledge-title]'); if (t) t.textContent = 'Pledge levels from the campaign.';
    const s = $('[data-pledge-sub]'); if (s) s.textContent = 'Expected retail is US$789. These were the Kickstarter pledge levels, with worldwide shipping from April 2027.';
  }

  /* countdown to the close of the campaign, refreshed once a minute */
  const clock = $('#clock'), clockLabel = $('#clockLabel');
  const tick = () => {
    const ms = KS_END - Date.now();
    if (ms <= 0) { clock.textContent = 'Closed'; clockLabel.textContent = 'on 24 Dec 2026'; return false; }
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    clock.textContent = d > 0 ? `${String(d).padStart(2, '0')}d ${String(h).padStart(2, '0')}h` : `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
    clockLabel.textContent = 'left on Kickstarter';
    return true;
  };
  if (clock && tick()) { const iv = setInterval(() => { if (!tick()) clearInterval(iv); }, 60000); }

  /* statement: split into words that light up as it scrolls through */
  const say = $('[data-say]');
  let words = [];
  if (say) {
    const txt = say.textContent.trim();
    say.setAttribute('aria-label', txt);
    say.innerHTML = txt.split(/\s+/).map(w => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
    words = [...say.querySelectorAll('.w')];
  }
  let litWords = -1;

  /* reveals */
  const reveals = $$('.reveal');
  if (reduce || !('IntersectionObserver' in window)) reveals.forEach(el => el.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });
    reveals.forEach(el => io.observe(el));
  }

  /* nine ports stage */
  const stage = $('#connect'), rail = $$('#rail li'), sts = $$('#stageText .st'), portN = $('#portN'), bar = $('#stageBar');
  let lastLit = -1, lastSt = 0;
  const groupOf = n => (n <= 2 ? 0 : n <= 6 ? 1 : n === 7 ? 2 : 3);

  /* fold drawing */
  const fold = $('#fold'), lid = $('#lid'), arc = $('#arc'), deg = $('#deg'), dimV = $('#dimV'), dimH = $('#dimH'), screen = $('#foldSvg .fd-screen');
  let lastDeg = -1;
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* hero */
  const nav = $('#nav'), heroFrame = $('.frame-hero'), hero = $('.hero');
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const progress = el => { const r = el.getBoundingClientRect(); const span = r.height - innerHeight; return span > 0 ? clamp01(-r.top / span) : 0; };

  let ticking = false;
  const frame = () => {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    nav.classList.toggle('solid', y > 30);

    if (heroFrame && !reduce && y < hero.offsetHeight) heroFrame.style.transform = `translate3d(0,${(y * -0.05).toFixed(1)}px,0)`;

    if (words.length) {
      const r = say.getBoundingClientRect();
      const p = clamp01((vh * 0.82 - r.top) / (r.height + vh * 0.35));
      const n = reduce ? words.length : Math.round(p * words.length);
      if (n !== litWords) { litWords = n; words.forEach((w, i) => w.classList.toggle('on', i < n)); }
    }

    if (stage) {
      const r = stage.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const p = progress(stage);
        const lit = Math.min(9, Math.max(1, Math.floor(p * 9.6) + 1));
        if (lit !== lastLit) {
          lastLit = lit;
          rail.forEach((li, i) => li.classList.toggle('lit', i < lit));
          portN.textContent = String(lit).padStart(2, '0');
          const g = groupOf(lit);
          if (g !== lastSt) { sts[lastSt].classList.remove('on'); sts[g].classList.add('on'); lastSt = g; }
        }
        bar.style.transform = `scaleX(${p.toFixed(4)})`;
      }
    }

    if (fold) {
      const r = fold.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const p = clamp01((progress(fold) - 0.08) / 0.78);
        const a = Math.round(180 * (reduce ? p : easeIO(p)));
        if (a !== lastDeg) {
          lastDeg = a;
          lid.setAttribute('transform', `rotate(${-a} 300 197)`);
          const rad = a * Math.PI / 180;
          const ex = (300 + 60 * Math.cos(rad)).toFixed(1), ey = (197 - 60 * Math.sin(rad)).toFixed(1);
          arc.setAttribute('d', a > 1 ? `M360 197 A60 60 0 0 0 ${ex} ${ey}` : '');
          deg.textContent = `${String(a).padStart(3, '0')}\u00b0`;
          dimV.style.opacity = clamp01(1 - a / 50).toFixed(2);
          dimH.style.opacity = clamp01((a - 150) / 30).toFixed(2);
          screen.style.opacity = clamp01((a - 90) / 90).toFixed(2);
        }
      }
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  frame();

  /* hero light: a soft glow that eases toward the pointer, desktop only */
  const glow = $('#heroGlow');
  if (glow && fine && !reduce) {
    let gx = innerWidth / 2, gy = innerHeight * 0.62, tx = gx, ty = gy, graf = 0;
    const gl = () => {
      gx += (tx - gx) * 0.08; gy += (ty - gy) * 0.08;
      glow.style.transform = `translate3d(${gx.toFixed(1)}px,${gy.toFixed(1)}px,0)`;
      graf = Math.abs(tx - gx) + Math.abs(ty - gy) > 0.5 ? requestAnimationFrame(gl) : 0;
    };
    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = hero.getBoundingClientRect();
      tx = e.clientX; ty = e.clientY - r.top;
      if (!graf) graf = requestAnimationFrame(gl);
    }, { passive: true });
  }

  /* question form: opens an email to the GlowHint team with the details filled in */
  const form = $('#ask'), status = $('#askStatus');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const q = n => form.querySelector(`[name="${n}"]`);
    const f = { name: q('name'), email: q('email'), msg: q('msg') };
    const name = f.name.value.trim(), email = f.email.value.trim(), msg = f.msg.value.trim();
    let ok = true;
    [[f.name, !!name], [f.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)], [f.msg, !!msg]].forEach(([el, good]) => { el.classList.toggle('bad', !good); if (!good) ok = false; });
    if (!ok) { status.textContent = 'Please fill in your name, a valid email and your question.'; return; }
    const body = `${msg}\n\n${name}\n${email}`;
    location.href = `mailto:GlowHint@outlook.com?subject=${encodeURIComponent('Question about GlowHint from ' + name)}&body=${encodeURIComponent(body)}`;
    status.textContent = 'Your email app is opening with the message ready to send.';
  });

  /* cursor: a dot inside a ring, on fine pointers only */
  if (fine && !reduce) {
    const cur = $('#cursor'), ring = $('#cRing'), dot = $('#cDot');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0, shown = false;
    const loop = () => {
      rx += (x - rx) * 0.3; ry += (y - ry) * 0.3;
      ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      if (!shown) { shown = true; root.classList.add('has-cursor'); rx = e.clientX; ry = e.clientY; }
      x = e.clientX; y = e.clientY;
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener('pointerover', e => { cur.classList.toggle('hot', !!e.target.closest('a,button,summary,.combo')); });
    document.addEventListener('pointerleave', () => { root.classList.remove('has-cursor'); shown = false; });
  }
})();
