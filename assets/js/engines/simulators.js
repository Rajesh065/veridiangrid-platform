/* VeridianGrid OS — Real-World Domain Simulation Engines & SVG Visualization */
(function () {
  "use strict";

  function renderSparklineSVG(container, points, colorVar, label) {
    if (!container || !points || !points.length) return;
    const w = 640;
    const h = 190;
    const padX = 36;
    const padY = 22;
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = max - min || 1;
    const stepX = (w - padX * 2) / Math.max(1, points.length - 1);

    const coords = points.map((v, i) => {
      const x = +(padX + i * stepX).toFixed(1);
      const y = +(h - padY - ((v - min) / span) * (h - padY * 2)).toFixed(1);
      return { x, y, v };
    });

    const linePath = coords.map((c, i) => (i === 0 ? "M" : "L") + c.x + " " + c.y).join(" ");
    const areaPath =
      linePath +
      " L" +
      coords[coords.length - 1].x +
      " " +
      (h - padY) +
      " L" +
      coords[0].x +
      " " +
      (h - padY) +
      " Z";

    const stroke = colorVar || "var(--vg-brand)";
    container.innerHTML =
      '<svg class="chart-svg" viewBox="0 0 ' +
      w +
      " " +
      h +
      '" role="img" aria-label="' +
      (label || "Telemetry chart") +
      '">' +
      '<line x1="' +
      padX +
      '" y1="' +
      (h - padY) +
      '" x2="' +
      (w - padX) +
      '" y2="' +
      (h - padY) +
      '" stroke="var(--vg-border-strong)" stroke-width="1"/>' +
      '<line x1="' +
      padX +
      '" y1="' +
      padY +
      '" x2="' +
      padX +
      '" y2="' +
      (h - padY) +
      '" stroke="var(--vg-border-strong)" stroke-width="1"/>' +
      '<path d="' +
      areaPath +
      '" fill="' +
      stroke +
      '" fill-opacity="0.14"/>' +
      '<path d="' +
      linePath +
      '" fill="none" stroke="' +
      stroke +
      '" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>' +
      coords
        .map(
          (c, i) =>
            '<circle cx="' +
            c.x +
            '" cy="' +
            c.y +
            '" r="3.4" fill="' +
            stroke +
            '"><title>T+' +
            i +
            ": " +
            c.v +
            "</title></circle>"
        )
        .join("") +
      '<text x="' +
      padX +
      '" y="' +
      (padY - 6) +
      '" fill="var(--vg-text-muted)" font-size="11">Max: ' +
      max.toFixed(1) +
      "</text>" +
      '<text x="' +
      (w - padX - 80) +
      '" y="' +
      (padY - 6) +
      '" fill="var(--vg-text-muted)" font-size="11">Min: ' +
      min.toFixed(1) +
      "</text>" +
      "</svg>";
  }

  // 1. Microgrid Dispatch & Frequency Droop Simulator
  function initMicrogridSimulator() {
    const root = document.getElementById("sim-microgrid");
    if (!root) return;

    const solarEl = root.querySelector("#sim-solar-mw");
    const windEl = root.querySelector("#sim-wind-mw");
    const loadEl = root.querySelector("#sim-load-mw");
    const bessEl = root.querySelector("#sim-bess-soc");
    const islandBtn = root.querySelector("#sim-toggle-island");
    const stressBtn = root.querySelector("#sim-stress-step");
    const resetBtn = root.querySelector("#sim-reset-grid");

    const freqOut = root.querySelector("#out-grid-freq");
    const netOut = root.querySelector("#out-net-balance");
    const carbonOut = root.querySelector("#out-carbon-intensity");
    const modeOut = root.querySelector("#out-grid-mode");
    const chartBox = root.querySelector("#sim-grid-chart");

    let islanded = false;
    let stressOffset = 0;

    function compute() {
      const solar = Number(solarEl?.value || 42);
      const wind = Number(windEl?.value || 31);
      const load = Number(loadEl?.value || 68) + stressOffset;
      const soc = Number(bessEl?.value || 74);

      const gen = solar + wind;
      const net = gen - load;
      const bessAssist = net < 0 && soc > 12 ? Math.min(Math.abs(net), 25) : 0;
      const residual = net + bessAssist;
      const droopHz = 50.0 + Math.max(-0.45, Math.min(0.45, residual * 0.0085));
      const fossilFallback = Math.max(0, -residual);
      const gCO2 = Math.round((fossilFallback * 410 + gen * 14) / Math.max(1, load));

      if (freqOut) freqOut.textContent = droopHz.toFixed(3) + " Hz";
      if (netOut) netOut.textContent = (net >= 0 ? "+" : "") + net.toFixed(1) + " MW";
      if (carbonOut) carbonOut.textContent = gCO2 + " gCO2/kWh";
      if (modeOut) {
        modeOut.textContent = islanded ? "ISLANDED (Grid-Forming)" : "GRID-TIED (Synchronized)";
      }

      if (root.querySelector("#val-solar-mw")) root.querySelector("#val-solar-mw").textContent = solar + " MW";
      if (root.querySelector("#val-wind-mw")) root.querySelector("#val-wind-mw").textContent = wind + " MW";
      if (root.querySelector("#val-load-mw")) root.querySelector("#val-load-mw").textContent = load.toFixed(0) + " MW";
      if (root.querySelector("#val-bess-soc")) root.querySelector("#val-bess-soc").textContent = soc + "%";

      const curve = [];
      for (let h = 0; h < 24; h++) {
        const diurnal = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI)) * solar;
        const breeze = wind * (0.78 + 0.25 * Math.cos(h * 0.45));
        const demand = load * (0.82 + 0.22 * Math.sin((h - 8) * 0.35));
        curve.push(+(diurnal + breeze - demand + bessAssist * 0.5).toFixed(1));
      }
      renderSparklineSVG(chartBox, curve, residual >= 0 ? "var(--vg-brand)" : "var(--vg-warn)", "24-hour Net Microgrid Power Balance (MW)");
    }

    [solarEl, windEl, loadEl, bessEl].forEach((el) => {
      if (el) el.addEventListener("input", compute);
    });

    if (islandBtn) {
      islandBtn.addEventListener("click", () => {
        islanded = !islanded;
        islandBtn.setAttribute("aria-pressed", String(islanded));
        islandBtn.textContent = islanded ? "Re-Synchronize to Utility Bus" : "Trigger Autonomous Islanding";
        compute();
        if (window.VGApp) window.VGApp.showToast(islanded ? "Microgrid islanded via grid-forming inverter droop" : "Synchronized with utility bus");
      });
    }

    if (stressBtn) {
      stressBtn.addEventListener("click", () => {
        stressOffset = stressOffset === 0 ? 18 : 0;
        stressBtn.textContent = stressOffset ? "Clear +18 MW Step Load" : "Inject +18 MW Peak Step Load";
        compute();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (solarEl) solarEl.value = "42";
        if (windEl) windEl.value = "31";
        if (loadEl) loadEl.value = "68";
        if (bessEl) bessEl.value = "74";
        islanded = false;
        stressOffset = 0;
        if (islandBtn) {
          islandBtn.setAttribute("aria-pressed", "false");
          islandBtn.textContent = "Trigger Autonomous Islanding";
        }
        if (stressBtn) stressBtn.textContent = "Inject +18 MW Peak Step Load";
        compute();
      });
    }

    compute();
  }

  // 2. Carbon-Aware Edge AI Workload Scheduler
  function initCarbonScheduler() {
    const root = document.getElementById("sim-carbon");
    if (!root) return;

    const gpuCount = root.querySelector("#carbon-gpus");
    const hoursEl = root.querySelector("#carbon-hours");
    const regionEl = root.querySelector("#carbon-region");
    const shiftEl = root.querySelector("#carbon-shift-window");
    const runBtn = root.querySelector("#carbon-run-btn");

    const outBaseline = root.querySelector("#carbon-out-baseline");
    const outOptimized = root.querySelector("#carbon-out-optimized");
    const outSaved = root.querySelector("#carbon-out-saved");
    const outTarget = root.querySelector("#carbon-out-target");
    const chartBox = root.querySelector("#carbon-chart");

    const regionProfiles = {
      "nordic-hydro": { name: "NO-OSL-01 (Nordic Hydro)", base: 24, opt: 11 },
      "quebec-wind": { name: "CA-YUL-04 (Hydro-Wind)", base: 36, opt: 15 },
      "germany-solar": { name: "DE-FRA-09 (Solar-Grid)", base: 312, opt: 118 },
      "texas-ercot": { name: "US-AUS-12 (Wind-Solar)", base: 345, opt: 94 },
      "tokyo-grid": { name: "JP-TYO-03 (Offshore Mix)", base: 420, opt: 165 }
    };

    function update() {
      const gpus = Number(gpuCount?.value || 256);
      const hrs = Number(hoursEl?.value || 14);
      const reg = regionProfiles[regionEl?.value || "germany-solar"] || regionProfiles["germany-solar"];
      const shiftPct = Number(shiftEl?.value || 65) / 100;

      const kwh = gpus * 0.72 * hrs * 1.12;
      const baseKg = (kwh * reg.base) / 1000;
      const effectiveIntensity = reg.base * (1 - shiftPct) + reg.opt * shiftPct;
      const optKg = (kwh * effectiveIntensity) / 1000;
      const savedKg = Math.max(0, baseKg - optKg);

      if (outBaseline) outBaseline.textContent = baseKg.toFixed(1) + " kg CO2e";
      if (outOptimized) outOptimized.textContent = optKg.toFixed(1) + " kg CO2e";
      if (outSaved) outSaved.textContent = savedKg.toFixed(1) + " kg (" + Math.round((savedKg / Math.max(1, baseKg)) * 100) + "% cut)";
      if (outTarget) outTarget.textContent = reg.name;

      const curve = [];
      for (let i = 0; i < 24; i++) {
        curve.push(Math.round(reg.opt + (reg.base - reg.opt) * (0.5 + 0.5 * Math.cos((i - 13) * 0.36))));
      }
      renderSparklineSVG(chartBox, curve, "var(--vg-accent)", "24h Marginal Grid Carbon Intensity (gCO2eq/kWh)");
    }

    [gpuCount, hoursEl, regionEl, shiftEl].forEach((el) => {
      if (el) el.addEventListener("input", update);
    });
    if (runBtn) {
      runBtn.addEventListener("click", () => {
        update();
        if (window.VGApp) window.VGApp.showToast("Carbon-aware Slurm/K8s dispatch schedule computed");
      });
    }
    update();
  }

  // 3. Post-Quantum Telemetry Signer (WebCrypto SHA-256 + deterministic fallback)
  function initPQCSigner() {
    const root = document.getElementById("sim-pqc");
    if (!root) return;

    const payloadEl = root.querySelector("#pqc-payload");
    const algEl = root.querySelector("#pqc-alg");
    const signBtn = root.querySelector("#pqc-sign-btn");
    const verifyBtn = root.querySelector("#pqc-verify-btn");
    const tamperBtn = root.querySelector("#pqc-tamper-btn");
    const digestOut = root.querySelector("#pqc-digest-out");
    const statusOut = root.querySelector("#pqc-verify-status");

    let lastSignedPayload = "";
    let lastSig = "";

    function fallbackHash(str) {
      let h1 = 0x811c9dc5;
      let h2 = 0x9e3779b9;
      for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
        h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
      }
      return (
        h1.toString(16).padStart(8, "0") +
        h2.toString(16).padStart(8, "0") +
        (h1 ^ h2).toString(16).padStart(8, "0") +
        ((h1 + h2) >>> 0).toString(16).padStart(8, "0")
      );
    }

    async function computeDigest(text) {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        try {
          const data = new TextEncoder().encode(text);
          const buf = await window.crypto.subtle.digest("SHA-256", data);
          return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
        } catch (_) {
          return fallbackHash(text);
        }
      }
      return fallbackHash(text);
    }

    async function signFrame() {
      const alg = algEl ? algEl.value : "ML-DSA-87 + ML-KEM-1024";
      const text = payloadEl ? payloadEl.value : "";
      const hash = await computeDigest(alg + "::" + text);
      lastSignedPayload = text;
      lastSig = "pqc_" + alg.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + hash;
      if (digestOut) digestOut.textContent = lastSig;
      if (statusOut) {
        statusOut.className = "badge badge-ok";
        statusOut.textContent = "VALID SIGNATURE (" + alg + ")";
      }
    }

    async function verifyFrame() {
      const alg = algEl ? algEl.value : "ML-DSA-87 + ML-KEM-1024";
      const text = payloadEl ? payloadEl.value : "";
      const expected = "pqc_" + alg.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + (await computeDigest(alg + "::" + text));
      const ok = Boolean(lastSig) && expected === lastSig && text === lastSignedPayload;
      if (statusOut) {
        statusOut.className = ok ? "badge badge-ok" : "badge badge-danger";
        statusOut.textContent = ok ? "VERIFIED: Payload matches PQC envelope" : "SIGNATURE MISMATCH: Frame altered or unsigned";
      }
    }

    if (signBtn) signBtn.addEventListener("click", signFrame);
    if (verifyBtn) verifyBtn.addEventListener("click", verifyFrame);
    if (tamperBtn) {
      tamperBtn.addEventListener("click", () => {
        if (payloadEl) {
          payloadEl.value = payloadEl.value + " [tampered_mw=999]";
        }
        verifyFrame();
      });
    }
    signFrame();
  }

  // 4. Generic Interactive Calculators (BESS, H2, V2G, 24/7 CFE, Digital Twin, API Playground)
  function initDomainCalculators() {
    // BESS Arbitrage & Degradation
    const bessRoot = document.getElementById("sim-bess");
    if (bessRoot) {
      const cap = bessRoot.querySelector("#bess-mwh");
      const spread = bessRoot.querySelector("#bess-spread");
      const cycles = bessRoot.querySelector("#bess-cycles");
      const updateBess = () => {
        const mwh = Number(cap?.value || 120);
        const sp = Number(spread?.value || 88);
        const cy = Number(cycles?.value || 1.4);
        const rev = mwh * 0.89 * sp * cy * 365;
        const soh10 = Math.max(72, 100 - cy * 3.8);
        if (bessRoot.querySelector("#bess-out-rev")) bessRoot.querySelector("#bess-out-rev").textContent = "$" + Math.round(rev).toLocaleString();
        if (bessRoot.querySelector("#bess-out-soh")) bessRoot.querySelector("#bess-out-soh").textContent = soh10.toFixed(1) + "% SoH @ Yr 10";
      };
      [cap, spread, cycles].forEach((e) => e && e.addEventListener("input", updateBess));
      updateBess();
    }

    // Green H2 Electrolyzer
    const h2Root = document.getElementById("sim-h2");
    if (h2Root) {
      const mw = h2Root.querySelector("#h2-mw");
      const eff = h2Root.querySelector("#h2-eff");
      const updateH2 = () => {
        const p = Number(mw?.value || 40);
        const kwhPerKg = Number(eff?.value || 51);
        const kgHr = (p * 1000) / kwhPerKg;
        const waterL = kgHr * 9.5;
        if (h2Root.querySelector("#h2-out-kg")) h2Root.querySelector("#h2-out-kg").textContent = kgHr.toFixed(1) + " kg/hr";
        if (h2Root.querySelector("#h2-out-water")) h2Root.querySelector("#h2-out-water").textContent = Math.round(waterL).toLocaleString() + " L/hr";
      };
      [mw, eff].forEach((e) => e && e.addEventListener("input", updateH2));
      updateH2();
    }

    // EV V2G Fleet
    const v2gRoot = document.getElementById("sim-v2g");
    if (v2gRoot) {
      const evs = v2gRoot.querySelector("#v2g-count");
      const kw = v2gRoot.querySelector("#v2g-kw");
      const updateV2g = () => {
        const n = Number(evs?.value || 450);
        const rate = Number(kw?.value || 11);
        const totalMw = (n * rate * 0.72) / 1000;
        if (v2gRoot.querySelector("#v2g-out-mw")) v2gRoot.querySelector("#v2g-out-mw").textContent = totalMw.toFixed(2) + " MW";
        if (v2gRoot.querySelector("#v2g-out-reserve")) v2gRoot.querySelector("#v2g-out-reserve").textContent = Math.round(totalMw * 2.5) + " MWh";
      };
      [evs, kw].forEach((e) => e && e.addEventListener("input", updateV2g));
      updateV2g();
    }

    // 24/7 Hourly CFE & CSRD
    const cfeRoot = document.getElementById("sim-cfe");
    if (cfeRoot) {
      const mwh = cfeRoot.querySelector("#cfe-load-mwh");
      const ren = cfeRoot.querySelector("#cfe-ren-pct");
      const stor = cfeRoot.querySelector("#cfe-bess-pct");
      const updateCfe = () => {
        const load = Number(mwh?.value || 85000);
        const r = Number(ren?.value || 78);
        const s = Number(stor?.value || 14);
        const score = Math.min(99.8, r + s * 0.85);
        const residualMwh = load * (1 - score / 100);
        const scope2Tons = residualMwh * 0.34;
        if (cfeRoot.querySelector("#cfe-out-score")) cfeRoot.querySelector("#cfe-out-score").textContent = score.toFixed(1) + "% Hourly CFE";
        if (cfeRoot.querySelector("#cfe-out-scope2")) cfeRoot.querySelector("#cfe-out-scope2").textContent = Math.round(scope2Tons).toLocaleString() + " tCO2e";
      };
      [mwh, ren, stor].forEach((e) => e && e.addEventListener("input", updateCfe));
      updateCfe();
    }

    // Digital Twin Substation Fault Simulator
    const twinRoot = document.getElementById("sim-twin");
    if (twinRoot) {
      const busBtns = [...twinRoot.querySelectorAll("[data-fault-bus]")];
      const logEl = twinRoot.querySelector("#twin-fault-log");
      const rerouteOut = twinRoot.querySelector("#twin-reroute-ms");
      busBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const bus = btn.getAttribute("data-fault-bus");
          busBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
          const ms = bus === "clear" ? "0 ms (Nominal)" : "4.2 ms (Solid-State Transfer)";
          if (rerouteOut) rerouteOut.textContent = ms;
          if (logEl) {
            logEl.textContent =
              bus === "clear"
                ? "[OK] All 34.5kV ring-main feeders closed. N-1 redundancy armed."
                : "[ISOLATED] Breaker CB-" + bus + " opened in 1.8ms; tie-switch closed in 4.2ms. Zero critical AI rack drop.";
          }
          if (window.VGApp) window.VGApp.showToast(bus === "clear" ? "Substation restored to nominal ring" : "Fault simulated on Bus " + bus);
        });
      });
    }

    // API Playground Live Mock Runner
    const apiRoot = document.getElementById("sim-api");
    if (apiRoot) {
      const epSelect = apiRoot.querySelector("#api-endpoint-select");
      const regionInput = apiRoot.querySelector("#api-region-param");
      const runBtn = apiRoot.querySelector("#api-run-btn");
      const outPre = apiRoot.querySelector("#api-response-pre");
      const runQuery = () => {
        const ep = epSelect ? epSelect.value : "/v3/microgrids/telemetry";
        const reg = regionInput ? regionInput.value || "NO-OSL-01" : "NO-OSL-01";
        const payload = {
          status: "200 OK",
          protocol: "VeridianGrid-PQC/3.2",
          endpoint: ep,
          nodeId: reg,
          timestampUtc: new Date().toISOString(),
          metrics: {
            frequencyHz: 50.004,
            carbonIntensityGco2Kwh: 18.4,
            renewableSharePct: 96.2,
            bessStateOfChargePct: 79.5,
            pqcSignatureAlg: "ML-DSA-87"
          }
        };
        if (outPre) outPre.textContent = JSON.stringify(payload, null, 2);
      };
      if (runBtn) runBtn.addEventListener("click", runQuery);
      if (epSelect) epSelect.addEventListener("change", runQuery);
      runQuery();

      const shardSelect = apiRoot.querySelector("#api-shard-select");
      const shardBtn = apiRoot.querySelector("#api-load-shard-btn");
      const shardOut = apiRoot.querySelector("#api-shard-out");
      if (shardBtn && shardSelect && shardOut) {
        shardBtn.addEventListener("click", () => {
          const val = shardSelect.value;
          const [filePart, globalVar] = val.split("|");
          const finish = () => {
            const arr = window[globalVar];
            if (Array.isArray(arr)) {
              shardOut.textContent = JSON.stringify({
                shard: filePart,
                recordCount: arr.length,
                sampleFirst: arr[0],
                sampleLast: arr[arr.length - 1]
              }, null, 2);
              if (window.VGApp) window.VGApp.showToast("Loaded " + arr.length + " records from " + filePart);
            }
          };
          if (Array.isArray(window[globalVar])) {
            finish();
            return;
          }
          const sc = document.createElement("script");
          sc.src = (window.VG_BASE || "") + "assets/js/data/shards/" + filePart;
          sc.onload = finish;
          sc.onerror = () => {
            shardOut.textContent = "Unable to load shard: " + filePart;
          };
          document.body.appendChild(sc);
        });
      }
    }

    // Sub-page interactive Node / Protocol / Asset Stress-Test button
    document.querySelectorAll("[data-node-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-node-target");
        const box = targetId ? document.getElementById(targetId) : null;
        const action = btn.getAttribute("data-node-action");
        if (box) {
          box.textContent =
            "[" +
            new Date().toISOString().slice(11, 19) +
            " UTC] Action '" +
            action +
            "' executed cleanly — telemetry verified (0 packet loss, PQC envelope valid).";
        }
        if (window.VGApp) window.VGApp.showToast("Executed: " + action);
      });
    });

    // Sub-page auto sparkline rendering via data-chart-series
    document.querySelectorAll("[data-chart-series]").forEach((el) => {
      const raw = el.getAttribute("data-chart-series") || "";
      const pts = raw.split(",").map((x) => Number(x.trim())).filter((n) => !Number.isNaN(n));
      if (pts.length) {
        renderSparklineSVG(el, pts, el.getAttribute("data-chart-color") || "var(--vg-brand)", el.getAttribute("data-chart-label") || "Telemetry Series");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initMicrogridSimulator();
    initCarbonScheduler();
    initPQCSigner();
    initDomainCalculators();
  });
})();
