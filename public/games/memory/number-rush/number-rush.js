"use strict";

(function initNumberRushUI() {
  const STORAGE_KEY = "dsaNumberRushActiveAttemptId";
  let activeAttempt = null;
  let rafId = null;
  let timerInterval = null;
  let visibilityHandler = null;
  let serverOffsetMs = 0;
  let currentAngleDeg = 0;
  let lastFrameTs = 0;
  let selectInFlight = false;
  let timeoutInFlight = false;
  let callbacks = { onReturnMemory: null, onReturnGames: null };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function apiCall(url, options = {}) {
    if (typeof window.apiRequest === "function") return window.apiRequest(url, options);
    const res = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function syncServerClock(attempt) {
    if (attempt?.serverNow) {
      const ms = new Date(attempt.serverNow).getTime();
      if (Number.isFinite(ms)) serverOffsetMs = ms - Date.now();
    }
  }

  function saveAttemptId(id) {
    try {
      if (id) sessionStorage.setItem(STORAGE_KEY, id);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch { /* ignore */ }
  }

  function getSavedAttemptId() {
    try { return sessionStorage.getItem(STORAGE_KEY); } catch { return null; }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (visibilityHandler) {
      document.removeEventListener("visibilitychange", visibilityHandler);
      visibilityHandler = null;
    }
    lastFrameTs = 0;
  }

  function startRotation(wheelEl) {
    if (!wheelEl) return;
    if (rafId) cancelAnimationFrame(rafId);
    const reducedMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    const ringLayers = [
      { el: wheelEl.querySelector('[data-nr-ring="1"]'), dir: 1 },  // Inner: clockwise
      { el: wheelEl.querySelector('[data-nr-ring="2"]'), dir: -1 }, // Middle: anticlockwise
      { el: wheelEl.querySelector('[data-nr-ring="3"]'), dir: 1 }   // Outer: clockwise
    ].filter(item => item.el);

    lastFrameTs = performance.now();
    const step = (nowTs) => {
      if (!activeAttempt || activeAttempt.status !== "playing") {
        rafId = null;
        return;
      }
      const dtSec = Math.min(0.1, Math.max(0, (nowTs - lastFrameTs) / 1000));
      lastFrameTs = nowTs;
      const progress = (activeAttempt.completedCount || 0) / 50;
      const degPerSec = 10 + progress * 18; // Comfortable 10 deg/s -> 28 deg/s near 50
      currentAngleDeg = (currentAngleDeg + degPerSec * dtSec) % 360;
      for (const layer of ringLayers) {
        const angle = layer.dir * currentAngleDeg;
        layer.el.style.setProperty("--nr-angle", `${angle.toFixed(2)}deg`);
        layer.el.style.setProperty("--nr-neg-angle", `${(-angle).toFixed(2)}deg`);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  function formatSec(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    return `${String(sec).padStart(2, "0")}s`;
  }

  function renderResults(container) {
    stop();
    saveAttemptId(null);
    const m = activeAttempt;
    const isCompleted = m.status === "completed";
    const timeUsedSec = ((m.timeUsedMs || 0) / 1000).toFixed(1);
    const remainingSec = ((m.remainingMs || 0) / 1000).toFixed(1);

    container.innerHTML = `
      <div class="dsa-number-rush-shell">
        <div class="dsa-number-rush-results">
          <span class="dsa-memory-badge ${isCompleted ? "is-live" : ""}" style="margin:0 auto;">
            ${isCompleted ? "ALL 50 FOUND" : m.status === "timed_out" ? "TIME EXPIRED" : "CANCELLED"}
          </span>
          <h2 style="margin:0;">${isCompleted ? "NUMBER RUSH COMPLETED" : "NUMBER RUSH ENDED"}</h2>
          <div style="font-size:2.1rem;font-weight:800;color:#E87932;">${m.completedCount} / 50</div>
          ${m.isPersonalBest ? `<div style="font-weight:800;color:#2E7D32;">★ New Personal Best!</div>` : ""}

          <div class="dsa-number-rush-result-grid">
            <div class="dsa-number-rush-result-box"><small>Time Used</small><strong>${timeUsedSec}s</strong></div>
            <div class="dsa-number-rush-result-box"><small>Remaining Time</small><strong>${remainingSec}s</strong></div>
            <div class="dsa-number-rush-result-box"><small>Mistakes</small><strong>${m.mistakeCount}</strong></div>
            <div class="dsa-number-rush-result-box"><small>Accuracy</small><strong>${m.accuracy}%</strong></div>
          </div>

          ${m.personalBest ? `
            <div style="font-size:0.84rem;color:#746354;">
              Personal Best: <strong>${m.personalBest.completedCount}/50</strong> · ${m.personalBest.status === "completed" ? `${(m.personalBest.timeUsedMs / 1000).toFixed(1)}s` : `${m.personalBest.accuracy}%`}
            </div>
          ` : ""}

          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="dsa-memory-btn is-primary" id="nrPlayAgainBtn">Play Again</button>
            <button type="button" class="dsa-memory-btn" id="nrReturnMemoryBtn">Return to Memory Sharpening</button>
            <button type="button" class="dsa-memory-btn" id="nrReturnGamesBtn">Return to Games Hub</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector("#nrPlayAgainBtn")?.addEventListener("click", async () => {
      try {
        const idempotencyKey = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, "");
        const res = await apiCall("/api/games/memory/number-rush/attempts", {
          method: "POST",
          body: JSON.stringify({ idempotencyKey })
        });
        mount(container, res.attempt, callbacks);
      } catch (err) {
        if (typeof window.showToast === "function") window.showToast(err.message || "Could not start new attempt.", "error");
      }
    });
    container.querySelector("#nrReturnMemoryBtn")?.addEventListener("click", () => {
      if (typeof callbacks.onReturnMemory === "function") callbacks.onReturnMemory();
    });
    container.querySelector("#nrReturnGamesBtn")?.addEventListener("click", () => {
      if (typeof callbacks.onReturnGames === "function") callbacks.onReturnGames();
    });
  }

  function renderBoard(container) {
    stop();
    const m = activeAttempt;
    if (!m) return;
    if (m.status === "completed" || m.status === "timed_out" || m.status === "cancelled") {
      renderResults(container);
      return;
    }

    saveAttemptId(m.id);
    const targetLabel = String(m.currentTarget || 1).padStart(2, "0");

    container.innerHTML = `
      <div class="dsa-number-rush-shell">
        <div class="dsa-number-rush-hud">
          <div class="dsa-number-rush-hud-group">
            <button type="button" class="dsa-memory-btn" id="nrExitBtn" style="padding:5px 11px;font-size:0.78rem;">Exit</button>
            <strong style="font-size:0.95rem;">Number Rush</strong>
          </div>
          <div class="dsa-number-rush-target" id="nrTargetLabel">FIND: ${targetLabel}</div>
          <div class="dsa-number-rush-hud-group">
            <span class="dsa-number-rush-stat" id="nrProgressStat">${m.completedCount}/50</span>
            <span class="dsa-number-rush-stat" id="nrMistakeStat">Mistakes: ${m.mistakeCount}</span>
            <span class="dsa-number-rush-stat" id="nrTimerStat">${m.status === "ready" ? `${m.durationSec}s` : "--s"}</span>
          </div>
        </div>

        <div class="dsa-number-rush-board-wrap">
          <div class="dsa-number-rush-wheel" id="nrWheel">
            <div class="dsa-number-rush-ring-guide" style="width:42%;height:42%;"></div>
            <div class="dsa-number-rush-ring-guide" style="width:67%;height:67%;"></div>
            <div class="dsa-number-rush-ring-guide" style="width:91%;height:91%;"></div>
            ${[1, 2, 3].map(ringNum => `
              <div class="dsa-number-rush-ring-layer" data-nr-ring="${ringNum}">
                ${(m.layout || []).filter(node => (node.ring || 1) === ringNum).map(node => `
                  <button
                    type="button"
                    class="dsa-number-rush-node ${node.value < (m.currentTarget || 1) ? "is-done" : ""}"
                    data-nr-val="${node.value}"
                    data-nr-ring="${ringNum}"
                    style="left:${node.xPct}%;top:${node.yPct}%;"
                    ${node.value < (m.currentTarget || 1) || m.status !== "playing" ? "disabled" : ""}
                  >${esc(node.label)}</button>
                `).join("")}
              </div>
            `).join("")}
          </div>

          ${m.status === "ready" ? `
            <div class="dsa-number-rush-ready-overlay" id="nrReadyOverlay">
              <span class="dsa-memory-badge is-live">NORMAL MODE · 60 SECONDS</span>
              <h3 style="margin:0;">Find 01 to 50 in Order</h3>
              <p style="margin:0;font-size:0.86rem;color:#746354;max-width:260px;">The circular board rotates continuously. Tap Start when ready.</p>
              <button type="button" class="dsa-memory-btn is-primary" id="nrBeginBtn">Start 60s Rush</button>
            </div>
          ` : ""}
        </div>
      </div>
    `;

    const wheelEl = container.querySelector("#nrWheel");
    const targetEl = container.querySelector("#nrTargetLabel");
    const progEl = container.querySelector("#nrProgressStat");
    const mistakeEl = container.querySelector("#nrMistakeStat");
    const timerEl = container.querySelector("#nrTimerStat");

    container.querySelector("#nrExitBtn")?.addEventListener("click", async () => {
      if (activeAttempt && (activeAttempt.status === "playing" || activeAttempt.status === "ready")) {
        const ok = window.confirm("Exit Number Rush? Your current attempt will be cancelled.");
        if (!ok) return;
        try {
          await apiCall(`/api/games/memory/number-rush/attempts/${encodeURIComponent(activeAttempt.id)}/cancel`, { method: "POST" });
        } catch { /* ignore */ }
        saveAttemptId(null);
      }
      stop();
      if (typeof callbacks.onReturnMemory === "function") callbacks.onReturnMemory();
    });

    container.querySelector("#nrBeginBtn")?.addEventListener("click", async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "Starting…";
      try {
        const res = await apiCall(`/api/games/memory/number-rush/attempts/${encodeURIComponent(m.id)}/begin`, { method: "POST" });
        activeAttempt = res.attempt;
        syncServerClock(activeAttempt);
        renderBoard(container);
      } catch (err) {
        if (typeof window.showToast === "function") window.showToast(err.message || "Could not start timer.", "error");
        btn.disabled = false;
        btn.textContent = "Start 60s Rush";
      }
    });

    if (m.status !== "playing") return;

    startRotation(wheelEl);

    const pendingValues = new Set();
    let selectQueue = Promise.resolve();
    let lastPointerVal = null;
    let lastPointerAt = 0;

    function handleNodeSelect(nodeBtn) {
      if (!nodeBtn || nodeBtn.disabled || nodeBtn.classList.contains("is-done") || timeoutInFlight || activeAttempt?.status !== "playing") return;
      const val = Number(nodeBtn.dataset.nrVal);
      if (!Number.isFinite(val) || pendingValues.has(val)) return;
      pendingValues.add(val);
      selectInFlight = true;

      selectQueue = selectQueue.then(async () => {
        if (timeoutInFlight || activeAttempt?.status !== "playing" || nodeBtn.disabled || nodeBtn.classList.contains("is-done")) {
          return;
        }
        try {
          const res = await apiCall(`/api/games/memory/number-rush/attempts/${encodeURIComponent(m.id)}/select`, {
            method: "POST",
            body: JSON.stringify({ value: val })
          });
          activeAttempt = res.attempt;
          syncServerClock(activeAttempt);

          if (res.outcome === "correct") {
            nodeBtn.classList.add("is-flash-ok", "is-done");
            nodeBtn.disabled = true;
            if (targetEl) targetEl.textContent = `FIND: ${String(activeAttempt.currentTarget).padStart(2, "0")}`;
            if (progEl) progEl.textContent = `${activeAttempt.completedCount}/50`;
          } else if (res.outcome === "incorrect") {
            nodeBtn.classList.remove("is-flash-err");
            void nodeBtn.offsetWidth;
            nodeBtn.classList.add("is-flash-err");
            if (mistakeEl) mistakeEl.textContent = `Mistakes: ${activeAttempt.mistakeCount}`;
            setTimeout(() => nodeBtn.classList.remove("is-flash-err"), 240);
          } else if (res.outcome === "completed" || res.outcome === "timed_out") {
            renderResults(container);
          }
        } catch (err) {
          if (typeof window.showToast === "function") window.showToast(err.message || "Selection failed.", "error");
        } finally {
          pendingValues.delete(val);
          selectInFlight = pendingValues.size > 0;
        }
      });
    }

    wheelEl?.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const nodeBtn = e.target.closest("[data-nr-val]");
      if (!nodeBtn || nodeBtn.disabled || nodeBtn.classList.contains("is-done")) return;
      e.preventDefault();
      lastPointerVal = Number(nodeBtn.dataset.nrVal);
      lastPointerAt = performance.now();
      handleNodeSelect(nodeBtn);
    });

    wheelEl?.addEventListener("click", e => {
      const nodeBtn = e.target.closest("[data-nr-val]");
      if (!nodeBtn) return;
      const val = Number(nodeBtn.dataset.nrVal);
      if (lastPointerVal === val && performance.now() - lastPointerAt < 500) {
        return; // Already handled immediately on pointerdown
      }
      handleNodeSelect(nodeBtn);
    });

    async function triggerTimeout() {
      if (timeoutInFlight || activeAttempt?.status !== "playing") return;
      timeoutInFlight = true;
      stop();
      try {
        const res = await apiCall(`/api/games/memory/number-rush/attempts/${encodeURIComponent(m.id)}/timeout`, { method: "POST" });
        activeAttempt = res.attempt;
        syncServerClock(activeAttempt);
        renderResults(container);
      } catch {
        try {
          const synced = await apiCall(`/api/games/memory/number-rush/attempts/${encodeURIComponent(m.id)}`);
          activeAttempt = synced.attempt;
          renderBoard(container);
        } catch { /* ignore */ }
      } finally {
        timeoutInFlight = false;
      }
    }

    if (m.endsAt) {
      const endMs = new Date(m.endsAt).getTime();
      const tick = () => {
        const remaining = endMs - (Date.now() + serverOffsetMs);
        if (timerEl) {
          timerEl.textContent = formatSec(remaining);
          timerEl.classList.toggle("is-urgent", remaining <= 10000);
        }
        if (remaining <= 0) triggerTimeout();
      };
      tick();
      timerInterval = setInterval(tick, 250);
      visibilityHandler = async () => {
        if (!document.hidden && activeAttempt?.status === "playing") {
          try {
            const res = await apiCall(`/api/games/memory/number-rush/attempts/${encodeURIComponent(m.id)}`);
            activeAttempt = res.attempt;
            syncServerClock(activeAttempt);
            renderBoard(container);
          } catch { /* ignore */ }
        }
      };
      document.addEventListener("visibilitychange", visibilityHandler);
    }
  }

  async function tryResumeActive(container, cbs = {}) {
    try {
      const savedId = getSavedAttemptId();
      const data = savedId
        ? await apiCall(`/api/games/memory/number-rush/attempts/${encodeURIComponent(savedId)}`).catch(() => apiCall("/api/games/memory/number-rush/active"))
        : await apiCall("/api/games/memory/number-rush/active");
      const attempt = data?.attempt;
      if (attempt && (attempt.status === "playing" || attempt.status === "ready")) {
        mount(container, attempt, cbs);
        return true;
      }
      saveAttemptId(null);
      return false;
    } catch {
      return false;
    }
  }

  function mount(container, attempt, cbs = {}) {
    activeAttempt = attempt;
    callbacks = cbs;
    currentAngleDeg = 0;
    syncServerClock(attempt);
    renderBoard(container);
  }

  window.DSANumberRush = {
    mount,
    tryResumeActive,
    stop
  };
})();
