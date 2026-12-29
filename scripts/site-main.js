/* AXIOM — Site Orchestration: Navigation, Manifesto, Research, Expedition, Architecture, Archive & Modals */
(() => {
  const C = window.AXIOM_CORE;
  const D = window.AXIOM_DATA;
  if (!C || !D) return;

  const { gsap, ScrollTrigger } = C;
  gsap.registerPlugin(ScrollTrigger);

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const header = $("#site-header");
  const indicator = $("#header-section-indicator");
  const menuDialog = $("#index");
  const projectModal = $("#project-modal");
  const articleModal = $("#article-modal");

  // =========================================================
  // 1. Adaptive Persistent Navigation & Section Tracking
  // =========================================================
  const sectionMeta = [
    { id: "sec-manifesto", label: "01 / MANIFESTO", theme: "obsidian", nav: "overview" },
    { id: "sec-technologies", label: "02 / TECHNOLOGIES", theme: "obsidian", nav: "technologies" },
    { id: "sec-reactor", label: "03 / REACTOR", theme: "veil", nav: "technologies" },
    { id: "sec-research", label: "04 / RESEARCH", theme: "obsidian", nav: "research" },
    { id: "sec-intelligence", label: "05 / INTELLIGENCE", theme: "veil", nav: "intelligence" },
    { id: "sec-expedition", label: "06 / EXPEDITION", theme: "obsidian", nav: "intelligence" },
    { id: "sec-architecture", label: "07 / ARCHITECTURE", theme: "obsidian", nav: "archive" },
    { id: "sec-archive", label: "08 / ARCHIVE", theme: "obsidian", nav: "archive" },
    { id: "sec-final", label: "09 / NEXT FRONTIER", theme: "veil", nav: null }
  ];

  const journeyEl = document.getElementById("journey");
  const navLinks = $$(".header-links a, .header-links button");
  const sectionNodes = sectionMeta
    .map((m) => ({ ...m, el: document.getElementById(m.id) }))
    .filter((m) => m.el);

  let spyRaf = 0;
  function updateActiveSection() {
    spyRaf = 0;
    const probe = scrollY + innerHeight * 0.36;
    const journeySpan = journeyEl ? Math.max(1, journeyEl.offsetHeight - innerHeight) : 1;
    const journeyP = journeyEl ? (scrollY - journeyEl.offsetTop) / journeySpan : 1;

    if (journeyP < 0.86) {
      header.dataset.theme = "opening";
      header.classList.remove("is-past-opening");
      if (indicator) indicator.textContent = "DIMENSION_001";
      navLinks.forEach((a) => a.classList.remove("is-active"));
      return;
    }

    let current = { label: "01 / ARRIVAL", theme: "obsidian", nav: "overview" };
    for (const item of sectionNodes) {
      const top = item.el.getBoundingClientRect().top + scrollY;
      if (top <= probe) current = item;
    }
    header.dataset.theme = current.theme;
    header.classList.add("is-past-opening");
    if (indicator) indicator.textContent = current.label;
    navLinks.forEach((a) => {
      a.classList.toggle("is-active", a.dataset.nav === current.nav);
    });
  }
  function scheduleSpy() {
    if (!spyRaf) spyRaf = requestAnimationFrame(updateActiveSection);
  }
  addEventListener("scroll", scheduleSpy, { passive: true });
  addEventListener("resize", scheduleSpy, { passive: true });
  ScrollTrigger.addEventListener("refresh", updateActiveSection);
  updateActiveSection();

  // Smooth anchor scrolling for all internal hash links/buttons
  for (const el of $$("[data-scroll-to]")) {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const target = el.dataset.scrollTo;
      if (menuDialog.open) menuDialog.close();
      window.AXIOM?.scrollToEl(target);
      window.AXIOM?.audio?.cue("click");
    });
  }

  // Menu dialog controls
  $("#menu")?.addEventListener("click", () => {
    menuDialog.showModal();
    window.AXIOM?.audio?.cue("open");
  });
  $("#close")?.addEventListener("click", () => menuDialog.close());
  menuDialog.addEventListener("close", () => window.AXIOM?.audio?.cue("close"));
  menuDialog.addEventListener("click", (e) => {
    if (e.target === menuDialog) menuDialog.close();
  });

  // Sound cues & subtle magnetic hover on primary CTAs
  for (const btn of $$("button, .header-links a")) {
    btn.addEventListener("pointerenter", () => window.AXIOM?.audio?.cue("hover"));
  }
  for (const btn of $$(".primary")) {
    btn.addEventListener("pointermove", (e) => {
      if (reducedMotion.matches || e.pointerType !== "mouse") return;
      const r = btn.getBoundingClientRect();
      btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.08}px, ${(e.clientY - r.top - r.height / 2) * 0.18}px)`;
    });
    btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
  }

  // =========================================================
  // 2. Arrival Hero is unified inside #journey > #arrival
  // =========================================================

  // =========================================================
  // 3. Section 02 — Manifesto Word-by-Word Scroll Reveal
  // =========================================================
  const mHeadline = $("#manifesto-headline");
  if (mHeadline) {
    const rawLines = mHeadline.innerHTML.split(/<br\s*\/?>/i);
    mHeadline.innerHTML = rawLines
      .map((line) => {
        const cleanWords = line.trim().split(/\s+/);
        return cleanWords
          .map((w) => {
            const accent = /LIMIT|INVITATION/i.test(w) ? " is-accent" : "";
            return `<span class="manifesto-word${accent}">${w}</span>`;
          })
          .join(" ");
      })
      .join("<br>");

    const words = $$(".manifesto-word");
    if (reducedMotion.matches) {
      words.forEach((w) => w.classList.add("is-lit"));
    } else {
      ScrollTrigger.create({
        trigger: "#sec-manifesto",
        start: "top 65%",
        end: "center 35%",
        scrub: true,
        onUpdate: (self) => {
          const litCount = Math.ceil(self.progress * (words.length + 1));
          words.forEach((w, idx) => w.classList.toggle("is-lit", idx < litCount));
        }
      });
    }
  }

  // =========================================================
  // 4. Section 05 — Active Research Clip Reveals & Project Dossier Modal
  // =========================================================
  if (!reducedMotion.matches) {
    $$(".project-media").forEach((media) => {
      gsap.from(media, {
        clipPath: "inset(8% 0% 8% 0%)",
        duration: 0.9,
        ease: "power3.out",
        scrollTrigger: {
          trigger: media,
          start: "top 82%",
          once: true
        }
      });
    });
  }

  let lastProjectTrigger = null;
  function openProject(id, triggerEl) {
    const p = D.projects[id];
    if (!p || !projectModal) return;
    lastProjectTrigger = triggerEl || document.activeElement;
    projectModal.querySelector("#pm-eyebrow").textContent = `${p.num} / ${p.category}`;
    projectModal.querySelector("#pm-title").textContent = p.title;
    projectModal.querySelector("#pm-summary").textContent = p.summary;
    projectModal.querySelector("#pm-status").textContent = p.status;
    const img = projectModal.querySelector("#pm-img");
    img.src = p.image;
    img.alt = p.imageAlt;
    projectModal.querySelector("#pm-thesis").textContent = p.thesis;
    projectModal.querySelector("#pm-approach").textContent = p.approach;
    projectModal.querySelector("#pm-outcome").textContent = p.outcome;
    projectModal.querySelector("#pm-params").innerHTML = p.params
      .map(([k, v]) => `<div class="tech-spec-item"><span>${k}</span><span>${v}</span></div>`)
      .join("");

    projectModal.showModal();
    projectModal.scrollTop = 0;
    window.AXIOM?.audio?.cue("open");
  }

  for (const btn of $$("[data-project]")) {
    btn.addEventListener("click", () => openProject(btn.dataset.project, btn));
  }
  projectModal?.querySelector("[data-modal-close]")?.addEventListener("click", () => projectModal.close());
  projectModal?.addEventListener("click", (e) => {
    if (e.target === projectModal) projectModal.close();
  });
  projectModal?.addEventListener("close", () => {
    window.AXIOM?.audio?.cue("close");
    lastProjectTrigger?.focus?.({ preventScroll: true });
  });

  // =========================================================
  // 5. Section 06 — System Intelligence Module Focus
  // =========================================================
  const intelMods = $$(".intel-module");
  intelMods.forEach((mod) => {
    mod.addEventListener("click", () => {
      intelMods.forEach((m) => m.classList.remove("is-focused"));
      mod.classList.add("is-focused");
      const out = $("#intel-active-readout");
      if (out) out.textContent = mod.dataset.moduleLabel || "Signal Analysis";
      window.AXIOM?.audio?.cue("hover");
    });
  });

  // =========================================================
  // 6. Section 07 — Expedition Horizontal Scroll (Desktop) + Vertical Fallback (Mobile/Reduced)
  // =========================================================
  const expTrack = $("#expedition-track");
  const expFill = $("#exp-rail-fill");
  const expBtns = $$(".exp-rail-btn");
  let expST = null;

  const mm = gsap.matchMedia();
  mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
    if (!expTrack) return;
    const phases = $$(".exp-phase");
    const getDist = () => expTrack.scrollWidth - innerWidth;

    const tween = gsap.to(expTrack, {
      x: () => -getDist(),
      ease: "none",
      scrollTrigger: {
        id: "expedition-hscroll",
        trigger: "#expedition-pin",
        pin: true,
        scrub: 0.7,
        start: "top top",
        end: () => "+=" + getDist(),
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (expFill) expFill.style.transform = `scaleX(${Math.max(0.18, self.progress)})`;
          const idx = Math.min(phases.length - 1, Math.round(self.progress * (phases.length - 1)));
          expBtns.forEach((b, i) => b.classList.toggle("is-active", i === idx));
        }
      }
    });
    expST = tween.scrollTrigger;
    return () => {
      expST = null;
    };
  });

  expBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      if (expST) {
        const y = expST.start + ((expST.end - expST.start) * idx) / 4;
        window.AXIOM?.scrollToEl({ getBoundingClientRect: () => ({ top: y - scrollY }) });
      } else {
        const target = $$(".exp-phase")[idx];
        target?.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth" });
      }
      window.AXIOM?.audio?.cue("click");
    });
  });

  // =========================================================
  // 7. Section 08 — Architecture Facility Switcher
  // =========================================================
  const archImgs = $$(".arch-featured img");
  const archTabs = $$(".arch-tab");
  const archTitle = $("#arch-caption-title");
  const archDesc = $("#arch-caption-desc");
  const archSpecs = $("#arch-caption-specs");

  function setFacility(index) {
    const f = D.facilities[index];
    if (!f) return;
    archImgs.forEach((img, i) => img.classList.toggle("is-active", i === index));
    archTabs.forEach((tab, i) => {
      tab.classList.toggle("is-active", i === index);
      tab.setAttribute("aria-selected", String(i === index));
    });
    if (archTitle) archTitle.textContent = f.name;
    if (archDesc) archDesc.textContent = f.description;
    if (archSpecs) archSpecs.textContent = f.specs;
  }

  archTabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => {
      setFacility(idx);
      window.AXIOM?.audio?.cue("click");
    });
  });

  // =========================================================
  // 8. Section 09 — Transmission Archive & Article Reader Modal
  // =========================================================
  let currentArticleIdx = 0;
  let lastArticleTrigger = null;

  function renderArticle(idx) {
    const art = D.articles[idx];
    if (!art || !articleModal) return;
    currentArticleIdx = idx;
    articleModal.querySelector("#am-issue").textContent = `${art.issue} · ${art.readTime}`;
    articleModal.querySelector("#am-title").textContent = art.title;
    articleModal.querySelector("#am-excerpt").textContent = art.excerpt;
    const img = articleModal.querySelector("#am-img");
    img.src = art.image;
    img.alt = art.imageAlt;
    articleModal.querySelector("#am-quote").textContent = art.pullQuote;
    articleModal.querySelector("#am-body").innerHTML = art.sections
      .map((s) => `<h3>${s.heading}</h3><p>${s.body}</p>`)
      .join("");
    const prevBtn = articleModal.querySelector("#am-prev");
    const nextBtn = articleModal.querySelector("#am-next");
    if (prevBtn) {
      const prevIdx = (idx - 1 + D.articles.length) % D.articles.length;
      prevBtn.textContent = `← ${D.articles[prevIdx].num} ${D.articles[prevIdx].title}`;
      prevBtn.onclick = () => { renderArticle(prevIdx); articleModal.scrollTop = 0; };
    }
    if (nextBtn) {
      const nextIdx = (idx + 1) % D.articles.length;
      nextBtn.textContent = `${D.articles[nextIdx].num} ${D.articles[nextIdx].title} →`;
      nextBtn.onclick = () => { renderArticle(nextIdx); articleModal.scrollTop = 0; };
    }
  }

  function openArticle(id, triggerEl) {
    const idx = D.articles.findIndex((a) => a.id === id);
    if (idx < 0) return;
    lastArticleTrigger = triggerEl || document.activeElement;
    renderArticle(idx);
    articleModal.showModal();
    articleModal.scrollTop = 0;
    window.AXIOM?.audio?.cue("open");
  }

  for (const btn of $$("[data-article]")) {
    btn.addEventListener("click", () => openArticle(btn.dataset.article, btn));
  }
  articleModal?.querySelector("[data-modal-close]")?.addEventListener("click", () => articleModal.close());
  articleModal?.addEventListener("click", (e) => {
    if (e.target === articleModal) articleModal.close();
  });
  articleModal?.addEventListener("close", () => {
    window.AXIOM?.audio?.cue("close");
    lastArticleTrigger?.focus?.({ preventScroll: true });
  });

  // Refresh ScrollTrigger once fonts and images finish layout
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  addEventListener("load", () => ScrollTrigger.refresh());
})();
