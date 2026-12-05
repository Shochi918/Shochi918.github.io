/**
 * Shochi Akter — Research Portfolio Interactions
 * Handles theme persistence, mobile navigation, research category filtering,
 * BibTeX citation toggling, clipboard copy actions, and active section highlighting.
 */

(function () {
  "use strict";

  const liveStatus = document.getElementById("live-status");

  function announce(message) {
    if (!liveStatus) return;
    liveStatus.textContent = "";
    window.setTimeout(() => {
      liveStatus.textContent = message;
    }, 30);
  }

  /* --------------------------------------------------------------------------
     Theme Toggle (persisted in localStorage, respects OS preference)
     -------------------------------------------------------------------------- */
  const themeToggle = document.getElementById("theme-toggle");
  const root = document.documentElement;

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (themeToggle) {
      const isDark = theme === "dark";
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.setAttribute(
        "aria-label",
        isDark ? "Switch to light mode" : "Switch to dark mode"
      );
    }
  }

  const savedTheme = (() => {
    try {
      return localStorage.getItem("portfolio-theme");
    } catch {
      return null;
    }
  })();

  const prefersDark =
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  applyTheme(savedTheme || (prefersDark ? "dark" : "light"));

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem("portfolio-theme", next);
      } catch {
        // Ignore storage errors in restricted environments
      }
      announce(`Switched to ${next} mode`);
    });
  }

  /* --------------------------------------------------------------------------
     Mobile Navigation Menu
     -------------------------------------------------------------------------- */
  const menuToggle = document.getElementById("menu-toggle");
  const siteNav = document.getElementById("site-nav");

  function closeMenu() {
    if (!siteNav || !menuToggle) return;
    siteNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  }

  if (menuToggle && siteNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = siteNav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });

    document.addEventListener("click", (event) => {
      if (!siteNav.classList.contains("is-open")) return;
      if (!siteNav.contains(event.target) && !menuToggle.contains(event.target)) {
        closeMenu();
      }
    });
  }

  /* --------------------------------------------------------------------------
     Smooth Momentum Scrolling (Mouse Wheel + Anchor Links)
     -------------------------------------------------------------------------- */
  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let smoothCurrentY = window.scrollY;
  let smoothTargetY = window.scrollY;
  let smoothRaf = 0;
  let smoothLastTime = 0;
  const smoothEnabled = !prefersReducedMotion;

  if (smoothEnabled) {
    // Let our rAF loop drive scrolling without fighting CSS scroll-behavior
    root.style.scrollBehavior = "auto";
  }

  function clampScroll(y) {
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    return Math.min(maxScroll, Math.max(0, y));
  }

  function stepSmoothScroll(now) {
    const dt = smoothLastTime ? Math.min(0.05, (now - smoothLastTime) / 1000) : 0.016;
    smoothLastTime = now;

    // Frame-rate-independent exponential smoothing (feels identical at 60Hz–144Hz)
    const ease = 1 - Math.exp(-dt * 9.5);
    smoothCurrentY += (smoothTargetY - smoothCurrentY) * ease;

    if (Math.abs(smoothTargetY - smoothCurrentY) < 0.5) {
      smoothCurrentY = smoothTargetY;
      window.scrollTo(0, smoothCurrentY);
      smoothRaf = 0;
      smoothLastTime = 0;
      return;
    }

    window.scrollTo(0, smoothCurrentY);
    smoothRaf = window.requestAnimationFrame(stepSmoothScroll);
  }

  function smoothScrollTo(y) {
    const clamped = clampScroll(y);
    if (!smoothEnabled) {
      window.scrollTo({
        top: clamped,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
      return;
    }
    if (!smoothRaf) {
      smoothCurrentY = window.scrollY;
    }
    smoothTargetY = clamped;
    if (!smoothRaf) {
      smoothLastTime = 0;
      smoothRaf = window.requestAnimationFrame(stepSmoothScroll);
    }
  }

  if (smoothEnabled) {
    window.addEventListener(
      "wheel",
      (event) => {
        if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

        // Normalize deltaMode (pixels vs lines vs pages)
        let delta = event.deltaY;
        if (event.deltaMode === 1) delta *= 32;
        else if (event.deltaMode === 2) delta *= window.innerHeight * 0.85;

        event.preventDefault();
        if (!smoothRaf) {
          smoothCurrentY = window.scrollY;
          smoothTargetY = window.scrollY;
        }
        smoothTargetY = clampScroll(smoothTargetY + delta);
        if (!smoothRaf) {
          smoothLastTime = 0;
          smoothRaf = window.requestAnimationFrame(stepSmoothScroll);
        }
      },
      { passive: false }
    );

    // Cancel momentum if user grabs scrollbar or uses keyboard navigation
    window.addEventListener(
      "keydown",
      (event) => {
        const navKeys = [
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          " ",
        ];
        if (navKeys.includes(event.key) && smoothRaf) {
          window.cancelAnimationFrame(smoothRaf);
          smoothRaf = 0;
          smoothLastTime = 0;
        }
      },
      { passive: true }
    );
  }

  // Unified smooth scrolling for #top and in-page section links
  const headerOffset = 80;
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href || href === "#") return;
      if (href === "#top") {
        event.preventDefault();
        smoothScrollTo(0);
        if (window.location.hash) {
          history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
          );
        }
        return;
      }
      const target = document.querySelector(href);
      if (!target) return;
      event.preventDefault();
      const top =
        target.getBoundingClientRect().top + window.scrollY - headerOffset;
      smoothScrollTo(top);
      history.replaceState(null, "", href);
    });
  });

  /* --------------------------------------------------------------------------
     Research Category Filter
     -------------------------------------------------------------------------- */
  const filterButtons = document.querySelectorAll(".filter-btn");
  const researchCards = document.querySelectorAll("#research-list .research-card");
  const emptyState = document.getElementById("research-empty");

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const category = btn.dataset.filter;

      filterButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });

      let visibleCount = 0;
      researchCards.forEach((card) => {
        const match = category === "all" || card.dataset.category === category;
        card.hidden = !match;
        if (match) {
          card.classList.add("is-visible");
          if (!prefersReducedMotion) {
            card.classList.remove("is-filtering");
            void card.offsetWidth;
            card.classList.add("is-filtering");
          }
          visibleCount += 1;
        }
      });

      if (emptyState) {
        emptyState.hidden = visibleCount > 0;
      }

      announce(`Showing ${visibleCount} research ${visibleCount === 1 ? "item" : "items"}`);
    });
  });

  /* --------------------------------------------------------------------------
     BibTeX Toggle & Clipboard Copy
     -------------------------------------------------------------------------- */
  async function copyText(text, triggerButton, copiedLabel) {
    const original = triggerButton.textContent;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "absolute";
        helper.style.left = "-9999px";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
      }
      triggerButton.textContent = copiedLabel;
      announce(copiedLabel);
      window.setTimeout(() => {
        triggerButton.textContent = original;
      }, 1800);
    } catch {
      announce("Copy failed. Please copy manually.");
    }
  }

  document.querySelectorAll("[data-toggle-bibtex]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-bibtex");
      const box = targetId ? document.getElementById(targetId) : null;
      if (!box) return;
      const willShow = box.hidden;
      box.hidden = !willShow;
      btn.setAttribute("aria-expanded", String(willShow));
    });
  });

  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-copy-target");
      const el = targetId ? document.getElementById(targetId) : null;
      if (!el) return;
      copyText(el.textContent.trim(), btn, "Citation copied");
    });
  });

  const copyEmailBtn = document.getElementById("copy-email-btn");
  const emailEl = document.getElementById("email-address");
  if (copyEmailBtn && emailEl) {
    copyEmailBtn.addEventListener("click", () => {
      copyText(emailEl.textContent.trim(), copyEmailBtn, "Copied");
    });
  }

  /* --------------------------------------------------------------------------
     Active Section Highlight & Reading Progress (Single rAF Scroll Handler)
     -------------------------------------------------------------------------- */
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute("href");
      return id && id.startsWith("#") ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  function setActiveLink(activeId) {
    navLinks.forEach((link) => {
      link.classList.toggle("is-active", link.getAttribute("href") === activeId);
    });
  }

  if ("IntersectionObserver" in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          setActiveLink(`#${entry.target.id}`);
        });
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  /* --------------------------------------------------------------------------
     Scroll-Triggered Section Reveals (Progressive Enhancement)
     -------------------------------------------------------------------------- */
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const revealGroups = [
      "#research .research-card",
      "#experience .timeline-item",
      "#education .edu-card",
      "#projects .project-card",
      "#skills .skills-table",
      "#contact .contact-card",
    ];

    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -16px 0px", threshold: 0.01 }
    );

    revealGroups.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el, index) => {
        el.classList.add("js-reveal");
        el.style.transitionDelay = `${Math.min(index, 3) * 55}ms`;
        revealObserver.observe(el);
      });
    });
  }

  /* --------------------------------------------------------------------------
     Reading Progress Hairline + Scroll Edge Checks (Cached Layout Height)
     -------------------------------------------------------------------------- */
  const siteHeader = document.querySelector(".site-header");
  let progressBar = null;
  if (siteHeader) {
    progressBar = document.createElement("div");
    progressBar.className = "scroll-progress";
    progressBar.setAttribute("aria-hidden", "true");
    siteHeader.appendChild(progressBar);
  }

  let cachedScrollable = 0;
  function measureScrollable() {
    cachedScrollable = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
  }

  let rafId = 0;
  function onScrollFrame() {
    rafId = 0;
    const y = window.scrollY;
    if (progressBar) {
      const ratio =
        cachedScrollable > 0 ? Math.min(1, Math.max(0, y / cachedScrollable)) : 0;
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (sections.length > 0) {
      if (cachedScrollable > 0 && y >= cachedScrollable - 24) {
        setActiveLink(`#${sections[sections.length - 1].id}`);
      } else if (y < 120) {
        setActiveLink("");
      }
    }
  }

  measureScrollable();
  onScrollFrame();

  window.addEventListener(
    "scroll",
    () => {
      if (!rafId) rafId = window.requestAnimationFrame(onScrollFrame);
    },
    { passive: true }
  );

  window.addEventListener(
    "resize",
    () => {
      measureScrollable();
      onScrollFrame();
    },
    { passive: true }
  );

  if ("ResizeObserver" in window) {
    const bodyResizeObserver = new ResizeObserver(() => {
      measureScrollable();
      onScrollFrame();
    });
    bodyResizeObserver.observe(document.body);
  }

  /* --------------------------------------------------------------------------
     Footer Year
     -------------------------------------------------------------------------- */
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
})();
