/* VeridianGrid OS — UI Primitives: Dialogs, Tabs, Sortable/Filterable Tables, Checklists */
(function () {
  "use strict";

  function initDialogs() {
    const hasCommandFor = "commandForElement" in HTMLButtonElement.prototype;
    const hasClosedBy = "closedBy" in HTMLDialogElement.prototype;

    if (!hasCommandFor) {
      document.addEventListener("click", (event) => {
        const btn = event.target.closest("button[commandfor]");
        if (!btn) return;
        const cmd = btn.getAttribute("command");
        const targetId = btn.getAttribute("commandfor");
        const target = targetId ? document.getElementById(targetId) : null;
        if (!target) return;

        if (cmd === "show-modal" && typeof target.showModal === "function") {
          if (!target.open) target.showModal();
        } else if (cmd === "close" && typeof target.close === "function") {
          target.close(btn.value || "");
        } else if (cmd === "request-close" && typeof target.requestClose === "function") {
          target.requestClose(btn.value || "");
        } else if (cmd && cmd.startsWith("--")) {
          const ev = new Event("command", { bubbles: false, cancelable: true });
          ev.command = cmd;
          ev.source = btn;
          target.dispatchEvent(ev);
        }
      });
    }

    document.querySelectorAll("dialog").forEach((dialog) => {
      dialog.addEventListener("close", () => {
        dialog.returnValue = "";
      });

      if (!hasClosedBy && dialog.getAttribute("closedby") === "any") {
        let pressedOutside = false;
        const outside = (e) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dialog.addEventListener("pointerdown", (e) => {
          pressedOutside = outside(e);
        });
        dialog.addEventListener("pointerup", (e) => {
          if (pressedOutside && outside(e) && dialog.open) {
            dialog.close();
          }
        });
      }
    });

    // Dynamic inspection modal wiring
    const detailDialog = document.getElementById("vg-detail-dialog");
    if (detailDialog) {
      const titleEl = detailDialog.querySelector("#vg-detail-title");
      const metaEl = detailDialog.querySelector("#vg-detail-meta");
      const bodyEl = detailDialog.querySelector("#vg-detail-body");
      document.addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-inspect-title]");
        if (!trigger) return;
        if (titleEl) titleEl.textContent = trigger.getAttribute("data-inspect-title") || "Telemetry Inspector";
        if (metaEl) metaEl.textContent = trigger.getAttribute("data-inspect-meta") || "";
        if (bodyEl) bodyEl.textContent = trigger.getAttribute("data-inspect-body") || "";
        if (!detailDialog.open) detailDialog.showModal();
      });
    }
  }

  function initTabs() {
    document.querySelectorAll(".vg-tabs").forEach((container) => {
      const tablist = container.querySelector('[role="tablist"], [focusgroup*="tablist"]');
      if (!tablist) return;
      const tabs = [...tablist.querySelectorAll("button")];
      const panels = [...container.querySelectorAll('[role="tabpanel"]')];
      if (!tabs.length || !panels.length) return;

      function selectTab(selectedTab, shouldFocus) {
        tabs.forEach((tab, idx) => {
          const isSelected = tab === selectedTab;
          tab.setAttribute("aria-selected", String(isSelected));
          tab.toggleAttribute("focusgroupstart", isSelected);
          tab.tabIndex = isSelected ? 0 : -1;
          const panel = panels[idx];
          if (panel) {
            if (isSelected) {
              panel.removeAttribute("hidden");
              panel.tabIndex = 0;
            } else {
              panel.setAttribute("hidden", "until-found");
              panel.removeAttribute("tabindex");
            }
          }
        });
        try {
          selectedTab.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
        } catch (_) {
          selectedTab.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        if (shouldFocus) selectedTab.focus();
      }

      tabs.forEach((tab, idx) => {
        tab.addEventListener("click", () => selectTab(tab, false));
        tab.addEventListener("keydown", (event) => {
          let nextIdx = -1;
          if (event.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
          else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
          else if (event.key === "Home") nextIdx = 0;
          else if (event.key === "End") nextIdx = tabs.length - 1;
          if (nextIdx >= 0) {
            event.preventDefault();
            selectTab(tabs[nextIdx], true);
          }
        });
      });

      panels.forEach((panel, idx) => {
        panel.addEventListener("beforematch", () => {
          if (tabs[idx]) selectTab(tabs[idx], false);
        });
      });

      const initiallySelected = tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0];
      selectTab(initiallySelected, false);
    });
  }

  function initTables() {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

    document.querySelectorAll("table.data-table").forEach((table) => {
      const tbody = table.tBodies[0];
      if (!tbody || !table.tHead || !table.tHead.rows[0]) return;
      const statusEl = table.closest(".card, section, main")?.querySelector('[data-table-status]') || null;

      function sortBy(button) {
        const th = button.closest("th");
        if (!th) return;
        const direction = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
        for (const cell of table.tHead.rows[0].cells) {
          cell.removeAttribute("aria-sort");
        }
        th.setAttribute("aria-sort", direction);

        const colIdx = th.cellIndex;
        const colType = th.dataset.type || "text";
        const factor = direction === "ascending" ? 1 : -1;
        const rows = [...tbody.rows];
        const keyed = rows.map((row) => {
          const cell = row.cells[colIdx];
          const raw = cell ? (cell.dataset.value ?? cell.textContent.trim()) : "";
          return { row, raw, num: Number(raw) };
        });

        keyed.sort((a, b) => {
          if (colType === "number" && !Number.isNaN(a.num) && !Number.isNaN(b.num)) {
            return factor * (a.num - b.num);
          }
          return factor * collator.compare(a.raw, b.raw);
        });

        const applyOrder = () => {
          for (const item of keyed) {
            if (typeof tbody.moveBefore === "function") {
              tbody.moveBefore(item.row, null);
            } else {
              tbody.appendChild(item.row);
            }
          }
        };

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!reducedMotion && keyed.length <= 120 && typeof table.startViewTransition === "function") {
          try {
            table.startViewTransition(applyOrder);
          } catch (_) {
            applyOrder();
          }
        } else {
          applyOrder();
        }

        if (statusEl) {
          statusEl.textContent = "Sorted by " + button.textContent.trim() + ", " + direction + ", " + keyed.length + " rows";
        }
      }

      table.addEventListener("command", (event) => {
        if (event.command === "--sort" && event.source) {
          sortBy(event.source);
        }
      });
    });

    // Live table filtering + CSV export
    document.querySelectorAll("[data-table-filter]").forEach((input) => {
      const targetId = input.getAttribute("data-table-filter");
      const table = targetId ? document.getElementById(targetId) : null;
      if (!table || !table.tBodies[0]) return;
      input.addEventListener("input", () => {
        const q = input.value.trim().toLowerCase();
        let visible = 0;
        for (const row of table.tBodies[0].rows) {
          const matches = !q || row.textContent.toLowerCase().includes(q);
          row.hidden = !matches;
          if (matches) visible++;
        }
        const status = table.closest(".card, section, main")?.querySelector("[data-table-status]");
        if (status) status.textContent = visible + " rows shown";
      });
    });

    document.querySelectorAll("[data-export-csv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-export-csv");
        const table = targetId ? document.getElementById(targetId) : null;
        if (!table) return;
        const lines = [];
        for (const row of table.querySelectorAll("tr")) {
          if (row.hidden) continue;
          const cells = [...row.cells].map((c) => '"' + c.textContent.trim().replace(/"/g, '""') + '"');
          lines.push(cells.join(","));
        }
        const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = (targetId || "veridiangrid-export") + ".csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        if (window.VGApp) window.VGApp.showToast("Exported " + lines.length + " rows to CSV");
      });
    });
  }

  function initChecklistsAndFilters() {
    document.querySelectorAll("[data-checklist-id]").forEach((list) => {
      const key = "vg-checklist-" + list.getAttribute("data-checklist-id");
      const checkboxes = [...list.querySelectorAll('input[type="checkbox"]')];
      const counter = document.querySelector('[data-checklist-progress="' + list.getAttribute("data-checklist-id") + '"]');

      function updateCounter() {
        const done = checkboxes.filter((c) => c.checked).length;
        if (counter) {
          counter.textContent = done + " / " + checkboxes.length + " steps verified";
        }
      }

      try {
        const saved = JSON.parse(localStorage.getItem(key) || "[]");
        checkboxes.forEach((cb, idx) => {
          if (typeof saved[idx] === "boolean") cb.checked = saved[idx];
        });
      } catch (_) {
        /* ignore */
      }
      updateCounter();

      checkboxes.forEach((cb) => {
        cb.addEventListener("change", () => {
          try {
            localStorage.setItem(key, JSON.stringify(checkboxes.map((c) => c.checked)));
          } catch (_) {
            /* ignore */
          }
          updateCounter();
        });
      });

      const resetBtn = document.querySelector('[data-checklist-reset="' + list.getAttribute("data-checklist-id") + '"]');
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          checkboxes.forEach((cb) => (cb.checked = false));
          try {
            localStorage.removeItem(key);
          } catch (_) {
            /* ignore */
          }
          updateCounter();
          if (window.VGApp) window.VGApp.showToast("Checklist reset");
        });
      }
    });

    // Category filter pills for card grids
    document.querySelectorAll("[data-card-filter-group]").forEach((group) => {
      const targetId = group.getAttribute("data-card-filter-group");
      const container = targetId ? document.getElementById(targetId) : null;
      if (!container) return;
      const buttons = [...group.querySelectorAll("button[data-filter-value]")];
      const cards = [...container.querySelectorAll("[data-category]")];
      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = btn.getAttribute("data-filter-value") || "all";
          buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
          cards.forEach((card) => {
            card.hidden = !(val === "all" || card.getAttribute("data-category") === val);
          });
        });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initDialogs();
    initTabs();
    initTables();
    initChecklistsAndFilters();
  });
})();
