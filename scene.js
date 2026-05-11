/* ============================================================
   v2.5 — scene.js
   WebGL pipeline: HDRI + Physical materials + Post-processing
   + Hat journey + Chest reveal + Tulip foreground + God rays
   ============================================================ */

(function () {
  'use strict';

  if (typeof THREE === 'undefined') {
    console.warn('[scene] Three.js not loaded — aborting.');
    return;
  }
  if (window.innerWidth <= 768) {
    // Mobile: skip WebGL entirely, save battery + perf
    const canvas = document.getElementById('sceneCanvas');
    if (canvas) canvas.style.display = 'none';
    return;
  }

  const canvas = document.getElementById('sceneCanvas');
  if (!canvas) { console.warn('[scene] no #sceneCanvas'); return; }

  // ============================================================
  // 1. RENDERER + SCENE + CAMERA
  // ============================================================
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // No bg fog — keep alpha so CSS/HTML beneath shows through
  // But add subtle exponential atmosphere for distance falloff
  scene.fog = new THREE.FogExp2(0x04141A, 0.035);

  const camera = new THREE.PerspectiveCamera(
    42, window.innerWidth / window.innerHeight, 0.1, 100
  );
  camera.position.set(0, 0.4, 4.6);
  camera.lookAt(0, 0, 0);

  // ============================================================
  // 2. LIGHTING — Perplexity-grade hard spotlight + warm ambient
  // ============================================================

  // Soft warm ambient (so shadows don't go black-hole)
  const ambient = new THREE.AmbientLight(0xfff0d8, 0.18);
  scene.add(ambient);

  // Hemisphere — sky/ground tonal split (sea + warm floor)
  const hemi = new THREE.HemisphereLight(0xa0c4d0, 0x2a1810, 0.35);
  scene.add(hemi);

  // KEY LIGHT — the "hard spotlight on subject" Perplexity look
  // Placed top-left as user's atmospheric-light annotation
  const keySpot = new THREE.SpotLight(0xfff4d8, 3.5, 18, Math.PI / 7, 0.35, 1.2);
  keySpot.position.set(-3.5, 5.2, 3);
  keySpot.target.position.set(0, 0, 0);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.width = 1024;
  keySpot.shadow.mapSize.height = 1024;
  keySpot.shadow.bias = -0.0008;
  keySpot.shadow.radius = 6;
  scene.add(keySpot);
  scene.add(keySpot.target);

  // RIM LIGHT — back-side gold edge on the hat
  const rimLight = new THREE.DirectionalLight(0xe8b547, 0.85);
  rimLight.position.set(2, 1.4, -3);
  scene.add(rimLight);

  // FILL — cool sea bounce
  const fillLight = new THREE.PointLight(0x4a8a9a, 0.45, 8);
  fillLight.position.set(2.5, -0.5, 2);
  scene.add(fillLight);

  // CHEST GLOW LIGHT — activates during craft section
  const chestGlow = new THREE.PointLight(0xf2bc57, 0, 6, 2);
  chestGlow.position.set(0, -0.4, 0);
  scene.add(chestGlow);

  // ============================================================
  // 3. HDRI ENVIRONMENT — real reflections on hat metal
  // ============================================================
  // Loads from /assets/hdri/studio-env.hdr (user's Ferndale Studio 09 HDR)
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  // Try to load HDR. If RGBELoader missing or file missing, fall back
  // gracefully to a procedural sky environment
  function setupEnvironmentFallback() {
    // Build a soft procedural environment when HDR unavailable
    const envScene = new THREE.Scene();
    const envGeo = new THREE.SphereGeometry(50, 32, 16);
    const envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(0x2a4a5a) },
        midColor: { value: new THREE.Color(0x1a3540) },
        botColor: { value: new THREE.Color(0x06141a) },
        warmColor: { value: new THREE.Color(0xc26830) },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 botColor;
        uniform vec3 warmColor;
        varying vec3 vWorld;
        void main() {
          float h = normalize(vWorld).y * 0.5 + 0.5;
          vec3 col = mix(botColor, midColor, smoothstep(0.0, 0.55, h));
          col = mix(col, topColor, smoothstep(0.55, 1.0, h));
          // warm light bleed top-left
          float warm = pow(max(0.0, dot(normalize(vWorld), normalize(vec3(-0.6, 0.7, 0.4)))), 8.0);
          col += warmColor * warm * 0.18;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const envMesh = new THREE.Mesh(envGeo, envMat);
    envScene.add(envMesh);
    const envTex = pmrem.fromScene(envScene, 0.04).texture;
    scene.environment = envTex;
  }

  if (typeof THREE.RGBELoader !== 'undefined') {
    new THREE.RGBELoader().load(
      'assets/hdri/studio-env.hdr',
      (tex) => {
        const envMap = pmrem.fromEquirectangular(tex).texture;
        scene.environment = envMap;
        tex.dispose();
        pmrem.dispose();
      },
      undefined,
      () => { console.warn('[scene] HDR failed → procedural env'); setupEnvironmentFallback(); }
    );
  } else {
    setupEnvironmentFallback();
  }

  // ============================================================
  // 4. GROUND / FLOOR — Removed per user request
  // ============================================================
  /*
  const groundGeo = new THREE.PlaneGeometry(10, 10, 32, 32);
  // Subtle displacement for moss-feel undulation (cheap fake)
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), y = gPos.getY(i);
    const n = Math.sin(x * 0.5) * Math.cos(y * 0.5) * 0.06
            + Math.sin(x * 1.3 + 1.7) * Math.cos(y * 1.1) * 0.03;
    gPos.setZ(i, n);
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x1a2820,
    roughness: 0.92,
    metalness: 0.05,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.4;
  ground.receiveShadow = true;
  scene.add(ground);
  */

  // ============================================================
  // 5. HAT — load GLB, upgrade to MeshPhysicalMaterial
  // ============================================================
  let hat = null;
  let chest = null;
  const shards = [];
  const flowers = [];

  const loader = (typeof THREE.GLTFLoader !== 'undefined')
    ? new THREE.GLTFLoader()
    : null;

  // DRACO decoder for compressed GLBs (the tulip is DRACO-compressed)
  if (loader && typeof THREE.DRACOLoader !== 'undefined') {
    const dracoLoader = new THREE.DRACOLoader();
    dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/libs/draco/');
    dracoLoader.setDecoderConfig({ type: 'js' });
    loader.setDRACOLoader(dracoLoader);
  } else if (loader) {
    console.warn('[scene] DRACOLoader missing — DRACO-compressed GLBs will fail');
  }

  if (!loader) {
    console.warn('[scene] GLTFLoader missing — scene will run without GLB content');
  }

  if (loader) {
    loader.load(
      'assets/models/strawhat.glb',
      (gltf) => {
        hat = gltf.scene;
        hat.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
            // Upgrade to physical with sheen for straw-like response
            const oldMat = c.material;
            const physMat = new THREE.MeshPhysicalMaterial({
              color: (oldMat && oldMat.color) ? oldMat.color : new THREE.Color(0xd4a05a),
              roughness: 0.72,
              metalness: 0.05,
              sheen: 0.65,
              sheenRoughness: 0.45,
              sheenColor: new THREE.Color(0xffd28a),
              clearcoat: 0.12,
              clearcoatRoughness: 0.7,
              transparent: false,        // only true during opacity transitions
              opacity: 1.0,
              side: THREE.DoubleSide,    // render inner crown — fixes "page bg through hat"
              depthWrite: true,
            });
            // Preserve any existing texture maps
            if (oldMat && oldMat.map) { physMat.map = oldMat.map; }
            c.material = physMat;
          }
        });
        hat.scale.setScalar(1.4);
        scene.add(hat);
      },
      undefined,
      (e) => console.warn('[scene] hat load failed:', e)
    );

    // ============================================================
    // 6. CHEST — DISABLED (will be replaced by scroll-bound video)
    // To re-enable: uncomment the loader.load block below.
    // ============================================================
    /*  CHEST GLB load disabled — Week 4 video integration pending
    loader.load(
      'assets/models/treasure-chest.glb',
      (gltf) => {
        chest = gltf.scene;
        chest.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
            // Make the chest material physical, gold-ish trim
            const oldMat = c.material;
            const physMat = new THREE.MeshPhysicalMaterial({
              color: (oldMat && oldMat.color) ? oldMat.color : new THREE.Color(0x6b3a1f),
              roughness: 0.78,
              metalness: 0.18,
              clearcoat: 0.08,
              transparent: true,
              opacity: 0,
            });
            if (oldMat && oldMat.map) { physMat.map = oldMat.map; }
            c.material = physMat;
          }
        });
        chest.scale.setScalar(1.6);
        chest.position.set(0, -0.5, 0);
        scene.add(chest);

        // Build wood-shard pieces — 8 elongated planks with wood-grain feel
        // Procedural grain: layered noise canvas → applied as map
        function makeWoodGrainTexture() {
          const c = document.createElement('canvas');
          c.width = 128; c.height = 32;
          const ctx = c.getContext('2d');
          // base wood gradient (dark inner → mid → highlight)
          const grad = ctx.createLinearGradient(0, 0, 0, 32);
          grad.addColorStop(0,    '#5a3520');
          grad.addColorStop(0.5,  '#8a5530');
          grad.addColorStop(1,    '#3a2515');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 128, 32);
          // grain striations
          for (let i = 0; i < 60; i++) {
            const y = Math.random() * 32;
            const w = 60 + Math.random() * 80;
            const x = Math.random() * 128 - w / 2;
            ctx.strokeStyle = `rgba(${20 + Math.random() * 30}, ${10 + Math.random() * 18}, 5, ${0.18 + Math.random() * 0.22})`;
            ctx.lineWidth = 0.5 + Math.random() * 1.2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.bezierCurveTo(x + w * 0.3, y + (Math.random() - 0.5) * 4, x + w * 0.7, y + (Math.random() - 0.5) * 4, x + w, y);
            ctx.stroke();
          }
          const tex = new THREE.CanvasTexture(c);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          return tex;
        }
        const woodTex = makeWoodGrainTexture();

        for (let i = 0; i < 8; i++) {
          // Elongated plank, not unit cube
          const w = 0.34 + Math.random() * 0.14;   // plank length
          const h = 0.035 + Math.random() * 0.025; // plank thickness
          const d = 0.10 + Math.random() * 0.06;   // plank width
          const g = new THREE.BoxGeometry(w, h, d);
          const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({
            map: woodTex,
            color: 0xa66838,
            roughness: 0.78,
            metalness: 0.04,
            clearcoat: 0.06,
            transparent: true,
            opacity: 0,
          }));
          m.castShadow = true;
          // give each plank a starting tilt so they look like splintered fragments, not blocks
          m.rotation.set(
            (Math.random() - 0.5) * 0.6,
            (Math.random() - 0.5) * 0.8,
            (Math.random() - 0.5) * 0.4
          );
          m.userData = {
            vx: (Math.random() - 0.5) * 0.06,
            vy: 0.025 + Math.random() * 0.05,
            vz: (Math.random() - 0.5) * 0.04,
            rx: (Math.random() - 0.5) * 0.06,
            ry: (Math.random() - 0.5) * 0.06,
            rz: (Math.random() - 0.5) * 0.04,
            initRotX: m.rotation.x,
            initRotY: m.rotation.y,
            initRotZ: m.rotation.z,
          };
          m.visible = false;
          shards.push(m);
          scene.add(m);
        }
      },
      undefined,
      (e) => console.warn('[scene] chest load failed:', e)
    );
    */ // END chest disabled block

    // ============================================================
    // 7. TULIPS — foreground/midground flowers (the Perplexity moss feel)
    //    Spawned at 6 positions, scattered around the hat
    // ============================================================
    loader.load(
      'assets/models/flower-tulip.glb',
      (gltf) => {
        const tulipPositions = [
          // DEPTH TIERED — close foreground tulips frame the hat (read as foreground scrim)
          // Scale stays tiny (0.012-0.020) because tulip GLB is 9.45x37.9x7.37m in Blender
          // Close foreground (camera-side, slightly blurred by DoF) — left and right
          { x: -1.4, z:  1.8, scale: 0.018, rot:  0.4 },  // close-left, slightly forward
          { x:  1.5, z:  1.6, scale: 0.020, rot: -0.3 },  // close-right, slightly forward
          // Midground — flanking the hat at its level
          { x: -2.2, z:  0.2, scale: 0.014, rot:  0.7 },  // mid-left, beside hat
          { x:  2.4, z:  0.0, scale: 0.015, rot: -0.6 },  // mid-right, beside hat
          // Background — behind hat, smaller, gives depth pull
          { x: -1.0, z: -1.6, scale: 0.011, rot:  1.1 },  // bg-left, behind
          { x:  1.2, z: -1.8, scale: 0.012, rot: -0.9 },  // bg-right, behind
        ];
        tulipPositions.forEach((p, idx) => {
          const flower = gltf.scene.clone(true);
          flower.traverse((c) => {
            if (c.isMesh) {
              c.castShadow = true;
              c.receiveShadow = true;
              const oldMat = c.material;
              // Upgrade to physical for sheen on petals
              const physMat = new THREE.MeshPhysicalMaterial({
                color: (oldMat && oldMat.color) ? oldMat.color.clone() : new THREE.Color(0xc8362c),
                roughness: 0.55,
                metalness: 0.0,
                sheen: 0.4,
                sheenRoughness: 0.6,
                sheenColor: new THREE.Color(0xff9988),
                transparent: true,
                opacity: 1.0,
                side: THREE.DoubleSide,
              });
              if (oldMat && oldMat.map) physMat.map = oldMat.map;
              c.material = physMat;
            }
          });
          flower.position.set(p.x, -2.0, p.z);
          flower.rotation.y = p.rot;
          flower.scale.setScalar(p.scale);
          flower.userData = {
            baseY: -2.0,
            baseRot: p.rot,
            phase: idx * 0.7,
          };
          flowers.push(flower);
          scene.add(flower);
        });
      },
      undefined,
      (e) => console.warn('[scene] tulip load failed:', e)
    );
  }

  // ============================================================
  // 8. VOLUMETRIC GOD-RAYS (cheap version: cone mesh with custom shader)
  //    Positioned where keySpot is, fakes the moss-spotlight beam
  // ============================================================
  const rayGeo = new THREE.ConeGeometry(2.8, 9, 32, 1, true);
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xfff0d0) },
      uIntensity: { value: 0.12 },
    },
    vertexShader: `
      varying float vY;
      varying vec3 vPos;
      void main() {
        vY = position.y;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying float vY;
      varying vec3 vPos;
      // simple value noise
      float noise(vec3 p) {
        return fract(sin(dot(p, vec3(12.989, 78.233, 45.164))) * 43758.5453);
      }
      void main() {
        float falloff = smoothstep(4.5, -4.5, vY);
        float radial = 1.0 - length(vPos.xz) / 2.8;
        radial = max(radial, 0.0);
        radial = pow(radial, 2.0);
        float n = noise(vPos * 0.5 + vec3(0.0, uTime * 0.15, 0.0)) * 0.4 + 0.6;
        float a = falloff * radial * n * uIntensity;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const godRay = new THREE.Mesh(rayGeo, rayMat);
  godRay.position.set(-2.8, 2.5, 1.5);
  godRay.rotation.set(0.4, 0.0, 0.6);
  scene.add(godRay);

  // ============================================================
  // 9. POST-PROCESSING — Bloom + Chromatic + Vignette + Grain
  //    Built as inline composer; no external EffectComposer dep needed
  //    We'll do a minimal manual chain via render-to-target
  // ============================================================
  let composerEnabled = true;
  let composer = null;
  let renderTarget = null;
  let bloomTarget = null;

  // Build bloom shader (Gaussian blur + threshold)
  const bloomThreshShader = {
    uniforms: {
      tDiffuse: { value: null },
      uThreshold: { value: 0.78 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uThreshold;
      varying vec2 vUv;
      void main(){
        vec4 c = texture2D(tDiffuse, vUv);
        float l = max(c.r, max(c.g, c.b));
        float k = smoothstep(uThreshold, uThreshold + 0.2, l);
        gl_FragColor = vec4(c.rgb * k, c.a);
      }`,
  };
  const blurShader = {
    uniforms: {
      tDiffuse: { value: null },
      uDir: { value: new THREE.Vector2(1, 0) },
      uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uDir;
      uniform vec2 uRes;
      varying vec2 vUv;
      void main(){
        vec2 px = uDir / uRes;
        vec4 sum = vec4(0.0);
        sum += texture2D(tDiffuse, vUv - 4.0 * px) * 0.05;
        sum += texture2D(tDiffuse, vUv - 3.0 * px) * 0.09;
        sum += texture2D(tDiffuse, vUv - 2.0 * px) * 0.12;
        sum += texture2D(tDiffuse, vUv - 1.0 * px) * 0.15;
        sum += texture2D(tDiffuse, vUv          ) * 0.18;
        sum += texture2D(tDiffuse, vUv + 1.0 * px) * 0.15;
        sum += texture2D(tDiffuse, vUv + 2.0 * px) * 0.12;
        sum += texture2D(tDiffuse, vUv + 3.0 * px) * 0.09;
        sum += texture2D(tDiffuse, vUv + 4.0 * px) * 0.05;
        gl_FragColor = sum;
      }`,
  };
  // Final composite: bloom add + chromatic aberration + vignette + film grain + dof-fake
  const finalShader = {
    uniforms: {
      tDiffuse: { value: null },
      tBloom:   { value: null },
      uTime:    { value: 0 },
      uBloomI:  { value: 0.6 },
      uChroma:  { value: 0.0025 },
      uGrain:   { value: 0.06 },
      uVignette:{ value: 0.85 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform sampler2D tBloom;
      uniform float uTime;
      uniform float uBloomI;
      uniform float uChroma;
      uniform float uGrain;
      uniform float uVignette;
      varying vec2 vUv;

      float random(vec2 st) {
        return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec2 uv = vUv;
        // Chromatic aberration — radial offset
        vec2 dir = uv - 0.5;
        float r = texture2D(tDiffuse, uv - dir * uChroma).r;
        float g = texture2D(tDiffuse, uv).g;
        float b = texture2D(tDiffuse, uv + dir * uChroma).b;
        float a = texture2D(tDiffuse, uv).a;
        vec3 col = vec3(r, g, b);

        // Bloom add
        vec3 bloom = texture2D(tBloom, uv).rgb;
        col += bloom * uBloomI;

        // Vignette
        float dist = length(uv - 0.5);
        float vig = smoothstep(0.85, 0.45, dist);
        col *= mix(1.0 - uVignette * 0.4, 1.0, vig);

        // Film grain
        float grain = random(uv + uTime) - 0.5;
        col += grain * uGrain;

        // Soft tone
        col = pow(col, vec3(0.97));

        gl_FragColor = vec4(col, a);
      }`,
  };

  function makeFsTri(shader) {
    const mat = new THREE.ShaderMaterial({
      uniforms: shader.uniforms,
      vertexShader: shader.vertexShader,
      fragmentShader: shader.fragmentShader,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    });
    const geo = new THREE.PlaneGeometry(2, 2);
    return new THREE.Mesh(geo, mat);
  }

  const fsScene = new THREE.Scene();
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const threshMesh = makeFsTri(bloomThreshShader);
  const blurMesh   = makeFsTri(blurShader);
  const finalMesh  = makeFsTri(finalShader);

  function setupTargets(w, h) {
    if (renderTarget) renderTarget.dispose();
    if (bloomTarget) bloomTarget.dispose();
    const dpr = renderer.getPixelRatio();
    renderTarget = new THREE.WebGLRenderTarget(w * dpr, h * dpr, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      encoding: THREE.sRGBEncoding,
    });
    bloomTarget = new THREE.WebGLRenderTarget(Math.floor(w * dpr * 0.5), Math.floor(h * dpr * 0.5), {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
    });
    const tmpTarget = new THREE.WebGLRenderTarget(Math.floor(w * dpr * 0.5), Math.floor(h * dpr * 0.5), {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
    });
    if (composer) composer.tmpTarget = tmpTarget;
    blurShader.uniforms.uRes.value.set(w * dpr * 0.5, h * dpr * 0.5);
  }
  composer = { tmpTarget: null };
  setupTargets(window.innerWidth, window.innerHeight);

  // ============================================================
  // 10. RESIZE
  // ============================================================
  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    setupTargets(w, h);
  });

  // ============================================================
  // 11. SCROLL HOOK + HAT JOURNEY
  // ============================================================
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  function getScrollProgress() {
    const max = document.body.scrollHeight - window.innerHeight;
    return clamp(window.scrollY / max, 0, 1);
  }

  let smoothScrollProgress = 0;

  // ============================================================
  // 11b. CURSOR + SCROLL VELOCITY — for hat reactivity
  // ============================================================
  let mNormX = 0, mNormY = 0;       // -1..1 normalized cursor
  let mSmoothX = 0, mSmoothY = 0;
  window.addEventListener('pointermove', (e) => {
    mNormX = (e.clientX / window.innerWidth) * 2 - 1;
    mNormY = (e.clientY / window.innerHeight) * 2 - 1;
  });

  let lastScroll = 0;
  let scrollVel = 0;
  let scrollVelSmooth = 0;

  // Scroll-bound camera arc
  function animateCamera(sp) {
    // Camera drifts subtly through the scroll — gives sense of dolly travel
    const camX = Math.sin(sp * Math.PI * 2.0) * 0.6;
    const camY = 0.4 + Math.sin(sp * Math.PI * 1.3) * 0.25;
    const camZ = 4.6 - sp * 0.6;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(0, 0, 0);
  }

  // ============================================================
  // 12. RENDER LOOP
  // ============================================================
  let isWireDirty = false;
  function setHatWire(wire) {
    if (!hat) return;
    hat.traverse((c) => {
      if (c.isMesh && c.material) {
        if (c.material.wireframe !== wire) {
          c.material.wireframe = wire;
          if (c.material.color) c.material.color.set(wire ? 0xF2BC57 : 0xd4a05a);
          c.material.needsUpdate = true;
        }
      }
    });
  }

  function render(t) {
    const tt = t * 0.001;
    const sp = getScrollProgress();
    smoothScrollProgress += (sp - smoothScrollProgress) * 0.12;
    const float = Math.sin(tt * 0.7) * 0.06;

    // Smooth cursor for hat parallax
    mSmoothX += (mNormX - mSmoothX) * 0.06;
    mSmoothY += (mNormY - mSmoothY) * 0.06;

    // Scroll velocity (px/frame, smoothed)
    const curScroll = window.scrollY;
    scrollVel = Math.abs(curScroll - lastScroll);
    lastScroll = curScroll;
    scrollVelSmooth += (scrollVel - scrollVelSmooth) * 0.12;

    // ============= HAT JOURNEY (scroll-bound) =============
    // FALLING-PAPER MOTION: rotation derives from motion, not from time.
    // The hat moves through the scene like a sheet of paper drifting through air —
    // gravity-biased descent + air resistance rotating the face as it travels.
    // Position transitions use smoothstep across range boundaries (no teleports).
    //
    // PORTFOLIO PHASE (0.40 – 0.95): hat shrinks to wireframe ICON at top-right
    // edge, slow ambient spin, while the page reads through projects/bibtex/etc.
    // CLOSER PHASE (0.95 – 1.0): hat transforms back to full size + solid material,
    // sails toward Luffy's hand position for the catch.
    if (hat) {
      let posX = 0, posY = 0, posZ = 0;
      let scale = 1.4;
      let opacity = 1;
      let wire = false;

      function smoothstep(edge0, edge1, x) {
        const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
      }

      if (sp < 0.06) {
        // HERO — hat floats top-right
        posX = 1.4; posY = 0.25 + float; posZ = 0.2; scale = 1.4;
      } else if (sp < 0.11) {
        // HERO→CRAFT transition — arc through space
        const t = smoothstep(0.06, 0.11, sp);
        posX = lerp(1.4, 0.0, t);
        posY = lerp(0.25, 0.85, t) + float;
        posZ = lerp(0.2, -0.2, t);
        scale = lerp(1.4, 1.1, t);
      } else if (sp < 0.25) {
        // CHEST sequence — descent, hidden, re-emerge
        const t = (sp - 0.11) / 0.14;
        if (t < 0.45) {
          const ld = smoothstep(0, 0.45, t);
          posX = Math.sin(ld * Math.PI * 0.3) * 0.3;
          posY = lerp(0.85, -0.6, easeOut(ld));
          posZ = lerp(-0.2, 0.1, ld);
          scale = lerp(1.1, 0.88, ld);
          opacity = 1;
        } else if (t < 0.72) {
          posY = -0.8; opacity = 0; scale = 0.7;
        } else {
          const ld = smoothstep(0.72, 1.0, t);
          posX = lerp(0.0, 0.0, ld);
          posY = lerp(-0.8, 0.3, easeOut(ld));
          posZ = lerp(0.1, 0.0, ld);
          opacity = ld;
          scale = lerp(0.7, 1.4, ld);
        }
      } else if (sp < 0.34) {
        // FUDO MYO — hat parks top-right
        const enter = smoothstep(0.25, 0.28, sp);
        posX = lerp(0.0, 1.7, enter);
        posY = lerp(0.3, 0.85, enter) + float * 0.8;
        posZ = lerp(0.0, -1.0, enter);
        scale = lerp(1.4, 0.95, enter);
      } else if (sp < 0.40) {
        // FUDO→PORTFOLIO — sweep back to center, beginning to shrink
        const t = smoothstep(0.34, 0.40, sp);
        posX = lerp(1.7, 0.0, t);
        posY = lerp(0.85, 0.4, t) + float * 0.5;
        posZ = lerp(-1.0, 0.0, t);
        scale = lerp(0.95, 0.6, t);   // already shrinking toward icon size
      } else if (sp < 0.95) {
        // PORTFOLIO → STATEMENT — hat is a SMALL WIREFRAME ICON parked
        // at top-right edge, slow ambient rotation only. Page reads through
        // projects/bibtex/etc with the icon as a subtle persistent presence.
        const t = smoothstep(0.40, 0.95, sp);
        // Park position: top-right corner of viewport-equivalent in scene space
        posX = lerp(0.0, 2.2, smoothstep(0.40, 0.45, sp));
        posY = lerp(0.4, 1.4, smoothstep(0.40, 0.45, sp)) + float * 0.3;
        posZ = lerp(0.0, -0.5, smoothstep(0.40, 0.45, sp));
        // Settle to icon size and stay
        scale = lerp(0.6, 0.32, smoothstep(0.40, 0.50, sp));
        wire = true;
        opacity = 1;
      } else {
        // CLOSER (0.95 – 1.0) — hat transforms back to FULL SIZE + SOLID,
        // sails from top-right edge toward Luffy's hand position for the catch
        const t = smoothstep(0.95, 1.0, sp);
        // Transform: small icon at edge → full size moving toward catch point
        // Catch point: roughly screen-bottom-right where Luffy stands in 2D layer
        posX = lerp(2.2, 0.6, easeOut(t));
        posY = lerp(1.4, -0.4, easeOut(t));
        posZ = lerp(-0.5, 0.5, t);   // brings forward to camera
        scale = lerp(0.32, 1.5, easeOut(t));   // GROWS back to full size
        wire = t < 0.4;   // wireframe transitions to solid mid-flight
        opacity = 1;
      }

      hat.position.set(posX, posY, posZ);

      // ── FALLING-PAPER ROTATION ── (smoothed for premium softness)
      // Position deltas drive rotation, but heavy filtering keeps motion silky.
      // Range-boundary jumps get absorbed by the low-pass filter.
      if (!hat.userData.lastPos) {
        hat.userData.lastPos = { x: posX, y: posY, z: posZ };
        hat.userData.smoothVel = { x: 0, y: 0, z: 0 };
        hat.userData.rotAccum = { x: 0, y: 0, z: 0 };
      }
      const lp = hat.userData.lastPos;
      const sv = hat.userData.smoothVel;
      const ra = hat.userData.rotAccum;
      const dvx = posX - lp.x;
      const dvy = posY - lp.y;
      const dvz = posZ - lp.z;
      // Heavy low-pass — softer/slower rotation response, no jerk
      sv.x += (dvx - sv.x) * 0.08;
      sv.y += (dvy - sv.y) * 0.08;
      sv.z += (dvz - sv.z) * 0.08;
      // Clamp velocity so range-boundary teleports don't spike rotation
      const maxV = 0.04;
      sv.x = clamp(sv.x, -maxV, maxV);
      sv.y = clamp(sv.y, -maxV, maxV);
      sv.z = clamp(sv.z, -maxV, maxV);
      lp.x = posX; lp.y = posY; lp.z = posZ;

      // Lower rotation gain — paper drifts, doesn't whip
      ra.z += sv.x * 1.0;
      ra.x += sv.y * -1.3;
      ra.y += sv.z * 0.8;
      // Stricter damping back to neutral when motion stops
      ra.x *= 0.96;
      ra.y *= 0.96;
      ra.z *= 0.96;
      // Hard clamp rotation accumulators so they can't drift unbounded
      const maxR = 0.45;
      ra.x = clamp(ra.x, -maxR, maxR);
      ra.y = clamp(ra.y, -maxR, maxR);
      ra.z = clamp(ra.z, -maxR, maxR);

      // Softer ambient sway
      const swayX = Math.sin(tt * 0.5) * 0.025;
      const swayZ = Math.sin(tt * 0.7 + 1.2) * 0.03;

      // Slow icon-mode spin when parked at edge
      let iconY = 0;
      if (sp >= 0.40 && sp < 0.95) {
        iconY = tt * 0.14;
      }

      const tiltX = mSmoothY * 0.03;
      const tiltZ = mSmoothX * -0.03;

      hat.rotation.set(
        ra.x + swayX + tiltX,
        ra.y + iconY,
        ra.z + swayZ + tiltZ
      );
      hat.scale.setScalar(Math.max(0.1, scale));
      const op = clamp(opacity, 0, 1);

      hat.traverse((c) => {
        if (c.isMesh && c.material) {
          c.material.opacity = op;
          c.material.transparent = op < 0.999;
        }
      });
      setHatWire(wire);
    }

    // ============= CHEST + GLOW + SHARDS =============
    if (chest) {
      let cOp = 0;
      let glowI = 0;
      let cScale = 1.6;     // was 0.85 — way too small
      let cY = -0.5;        // higher up in frame (was -1.0, felt buried)

      if (sp >= 0.11 && sp < 0.25) {
        const local = (sp - 0.11) / 0.14;
        if (local < 0.45) {
          // Fade in gradually — longer than before
          cOp = easeOut(local / 0.45);
          glowI = local * 1.8;
        } else if (local < 0.72) {
          // Full dwell — chest visible, hat descending into it
          cOp = 1;
          glowI = lerp(0.8, 3.2, (local - 0.45) / 0.27);
        } else {
          // Fade out after shard burst
          const ld = (local - 0.72) / 0.28;
          cOp = 1 - ld;
          glowI = lerp(3.2, 0, ld);
        }

        // Camera tilts down slightly during chest range to frame it better
        const chestCamTilt = Math.sin(local * Math.PI) * 0.08;
        camera.rotation.x = -chestCamTilt;
      } else {
        // Reset camera tilt outside chest range
        camera.rotation.x += (0 - camera.rotation.x) * 0.08;
      }

      chest.traverse((c) => { if (c.isMesh && c.material) c.material.opacity = cOp; });
      chest.position.y = cY;
      chest.scale.setScalar(cScale);
      chestGlow.intensity = glowI;
    }

    if (shards.length && sp >= 0.18 && sp < 0.25) {
      const local = (sp - 0.18) / 0.07;
      shards.forEach((s) => {
        s.visible = true;
        s.material.opacity = local * (1 - local) * 4;
        s.position.x = s.userData.vx * local * 18;
        s.position.y = -1.0 + s.userData.vy * local * 8;
        s.position.z = s.userData.vz * local * 14;
        s.rotation.x = s.userData.initRotX + s.userData.rx * local * 60;
        s.rotation.y = s.userData.initRotY + s.userData.ry * local * 60;
        s.rotation.z = s.userData.initRotZ + s.userData.rz * local * 60;
      });
    } else if (shards.length) {
      shards.forEach((s) => { s.visible = false; });
    }

    // ============= TULIP FLOWERS — gentle sway + per-section drift =============
    if (flowers.length) {
      flowers.forEach((f, idx) => {
        const u = f.userData;
        // Sway
        f.rotation.z = Math.sin(tt * 0.6 + u.phase) * 0.08;
        f.rotation.y = u.baseRot + Math.sin(tt * 0.4 + u.phase) * 0.12;
        // Lift slightly when hat is overhead (10-22% scroll)
        const isCraft = sp >= 0.10 && sp <= 0.22;
        f.position.y = u.baseY + (isCraft ? Math.sin(tt * 1.2 + u.phase) * 0.05 : 0);
      });
    }

    // ============= GOD RAY =============
    rayMat.uniforms.uTime.value = tt;
    // Pulse intensity slightly based on scroll
    rayMat.uniforms.uIntensity.value = 0.10 + Math.sin(tt * 0.4) * 0.025;

    // ============= KEY SPOTLIGHT — drifts toward cursor (slow lamp-following) =============
    const targetSpotX = -3.5 + mSmoothX * 1.2;
    const targetSpotY = 5.2 + mSmoothY * -0.6;
    keySpot.position.x += (targetSpotX - keySpot.position.x) * 0.04;
    keySpot.position.y += (targetSpotY - keySpot.position.y) * 0.04;
    keySpot.intensity = 3.5 + Math.sin(tt * 0.6) * 0.18;

    // ============= RIM LIGHT — flickers with scroll velocity =============
    // Faster scroll → brighter rim flicker (camera-shutter feel)
    const velFlicker = Math.min(scrollVelSmooth * 0.04, 0.6);
    rimLight.intensity = 0.85 + velFlicker + Math.sin(tt * 8) * velFlicker * 0.4;

    animateCamera(smoothScrollProgress);

    // ============= POST-PROCESSING PIPELINE =============
    if (composerEnabled && renderTarget && bloomTarget && composer.tmpTarget) {
      // Pass 1: render scene to renderTarget
      renderer.setRenderTarget(renderTarget);
      renderer.clear();
      renderer.render(scene, camera);

      // Pass 2: bloom threshold extract
      threshMesh.material.uniforms.tDiffuse.value = renderTarget.texture;
      renderer.setRenderTarget(bloomTarget);
      renderer.clear();
      renderer.render(threshMesh, fsCam);
      // Note: fsScene unused — render mesh directly via overriding scene
      // Use a temp scene to host the FS mesh:
      const tempScene = new THREE.Scene();
      tempScene.add(threshMesh);
      renderer.render(tempScene, fsCam);
      tempScene.remove(threshMesh);

      // Pass 3: horizontal blur on bloom
      blurMesh.material.uniforms.tDiffuse.value = bloomTarget.texture;
      blurMesh.material.uniforms.uDir.value.set(1, 0);
      renderer.setRenderTarget(composer.tmpTarget);
      renderer.clear();
      const blurScene = new THREE.Scene();
      blurScene.add(blurMesh);
      renderer.render(blurScene, fsCam);
      blurScene.remove(blurMesh);

      // Pass 4: vertical blur back into bloomTarget
      blurMesh.material.uniforms.tDiffuse.value = composer.tmpTarget.texture;
      blurMesh.material.uniforms.uDir.value.set(0, 1);
      renderer.setRenderTarget(bloomTarget);
      renderer.clear();
      const blurScene2 = new THREE.Scene();
      blurScene2.add(blurMesh);
      renderer.render(blurScene2, fsCam);
      blurScene2.remove(blurMesh);

      // Pass 5: final composite with bloom + chroma + vignette + grain
      finalMesh.material.uniforms.tDiffuse.value = renderTarget.texture;
      finalMesh.material.uniforms.tBloom.value = bloomTarget.texture;
      finalMesh.material.uniforms.uTime.value = tt;
      // Fade vignette + bloom at closer so dark gradient doesn't block Luffy
      const closerFade = sp > 0.92 ? Math.max(0, 1 - (sp - 0.92) / 0.04) : 1;
      finalMesh.material.uniforms.uVignette.value = 0.85 * closerFade;
      finalMesh.material.uniforms.uBloomI.value = 0.6 * (0.3 + 0.7 * closerFade);
      renderer.setRenderTarget(null);
      renderer.clear();
      const finalScene = new THREE.Scene();
      finalScene.add(finalMesh);
      renderer.render(finalScene, fsCam);
      finalScene.remove(finalMesh);
    } else {
      // Fallback if post-processing setup failed
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

})();
