/* AXIOM — Opening Sequence Bridge (Preserves Original WebGL, Audio, Intro, Hotspots & Portal) */
(() => {
  const C = window.AXIOM_CORE;
  if (!C) return;

  const { gsap, ScrollTrigger, createReactorRenderer, createAudioEngine, layoutReactor, smoothstep, assets } = C;
  gsap.registerPlugin(ScrollTrigger);

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

  const journeyEl = $("#journey");
  const screenEl = $(".screen");
  const visualEl = $("#visual");
  const posterEl = $("#poster");
  const canvasEl = $("#opening-canvas");
  const originEl = $("#origin");
  const arrivalEl = $("#arrival");
  const arrivalImg = $("#arrival img");
  const skipBtn = $("#skip");
  const menuDialog = $("#index");
  const detailEl = $("#detail");
  const cursorEl = $("#cursor");
  const siteHeader = $("#site-header");
  const audioBtns = $$("[data-audio-toggle]");

  const audio = createAudioEngine();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  let width = 1, height = 1, layout = layoutReactor(1440, 900);
  let renderer = null;
  let activeSpot = null;
  let targetP = 0, currentP = 0;
  let introTimeline = null;
  let scrollTween = null;
  let clock = 0;
  let reducedSettled = false;
  let pointerX = 0, pointerY = 0;
  let targetX = 0, targetY = 0;
  let dragVal = 0, targetDrag = 0, dragState = null;
  let nearCore = 0;
  let pixelScale = 1;
  let lastTime = performance.now();
  let frameMs = 16;
  let lastMeterUpdate = 0;
  let originVisible = true;
  let usePost = true;
  let lastStage = -1;
  let openingActive = true;
  let cursorX = -100, cursorY = -100, cursorScale = 0.63;
  let introPower = { power: 1, pull: 0 };

  // Load original assets from extracted files
  arrivalImg.src = assets.monolith;
  arrivalImg.decode().catch(() => {});
  posterEl.src = assets.reactorAtlas;

  const hotspotData = {
    coil: [
      "01 / FLUX",
      "Induction ring",
      "Counter-rotating coils shape the magnetic field that holds the plasma at the center of the reactor."
    ],
    shell: [
      "02 / SHIELD",
      "Containment plates",
      "Eight titanium segments lock the assembly in place. They retract in sequence to open a path through the core."
    ]
  };

  function updateLayout() {
    width = screenEl.clientWidth || innerWidth;
    height = screenEl.clientHeight || innerHeight;
    layout = layoutReactor(width, height);
    pixelScale = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(265e4 / (width * height)));

    Object.assign(posterEl.style, {
      height: layout.size + "px",
      left: layout.x - (layout.size * 1148) / 941 + "px",
      top: layout.y - (layout.size * 442) / 941 + "px"
    });

    positionHotspots();
    visualEl.style.setProperty("--cx", layout.x + "px");
    visualEl.style.setProperty("--cy", layout.y + "px");

    const h1First = $("#journey h1 > span");
    if (h1First) {
      const rect = h1First.getBoundingClientRect();
      h1First.style.setProperty("--ox", (layout.x - rect.left) / 1.04 + "px");
      h1First.style.setProperty("--oy", layout.y - rect.top + "px");
      h1First.style.setProperty(
        "--or",
        width / height <= 1.1 ? "0px" : Math.min(layout.size * 0.505, (layout.x - rect.right + rect.height * 0.084) / 1.04) + "px"
      );
    }
    reducedSettled = false;
  }

  function positionHotspots() {
    const spots = $$(".spot");
    spots.forEach((spot, i) => {
      const t = layout.size / 941;
      const isNarrow = width / height <= 1.1;
      const sx = layout.x + t * (isNarrow ? (i ? -297 : 273) : (i ? -317 : 249));
      const sy = layout.y + t * (isNarrow ? (i ? 110 : -184) : (i ? 171 : -174));
      spot.style.left = clamp(sx, 32, width - 34) + "px";
      spot.style.top = clamp(sy, 78, height - 80) + "px";
    });
    if (activeSpot) positionDetail();
  }

  function positionDetail() {
    if (!activeSpot) return;
    if (width / height <= 1.1) {
      detailEl.style.left = "";
      detailEl.style.top = "";
      return;
    }
    const r = activeSpot.getBoundingClientRect();
    detailEl.style.left = clamp(r.left - 130, 18, width - detailEl.offsetWidth - 22) + "px";
    detailEl.style.top = (r.top < height / 2 ? r.bottom + 8 : r.top - detailEl.offsetHeight - 10) + "px";
  }

  function closeDetail(restoreFocus = false) {
    if (!activeSpot) return;
    activeSpot.setAttribute("aria-expanded", "false");
    detailEl.hidden = true;
    if (restoreFocus) activeSpot.focus({ preventScroll: true });
    activeSpot = null;
  }

  for (const spot of $$(".spot")) {
    spot.addEventListener("click", () => {
      const same = spot === activeSpot;
      closeDetail();
      if (same) return;
      activeSpot = spot;
      spot.setAttribute("aria-expanded", "true");
      const [kicker, title, copy] = hotspotData[spot.id];
      $("#detail small").textContent = kicker;
      $("#detail h2").textContent = title;
      $("#detail p").textContent = copy;
      detailEl.hidden = false;
      positionDetail();
      $("#detail button").focus({ preventScroll: true });
    });
  }

  $("#detail button").addEventListener("click", () => closeDetail(true));
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#detail, .spot")) closeDetail();
  });

  // Sound sync across header & footer toggles
  async function toggleAudio() {
    const on = await audio.toggle();
    for (const btn of audioBtns) {
      btn.setAttribute("aria-pressed", String(on));
      const b = btn.querySelector("b");
      if (b) b.textContent = on ? "on" : "off";
    }
    const statusLabel = $("#footer-audio-status");
    if (statusLabel) statusLabel.textContent = on ? "On" : "Off";
  }
  for (const btn of audioBtns) {
    btn.addEventListener("click", toggleAudio);
  }

  // Split headline spans into character <b> nodes for original decode effect
  for (const span of $$("#journey h1 > span")) {
    const text = span.firstChild.textContent;
    span.firstChild.remove();
    const chars = Array.from(text, (ch) => {
      const b = document.createElement("b");
      b.textContent = ch;
      return b;
    });
    span.prepend(...chars);
  }

  function hasPlayed() {
    try { return sessionStorage.getItem("axiom.played") === "1"; } catch { return false; }
  }

  function endIntro() {
    introTimeline?.kill();
    introTimeline = null;
    $(".reveal")?.remove();
    skipBtn.hidden = true;
    document.body.classList.remove("intro-locking");
    gsap.set([...$$(".titleGroup, #journey h1, #site-header, .status, .titleGroup .primary, #scan, .guide i")], {
      clearProps: "clipPath,opacity,visibility,filter,transform"
    });
    introPower.power = 1;
    introPower.pull = 0;
    try { sessionStorage.setItem("axiom.played", "1"); } catch {}
  }

  function playIntro() {
    endIntro();
    if (reducedMotion.matches) return;
    skipBtn.hidden = false;
    document.body.classList.add("intro-locking");
    setTimeout(() => document.body.classList.remove("intro-locking"), 450);

    introPower.power = 0.23;
    introPower.pull = 1;

    const overlay = document.createElement("div");
    overlay.className = "reveal";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = $("#journey h1").innerHTML;
    $(".titleGroup").append(overlay);

    const alignOverlay = () => {
      const h1 = $("#journey h1");
      overlay.style.top = h1.offsetTop + "px";
      overlay.style.left = h1.offsetLeft + "px";
    };
    alignOverlay();
    document.fonts.ready.then(alignOverlay);

    const chars = $$(".reveal b");
    chars.forEach((el, i) => {
      if (i % 6 || !el.textContent.trim()) return;
      const orig = el.textContent;
      gsap.delayedCall(0.32 + 0.036 * i, () => { el.textContent = "01X7"[i % 4]; });
      gsap.delayedCall(0.408 + 0.036 * i, () => { el.textContent = orig; });
    });

    introTimeline = gsap.timeline({ onComplete: endIntro })
      .from("#site-header", { opacity: 0.4, duration: 1.6 }, 0)
      .from(".titleGroup .status", { clipPath: "inset(0 100% 0 0)", duration: 0.85 }, 0)
      .fromTo("#scan", { opacity: 0.66, yPercent: -96 }, { opacity: 0, yPercent: 5, duration: 1.9, ease: "power1.inOut" }, 0)
      .to(introPower, { power: 1, duration: 1.74, ease: "power2.inOut" }, 0.23)
      .to(introPower, { pull: 0, duration: 2.6, ease: "power3.inOut" }, 1)
      .from("#journey h1", { opacity: 0.58, duration: 2.4, ease: "power2.in" }, 0)
      .from("#journey .guide i", { rotation: 90, scale: 0.3, opacity: 0, duration: 1.35, stagger: 0.12, ease: "power2.inOut" }, 0)
      .from(".reveal > span", { clipPath: "inset(0 80% 0 0)", opacity: 0.44, duration: 1.25, stagger: 0.14, ease: "power3.inOut" }, 0)
      .from(chars, { yPercent: 4, opacity: 0.1, duration: 0.45, stagger: 0.044 }, 0)
      .to(overlay, { opacity: 0, duration: 0.35 }, 2.14)
      .from(".titleGroup .primary", { clipPath: "polygon(0 0,0 0,0 50%,0 100%,0 100%)", duration: 0.74, ease: "power3.out" }, 1.64);
  }

  function stopScrollTween() {
    scrollTween?.kill();
    scrollTween = null;
  }

  function scrollToScene(p) {
    if (menuDialog.open) menuDialog.close();
    stopScrollTween();
    endIntro();
    closeDetail();

    const span = Math.max(1, journeyEl.offsetHeight - innerHeight);
    const destY = journeyEl.offsetTop + span * clamp(p, 0, 1);

    if (reducedMotion.matches) {
      scrollTo(0, destY);
      return;
    }
    const dist = Math.abs(scrollY - destY);
    const dur = Math.min(3.4, 0.65 + (dist / Math.max(1, span)) * 3.1);
    const state = { y: scrollY };
    scrollTween = gsap.to(state, {
      y: destY,
      duration: dur,
      ease: "power2.inOut",
      onUpdate: () => scrollTo(0, state.y),
      onComplete: () => { scrollTween = null; }
    });
  }

  function scrollToEl(selector) {
    if (menuDialog.open) menuDialog.close();
    stopScrollTween();
    endIntro();
    closeDetail();
    const target = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (!target) return;
    const destY = target.getBoundingClientRect().top + scrollY;
    if (reducedMotion.matches) {
      scrollTo(0, destY);
      return;
    }
    const dist = Math.abs(scrollY - destY);
    const dur = Math.min(1.6, Math.max(0.55, dist / 2400));
    const state = { y: scrollY };
    scrollTween = gsap.to(state, {
      y: destY,
      duration: dur,
      ease: "power2.inOut",
      onUpdate: () => scrollTo(0, state.y),
      onComplete: () => { scrollTween = null; }
    });
  }

  function replayOpening() {
    if (menuDialog.open) menuDialog.close();
    stopScrollTween();
    scrollTo(0, 0);
    targetP = currentP = 0;
    openingActive = true;
    playIntro();
  }

  function skipIntroToSite() {
    endIntro();
    scrollToScene(1);
  }

  // Bind scene & skip & replay triggers
  skipBtn.addEventListener("click", skipIntroToSite);
  for (const btn of $$("[data-replay]")) {
    btn.addEventListener("click", replayOpening);
  }
  for (const el of $$("[data-go]")) {
    el.addEventListener("click", () => scrollToScene(parseFloat(el.dataset.go)));
  }

  // Opening timeline bound strictly to #journey's scroll height
  ScrollTrigger.create({
    trigger: "#journey",
    start: "top top",
    end: "bottom bottom",
    onUpdate: (self) => {
      targetP = self.progress;
      if (targetP > 0.002) {
        if (introTimeline) endIntro();
        closeDetail();
      }
      reducedSettled = false;
    }
  });

  // Pause opening WebGL rendering once user scrolls well into the main website
  const pauseObserver = new IntersectionObserver(
    (entries) => {
      openingActive = entries[0].isIntersecting;
      if (openingActive) reducedSettled = false;
    },
    { rootMargin: "200px 0px 200px 0px" }
  );
  pauseObserver.observe(journeyEl);

  for (const evt of ["wheel", "touchstart", "pointerdown"]) {
    addEventListener(evt, stopScrollTween, { passive: true });
  }

  addEventListener("keydown", (e) => {
    document.body.classList.remove("tracking");
    if (e.key === "Tab" && introTimeline) endIntro();
    if (["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "].includes(e.key)) {
      stopScrollTween();
    }
    if (e.key === "Escape") {
      stopScrollTween();
      if (activeSpot) closeDetail(true);
      else if (introTimeline) endIntro();
    }
  });

  // Compositor-only custom cursor (fixed 38px + scale())
  function updateCursorTransform() {
    cursorEl.style.transform = `translate(${cursorX}px, ${cursorY}px) translate(-50%, -50%) scale(${cursorScale})`;
  }

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" && !dragState) return;
    targetX = (e.clientX / width) * 2 - 1;
    targetY = (e.clientY / height) * 2 - 1;
    if (dragState) {
      targetDrag = dragState.origin + ((e.clientX - dragState.start) / width) * 4;
    }
    if (e.pointerType === "mouse") {
      document.body.classList.add("tracking");
      cursorX = e.clientX;
      cursorY = e.clientY;
      const isInteractive = !!e.target.closest("button, a, input[type='range'], [role='button']");
      if (dragState) {
        cursorEl.className = "drag";
        cursorScale = 0.42;
      } else if (isInteractive) {
        cursorEl.className = "link";
        cursorScale = 1.0;
      } else if (openingActive && currentP < 0.25 && nearCore > 0.24) {
        cursorEl.className = "explore";
        cursorScale = 0.88;
      } else {
        cursorEl.className = "";
        cursorScale = 0.63;
      }
      updateCursorTransform();
    }
  });

  visualEl.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || currentP > 0.25 || reducedMotion.matches) return;
    visualEl.setPointerCapture(e.pointerId);
    dragState = { start: e.clientX, origin: targetDrag };
  });
  visualEl.addEventListener("lostpointercapture", () => {
    dragState = null;
    cursorEl.className = "";
    cursorScale = 0.63;
    updateCursorTransform();
  });
  document.documentElement.addEventListener("pointerleave", () => {
    targetX = targetY = 0;
    document.body.classList.remove("tracking");
  });

  // WebGL setup with original fallback
  function activateFallback() {
    renderer = null;
    canvasEl.hidden = true;
    posterEl.hidden = false;
    screenEl.dataset.mode = "fallback";
    reducedSettled = false;
  }

  canvasEl.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    activateFallback();
  });

  async function initRenderer() {
    try {
      await posterEl.decode();
      renderer = createReactorRenderer(canvasEl, posterEl);
      if (!renderer) return activateFallback();
      screenEl.dataset.mode = "webgl";
      canvasEl.hidden = false;
      reducedSettled = false;
    } catch (err) {
      console.warn("AXIOM opening using fallback renderer:", err);
      activateFallback();
    }
  }
  initRenderer();
  canvasEl.addEventListener("webglcontextrestored", initRenderer);

  function updateStageUI(p) {
    const stageIdx = p < 0.235 ? 0 : p < 0.56 ? 1 : p < 0.85 ? 2 : 3;
    if (stageIdx !== lastStage) {
      lastStage = stageIdx;
      $("#progress span").textContent = "0" + (stageIdx + 1);
      $$("#progress i").forEach((bar, i) => {
        bar.style.background = i <= stageIdx ? "var(--ice)" : "";
      });
      $("#stage").textContent = ["", "Aperture opening", "In transit", "The other side"][stageIdx];
    }
    const chromeFade = 1 - smoothstep(0.825, 0.875, p);
    const progEl = $("#progress");
    const stageEl = $("#stage");
    if (progEl) progEl.style.opacity = chromeFade;
    if (stageEl) stageEl.style.opacity = chromeFade;
  }

  function updateArrivalPortal(p) {
    const t = smoothstep(0.78, 0.89, p);
    arrivalEl.style.visibility = t > 0 ? "visible" : "hidden";
    arrivalEl.inert = p < 0.85;
    if (!t) return;
    const radius = (Math.hypot(width, height) * 0.51 + width * 0.09) * t - width * 0.09;
    arrivalEl.style.setProperty("--portal", radius + "px");
    arrivalEl.style.setProperty("--exposure", Math.pow(1 - t, 1.7));
    const textEl = $(".arrivalText");
    if (textEl) {
      textEl.style.clipPath = `inset(-10% ${100 - smoothstep(0.82, 0.89, p) * 110}% -10% -10%)`;
      textEl.style.opacity = smoothstep(0.81, 0.86, p);
    }
    const rail = $(".arrival-bottom-rail");
    if (rail) rail.style.opacity = smoothstep(0.835, 0.895, p);
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - lastTime) * 0.001);
    lastTime = now;

    if (document.hidden || menuDialog.open || !openingActive) return;

    const rm = reducedMotion.matches;
    if (rm && reducedSettled) return;

    const damp = 1 - Math.exp(-dt * 5.5);
    pointerX = rm ? 0 : pointerX + (targetX - pointerX) * damp;
    pointerY = rm ? 0 : pointerY + (targetY - pointerY) * damp;
    dragVal = rm ? 0 : dragVal + (targetDrag - dragVal) * damp;
    currentP += (targetP - currentP) * (rm ? 1 : 1 - Math.exp(-dt * 17));
    if (Math.abs(currentP - targetP) < 2e-4) currentP = targetP;

    const p = currentP;
    if (!rm) clock += dt * introPower.power;
    const t = clock;

    const distToCore = Math.hypot((width * (targetX + 1)) / 2 - layout.x, (height * (targetY + 1)) / 2 - layout.y) / layout.size;
    nearCore = rm ? 0 : nearCore + (clamp(1.18 - 2.3 * distToCore) - nearCore) * damp;

    if (!rm && p < 0.18 && now - lastMeterUpdate > 180) {
      lastMeterUpdate = now;
      $(".meter b").textContent = (98.4 + 0.29 * Math.sin(t * 2.4) + nearCore * 0.75 + 0.1 * Math.sin(t * 5)).toFixed(1) + "%";
    }

    updateStageUI(p);
    updateArrivalPortal(p);

    const originFade = 1 - smoothstep(0.012, 0.174, p);
    if (originVisible !== originFade > 0) {
      originVisible = originFade > 0;
      originEl.inert = !originVisible;
      originEl.style.visibility = originVisible ? "visible" : "hidden";
    }
    if (originVisible) {
      originEl.style.opacity = originFade;
      const tg = $(".titleGroup");
      tg.style.transform = `translate3d(${-width * 0.073 * p * 6 + pointerX * 3}px, calc(-50% + ${pointerY * 2}px), 0)`;
      if (width / height <= 1.1) {
        tg.style.transform = `translate3d(${-width * 0.05 * p * 4 + pointerX * 2}px, ${pointerY * 1.5}px, 0)`;
      }
      tg.style.clipPath = `inset(-15% ${100 * (1 - originFade) - 10}% -15% -10%)`;
    }

    audio.update(t, p, nearCore);

    if (p > 0.99) {
      reducedSettled = rm;
      return;
    }

    if (renderer) {
      renderer({
        w: width,
        h: height,
        t,
        p,
        x: pointerX,
        y: pointerY,
        near: nearCore,
        drag: dragVal,
        scale: pixelScale,
        post: usePost,
        ...introPower
      });
      posterEl.hidden = true;
      frameMs = 0.94 * frameMs + 0.06 * dt * 1000;
      if (!rm && frameMs > 25 && now > 2150) usePost = false;
      const floorScale = Math.min(1, Math.sqrt(179e4 / (width * height)));
      if (!rm && now > 2400 && frameMs > 28 && pixelScale > floorScale) {
        pixelScale = Math.max(floorScale, pixelScale * 0.82);
        frameMs = 16;
      }
    } else {
      const s = 1 + Math.pow(p, 1.7) * 6 + introPower.pull * 0.08;
      posterEl.style.transform = `translate(${(width / 2 - layout.x) * smoothstep(0, 0.4, p) - pointerX * 6}px, ${(height / 2 - layout.y) * smoothstep(0, 0.4, p) - pointerY * 5}px) scale(${s})`;
      posterEl.style.filter = `brightness(${introPower.power + 0.1})`;
    }

    reducedSettled = rm && !!screenEl.dataset.mode;
  }

  updateLayout();
  document.fonts.ready.then(updateLayout);
  new ResizeObserver(updateLayout).observe(screenEl);
  reducedMotion.addEventListener("change", () => {
    endIntro();
    reducedSettled = false;
  });

  if (!hasPlayed() && !reducedMotion.matches && scrollY === 0) {
    playIntro();
  }

  // Expose unified bridge for site modules
  window.AXIOM = {
    audio,
    reducedMotion,
    scrollToScene,
    scrollToEl,
    replayOpening,
    skipIntro: skipIntroToSite,
    toggleAudio,
    siteHeader
  };

  requestAnimationFrame(tick);
})();
