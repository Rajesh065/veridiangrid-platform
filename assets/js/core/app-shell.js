/* VeridianGrid OS — App Shell: Theme Manager, Responsive Navbar, Global Search & Utilities */
(function () {
  "use strict";

  const BASE = typeof window.VG_BASE === "string" ? window.VG_BASE : "";
  const STORAGE_KEY = "color-scheme";
  const UNIT_KEY = "vg-power-unit";
  const CADENCE_KEY = "vg-telemetry-cadence";

  function getMetaScheme() {
    return document.querySelector('meta[name="color-scheme"]');
  }

  function getSystemScheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function getStoredScheme() {
    try {
      const val = localStorage.getItem(STORAGE_KEY);
      return val === "light" || val === "dark" ? val : null;
    } catch (_) {
      return null;
    }
  }

  function applySchemeMeta(stored) {
    const meta = getMetaScheme();
    if (meta) {
      meta.content = stored || "light dark";
    }
    syncThemeControls();
  }

  function syncThemeControls() {
    const stored = getStoredScheme();
    const current = stored || "system";
    const resolved = stored || getSystemScheme();
    document.querySelectorAll('input[name="vg-theme-mode"]').forEach((radio) => {
      radio.checked = radio.value === current;
    });
    document.querySelectorAll("[data-system-scheme-label]").forEach((el) => {
      el.textContent = "System (Currently " + getSystemScheme() + ")";
    });
    document.querySelectorAll("[data-resolved-scheme]").forEach((el) => {
      el.textContent = resolved + (stored ? " (pinned)" : " (system)");
    });
  }

  function toggleHeaderTheme() {
    const stored = getStoredScheme();
    const system = getSystemScheme();
    const rendered = stored || system;
    const target = rendered === "dark" ? "light" : "dark";
    try {
      if (target === system) {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, target);
      }
    } catch (_) {
      /* ignore storage blocked */
    }
    applySchemeMeta(target === system ? null : target);
    showToast("Theme switched to " + target + (target === system ? " (system default)" : " (pinned)"));
  }

  function setExplicitThemeMode(mode) {
    try {
      if (mode === "light" || mode === "dark") {
        localStorage.setItem(STORAGE_KEY, mode);
        applySchemeMeta(mode);
      } else {
        localStorage.removeItem(STORAGE_KEY);
        applySchemeMeta(null);
      }
    } catch (_) {
      applySchemeMeta(mode === "light" || mode === "dark" ? mode : null);
    }
    showToast("Color scheme preference updated: " + mode);
  }

  function showToast(message) {
    let region = document.getElementById("vg-toast-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "vg-toast-region";
      region.className = "toast-region";
      region.setAttribute("role", "status");
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    const item = document.createElement("div");
    item.className = "toast-item";
    item.textContent = message;
    region.appendChild(item);
    window.setTimeout(() => {
      item.remove();
    }, 3200);
  }

  function copyText(text, label) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => showToast((label || "Text") + " copied to clipboard"),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast((label || "Text") + " copied to clipboard");
    } catch (_) {
      showToast("Copy unavailable in this browser context");
    }
    ta.remove();
  }

  function initTheme() {
    applySchemeMeta(getStoredScheme());
    document.querySelectorAll(".theme-toggle").forEach((btn) => {
      btn.addEventListener("click", toggleHeaderTheme);
    });
    document.querySelectorAll('input[name="vg-theme-mode"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        if (radio.checked) setExplicitThemeMode(radio.value);
      });
    });
    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY) {
        applySchemeMeta(getStoredScheme());
      }
    });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    if (media && typeof media.addEventListener === "function") {
      media.addEventListener("change", syncThemeControls);
    }
  }

  function initNavbar() {
    const header = document.querySelector(".site-header");
    const inner = document.querySelector(".header-inner");
    const menu = document.getElementById("site-menu");
    const menuBtn = document.querySelector(".menu-button");
    if (!header || !inner || !menu) return;

    const hasNativePopover = Object.hasOwn(HTMLElement.prototype, "popover");
    const supportsAnchorArea = typeof CSS !== "undefined" && CSS.supports && CSS.supports("position-area", "block-end");
    const dropdownItems = [...menu.querySelectorAll(".nav-dropdown")];
    let lastWidth = 0;

    function isPopoverOpen(el) {
      if (hasNativePopover && el.hasAttribute("popover")) {
        try {
          return el.matches(":popover-open");
        } catch (_) {
          return el.classList.contains("fallback-open");
        }
      }
      return el.classList.contains("fallback-open");
    }

    function openPopover(el, source) {
      if (hasNativePopover && el.hasAttribute("popover")) {
        try {
          if (typeof el.showPopover === "function") {
            el.showPopover(source ? { source } : undefined);
            return;
          }
        } catch (_) {
          /* fallback below */
        }
      }
      el.classList.add("fallback-open");
    }

    function hidePopover(el) {
      if (hasNativePopover && el.hasAttribute("popover")) {
        try {
          if (typeof el.hidePopover === "function") {
            el.hidePopover();
            return;
          }
        } catch (_) {
          /* fallback below */
        }
      }
      el.classList.remove("fallback-open");
    }

    if (!hasNativePopover && menuBtn) {
      menuBtn.addEventListener("click", () => {
        if (isPopoverOpen(menu)) hidePopover(menu);
        else openPopover(menu, menuBtn);
      });
    }

    dropdownItems.forEach((item) => {
      const trigger = item.querySelector(".dropdown-trigger");
      const submenu = item.querySelector(".dropdown-list");
      if (!trigger || !submenu) return;
      let hoverPreview = false;

      trigger.addEventListener("click", (event) => {
        const wide = header.classList.contains("is-wide");
        if (!wide) {
          event.preventDefault();
          const willOpen = submenu.hidden;
          submenu.hidden = !willOpen;
          trigger.setAttribute("aria-expanded", String(willOpen));
          return;
        }
        if (hoverPreview) {
          hoverPreview = false;
          event.preventDefault();
          return;
        }
        if (!hasNativePopover || !submenu.hasAttribute("popover")) {
          event.preventDefault();
          const open = isPopoverOpen(submenu);
          dropdownItems.forEach((other) => {
            const sub = other.querySelector(".dropdown-list");
            const trig = other.querySelector(".dropdown-trigger");
            if (sub && sub !== submenu) {
              hidePopover(sub);
              if (trig) trig.setAttribute("aria-expanded", "false");
            }
          });
          if (open) {
            hidePopover(submenu);
            trigger.setAttribute("aria-expanded", "false");
          } else {
            openPopover(submenu, trigger);
            positionSubmenuFallback(trigger, submenu);
            trigger.setAttribute("aria-expanded", "true");
          }
        }
      });

      submenu.addEventListener("toggle", (event) => {
        const isOpen = event.newState === "open";
        trigger.setAttribute("aria-expanded", String(isOpen));
        if (isOpen && !supportsAnchorArea) {
          positionSubmenuFallback(trigger, submenu);
        }
        if (!isOpen) hoverPreview = false;
      });

      item.addEventListener("pointerenter", (event) => {
        if (!header.classList.contains("is-wide")) return;
        if (!window.matchMedia("(hover: hover)").matches || event.pointerType === "touch") return;
        if (!isPopoverOpen(submenu)) {
          hoverPreview = true;
          openPopover(submenu, trigger);
          if (!supportsAnchorArea) positionSubmenuFallback(trigger, submenu);
          trigger.setAttribute("aria-expanded", "true");
        }
      });

      item.addEventListener("pointerleave", () => {
        if (!header.classList.contains("is-wide")) return;
        if (hoverPreview && isPopoverOpen(submenu)) {
          hoverPreview = false;
          hidePopover(submenu);
          trigger.setAttribute("aria-expanded", "false");
        }
      });

      item.addEventListener("focusout", (event) => {
        if (!header.classList.contains("is-wide")) return;
        if (event.relatedTarget && !item.contains(event.relatedTarget) && isPopoverOpen(submenu)) {
          hoverPreview = false;
          hidePopover(submenu);
          trigger.setAttribute("aria-expanded", "false");
        }
      });
    });

    function positionSubmenuFallback(trigger, submenu) {
      if (supportsAnchorArea) return;
      const tr = trigger.getBoundingClientRect();
      const sr = submenu.getBoundingClientRect();
      let top = tr.bottom + 6;
      if (top + sr.height > window.innerHeight - 8) {
        top = Math.max(8, tr.top - sr.height - 6);
      }
      const left = Math.max(8, Math.min(tr.left, window.innerWidth - sr.width - 8));
      submenu.style.top = top + "px";
      submenu.style.left = left + "px";
    }

    function updateNavLayout(forceMeasure) {
      const currentlyWide = header.classList.contains("is-wide");
      const currentWidth = header.clientWidth;
      if (!forceMeasure && !currentlyWide && currentWidth <= lastWidth) {
        return;
      }
      lastWidth = currentWidth;
      const menuWasOpen = !currentlyWide && isPopoverOpen(menu);

      header.classList.add("is-measuring");
      header.classList.add("is-wide");
      const wide = inner.scrollWidth <= inner.clientWidth;

      header.classList.toggle("is-wide", wide);
      if (wide) {
        menu.removeAttribute("popover");
        menu.classList.remove("fallback-open");
      } else {
        menu.setAttribute("popover", "auto");
        if (menuWasOpen) openPopover(menu, menuBtn);
      }

      dropdownItems.forEach((item) => {
        const trigger = item.querySelector(".dropdown-trigger");
        const submenu = item.querySelector(".dropdown-list");
        if (!trigger || !submenu) return;
        if (wide) {
          submenu.setAttribute("popover", "auto");
          submenu.hidden = false;
        } else {
          submenu.removeAttribute("popover");
          submenu.classList.remove("fallback-open");
          submenu.hidden = true;
        }
        trigger.setAttribute("aria-expanded", "false");
      });

      window.requestAnimationFrame(() => {
        header.classList.remove("is-measuring");
      });
    }

    updateNavLayout(true);
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => updateNavLayout(false));
      ro.observe(header);
      ro.observe(menu);
    } else {
      window.addEventListener("resize", () => updateNavLayout(false));
    }
  }

  function initGlobalSearch() {
    const dialog = document.getElementById("vg-search-dialog");
    if (!dialog) return;

    const input = dialog.querySelector("#vg-search-input");
    const list = dialog.querySelector("#vg-search-results");
    const countEl = dialog.querySelector("#vg-search-count");
    const pills = [...dialog.querySelectorAll("[data-search-cat]")];
    let activeCat = "all";

    function renderResults() {
      const items = Array.isArray(window.VG_SEARCH_INDEX) ? window.VG_SEARCH_INDEX : [];
      const q = (input ? input.value : "").trim().toLowerCase();
      const filtered = items.filter((entry) => {
        const catMatch = activeCat === "all" || entry.cat === activeCat;
        if (!catMatch) return false;
        if (!q) return true;
        return (
          entry.title.toLowerCase().includes(q) ||
          entry.cat.toLowerCase().includes(q) ||
          (entry.tags && entry.tags.toLowerCase().includes(q))
        );
      });

      const shown = filtered.slice(0, 40);
      if (countEl) {
        countEl.textContent = filtered.length + " matching routes (showing " + shown.length + ")";
      }
      if (!list) return;
      list.innerHTML = "";
      if (shown.length === 0) {
        const li = document.createElement("li");
        li.textContent = "No matching pages or modules found. Try 'microgrid', 'ML-KEM', 'BESS', or 'NPU'.";
        list.appendChild(li);
        return;
      }
      for (const item of shown) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = BASE + item.url;
        const left = document.createElement("span");
        left.textContent = item.title;
        const badge = document.createElement("span");
        badge.className = "badge badge-info";
        badge.textContent = item.cat;
        a.appendChild(left);
        a.appendChild(badge);
        li.appendChild(a);
        list.appendChild(li);
      }
    }

    pills.forEach((pill) => {
      pill.addEventListener("click", () => {
        activeCat = pill.getAttribute("data-search-cat") || "all";
        pills.forEach((p) => p.setAttribute("aria-pressed", String(p === pill)));
        renderResults();
      });
    });

    if (input) {
      input.addEventListener("input", renderResults);
    }

    document.querySelectorAll("[data-open-search]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!dialog.open) {
          dialog.showModal();
        }
        renderResults();
        if (input) input.focus();
      });
    });

    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!dialog.open) dialog.showModal();
        renderResults();
        if (input) input.focus();
      }
    });

    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
    });

    renderResults();
  }

  function initPreferencesAndActions() {
    document.querySelectorAll("[data-copy-target]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-copy-target");
        const target = id ? document.getElementById(id) : null;
        if (target) copyText(target.textContent || "", btn.getAttribute("data-copy-label") || "Snippet");
      });
    });

    document.querySelectorAll("[data-copy-text]").forEach((btn) => {
      btn.addEventListener("click", () => {
        copyText(btn.getAttribute("data-copy-text") || "", btn.getAttribute("data-copy-label") || "Value");
      });
    });

    const unitSelect = document.getElementById("pref-power-unit");
    const cadenceSelect = document.getElementById("pref-telemetry-cadence");
    const resetBtn = document.getElementById("pref-reset-storage");

    try {
      if (unitSelect) {
        const savedUnit = localStorage.getItem(UNIT_KEY);
        if (savedUnit) unitSelect.value = savedUnit;
        unitSelect.addEventListener("change", () => {
          localStorage.setItem(UNIT_KEY, unitSelect.value);
          showToast("Power display unit saved: " + unitSelect.value);
        });
      }
      if (cadenceSelect) {
        const savedCad = localStorage.getItem(CADENCE_KEY);
        if (savedCad) cadenceSelect.value = savedCad;
        cadenceSelect.addEventListener("change", () => {
          localStorage.setItem(CADENCE_KEY, cadenceSelect.value);
          showToast("Telemetry cadence saved: " + cadenceSelect.value);
        });
      }
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          localStorage.clear();
          applySchemeMeta(null);
          showToast("All saved local preferences and checklists cleared.");
        });
      }
    } catch (_) {
      /* ignore */
    }
  }

  window.VGApp = {
    showToast,
    copyText,
    setExplicitThemeMode,
    getStoredScheme,
    getSystemScheme
  };

  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initNavbar();
    initGlobalSearch();
    initPreferencesAndActions();
  });
})();
