/* AXIOM — Section 04: Dedicated Scroll-Driven 3D Reactor Lab (Reuses Core Assets & Shaders) */
(() => {
  const C = window.AXIOM_CORE;
  if (!C) return;

  const { THREE, gsap, ScrollTrigger, buildRingGeo, reactorVS, reactorFS, bloomPass, smoothstep, assets } = C;
  const section = document.querySelector("#sec-reactor");
  const canvas = document.querySelector("#reactor-lab-canvas");
  const nodesContainer = document.querySelector("#reactor-annotations");
  const inspector = document.querySelector("#reactor-inspector");
  const stepBtns = [...document.querySelectorAll(".reactor-step")];
  const phaseReadout = document.querySelector("#reactor-phase-readout");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  if (!section || !canvas) return;

  const subsystems = (window.AXIOM_DATA && window.AXIOM_DATA.reactorSubsystems) || [];
  let selectedId = "core";
  let isVisible = false;
  let scrollProgress = 0;
  let smoothProgress = 0;
  let dragYaw = 0;
  let targetDragYaw = 0;
  let dragStart = null;
  let activeStepIdx = -1;
  let time = 0;
  let lastT = performance.now();
  let glState = null;
  let contextReady = false;
  let hasSettledReduced = false;

  const stepMeta = [
    { label: "01 Reveal", range: [0.0, 0.16], desc: "Full assembly reveal" },
    { label: "02 Orbit", range: [0.16, 0.34], desc: "Structural orbital sweep" },
    { label: "03 Separate", range: [0.34, 0.54], desc: "Axial & radial separation" },
    { label: "04 Energy Pathways", range: [0.54, 0.74], desc: "Internal flux conduits lit" },
    { label: "05 Annotations", range: [0.74, 0.88], desc: "Subsystem inspection active" },
    { label: "06 Reassemble", range: [0.88, 1.0], desc: "Locking unified geometry" }
  ];

  // Populate interactive annotation buttons in fixed clean orbital perimeter slots (zero overlap, zero drift)
  const cleanSlots = {
    structural:  { x: 65, y: 17 },
    containment: { x: 85, y: 31 },
    energy:      { x: 48, y: 33 },
    core:        { x: 65, y: 50 },
    thermal:     { x: 49, y: 69 },
    signal:      { x: 84, y: 68 }
  };

  const nodeEls = subsystems.map((sub) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rx-node";
    btn.dataset.subId = sub.id;
    btn.innerHTML = `<span>${sub.index}</span> ${sub.label}`;
    const slot = cleanSlots[sub.id] || sub.pos;
    btn.style.left = slot.x + "%";
    btn.style.top = slot.y + "%";
    btn.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      selectSubsystem(sub.id);
    });
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      selectSubsystem(sub.id);
      window.AXIOM?.audio?.cue("click");
    });
    nodesContainer?.appendChild(btn);
    return btn;
  });

  function selectSubsystem(id) {
    selectedId = id;
    const sub = subsystems.find((s) => s.id === id) || subsystems[0];
    if (!sub || !inspector) return;
    inspector.querySelector("small").textContent = `${sub.index} / SUBSYSTEM`;
    inspector.querySelector("h3").textContent = sub.label;
    inspector.querySelector("p").textContent = sub.summary;
    inspector.querySelector(".rx-spec").textContent = sub.spec;
    nodeEls.forEach((el) => el.classList.toggle("is-selected", el.dataset.subId === id));
  }
  selectSubsystem("core");

  function jumpToPhase(idx) {
    const targets = [0.06, 0.25, 0.46, 0.65, 0.80, 0.96];
    const p = targets[idx] ?? 0;
    const span = Math.max(1, section.offsetHeight - innerHeight);
    const destY = section.offsetTop + span * p;
    if (reducedMotion.matches) {
      scrollTo(0, destY);
    } else {
      window.AXIOM?.scrollToEl({ getBoundingClientRect: () => ({ top: destY - scrollY }) });
    }
  }

  stepBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      jumpToPhase(idx);
      window.AXIOM?.audio?.cue("click");
    });
  });

  function initWebGL() {
    if (contextReady) return true;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
    if (!gl) {
      section.dataset.mode = "fallback";
      return false;
    }

    try {
      const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
      const post = renderer.extensions.has("EXT_color_buffer_float") ? bloomPass(renderer) : null;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x02070a);
      const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
      camera.position.set(0, 0, 12);

      // Reuse extracted original reactor atlas texture
      const img = new Image();
      img.src = assets.reactorAtlas;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      img.onload = () => {
        tex.needsUpdate = true;
        hasSettledReduced = false;
      };

      const sharedUniforms = {
        atlas: { value: tex },
        pointer: { value: new THREE.Vector2(0, 0) },
        time: { value: 0 },
        boot: { value: 1 },
        travel: { value: 0 },
        nearCore: { value: 0.35 },
        charge: { value: 0.2 },
        quality: { value: 1 }
      };

      const root = new THREE.Group();
      scene.add(root);

      const parts = [];
      function addPart(partId, profile, sectors = 1) {
        const group = new THREE.Group();
        const mat = new THREE.ShaderMaterial({
          uniforms: { ...sharedUniforms, part: { value: partId } },
          vertexShader: reactorVS,
          fragmentShader: reactorFS,
          side: THREE.DoubleSide
        });
        for (let i = 0; i < sectors; i++) {
          const angle = (Math.PI * 2 * i) / sectors;
          const geo = buildRingGeo(profile, angle - Math.PI / sectors, (Math.PI * 2) / sectors, Math.ceil(160 / sectors), partId);
          const mesh = new THREE.Mesh(geo, mat);
          mesh.userData.axis = new THREE.Vector2(Math.cos(angle), Math.sin(angle));
          group.add(mesh);
        }
        parts[partId] = group;
        root.add(group);
      }

      // Reuse exact structural profile rings from the original reactor
      addPart(0, [[0, 0.58], [30, 0.56], [69, 0.48], [101, 0.33], [122, 0.12]]);
      addPart(1, [[117, -0.06, 0.35], [117.6, 0.39], [120, 0.46], [126, 0.46], [133, 0.41], [148, 0.45], [151, 0.48], [154, 0.45], [155, -0.1, 0.18]], 12);
      addPart(2, [[150, 0.18, 0.55], [156, 0.26], [167, 0.28], [174, 0.26], [183, 0.16], [192, 0.2], [209, 0.23]], 12);
      addPart(3, [[201, 0.12, 0.3], [202, 0.58], [205, 0.63], [212, 0.61], [227, 0.64], [233, 0.6], [235, 0.18, 0.3]], 8);
      addPart(4, [[230, 0.15], [244, 0.22], [255, 0.17], [268, 0.2], [277, 0.22], [287, 0.27], [302, 0.2]]);
      addPart(5, [[291, 0.11, 0.22], [297, 0.39], [306, 0.47], [344, 0.58], [361, 0.73], [377, 0.81], [420, 0.66], [435, 0.17], [450, 0.06]], 8);

      // Procedural internal energy pathways (revealed as structure separates)
      const energyGroup = new THREE.Group();
      const conduitMat = new THREE.MeshBasicMaterial({
        color: 0x78f9ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const limeMat = new THREE.MeshBasicMaterial({
        color: 0xdcff16,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const torusRadii = [1.45, 2.25, 3.05, 3.95];
      const torusZ = [0.6, -0.35, -1.1, -1.85];
      const energyRings = torusRadii.map((rad, i) => {
        const g = new THREE.TorusGeometry(rad, i % 2 === 0 ? 0.025 : 0.015, 12, 96);
        const m = new THREE.Mesh(g, i === 1 ? limeMat : conduitMat);
        m.position.z = torusZ[i];
        energyGroup.add(m);
        return m;
      });

      // Radial bus spokes connecting core to outer rings
      const spokeGeo = new THREE.BufferGeometry();
      const spokePts = [];
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        spokePts.push(Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.45);
        spokePts.push(Math.cos(a) * 4.3, Math.sin(a) * 4.3, -1.6);
      }
      spokeGeo.setAttribute("position", new THREE.Float32BufferAttribute(spokePts, 3));
      const spokeMat = new THREE.LineBasicMaterial({
        color: 0x78f9ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending
      });
      const spokes = new THREE.LineSegments(spokeGeo, spokeMat);
      energyGroup.add(spokes);

      // Subtle wireframe containment shell
      const cageGeo = new THREE.IcosahedronGeometry(1.35, 1);
      const cageMat = new THREE.MeshBasicMaterial({
        color: 0x78f9ff,
        wireframe: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending
      });
      const cage = new THREE.Mesh(cageGeo, cageMat);
      cage.position.z = 0.2;
      energyGroup.add(cage);

      root.add(energyGroup);

      // Anchor points in local space for projecting 3D -> 2D annotations
      const anchorLocal = {
        core: new THREE.Vector3(0, 0, 0.3),
        containment: new THREE.Vector3(2.2, 1.5, 0.1),
        energy: new THREE.Vector3(-2.6, 1.1, -0.7),
        signal: new THREE.Vector3(2.5, -1.4, -0.9),
        thermal: new THREE.Vector3(-2.7, -1.5, -1.2),
        structural: new THREE.Vector3(0, 3.6, 0.5)
      };

      const tempV = new THREE.Vector3();

      function resize() {
        const w = canvas.clientWidth || innerWidth;
        const h = canvas.clientHeight || innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        hasSettledReduced = false;
      }
      resize();
      new ResizeObserver(resize).observe(canvas);

      glState = {
        renderer, post, scene, camera, root, parts, sharedUniforms,
        energyRings, conduitMat, limeMat, spokeMat, cage, cageMat, anchorLocal, tempV
      };
      contextReady = true;
      section.dataset.mode = "webgl";
      return true;
    } catch (err) {
      console.warn("Reactor lab fallback activated:", err);
      section.dataset.mode = "fallback";
      return false;
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || reducedMotion.matches) return;
    canvas.setPointerCapture(e.pointerId);
    dragStart = { x: e.clientX, yaw: targetDragYaw };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragStart) return;
    targetDragYaw = dragStart.yaw + ((e.clientX - dragStart.x) / Math.max(320, innerWidth)) * 2.2;
  });
  canvas.addEventListener("lostpointercapture", () => { dragStart = null; });

  function updateUI(p) {
    let idx = 0;
    for (let i = 0; i < stepMeta.length; i++) {
      if (p >= stepMeta[i].range[0]) idx = i;
    }
    if (idx !== activeStepIdx) {
      activeStepIdx = idx;
      stepBtns.forEach((btn, i) => btn.classList.toggle("is-active", i === idx));
      if (phaseReadout) {
        phaseReadout.textContent = `${stepMeta[idx].label} — ${stepMeta[idx].desc}`;
      }
    }

    // Show technical annotations during stages 03–05 (and fade gently out near full reassembly)
    const showNodes = smoothstep(0.38, 0.56, p) * (1 - smoothstep(0.92, 0.99, p));
    nodeEls.forEach((el) => {
      el.classList.toggle("is-visible", showNodes > 0.2);
    });
  }

  // Bind ScrollTrigger for the 6-stage reactor timeline
  ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    onUpdate: (self) => {
      scrollProgress = self.progress;
      hasSettledReduced = false;
    }
  });

  // Only allocate/render WebGL when Section 04 is near viewport
  const io = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0].isIntersecting;
      if (isVisible) {
        initWebGL();
        hasSettledReduced = false;
      }
    },
    { rootMargin: "250px 0px 250px 0px" }
  );
  io.observe(section);

  function renderFrame(now) {
    requestAnimationFrame(renderFrame);
    const dt = Math.min(0.1, (now - lastT) * 0.001);
    lastT = now;

    if (!isVisible || document.hidden) return;
    const rm = reducedMotion.matches;
    if (rm && hasSettledReduced) return;

    const damp = 1 - Math.exp(-dt * 8);
    smoothProgress += (scrollProgress - smoothProgress) * (rm ? 1 : damp);
    dragYaw += (targetDragYaw - dragYaw) * (rm ? 1 : damp);
    if (!rm) time += dt;

    const p = smoothProgress;
    updateUI(p);

    if (!glState) return;
    const {
      renderer, post, scene, camera, root, parts, sharedUniforms,
      energyRings, conduitMat, limeMat, spokeMat, cage, cageMat, anchorLocal, tempV
    } = glState;

    // 6-phase mechanical choreography:
    // 0.00-0.16 reveal -> 0.16-0.34 orbit -> 0.34-0.54 separate -> 0.54-0.74 energy -> 0.74-0.88 annotations -> 0.88-1.00 reassemble
    const reveal = smoothstep(0.0, 0.16, p);
    const orbit = smoothstep(0.12, 0.44, p) * (1 - smoothstep(0.84, 1.0, p));
    const separate = smoothstep(0.28, 0.54, p) * (1 - smoothstep(0.82, 0.98, p));
    const energy = smoothstep(0.46, 0.68, p) * (1 - smoothstep(0.86, 1.0, p));

    // Camera orbit + gentle depth pull
    const isWide = innerWidth > 900;
    const baseDist = isWide ? 11.4 : 15.6;
    const dist = baseDist + (1 - reveal) * 4.5 + separate * 2.1;
    const az = orbit * 0.78 + dragYaw + (rm ? 0 : Math.sin(time * 0.18) * 0.06);
    const el = 0.06 + orbit * 0.28;
    const offsetX = isWide ? -0.9 : 0;

    camera.position.set(
      Math.sin(az) * Math.cos(el) * dist + offsetX,
      Math.sin(el) * dist,
      Math.cos(az) * Math.cos(el) * dist
    );
    camera.lookAt(isWide ? -0.6 : 0, 0, -separate * 0.6);

    // Subtle rotation and mechanical separation of rings/plates
    sharedUniforms.time.value = time;
    sharedUniforms.nearCore.value = 0.25 + energy * 0.85;
    sharedUniforms.charge.value = 0.15 + separate * 0.7;

    const ringSpin = [0, 0.14, -0.09, 0.06, -0.03, 0.02];
    const zSpread = [0.4, -0.25, -0.75, -1.35, -1.9, -2.45];

    for (let i = 1; i <= 5; i++) {
      const grp = parts[i];
      if (!grp) continue;
      grp.rotation.z = ringSpin[i] * time + separate * (i % 2 === 0 ? 0.28 : -0.22);
      grp.position.z = separate * zSpread[i];
      if (i === 5 || i === 3) {
        const radialPush = separate * (i === 5 ? 1.15 : 0.75);
        for (const mesh of grp.children) {
          const ax = mesh.userData.axis;
          mesh.position.set(ax.x * radialPush, ax.y * radialPush, 0);
        }
      }
    }

    // Internal energy pathways illuminate cleanly
    conduitMat.opacity = energy * 0.78;
    limeMat.opacity = energy * 0.65;
    spokeMat.opacity = energy * 0.45;
    cageMat.opacity = energy * 0.36;
    cage.rotation.y = time * 0.45;
    cage.rotation.x = time * 0.25;
    energyRings.forEach((r, i) => {
      r.position.z = separate * (-0.3 - i * 0.72);
      r.rotation.z = time * (i % 2 === 0 ? 0.25 : -0.2);
    });

    // Slight scale settle on reveal
    const s = 0.88 + reveal * 0.12;
    root.scale.set(s, s, s);

    if (post && !rm) {
      post(scene, camera, 0.52, 0.5);
    } else {
      renderer.render(scene, camera);
    }

    // Annotations stay locked on stationary orbital slots so clicks and layout never shift

    hasSettledReduced = rm;
  }

  requestAnimationFrame(renderFrame);
})();
