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

      // Glow ramps from scroll 35% to 90% — gives time for stage 1 to read
      // before the world remembers begins blooming
      let craftProgress = 0;
      if (progress < 0.35) craftProgress = 0;
      else if (progress < 0.90) {
        const t = (progress - 0.35) / 0.55;
        // Ease-in-out cubic so the glow ramp feels gradual, not linear
        craftProgress = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      } else craftProgress = 1;

      craft.style.setProperty('--craft-progress', craftProgress.toFixed(3));

      // Keep data-stage as legacy fallback (used by some other CSS)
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
  // 13. CLOSER — Luffy frame crossfade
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

    // ── Infinite tiling: compute world bounds + duplicate ghost tiles ──
    const maxRowW = Math.max(...rowData.map(r => r.totalWidth)) + COL_GAP;
    const totalH  = ROWS.length * (CARD_H + ROW_GAP);
    const WORLD_W = maxRowW;
    const WORLD_H = totalH;

    // Clone the entire world content as 8 ghost tiles around the original
    // (TL, T, TR, L, R, BL, B, BR) — gives seamless infinite wrap in both axes
    const worldOriginal = world.innerHTML;
    const ghostOffsets = [
      { dx: -WORLD_W, dy: -WORLD_H }, { dx: 0, dy: -WORLD_H }, { dx:  WORLD_W, dy: -WORLD_H },
      { dx: -WORLD_W, dy:        0 },                          { dx:  WORLD_W, dy:        0 },
      { dx: -WORLD_W, dy:  WORLD_H }, { dx: 0, dy:  WORLD_H }, { dx:  WORLD_W, dy:  WORLD_H },
    ];
    ghostOffsets.forEach(({ dx, dy }) => {
      const ghost = document.createElement('div');
      ghost.className = 'inf-world-ghost';
      ghost.style.cssText = `position:absolute; left:${dx}px; top:${dy}px; pointer-events:none; opacity:0.92;`;
      ghost.innerHTML = worldOriginal;
      // Strip data-cursor + click handlers from ghosts (interaction stays on originals)
      ghost.querySelectorAll('[data-cursor]').forEach(el => el.removeAttribute('data-cursor'));
      world.appendChild(ghost);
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
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      curX = e.clientX - r.left;
      curY = e.clientY - r.top;
      if (cur) { cur.style.left = curX + 'px'; cur.style.top = curY + 'px'; }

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

      // Cards rotate to face cursor (perspective lean toward pointer)
      const cxNorm = (curX / stageW()) * 2 - 1; // -1..1
      const cyNorm = (curY / stageH()) * 2 - 1;
      allCards.forEach((c) => {
        const cr = c.el.getBoundingClientRect();
        const r2 = stage.getBoundingClientRect();
        const cardCx = cr.left - r2.left + cr.width / 2;
        const cardCy = cr.top - r2.top + cr.height / 2;
        const dx = (curX - cardCx) / stageW();
        const dy = (curY - cardCy) / stageH();
        const dist = Math.hypot(dx, dy);
        const influence = Math.max(0, 1 - dist * 2.5);
        const rotX = -dy * 12 * influence;
        const rotY =  dx * 12 * influence;
        c.el.style.transform = `rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg)`;
      });

      // Find nearest card to cursor — glow + name display
      let best = null, bestD = Infinity;
      allCards.forEach((c) => {
        const cr = c.el.getBoundingClientRect();
        const r2 = stage.getBoundingClientRect();
        const cx2 = cr.left - r2.left + cr.width / 2;
        const cy2 = cr.top - r2.top + cr.height / 2;
        const d = Math.hypot(curX - cx2, curY - cy2);
        if (d < bestD) { bestD = d; best = c; }
      });
      allCards.forEach((c) => {
        const isHot = (c === best && bestD < 200);
        c.el.classList.toggle('hot', isHot);
        // Sibling dim: if best exists, dim other cards in same row
        if (best && bestD < 200) {
          c.el.classList.toggle('dim', !isHot && c.ri === best.ri);
        } else {
          c.el.classList.remove('dim');
        }
      });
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

    // ── Wheel inside stage: pan grid ──────────────────────────────────
    stage.addEventListener('wheel', (e) => {
      if (expandOverlay.classList.contains('open')) return;
      e.preventDefault();
      velX -= e.deltaX * 0.5;
      velY -= e.deltaY * 0.5;
    }, { passive: false });

    // ── Main animation loop ───────────────────────────────────────────
    function tick() {
      if (!dragging) {
        velX += (glideX - velX) * 0.05;
        velY += (glideY - velY) * 0.05;
        if (!curIn) { velX *= 0.95; velY *= 0.95; }
        driftX += velX;
        driftY += velY;
      }
      // Infinite tile wrap — keeps drift values bounded so float precision stays clean
      // and ghost tiles cover the visible band in all directions
      const wrapX = ((driftX % WORLD_W) + WORLD_W) % WORLD_W;
      const wrapY = ((driftY % WORLD_H) + WORLD_H) % WORLD_H;
      const renderX = wrapX > WORLD_W / 2 ? wrapX - WORLD_W : wrapX;
      const renderY = wrapY > WORLD_H / 2 ? wrapY - WORLD_H : wrapY;
      world.style.transform = `translate(-50%, -50%) translate(${renderX.toFixed(1)}px, ${renderY.toFixed(1)}px)`;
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
