/* ============================================================
   v2.5 — scroll.js
   Lenis + cursor + magnetic + section observers + pinned scrolls
   + portfolio 3-beat + kanji glitch + philosophy spotlight
   + bibtex shimmer + closer crossfade + infinity grid
   ============================================================ */

(function () {
  'use strict';

  // ============================================================
  // 1. LENIS — slow, immersive smooth scroll
  // ============================================================
  let lenis = null;
  if (typeof Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 1.6,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      smoothTouch: false,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5,
    });
    function rafLenis(time) { lenis.raf(time); requestAnimationFrame(rafLenis); }
    requestAnimationFrame(rafLenis);
  } else {
    console.warn('[scroll] Lenis not loaded — falling back to native scroll');
  }

  // ============================================================
  // 2. CUSTOM CURSOR — dot + ring with smoothing
  // ============================================================
  const cDot  = document.querySelector('.cursor-dot');
  const cRing = document.querySelector('.cursor-ring');
  let mx = window.innerWidth / 2, my = window.innerHeight / 2;
  let rx = mx, ry = my;
  window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; });

  function tickCursor() {
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    if (cDot)  cDot.style.transform  = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
    if (cRing) cRing.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    requestAnimationFrame(tickCursor);
  }
  tickCursor();

  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor="link"], a, button, .tile, .rail-card');
    if (t && cRing) cRing.classList.add('hover');
  });
  document.addEventListener('pointerout', (e) => {
    const t = e.target.closest('[data-cursor="link"], a, button, .tile, .rail-card');
    if (t && cRing) cRing.classList.remove('hover');
  });

  // ============================================================
  // 3. MAGNETIC BUTTONS
  // ============================================================
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = parseFloat(el.dataset.magneticStrength || '0.35');
    let tx = 0, ty = 0, dx = 0, dy = 0;
    let active = false;
    el.addEventListener('pointerenter', () => { active = true; });
    el.addEventListener('pointerleave', () => { active = false; dx = 0; dy = 0; });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      dx = (e.clientX - (r.left + r.width / 2)) * strength;
      dy = (e.clientY - (r.top + r.height / 2)) * strength;
    });
    function tick() {
      tx += ((active ? dx : 0) - tx) * 0.18;
      ty += ((active ? dy : 0) - ty) * 0.18;
      el.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px)`;
      requestAnimationFrame(tick);
    }
    tick();
  });

  // ============================================================
  // 4. HEAT LENS (hero title — soft warm refraction follows cursor)
  //    Triggers within 220px of title bbox edge, tracks cursor.
  // ============================================================
  (function () {
    const lens = document.getElementById('heatLens');
    const title = document.getElementById('heroTitle');
    if (!lens || !title) return;

    function update(e) {
      lens.style.left = e.clientX + 'px';
      lens.style.top = e.clientY + 'px';
      const r = title.getBoundingClientRect();
      // Distance from cursor to nearest edge of title bbox
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
      const dy = Math.max(r.top  - e.clientY, 0, e.clientY - r.bottom);
      const dist = Math.hypot(dx, dy);
      if (dist < 220) lens.classList.add('active');
      else lens.classList.remove('active');
    }
    window.addEventListener('pointermove', update);
  })();

  // ============================================================
  // 5. BODY THEME — CONTINUOUS scroll-bound RGB interpolation
  //    No more discrete cuts. Background bleeds smoothly between
  //    adjacent section themes as you scroll.
  // ============================================================
  (function () {
    const sections = Array.from(document.querySelectorAll('[data-theme-target]'));
    if (!sections.length) return;

    // Theme palettes (RGB tuples for interpolation)
    const PALETTES = {
      hero:       { bg: [4, 20, 26],   accent: [232, 181, 71], aurA: [15, 79, 88], aurB: [6, 32, 40] },
      craft:      { bg: [6, 32, 40],   accent: [232, 181, 71], aurA: [122, 44, 92], aurB: [232, 106, 44] },
      fudo:       { bg: [10, 53, 64],  accent: [232, 181, 71], aurA: [122, 44, 92], aurB: [15, 79, 88] },
      pagoda:     { bg: [6, 32, 40],   accent: [232, 106, 44], aurA: [232, 106, 44], aurB: [26, 107, 107] },
      koi:        { bg: [15, 79, 88],  accent: [184, 212, 112], aurA: [184, 212, 112], aurB: [10, 53, 64] },
      philosophy: { bg: [6, 32, 40],   accent: [232, 181, 71], aurA: [10, 53, 64], aurB: [122, 44, 92] },
      closer:     { bg: [4, 20, 26],   accent: [232, 106, 44], aurA: [122, 44, 92], aurB: [232, 106, 44] },
    };

    function lerpRGB(a, b, t) {
      return [
        Math.round(a[0] + (b[0] - a[0]) * t),
        Math.round(a[1] + (b[1] - a[1]) * t),
        Math.round(a[2] + (b[2] - a[2]) * t),
      ];
    }
    function rgb(c) { return `rgb(${c[0]}, ${c[1]}, ${c[2]})`; }
    function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

    const root = document.documentElement;

    function tick() {
      const vh = window.innerHeight;
      const vCenter = window.scrollY + vh / 2;

      // Find the two adjacent sections the viewport center is between
      let active = sections[0];
      let next = sections[0];
      let progress = 0;

      for (let i = 0; i < sections.length; i++) {
        const s = sections[i];
        const top = s.offsetTop;
        const bot = top + s.offsetHeight;
        if (vCenter >= top && vCenter < bot) {
          active = s;
          next = sections[Math.min(i + 1, sections.length - 1)];
          // progress through the section, but soften so blending mostly happens at the seam
          const local = (vCenter - top) / s.offsetHeight;
          // Only start blending in the last 30% of section
          progress = local < 0.7 ? 0 : easeInOut((local - 0.7) / 0.3);
          break;
        } else if (vCenter < top && i === 0) {
          active = sections[0]; next = sections[0]; progress = 0;
          break;
        }
      }

      const themeA = active.dataset.themeTarget;
      const themeB = next.dataset.themeTarget;
      const pA = PALETTES[themeA] || PALETTES.hero;
      const pB = PALETTES[themeB] || pA;

      const bg     = lerpRGB(pA.bg,     pB.bg,     progress);
      const accent = lerpRGB(pA.accent, pB.accent, progress);
      const aurA   = lerpRGB(pA.aurA,   pB.aurA,   progress);
      const aurB   = lerpRGB(pA.aurB,   pB.aurB,   progress);

      root.style.setProperty('--bg-current',       rgb(bg));
      root.style.setProperty('--accent-current',   rgb(accent));
      root.style.setProperty('--aurora-a-current', rgb(aurA));
      root.style.setProperty('--aurora-b-current', rgb(aurB));

      // Also write the theme attr for any CSS that still references body[data-theme]
      // (kept as a fallback / for easy debugging)
      const dominant = progress > 0.5 ? themeB : themeA;
      if (document.body.dataset.theme !== dominant) {
        document.body.dataset.theme = dominant;
      }

      requestAnimationFrame(tick);
    }
    tick();
  })();

  // ============================================================
  // 6. REVEAL ON ENTER
  // ============================================================
  (function () {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    const ob = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          ob.unobserve(e.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    els.forEach((el) => ob.observe(el));

    // Section-level .in class for arrow-draw etc.
    document.querySelectorAll('section').forEach((s) => {
      const so = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { s.classList.add('in'); so.unobserve(s); }
        });
      }, { threshold: 0.2 });
      so.observe(s);
    });
  })();

  // ============================================================
  // 7. MANIFESTO PIN — vertical scroll → horizontal translate
  //    + per-fragment opacity by viewport-center distance
  // ============================================================
  (function () {
    const section = document.getElementById('manifesto');
    const track = document.getElementById('manifestoTrack');
    if (!section || !track) return;
    const frags = track.querySelectorAll('.manifesto-frag');
    function update() {
      const rect = section.getBoundingClientRect();
      const total = section.offsetHeight - window.innerHeight;
      const progress = Math.max(0, Math.min(1, -rect.top / total));
      const overflow = track.scrollWidth - window.innerWidth;
      track.style.transform = `translateX(${-progress * overflow}px)`;

      // Per-fragment opacity
      const vw = window.innerWidth;
      const vCenter = vw / 2;
      frags.forEach((f) => {
        const fr = f.getBoundingClientRect();
        const fc = fr.left + fr.width / 2;
        const dist = Math.abs(fc - vCenter);
        const norm = Math.min(1, dist / (vw * 0.55));
        f.style.opacity = (1 - norm * 0.6).toFixed(3);
      });
      requestAnimationFrame(update);
    }
    update();
  })();

  // ============================================================
  // 8. CRAFT PIN — progressive glow tied to scroll
  //    --craft-progress (0..1) drives stage-1 fade out + stage-2
  //    glow bloom progressively. No more pop-in.
  // ============================================================
  (function () {
    const craft = document.getElementById('craft');
    if (!craft) return;
    function update() {
      const r = craft.getBoundingClientRect();
      const total = craft.offsetHeight - window.innerHeight;
      const progress = Math.max(0, Math.min(1, -r.top / total));

      // PROGRESS: drives stage-1 → stage-2 crossfade (CSS uses it for opacity)
      // 0.00–0.30: stage-1 fully visible, no transition
      // 0.30–0.50: stage-1 fades out
      // 0.50–0.70: stage-2 fades in
      // 0.70+: stage-2 fully visible
      let craftProgress = 0;
      if (progress < 0.30) craftProgress = 0;
      else if (progress < 0.70) {
        const t = (progress - 0.30) / 0.40;
        craftProgress = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      } else craftProgress = 1;

      // GLOW: separate — only starts AFTER stage-2 is fully on screen
      // 0.00–0.78: NO glow (stage-2 reads clean)
      // 0.78–0.95: glow ramps from 0 to 1
      // 0.95+: full bloom
      let craftGlow = 0;
      if (progress >= 0.78) {
        const tg = Math.min(1, (progress - 0.78) / 0.17);
        craftGlow = tg < 0.5 ? 2 * tg * tg : 1 - Math.pow(-2 * tg + 2, 2) / 2;
      }

      craft.style.setProperty('--craft-progress', craftProgress.toFixed(3));
      craft.style.setProperty('--craft-glow',     craftGlow.toFixed(3));

      const stage = craftProgress > 0.5 ? 'glow' : 'closed';
      if (craft.dataset.stage !== stage) craft.dataset.stage = stage;

      requestAnimationFrame(update);
    }
    update();
  })();

  // ============================================================
  // 9. PORTFOLIO 3-BEAT (idle → wire → glitch)
  //    + kana glitch on letters
  // ============================================================
  (function () {
    const pf = document.getElementById('portfolio');
    const marker = document.getElementById('pfMarker');
    if (!pf || !marker) return;
    const targets = ['P', '0', 'R', 'T', 'F', '0', 'L', 'I', '0'];
    const spans = marker.querySelectorAll('.letter, .zero');
    let glitchedOnce = false;

    const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
    function glitchSpan(span, target) {
      let frame = 0;
      const max = 16 + Math.floor(Math.random() * 6);
      const id = setInterval(() => {
        if (frame < max - 1) {
          span.textContent = KANA[Math.floor(Math.random() * KANA.length)];
        } else {
          span.textContent = target;
          clearInterval(id);
        }
        frame++;
      }, 35);
    }

    function update() {
      const r = pf.getBoundingClientRect();
      const vh = window.innerHeight;
      let stage = 'idle';
      if (r.top < vh * 0.85 && r.bottom > vh * 0.15) {
        if (r.top < vh * 0.30) stage = 'glitch';
        else if (r.top < vh * 0.65) stage = 'wire';
      }
      if (pf.dataset.pf !== stage) {
        pf.dataset.pf = stage;
        if (stage === 'glitch' && !glitchedOnce) {
          glitchedOnce = true;
          spans.forEach((s, i) => setTimeout(() => glitchSpan(s, targets[i]), i * 60));
        }
      }
      requestAnimationFrame(update);
    }
    update();
  })();

  // ============================================================
  // 10. ROMANCE DAWN — kanji glitch on entry
  // ============================================================
  (function () {
    const sec = document.getElementById('romance-dawn');
    const title = document.getElementById('rdTitle');
    if (!sec || !title) return;
    let fired = false;
    const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモ';
    const ob = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && !fired) {
          fired = true;
          const original = title.childNodes[0].nodeValue;
          const start = performance.now();
          const dur = 800;
          function tick(now) {
            const t = Math.min(1, (now - start) / dur);
            let out = '';
            for (let i = 0; i < original.length; i++) {
              const settled = i / original.length < t;
              out += settled
                ? original[i]
                : (original[i] === ' ' ? ' ' : KANA[Math.floor(Math.random() * KANA.length)]);
            }
            title.childNodes[0].nodeValue = out;
            if (t < 1) requestAnimationFrame(tick);
            else title.childNodes[0].nodeValue = original;
          }
          requestAnimationFrame(tick);
        }
      });
    }, { threshold: 0.35 });
    ob.observe(sec);
  })();

  // ============================================================
  // 11. PHILOSOPHY giant-word cursor spotlight (with 80ms lag)
  //     + Sensei Mugen proximity glow
  // ============================================================
  (function () {
    const wrap = document.getElementById('giantWordWrap');
    const word = document.getElementById('giantWord');
    const sensei = document.getElementById('sensei');
    if (!wrap || !word) return;
    let lagX = 50, lagY = 50;
    let targetX = 50, targetY = 50;
    function tick() {
      lagX += (targetX - lagX) * 0.12;
      lagY += (targetY - lagY) * 0.12;
      word.style.setProperty('--mx', lagX + '%');
      word.style.setProperty('--my', lagY + '%');
      requestAnimationFrame(tick);
    }
    tick();
    wrap.addEventListener('pointermove', (e) => {
      const r = wrap.getBoundingClientRect();
      targetX = ((e.clientX - r.left) / r.width) * 100;
      targetY = ((e.clientY - r.top) / r.height) * 100;
    });

    if (sensei) {
      window.addEventListener('pointermove', (e) => {
        const r = sensei.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const d = Math.hypot(e.clientX - cx, e.clientY - cy);
        if (d < 420) sensei.classList.add('near');
        else sensei.classList.remove('near');
      });
    }
  })();

  // ============================================================
  // 12. BIBTEX shimmer → reveal
  // ============================================================
  (function () {
    const bib = document.getElementById('bibtex');
    if (!bib) return;
    const vals = bib.querySelectorAll('[data-bib]');
    vals.forEach((v) => v.classList.add('shimmer'));
    let revealed = false;
    const ob = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && !revealed) {
          revealed = true;
          vals.forEach((v, i) => {
            setTimeout(() => {
              v.classList.remove('shimmer');
              v.textContent = v.dataset.bib;
            }, i * 200);
          });
        }
      });
    }, { threshold: 0.4 });
    ob.observe(bib);
  })();

  // ============================================================
  // 13. CLOSER — Luffy frame crossfade + HAKI AURA
  //
  // Haki = Conqueror's Haki visual reference:
  //   - Dark pressure aura around the user (translucent black-violet)
  //   - Radial shockwave pulses propagating outward
  //   - Thin lightning arcs flickering briefly, sparse, dark violet/black
  //
  // Built as: canvas (pressure wave painted per frame) + SVG (lightning arcs
  // with regenerated paths every ~200-400ms). Both layered behind Luffy.
  // ============================================================
  (function () {
    const closer = document.getElementById('contact');
    if (!closer) return;
    let caught = false;
    function check() {
      const r = closer.getBoundingClientRect();
      if (!caught && r.top < window.innerHeight * 0.30) {
        caught = true;
        closer.classList.add('caught');
      }
      requestAnimationFrame(check);
    }
    check();

    // ── HAKI AURA renderer ──
    const canvas = document.getElementById('hakiAura');
    const arcsSvg = document.getElementById('hakiArcs');
    if (!canvas || !arcsSvg) return;
    const ctx = canvas.getContext('2d');
    let canvasW = 0, canvasH = 0;
    function sizeCanvas() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width  = (canvasW = r.width)  * dpr;
      canvas.height = (canvasH = r.height) * dpr;
      ctx.scale(dpr, dpr);
    }
    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);

    // Pressure wave state — outgoing ripples from center
    // Each ripple: { radius, alpha, born_at, life }
    const ripples = [];
    let lastRipple = 0;
    function spawnRipple(now) {
      ripples.push({
        radius: 8,
        alpha: 0.55,
        born: now,
        life: 2200,            // ms — slow propagation, feels weighty
        speed: 0.32 + Math.random() * 0.15,  // px/ms
      });
    }

    // Lightning arcs: 3 SVG path elements. We regenerate their `d` attr every
    // 200-450ms with a fresh ragged path. Looks like real flickering plasma.
    const arcEls = arcsSvg.querySelectorAll('.arc');
    const arcLastUpdate = [0, 0, 0];
    const arcNextDelay  = [180, 220, 260];
    function makeRaggedArc() {
      // Start from radial direction around center (200,200), travel outward
      const cx = 200, cy = 200;
      const angle = Math.random() * Math.PI * 2;
      const length = 80 + Math.random() * 110;
      const startR = 70 + Math.random() * 20;   // arcs start outside Luffy silhouette
      const segs = 6 + Math.floor(Math.random() * 4);
      let x = cx + Math.cos(angle) * startR;
      let y = cy + Math.sin(angle) * startR;
      let path = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      const stepLen = length / segs;
      // Drift angle slightly each segment for organic curve
      let curAngle = angle;
      for (let i = 0; i < segs; i++) {
        curAngle += (Math.random() - 0.5) * 0.9;
        x += Math.cos(curAngle) * stepLen;
        y += Math.sin(curAngle) * stepLen;
        // Add jagged perpendicular offsets
        const perp = curAngle + Math.PI / 2;
        const jx = x + Math.cos(perp) * (Math.random() - 0.5) * 12;
        const jy = y + Math.sin(perp) * (Math.random() - 0.5) * 12;
        path += ` L${jx.toFixed(1)} ${jy.toFixed(1)}`;
      }
      return path;
    }

    function paint(now) {
      if (closer.classList.contains('caught')) {
        // Spawn a ripple every 800-1200ms
        if (now - lastRipple > 900) {
          spawnRipple(now);
          lastRipple = now;
        }

        // Update + render ripples
        ctx.clearRect(0, 0, canvasW, canvasH);
        const centerX = canvasW / 2;
        const centerY = canvasH / 2;

        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          const age = now - rp.born;
          if (age > rp.life) { ripples.splice(i, 1); continue; }
          const t = age / rp.life;
          const radius = rp.radius + age * rp.speed;
          const alpha = rp.alpha * (1 - t) * (1 - t);   // fade out quadratic
          // Multi-layer concentric ring — gives pressure-wave feel, not solid disc
          const grad = ctx.createRadialGradient(centerX, centerY, radius * 0.85, centerX, centerY, radius * 1.05);
          grad.addColorStop(0,    `rgba(10, 4, 18, 0)`);
          grad.addColorStop(0.4,  `rgba(20, 6, 30, ${alpha * 0.4})`);
          grad.addColorStop(0.7,  `rgba(35, 10, 45, ${alpha})`);
          grad.addColorStop(1.0,  `rgba(10, 4, 18, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(centerX, centerY, radius * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }

        // Persistent dark aura around Luffy — pulsing
        const pulse = 0.7 + Math.sin(now * 0.003) * 0.18;
        const auraGrad = ctx.createRadialGradient(
          centerX, centerY, canvasW * 0.08,
          centerX, centerY, canvasW * 0.42
        );
        auraGrad.addColorStop(0,   `rgba(15, 5, 25, ${0.45 * pulse})`);
        auraGrad.addColorStop(0.5, `rgba(25, 8, 35, ${0.25 * pulse})`);
        auraGrad.addColorStop(1,   `rgba(10, 4, 18, 0)`);
        ctx.fillStyle = auraGrad;
        ctx.fillRect(0, 0, canvasW, canvasH);

        // Lightning arcs — regenerate paths on staggered intervals
        for (let i = 0; i < arcEls.length; i++) {
          if (now - arcLastUpdate[i] > arcNextDelay[i]) {
            arcEls[i].setAttribute('d', makeRaggedArc());
            arcLastUpdate[i] = now;
            arcNextDelay[i] = 180 + Math.random() * 380;
            // Flicker opacity briefly
            arcEls[i].style.opacity = 0.5 + Math.random() * 0.5;
          } else {
            // Fade out between bursts
            const fadeT = (now - arcLastUpdate[i]) / arcNextDelay[i];
            arcEls[i].style.opacity = Math.max(0, (1 - fadeT) * 0.85);
          }
        }
      }
      requestAnimationFrame(paint);
    }
    requestAnimationFrame(paint);
  })();

  // ============================================================
  // 14. INFINITY GRID — 5D floating file-level cards
  //     Every file (photo/video) gets its own card.
  //     Rows are organized by brand — each row = all files of one brand.
  //     Cards rotate toward cursor (perspective lean).
  //     Live media: videos autoplay, images get hover parallax.
  //     Top MAP nav: click brand name → smooth glide to that row.
  //     Click centered card → inline expand of that brand's files.
  //     Short rows loop their content so the grid is always full.
  //     Mobile drag + desktop drag/wheel/glide supported.
  // ============================================================
  (function () {
    const stage = document.getElementById('infStage');
    const world = document.getElementById('infWorld');
    const cur   = document.getElementById('infCursor');
    const nameEl = document.getElementById('infCurrentName');
    const dropdown  = document.getElementById('infDropdown');
    const dTrigger  = document.getElementById('infDropdownTrigger');
    const dContent  = document.getElementById('infDropdownContent');
    if (!stage || !world) return;

    // ── Full file inventory ────────────────────────────────────────────
    const BRANDS = [
      { name:'Classic Partnership', brand:'#D4A24C', group:'AGENCY', files:[
        {src:'assets/images/tcp-calendarposts-1.webp',type:'img'},{src:'assets/images/tcp-calendarposts-2.webp',type:'img'},
        {src:'assets/images/tcp-calendarposts-3.webp',type:'img'},{src:'assets/images/tcp-calendarposts-4.webp',type:'img'},
        {src:'assets/images/tcp-calendarposts-5.webp',type:'img'},{src:'assets/images/tcp-calendarposts-6.webp',type:'img'},
        {src:'assets/images/tcp-calendarposts-7.webp',type:'img'},{src:'assets/images/tcp-calendarposts-8.webp',type:'img'},
        {src:'assets/images/tcp-calendarposts-9.webp',type:'img'},{src:'assets/images/tcp-calendarposts-10.webp',type:'img'},
        {src:'assets/images/tcp-calendarposts-11.webp',type:'img'},{src:'assets/images/tcp-calendarposts-12.webp',type:'img'},
        {src:'assets/images/tcp-calendarposts-13.webp',type:'img'},
      ]},
      { name:'Midea Canada', brand:'#E62D2D', group:'AGENCY', files:[
        {src:'assets/videos/midea-overlays-1.mp4',type:'vid'},{src:'assets/videos/midea-overlays-2.mp4',type:'vid'},
        {src:'assets/videos/midea-overlays-3.mp4',type:'vid'},{src:'assets/videos/midea-overlays-4.mp4',type:'vid'},
        {src:'assets/images/midea-posts-1.webp',type:'img'},{src:'assets/images/midea-posts-2.webp',type:'img'},
        {src:'assets/images/midea-posts-3.webp',type:'img'},{src:'assets/images/midea-posts-4.webp',type:'img'},
        {src:'assets/images/midea-pelonis-banner-1.webp',type:'img'},{src:'assets/images/midea-PWHL-banner.webp',type:'img'},
      ]},
      { name:'Eureka', brand:'#FF6B35', group:'AGENCY', files:[
        {src:'assets/videos/midea-eureka-1.mp4',type:'vid'},{src:'assets/videos/midea-eureka-2.mp4',type:'vid'},
        {src:'assets/videos/midea-eureka-3.mp4',type:'vid'},
        {src:'assets/images/midea-eureka-overlays-1.webp',type:'img'},{src:'assets/images/midea-eureka-overlays-2.webp',type:'img'},
        {src:'assets/images/midea-eureka-overlays-3.webp',type:'img'},{src:'assets/images/midea-eureka-overlays-4.webp',type:'img'},
      ]},
      { name:'Z_Comfee', brand:'#3DA5D9', group:'AGENCY', files:[
        {src:'assets/videos/midea-comfee-social-1.mp4',type:'vid'},{src:'assets/videos/midea-comfee-social-2.mp4',type:'vid'},
        {src:'assets/images/midea-comfee-post-01.webp',type:'img'},{src:'assets/images/midea-comfee-post-02.webp',type:'img'},
      ]},
      { name:'KD Displays', brand:'#0F4C81', group:'AGENCY', files:[
        {src:'assets/videos/kddisplays-posts-1.mp4',type:'vid'},
        {src:'assets/images/kddisplays-posts-1.webp',type:'img'},{src:'assets/images/kddisplays-posts-2.webp',type:'img'},
        {src:'assets/images/kddisplays-posts-3.webp',type:'img'},{src:'assets/images/kddisplays-posts-4.webp',type:'img'},
        {src:'assets/images/kddisplays-posts-5.webp',type:'img'},{src:'assets/images/kddisplays-posts-6.webp',type:'img'},
        {src:'assets/images/kddisplays-posts-7.webp',type:'img'},{src:'assets/images/kddisplays-posts-8.webp',type:'img'},
        {src:'assets/images/kddisplays-posts-9.webp',type:'img'},{src:'assets/images/kddisplays-posts-10.webp',type:'img'},
      ]},
      { name:'Home Depot Canada', brand:'#F96302', group:'AGENCY', files:[
        {src:'assets/images/midea-rac-advertisements-01.webp',type:'img'},{src:'assets/images/midea-rac-advertisements-02.webp',type:'img'},
        {src:'assets/images/midea-rac-advertisements-03.webp',type:'img'},{src:'assets/images/midea-rac-advertisements-04.webp',type:'img'},
        {src:'assets/images/midea-rac-advertisements-05.webp',type:'img'},{src:'assets/images/midea-rac-advertisements-06.webp',type:'img'},
        {src:'assets/images/midea-rac-advertisements-07.webp',type:'img'},{src:'assets/images/midea-rac-advertisements-08.webp',type:'img'},
        {src:'assets/images/midea-PWHL-banner.webp',type:'img'},
      ]},
      { name:'GC Burger', brand:'#C8362C', group:'AGENCY', files:[
        {src:'assets/images/gcburger-campaign-1.webp',type:'img'},{src:'assets/images/gcburger-campaign-2.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-3.webp',type:'img'},{src:'assets/images/gcburger-campaign-4.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-5.webp',type:'img'},{src:'assets/images/gcburger-campaign-6.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-7.webp',type:'img'},{src:'assets/images/gcburger-campaign-8.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-9.webp',type:'img'},{src:'assets/images/gcburger-campaign-10.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-11.webp',type:'img'},{src:'assets/images/gcburger-campaign-12.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-13.webp',type:'img'},{src:'assets/images/gcburger-campaign-14.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-15.webp',type:'img'},{src:'assets/images/gcburger-campaign-16.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-17.webp',type:'img'},{src:'assets/images/gcburger-campaign-18.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-19.webp',type:'img'},{src:'assets/images/gcburger-campaign-20.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-21.webp',type:'img'},{src:'assets/images/gcburger-campaign-22.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-23.webp',type:'img'},{src:'assets/images/gcburger-campaign-24.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-25.webp',type:'img'},{src:'assets/images/gcburger-campaign-26.webp',type:'img'},
        {src:'assets/images/gcburger-campaign-27.webp',type:'img'},{src:'assets/images/gcburger-campaign-28.webp',type:'img'},
      ]},
      { name:'Investohome PR', brand:'#2E7A8F', group:'AGENCY', files:[
        {src:'assets/videos/investohome-outro-1.mp4',type:'vid'},
        {src:'assets/images/investohome-googleads-banners-1.webp',type:'img'},{src:'assets/images/investohome-googleads-banners-2.webp',type:'img'},
        {src:'assets/images/investohome-googleads-banners-3.webp',type:'img'},{src:'assets/images/investohome-googleads-banners-4.webp',type:'img'},
        {src:'assets/images/investohome-googleads-banners-5.webp',type:'img'},
        {src:'assets/images/investohome-socialads-banners-1.webp',type:'img'},{src:'assets/images/investohome-socialads-banners-2.webp',type:'img'},
        {src:'assets/images/investohome-socialads-banners-3.webp',type:'img'},{src:'assets/images/investohome-socialads-banners-4.webp',type:'img'},
        {src:'assets/images/investohome-socialads-banners-5.webp',type:'img'},
        {src:'assets/images/investohome-websitebanner-1.webp',type:'img'},{src:'assets/images/investohome-websitebanner-2.webp',type:'img'},
        {src:'assets/images/investohome-websitebanner-3.webp',type:'img'},{src:'assets/images/investohome-websitebanner-4.webp',type:'img'},
      ]},
      { name:'Amaya Restaurant', brand:'#8B5A2B', group:'AGENCY', files:[
        {src:'assets/videos/amayarestaurant-reel-1.mp4',type:'vid'},
        {src:'assets/images/amayarestaurant-calendarposts-1.webp',type:'img'},{src:'assets/images/amayarestaurant-calendarposts-2.webp',type:'img'},
        {src:'assets/images/amayarestaurant-calendarposts-3.webp',type:'img'},{src:'assets/images/amayarestaurant-calendarposts-4.webp',type:'img'},
        {src:'assets/images/amayarestaurant-calendarposts-5.webp',type:'img'},
      ]},
      { name:'VS Design Studio', brand:'#5B4B8A', group:'STUDIO', files:[
        {src:'assets/videos/vsdesignstudio-event-1.mp4',type:'vid'},
        {src:'assets/images/vsdesignstudio-posts-1.webp',type:'img'},{src:'assets/images/vsdesignstudio-posts-2.webp',type:'img'},
        {src:'assets/images/vsdesignstudio-posts-3.webp',type:'img'},{src:'assets/images/vsdesignstudio-posts-4.webp',type:'img'},
      ]},
      { name:'AZ Coffee', brand:'#6F4E37', group:'FREELANCE', files:[
        {src:'assets/images/tcp-calendarposts-3.webp',type:'img'},{src:'assets/images/tcp-calendarposts-6.webp',type:'img'},
        {src:'assets/images/tcp-calendarposts-9.webp',type:'img'},
      ]},
      { name:'LLT Overseas', brand:'#D4A24C', group:'FREELANCE', files:[
        {src:'assets/images/overseas-illustration-1.webp',type:'img'},
      ]},
      { name:'nxtwave', brand:'#5F2EEA', group:'FREELANCE', files:[
        {src:'assets/images/nxtwave-slide-1.webp',type:'img'},{src:'assets/images/nxtwave-slide-2.webp',type:'img'},
        {src:'assets/images/nxtwave-slide-3.webp',type:'img'},{src:'assets/images/nxtwave-slide-4.webp',type:'img'},
        {src:'assets/images/nxtwave-slide-5.webp',type:'img'},{src:'assets/images/nxtwave-slide-6.webp',type:'img'},
        {src:'assets/images/nxtwave-slide-7.webp',type:'img'},
      ]},
      { name:'Tamada Media', brand:'#C8362C', group:'FREELANCE', files:[
        {src:'assets/images/tamadamedia-branding-1.webp',type:'img'},{src:'assets/videos/tamadamedia-branding-2.mp4',type:'vid'},
      ]},
      { name:'Lakshmi Bakers', brand:'#F2BC57', group:'FREELANCE', files:[
        {src:'assets/images/tamadamedia-laxmibakery-1.webp',type:'img'},{src:'assets/images/tamadamedia-laxmibakery-2.webp',type:'img'},
        {src:'assets/images/tamadamedia-laxmibakery-3.webp',type:'img'},
      ]},
      { name:'Inertia Productions', brand:'#2E7A8F', group:'FREELANCE', files:[
        {src:'assets/videos/motiongraphicsmozilla-3.mp4',type:'vid'},
        {src:'assets/videos/motiongraphicsnews-1.mp4',type:'vid'},{src:'assets/videos/motiongraphicsnews-2.mp4',type:'vid'},
      ]},
    ];

    // Card geometry
    const CARD_W = 260;
    const CARD_H = 390;   // 2:3 vertical
    const COL_GAP = 18;   // tight gaps per halfof8
    const ROW_GAP = 60;   // breathing between rows
    const SMALL_THRESHOLD = 4; // brands with ≤4 files get clubbed into shared rows

    // Build rows: large brands stand alone, small brands share rows
    // No content repetition. No padding. Sparse rows are solved by clubbing.
    const largeBrands = BRANDS.filter(b => b.files.length > SMALL_THRESHOLD);
    const smallBrands = BRANDS.filter(b => b.files.length <= SMALL_THRESHOLD);

    // Group small brands into shared rows (~10 cards per shared row)
    const sharedRows = [];
    {
      let bucket = [];
      let bucketCount = 0;
      smallBrands.forEach(b => {
        bucket.push(b);
        bucketCount += b.files.length;
        if (bucketCount >= 8) {
          sharedRows.push(bucket);
          bucket = [];
          bucketCount = 0;
        }
      });
      if (bucket.length) sharedRows.push(bucket);
    }

    // Final row order: large brands first, then shared rows
    const ROWS = [
      ...largeBrands.map(b => [b]),
      ...sharedRows,
    ];

    // Build world — one horizontal band per row, cards are individual files
    const rowData = []; // { brands[], startX, startY, cards[], totalWidth }
    const allCards = [];

    ROWS.forEach((brandsInRow, ri) => {
      // Flatten files from all brands in this row, preserve which brand each file belongs to
      const rowFiles = [];
      brandsInRow.forEach(b => {
        b.files.forEach(f => rowFiles.push({ ...f, brand: b }));
      });

      const totalWidth = rowFiles.length * (CARD_W + COL_GAP);
      const rowStartX = -totalWidth / 2;
      const rowY = ri * (CARD_H + ROW_GAP) - ((ROWS.length - 1) * (CARD_H + ROW_GAP)) / 2;

      const rowCards = [];
      rowFiles.forEach((f, ci) => {
        const b = f.brand;
        const el = document.createElement('a');
        el.className = 'inf-card';
        el.style.setProperty('--brand', b.brand);
        el.dataset.brand = b.brand;
        el.dataset.brandName = b.name;
        el.dataset.rowIdx = ri;
        el.dataset.cardIdx = ci;
        el.dataset.cursor = 'link';

        const lx = rowStartX + ci * (CARD_W + COL_GAP);

        const isVid = /\.(mp4|webm)/i.test(f.src);
        let mediaHtml;
        if (isVid) {
          mediaHtml = `<video class="media" src="${f.src}" autoplay muted loop playsinline preload="metadata" data-autoplay></video>`;
        } else {
          mediaHtml = `<img class="media" src="${f.src}" alt="${b.name}" loading="lazy" data-parallax>`;
        }

        el.innerHTML = `
          ${mediaHtml}
          <div class="scrim"></div>
          <div class="meta">
            <span class="brand">${b.name}</span>
            <span class="role">${b.group}</span>
          </div>`;

        el.style.left = lx + 'px';
        el.style.top  = rowY + 'px';
        world.appendChild(el);
        rowCards.push({ el, lx, rowY, brand: b, file: f });
        allCards.push({ el, lx, rowY, brand: b, file: f, ri, ci });
      });
      rowData.push({ brands: brandsInRow, startX: rowStartX, startY: rowY, cards: rowCards, totalWidth });
    });

    // ── Infinite tiling via per-card wrap (no DOM ghost clones) ──
    // World dimensions computed from row layout. In tick loop, each card's
    // visible position = ((basePos + drift) mod worldDim) - worldDim/2.
    // Single DOM set, ~96 cards instead of 864. Major perf win.
    const maxRowW = Math.max(...rowData.map(r => r.totalWidth)) + COL_GAP;
    const totalH  = ROWS.length * (CARD_H + ROW_GAP);
    const WORLD_W = maxRowW;
    const WORLD_H = totalH;

    // Each card needs its base position stored — we'll write transforms in tick
    allCards.forEach((c) => {
      c.el.style.left = '0px';
      c.el.style.top  = '0px';
    });

    // ── Drag / momentum state ──────────────────────────────────────────
    let driftX = 0, driftY = 0;
    let velX = 0, velY = 0;
    let dragging = false;
    let dragStartX = 0, dragStartY = 0;
    let dragOriginX = 0, dragOriginY = 0;
    let curIn = false;
    let glideX = 0, glideY = 0; // edge glide
    const stageW = () => stage.offsetWidth;
    const stageH = () => stage.offsetHeight;

    stage.addEventListener('pointerenter', () => { curIn = true; });
    stage.addEventListener('pointerleave', () => {
      curIn = false;
      glideX = 0; glideY = 0;
      if (cur) cur.classList.remove('over');
    });

    let curX = 0, curY = 0;
    let lastMoveT = 0;
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      curX = e.clientX - r.left;
      curY = e.clientY - r.top;
      if (cur) { cur.style.left = curX + 'px'; cur.style.top = curY + 'px'; }

      // Throttle expensive work (tilt + hot detection) to 60fps
      const now = performance.now();
      if (now - lastMoveT < 16 && !dragging) return;
      lastMoveT = now;

      if (!dragging) {
        // Edge glide: within 80px of stage edge → gentle autopan
        const edgeDist = 80;
        glideX = curX < edgeDist ? -(1 - curX / edgeDist) * 3 :
                 curX > stageW() - edgeDist ? (1 - (stageW() - curX) / edgeDist) * 3 : 0;
        glideY = curY < edgeDist ? -(1 - curY / edgeDist) * 2.5 :
                 curY > stageH() - edgeDist ? (1 - (stageH() - curY) / edgeDist) * 2.5 : 0;
      } else {
        driftX = dragOriginX + (e.clientX - dragStartX);
        driftY = dragOriginY + (e.clientY - dragStartY);
        glideX = 0; glideY = 0;
      }

      // Cards rotate to face cursor — but only cards within an influence radius.
      // Uses wrapX/wrapY from last tick (cached), avoids getBoundingClientRect.
      const halfStageW = stageW() / 2;
      const halfStageH = stageH() / 2;
      // Cursor in world coordinates (relative to world center)
      const cwX = curX - halfStageW;
      const cwY = curY - halfStageH;
      const TILT_RADIUS = 480;       // px from cursor — beyond this, no tilt
      const TILT_MAX = 18;           // deg max rotation
      let best = null, bestD = Infinity;

      for (let i = 0; i < allCards.length; i++) {
        const c = allCards[i];
        const wx = c.wrapX || 0;
        const wy = c.wrapY || 0;
        const dx = cwX - wx;
        const dy = cwY - wy;
        const d = Math.hypot(dx, dy);
        if (d < bestD) { bestD = d; best = c; }
        if (d > TILT_RADIUS) {
          // Out of range — relax tilt smoothly toward 0
          c.tiltRotX = (c.tiltRotX || 0) * 0.85;
          c.tiltRotY = (c.tiltRotY || 0) * 0.85;
        } else {
          const influence = 1 - (d / TILT_RADIUS);
          c.tiltRotX = -(dy / TILT_RADIUS) * TILT_MAX * influence;
          c.tiltRotY =  (dx / TILT_RADIUS) * TILT_MAX * influence;
        }
      }

      // Hot detection (closest card)
      for (let i = 0; i < allCards.length; i++) {
        const c = allCards[i];
        const isHot = (c === best && bestD < 200);
        c.el.classList.toggle('hot', isHot);
        if (best && bestD < 200) {
          c.el.classList.toggle('dim', !isHot && c.ri === best.ri);
        } else {
          c.el.classList.remove('dim');
        }
      }
      if (best && bestD < 200) {
        if (cur) cur.classList.add('over');
        if (nameEl) {
          nameEl.innerHTML = `<span style="color:${best.brand.brand}">${best.brand.name}</span>`;
        }
      } else {
        if (cur) cur.classList.remove('over');
        if (nameEl) nameEl.textContent = 'Drag to explore';
      }
    });

    stage.addEventListener('pointerdown', (e) => {
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      dragStartX = e.clientX; dragStartY = e.clientY;
      dragOriginX = driftX; dragOriginY = driftY;
    });
    window.addEventListener('pointerup', () => { dragging = false; });

    // ── Expand on click: show brand's files as horizontal overlay strip ──
    let expandedBrand = null;
    const expandOverlay = document.createElement('div');
    expandOverlay.className = 'inf-expand-overlay';
    expandOverlay.innerHTML = `
      <div class="inf-expand-header">
        <span class="inf-expand-name"></span>
        <span class="inf-expand-count"></span>
        <button class="inf-expand-close">✕</button>
      </div>
      <div class="inf-expand-strip"></div>`;
    stage.appendChild(expandOverlay);

    const expandStrip = expandOverlay.querySelector('.inf-expand-strip');
    const expandName  = expandOverlay.querySelector('.inf-expand-name');
    const expandCount = expandOverlay.querySelector('.inf-expand-count');
    const expandClose = expandOverlay.querySelector('.inf-expand-close');

    function openExpand(brand) {
      expandedBrand = brand;
      expandName.textContent = brand.name;
      expandName.style.color = brand.brand;
      expandCount.textContent = `${brand.files.length} works`;
      expandStrip.innerHTML = '';
      brand.files.forEach((f, i) => {
        const card = document.createElement('div');
        card.className = 'inf-expand-card';
        card.style.setProperty('--brand', brand.brand);
        const isVid = /\.(mp4|webm)/i.test(f.src);
        card.innerHTML = isVid
          ? `<video src="${f.src}" autoplay muted loop playsinline></video><div class="scrim"></div>`
          : `<img src="${f.src}" alt="${brand.name} — ${i+1}" loading="lazy"><div class="scrim"></div>`;
        expandStrip.appendChild(card);
      });
      expandOverlay.classList.add('open');
    }
    function closeExpand() {
      expandOverlay.classList.remove('open');
      expandedBrand = null;
    }
    expandClose.addEventListener('click', closeExpand);
    expandOverlay.addEventListener('click', (e) => { if (e.target === expandOverlay) closeExpand(); });

    allCards.forEach((c) => {
      c.el.addEventListener('click', (e) => {
        e.preventDefault();
        openExpand(c.brand);
      });
    });

    // ── Expand strip drag ─────────────────────────────────────────────
    let sDragging = false, sStartX = 0, sSL = 0;
    expandStrip.addEventListener('pointerdown', (e) => {
      sDragging = true;
      sStartX = e.clientX;
      sSL = expandStrip.scrollLeft;
      expandStrip.setPointerCapture(e.pointerId);
    });
    expandStrip.addEventListener('pointermove', (e) => {
      if (!sDragging) return;
      expandStrip.scrollLeft = sSL - (e.clientX - sStartX);
    });
    expandStrip.addEventListener('pointerup', () => { sDragging = false; });

    // ── Wheel inside stage: pan grid (throttled, no velocity accumulation) ──
    stage.addEventListener('wheel', (e) => {
      if (expandOverlay.classList.contains('open')) return;
      e.preventDefault();
      // Cap per-event delta (browsers send huge values for trackpad flicks)
      const dx = Math.max(-40, Math.min(40, e.deltaX));
      const dy = Math.max(-40, Math.min(40, e.deltaY));
      // Translate directly to drift instead of accumulating velocity
      driftX -= dx * 0.6;
      driftY -= dy * 0.6;
    }, { passive: false });

    // ── Main animation loop ───────────────────────────────────────────
    // Per-card infinite wrap. Each card's screen position computed from:
    //   visiblePos = ((basePos + drift) mod worldDim) recentered around 0
    // No ghost tiles. Velocity clamped so wheel/drag can't fling the world.
    const VEL_MAX = 16;     // px/frame hard cap — prevents "rolling like anything"
    const HALF_W = WORLD_W / 2;
    const HALF_H = WORLD_H / 2;
    function tick() {
      if (!dragging) {
        velX += (glideX - velX) * 0.05;
        velY += (glideY - velY) * 0.05;
        if (!curIn) { velX *= 0.92; velY *= 0.92; }
        // Clamp velocity hard
        if (velX >  VEL_MAX) velX =  VEL_MAX;
        if (velX < -VEL_MAX) velX = -VEL_MAX;
        if (velY >  VEL_MAX) velY =  VEL_MAX;
        if (velY < -VEL_MAX) velY = -VEL_MAX;
        driftX += velX;
        driftY += velY;
      }

      // Per-card wrapped positioning — single DOM set tiles infinitely
      for (let i = 0; i < allCards.length; i++) {
        const c = allCards[i];
        // base + drift, wrapped into [-HALF_W..HALF_W], [-HALF_H..HALF_H]
        let x = c.lx + driftX;
        let y = c.rowY + driftY;
        x = ((x % WORLD_W) + WORLD_W) % WORLD_W;
        if (x > HALF_W) x -= WORLD_W;
        y = ((y % WORLD_H) + WORLD_H) % WORLD_H;
        if (y > HALF_H) y -= WORLD_H;
        c.wrapX = x;
        c.wrapY = y;
        // Apply transform — combine wrap position + per-card cursor-tilt rot
        const rx = c.tiltRotX || 0;
        const ry = c.tiltRotY || 0;
        c.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
      }
      requestAnimationFrame(tick);
    }
    tick();

    // ── Map / dropdown: brand list for smooth glide to row ────────────
    if (dContent) {
      const groups = {};
      BRANDS.forEach((b) => { (groups[b.group] = groups[b.group] || []).push(b); });
      let html = '';
      for (const g in groups) {
        html += `<div class="group">${g}</div>`;
        groups[g].forEach((b) => {
          html += `<div class="item" data-brand="${b.name}" style="--hc:${b.brand}">
            <span class="dot" style="background:${b.brand}"></span>
            <span>${b.name}</span>
            <span class="count">${b.files.length}</span>
          </div>`;
        });
      }
      dContent.innerHTML = html;

      dContent.addEventListener('click', (e) => {
        const item = e.target.closest('.item');
        if (!item) return;
        const targetRow = rowData.find((r) => r.brand.name === item.dataset.brand);
        if (!targetRow) return;
        // Smooth glide: animate driftX/driftY toward centering this row
        const targetX = -targetRow.startX - (CARD_W + COL_GAP) * Math.floor(targetRow.cards.length / 2) + stageW() / 2 - CARD_W / 2;
        const targetY = -targetRow.startY + stageH() / 2 - CARD_H / 2;
        const startX = driftX, startY = driftY;
        const dur = 900;
        const t0 = performance.now();
        function glideAnim(now) {
          const t = Math.min(1, (now - t0) / dur);
          const ease = 1 - Math.pow(1 - t, 4);
          driftX = startX + (targetX - startX) * ease;
          driftY = startY + (targetY - startY) * ease;
          velX = 0; velY = 0;
          if (t < 1) requestAnimationFrame(glideAnim);
        }
        requestAnimationFrame(glideAnim);
        dropdown.classList.remove('open');
      });
    }

    if (dTrigger && dropdown) {
      dTrigger.addEventListener('click', (e) => { e.stopPropagation(); dropdown.classList.toggle('open'); });
      window.addEventListener('click', () => dropdown.classList.remove('open'));
    }

    // ── Autoplay toggle: pause/play all <video> elements in grid ──────
    const autoplayBtn = document.getElementById('infAutoplayToggle');
    if (autoplayBtn) {
      let autoplayOn = true;
      autoplayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        autoplayOn = !autoplayOn;
        autoplayBtn.classList.toggle('off', !autoplayOn);
        document.querySelectorAll('.inf-card video, .inf-expand-card video').forEach(v => {
          if (autoplayOn) { v.play().catch(()=>{}); } else { v.pause(); }
        });
      });
    }
  })();

  // ============================================================
  // 15. PARALLAX — bg-name typography drifts on scroll
  // ============================================================
  (function () {
    const bgName = document.querySelector('.bg-name');
    if (!bgName) return;
    function tick() {
      const sp = window.scrollY / Math.max(1, window.innerHeight);
      bgName.style.transform = `translateY(${-sp * 60}px)`;
      requestAnimationFrame(tick);
    }
    tick();
  })();

})();
