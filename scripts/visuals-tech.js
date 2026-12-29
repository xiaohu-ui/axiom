/* AXIOM — Coordinated Canvas2D Scientific Visualizations (Sections 03, 06, 10)
   Single rAF loop + IntersectionObserver so only visible canvases animate. */
(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const activeSet = new Set();
  const registry = [];
  let intelPaused = false;
  let globalTime = 0;
  let lastNow = performance.now();

  function setupCanvas(canvas, drawFn, group = "tech") {
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    const state = {
      canvas,
      ctx,
      group,
      draw: drawFn,
      w: 1,
      h: 1,
      px: 0.5,
      py: 0.5,
      param: 0.5,
      renderedOnce: false
    };

    function resize() {
      const parent = canvas.parentElement || canvas;
      const w = Math.max(1, parent.clientWidth);
      const h = Math.max(1, parent.clientHeight);
      const dpr = Math.min(devicePixelRatio || 1, 2);
      state.w = w;
      state.h = h;
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.renderedOnce = false;
    }

    canvas.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      state.px = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
      state.py = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
      state.renderedOnce = false;
    });
    canvas.addEventListener("pointerleave", () => {
      state.px = 0.5;
      state.py = 0.5;
    });

    new ResizeObserver(resize).observe(canvas.parentElement || canvas);
    addEventListener("resize", resize, { passive: true });
    resize();
    registry.push(state);
    io.observe(canvas);
    return state;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const s = registry.find((item) => item.canvas === entry.target);
        if (!s) continue;
        if (entry.isIntersecting) activeSet.add(s);
        else activeSet.delete(s);
      }
    },
    { rootMargin: "120px 0px 120px 0px" }
  );

  // =========================================================
  // SECTION 03 — 4 BESPOKE CORE TECHNOLOGY VISUALIZATIONS
  // =========================================================

  // 01 Quantum Systems — Interactive Bloch Sphere & Entangled Phase Lattice
  const qState = setupCanvas(document.querySelector("#viz-quantum"), (ctx, w, h, t, s) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const rad = Math.min(w, h) * 0.34;
    const yaw = t * 0.32 + (s.px - 0.5) * 2.1;
    const pitch = 0.36 + (s.py - 0.5) * 0.9;
    const coh = 0.5 + s.param * 0.5;

    const proj = (x, y, z) => {
      const x1 = x * Math.cos(yaw) - z * Math.sin(yaw);
      const z1 = x * Math.sin(yaw) + z * Math.cos(yaw);
      const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
      const p = 1 / (1 - z2 * 0.22);
      return [cx + x1 * rad * p, cy + y2 * rad * p, z2];
    };

    // Latitude / longitude wireframe
    ctx.lineWidth = 1;
    for (let ring = -2; ring <= 2; ring++) {
      const lat = (ring / 3) * (Math.PI / 2);
      const r = Math.cos(lat), y = Math.sin(lat);
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const [sx, sy] = proj(Math.cos(a) * r, y, Math.sin(a) * r);
        i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
      }
      ctx.strokeStyle = ring === 0 ? "rgba(120,249,255,0.45)" : "rgba(120,249,255,0.14)";
      ctx.stroke();
    }

    for (let m = 0; m < 6; m++) {
      const lon = (m / 6) * Math.PI;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const [sx, sy] = proj(Math.sin(a) * Math.cos(lon), Math.cos(a), Math.sin(a) * Math.sin(lon));
        i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.11)";
      ctx.stroke();
    }

    // Entangled quantum state vector & phase nodes
    const nodes = 5;
    for (let n = 0; n < nodes; n++) {
      const theta = t * (0.65 + n * 0.14) * coh + n * 1.25;
      const phi = Math.sin(t * 0.5 + n) * 1.1;
      const vx = Math.sin(phi) * Math.cos(theta);
      const vy = Math.cos(phi);
      const vz = Math.sin(phi) * Math.sin(theta);
      const [sx, sy] = proj(vx, vy, vz);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.strokeStyle = n === 0 ? "rgba(220,255,22,0.85)" : "rgba(120,249,255,0.32)";
      ctx.lineWidth = n === 0 ? 1.8 : 0.9;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, n === 0 ? 4.5 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = n === 0 ? "#dcff16" : "#78f9ff";
      ctx.fill();
    }

    // Outer calibrated ring
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 1.16, 0, Math.PI * 2);
    ctx.setLineDash([4, 8]);
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.stroke();
    ctx.setLineDash([]);

    // Core dot
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 0.5);
    g.addColorStop(0, "rgba(120,249,255,0.28)");
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.5, 0, Math.PI * 2);
    ctx.fill();
  });

  const qSlider = document.querySelector("#quantum-slider");
  if (qSlider && qState) {
    qSlider.addEventListener("input", () => {
      qState.param = parseFloat(qSlider.value);
      const out = document.querySelector("#quantum-readout");
      if (out) out.textContent = `PHASE ${(qState.param * 2).toFixed(2)}π`;
    });
  }

  // 02 Advanced Energy — Toroidal Magnetic Flux Field Lines
  const eState = setupCanvas(document.querySelector("#viz-energy"), (ctx, w, h, t, s) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const R = Math.min(w * 0.28, h * 0.34);
    const r = R * 0.42;
    const harm = Math.round(3 + s.param * 6);
    const twist = t * 0.5 + (s.px - 0.5) * 3;
    const tilt = 0.55 + (s.py - 0.5) * 0.4;

    // Background glow
    const bg = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, R * 1.5);
    bg.addColorStop(0, "rgba(120,249,255,0.14)");
    bg.addColorStop(0.5, "rgba(120,249,255,0.03)");
    bg.addColorStop(1, "transparent");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Draw helical magnetic field lines wrapping a torus
    const strands = 14;
    for (let k = 0; k < strands; k++) {
      const offset = (k / strands) * Math.PI * 2;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const u = (i / 140) * Math.PI * 2;
        const v = u * harm + twist + offset;
        const x = (R + r * Math.cos(v)) * Math.cos(u);
        const y = (R + r * Math.cos(v)) * Math.sin(u);
        const z = r * Math.sin(v);
        const y2 = y * Math.cos(tilt) - z * Math.sin(tilt);
        const z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
        const scale = 1 / (1 - z2 / (R * 4.5));
        const sx = cx + x * scale;
        const sy = cy + y2 * scale;
        i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
      }
      ctx.strokeStyle = k === 0
        ? "rgba(220,255,22,0.75)"
        : k % 3 === 0
          ? "rgba(120,249,255,0.52)"
          : "rgba(120,249,255,0.16)";
      ctx.lineWidth = k === 0 ? 1.6 : 0.9;
      ctx.stroke();
    }

    // Center harmonic waveform strip
    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const nx = x / w;
      const env = Math.sin(nx * Math.PI);
      const y = cy + Math.sin(nx * harm * Math.PI * 2 - t * 2.4) * env * h * 0.08;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(195,252,255,0.32)";
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  const eSlider = document.querySelector("#energy-slider");
  if (eSlider && eState) {
    eSlider.addEventListener("input", () => {
      eState.param = parseFloat(eSlider.value);
      const out = document.querySelector("#energy-readout");
      if (out) out.textContent = `MODE ${Math.round(3 + eState.param * 6)}`;
    });
  }

  // 03 Spatial Intelligence — Volumetric Topographic Reconstruction Mesh
  const sState = setupCanvas(document.querySelector("#viz-spatial"), (ctx, w, h, t, s) => {
    ctx.clearRect(0, 0, w, h);
    const cols = 34, rows = 16;
    const cx = w * 0.5, cy = h * 0.58;
    const spanX = w * 0.86;
    const spanZ = h * 0.92;
    const outCoord = document.querySelector("#spatial-coords");
    if (outCoord) {
      outCoord.textContent = `X ${(s.px * 2 - 1).toFixed(2)}  Y ${(s.py * 2 - 1).toFixed(2)}  Z ${(0.42 + Math.sin(t) * 0.14).toFixed(2)}`;
    }

    const pt = (gx, gz) => {
      const nx = gx / (cols - 1) - 0.5;
      const nz = gz / (rows - 1);
      const dx = nx - (s.px - 0.5);
      const dz = nz - (1 - s.py);
      const wave =
        Math.sin(nx * 9 + t * 0.9) * Math.cos(nz * 6 - t * 0.6) * 28 +
        Math.exp(-(dx * dx + dz * dz) * 14) * -78;
      const depth = 0.55 + nz * 0.95;
      return [cx + nx * spanX * depth, cy + (nz - 0.55) * spanZ * 0.58 + wave * (0.6 + nz * 0.4), wave];
    };

    // Draw horizontal contours
    ctx.lineWidth = 1;
    for (let z = 0; z < rows; z++) {
      ctx.beginPath();
      for (let x = 0; x < cols; x++) {
        const [sx, sy] = pt(x, z);
        x === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      }
      const alpha = 0.12 + (z / rows) * 0.45;
      ctx.strokeStyle = `rgba(120,249,255,${alpha.toFixed(2)})`;
      ctx.stroke();
    }

    // Draw vertical cross-links & elevation peaks
    for (let x = 0; x < cols; x += 2) {
      ctx.beginPath();
      for (let z = 0; z < rows; z++) {
        const [sx, sy] = pt(x, z);
        z === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.stroke();
    }

    for (let z = 0; z < rows; z += 2) {
      for (let x = 0; x < cols; x += 2) {
        const [sx, sy, elev] = pt(x, z);
        if (elev < -18) {
          ctx.fillStyle = "#dcff16";
          ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
        } else {
          ctx.fillStyle = "rgba(120,249,255,0.45)";
          ctx.fillRect(sx - 1, sy - 1, 2, 2);
        }
      }
    }
  });

  // 04 Dimensional Science — 4D Tesseract Manifold Projection
  const dState = setupCanvas(document.querySelector("#viz-dimensional"), (ctx, w, h, t, s) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const scale = Math.min(w, h) * 0.28;

    const verts = [];
    for (let i = 0; i < 16; i++) {
      verts.push([
        i & 1 ? 1 : -1,
        i & 2 ? 1 : -1,
        i & 4 ? 1 : -1,
        i & 8 ? 1 : -1
      ]);
    }
    const edges = [];
    for (let i = 0; i < 16; i++) {
      for (let j = i + 1; j < 16; j++) {
        if (((i ^ j) & ((i ^ j) - 1)) === 0) edges.push([i, j]);
      }
    }

    const axw = t * 0.38 + (s.px - 0.5) * 2.4;
    const ayw = t * 0.26 + (s.py - 0.5) * 2.4;
    const axz = t * 0.21;

    const proj = verts.map(([x, y, z, wv]) => {
      // XW rotation
      let nx = x * Math.cos(axw) - wv * Math.sin(axw);
      let nw = x * Math.sin(axw) + wv * Math.cos(axw);
      // YW rotation
      let ny = y * Math.cos(ayw) - nw * Math.sin(ayw);
      nw = y * Math.sin(ayw) + nw * Math.cos(ayw);
      // XZ rotation
      const rx = nx * Math.cos(axz) - z * Math.sin(axz);
      const rz = nx * Math.sin(axz) + z * Math.cos(axz);

      const d4 = 1 / (2.6 - nw * 0.85);
      const px3 = rx * d4 * 2.1;
      const py3 = ny * d4 * 2.1;
      const pz3 = rz * d4 * 2.1;
      const d3 = 1 / (3.2 - pz3 * 0.55);
      return [cx + px3 * scale * d3 * 2.5, cy + py3 * scale * d3 * 2.5, nw];
    });

    edges.forEach(([a, b]) => {
      const p1 = proj[a], p2 = proj[b];
      const depth = (p1[2] + p2[2]) * 0.25 + 0.5;
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.strokeStyle = depth > 0.72
        ? "rgba(220,255,22,0.72)"
        : `rgba(120,249,255,${(0.18 + depth * 0.65).toFixed(2)})`;
      ctx.lineWidth = depth > 0.65 ? 1.4 : 0.85;
      ctx.stroke();
    });

    proj.forEach(([x, y, nw]) => {
      ctx.beginPath();
      ctx.arc(x, y, nw > 0 ? 3.2 : 2.1, 0, Math.PI * 2);
      ctx.fillStyle = nw > 0 ? "#ffffff" : "rgba(120,249,255,0.65)";
      ctx.fill();
    });
  });

  // Reset plane button for dimensional science
  const dimResetBtn = document.querySelector("#dim-reset-btn");
  if (dimResetBtn && dState) {
    dimResetBtn.addEventListener("click", () => {
      dState.px = 0.5;
      dState.py = 0.5;
    });
  }

  // =========================================================
  // SECTION 06 — 5 PRECISION INTELLIGENCE INSTRUMENTS (SIMULATED)
  // =========================================================

  // Signal Analysis: Dual oscilloscope + harmonic spectrum bars
  setupCanvas(document.querySelector("#intel-signal"), (ctx, w, h, t, s) => {
    ctx.clearRect(0, 0, w, h);
    // Subtle graticule
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += w / 10) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += h / 6) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // FFT spectrum bars along bottom
    const bars = 48;
    const bw = w / bars;
    for (let i = 0; i < bars; i++) {
      const f = i / bars;
      const amp = Math.abs(Math.sin(f * 14 + t * 2.1) * Math.cos(f * 5 - t * 1.4)) * (1 - f * 0.45);
      const bh = amp * h * 0.34;
      ctx.fillStyle = Math.abs(f - s.px) < 0.04 ? "rgba(220,255,22,0.75)" : "rgba(120,249,255,0.22)";
      ctx.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh);
    }

    // Primary carrier wave
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const nx = x / w;
      const y = h * 0.42 +
        Math.sin(nx * 18 + t * 2.8) * h * 0.14 +
        Math.sin(nx * 41 - t * 4.1) * h * 0.045;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#78f9ff";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Secondary reference wave
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const nx = x / w;
      const y = h * 0.42 + Math.cos(nx * 11 + t * 1.7) * h * 0.09;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(220,255,22,0.65)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }, "intel");

  // System Synchronization: Orbital phase-lock ring
  setupCanvas(document.querySelector("#intel-sync"), (ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.41;

    [1, 0.78, 0.56, 0.34].forEach((f, i) => {
      const r = maxR * f;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const start = t * (i % 2 === 0 ? 0.65 : -0.85) + i * 1.2;
      const span = 1.15 + Math.sin(t + i) * 0.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, start + span);
      ctx.strokeStyle = i === 1 ? "#dcff16" : "#78f9ff";
      ctx.lineWidth = i === 0 ? 2 : 1.5;
      ctx.stroke();

      const px = cx + Math.cos(start + span) * r;
      const py = cy + Math.sin(start + span) * r;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#78f9ff";
    ctx.fill();
  }, "intel");

  // Neural Architecture: Layered propagation graph
  setupCanvas(document.querySelector("#intel-neural"), (ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const layers = [4, 6, 6, 3];
    const pts = [];
    layers.forEach((count, li) => {
      const x = w * (0.14 + (li / (layers.length - 1)) * 0.72);
      const col = [];
      for (let i = 0; i < count; i++) {
        const y = h * (0.18 + ((i + 0.5) / count) * 0.64);
        col.push([x, y]);
      }
      pts.push(col);
    });

    for (let li = 0; li < pts.length - 1; li++) {
      pts[li].forEach((a, ai) => {
        pts[li + 1].forEach((b, bi) => {
          const pulse = Math.sin(t * 2.5 - li * 1.1 + (ai + bi) * 0.5);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.strokeStyle = pulse > 0.8 ? "rgba(120,249,255,0.62)" : "rgba(255,255,255,0.08)";
          ctx.lineWidth = pulse > 0.8 ? 1.2 : 0.7;
          ctx.stroke();

          if (pulse > 0.92) {
            const p = (t * 1.4 + (ai * 0.23 + bi * 0.17)) % 1;
            const px = a[0] + (b[0] - a[0]) * p;
            const py = a[1] + (b[1] - a[1]) * p;
            ctx.fillStyle = "#dcff16";
            ctx.beginPath();
            ctx.arc(px, py, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      });
    }

    pts.flat().forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#03080a";
      ctx.fill();
      ctx.strokeStyle = "#78f9ff";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });
  }, "intel");

  // Spatial Mapping: Polar lidar sweep
  setupCanvas(document.querySelector("#intel-mapping"), (ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const R = Math.min(w, h) * 0.42;

    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (R * i) / 4, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.stroke();
    }

    const sweep = t * 1.1;
    const grad = ctx.createConicGradient ? ctx.createConicGradient(sweep, cx, cy) : null;
    if (grad) {
      grad.addColorStop(0, "rgba(120,249,255,0.34)");
      grad.addColorStop(0.18, "rgba(120,249,255,0.02)");
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R);
    ctx.strokeStyle = "#78f9ff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Deterministic simulated contacts
    for (let i = 0; i < 9; i++) {
      const a = i * 0.71 + 0.3;
      const dist = R * (0.28 + ((i * 0.37) % 0.65));
      const diff = ((sweep - a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const glow = Math.max(0.2, Math.exp(-diff * 1.5));
      ctx.fillStyle = i % 3 === 0 ? `rgba(220,255,22,${glow})` : `rgba(120,249,255,${glow})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 2.5 + glow * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, "intel");

  // Pattern Recognition: Lissajous phase-space attractor
  setupCanvas(document.querySelector("#intel-pattern"), (ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const rx = w * 0.38, ry = h * 0.36;

    ctx.beginPath();
    for (let i = 0; i <= 240; i++) {
      const a = (i / 240) * Math.PI * 2;
      const x = cx + Math.sin(a * 3 + t * 0.7) * rx;
      const y = cy + Math.sin(a * 4 - t * 0.45) * ry;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(120,249,255,0.48)";
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Cluster marker orbiting attractor
    const markerA = t * 0.85;
    const mx = cx + Math.sin(markerA * 3 + t * 0.7) * rx;
    const my = cy + Math.sin(markerA * 4 - t * 0.45) * ry;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#dcff16";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(220,255,22,0.4)";
    ctx.stroke();
  }, "intel");

  // =========================================================
  // SECTION 10 — FINAL EXPERIENCE ATMOSPHERIC HORIZON
  // =========================================================
  setupCanvas(document.querySelector("#final-canvas"), (ctx, w, h, t, s) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * (0.5 + (s.px - 0.5) * 0.08);
    const cy = h * (0.52 + (s.py - 0.5) * 0.05);
    const maxR = Math.max(w, h) * 0.52;

    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR);
    g.addColorStop(0, "rgba(120,249,255,0.22)");
    g.addColorStop(0.28, "rgba(120,249,255,0.08)");
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle echoing concentric aperture rings from the opening sequence
    [0.24, 0.34, 0.46].forEach((f, i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(w, h) * f + Math.sin(t * 0.4 + i) * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(120,249,255,${(0.14 - i * 0.035).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  }, "final");

  // Pause/Resume control for Section 06
  const pauseBtn = document.querySelector("#intel-pause-btn");
  if (pauseBtn) {
    pauseBtn.addEventListener("click", () => {
      intelPaused = !intelPaused;
      pauseBtn.setAttribute("aria-pressed", String(intelPaused));
      pauseBtn.textContent = intelPaused ? "Resume Simulation" : "Pause Simulation";
    });
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - lastNow) * 0.001);
    lastNow = now;
    if (document.hidden) return;

    const rm = reducedMotion.matches;
    if (!rm) globalTime += dt;

    for (const s of activeSet) {
      if (s.group === "intel" && intelPaused && s.renderedOnce) continue;
      if (rm && s.renderedOnce) continue;
      s.draw(s.ctx, s.w, s.h, globalTime, s);
      s.renderedOnce = true;
    }
  }

  requestAnimationFrame(loop);
})();
