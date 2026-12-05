"use strict";

(function initMemorySharpeningHub() {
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

  function formatMs(ms) {
    return `${(Math.max(0, Number(ms) || 0) / 1000).toFixed(1)}s`;
  }

  async function launchTemplate(container, modeId, onExit) {
    if (modeId === "number-rush") {
      const idempotencyKey = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, "");
      const res = await apiCall("/api/games/memory/number-rush/attempts", {
        method: "POST",
        body: JSON.stringify({ idempotencyKey })
      });
      window.DSANumberRush?.mount(container, res.attempt, {
        onReturnMemory: () => mountMemoryHub(container, { onExit }),
        onReturnGames: onExit
      });
    } else if (modeId === "find-the-ball") {
      window.DSAFindTheBall?.openIntro(container, {
        onReturnMemory: () => mountMemoryHub(container, { onExit }),
        onReturnGames: onExit
      });
    }
  }

  async function mountMemoryHub(container, { onExit } = {}) {
    if (!container) return;
    window.DSANumberRush?.stop?.();
    window.DSAFindTheBall?.stop?.();
    container.innerHTML = `<div class="dsa-memory-root"><p style="margin:0;">Loading Memory Sharpening…</p></div>`;

    try {
      const data = await apiCall("/api/games/memory/hub");
      const modes = data.modes || [];
      const pb = data.personalBest || null;
      const cupPb = data.cupPersonalBest || null;

      container.innerHTML = `
        <div class="dsa-memory-root">
          <div class="dsa-memory-header">
            <div>
              <button type="button" class="dsa-memory-btn" id="memBackToGamesBtn" style="margin-bottom:8px;">&#8592; Games Hub</button>
              <h2 style="margin:0;font-size:1.35rem;letter-spacing:0.02em;">MEMORY SHARPENING</h2>
              <p style="margin:4px 0 0;color:#746354;font-size:0.9rem;">Choose your memory challenge.</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${pb ? `<div class="dsa-number-rush-stat">Number Rush Best: ${pb.completedCount}/50 · ${pb.status === "completed" ? formatMs(pb.timeUsedMs) : `${pb.accuracy}%`}</div>` : ""}
              ${cupPb ? `<div class="dsa-number-rush-stat">Find the Ball Best: ${cupPb.points} pts (${esc(cupPb.difficulty)})</div>` : ""}
            </div>
          </div>

          <div class="dsa-memory-grid">
            ${modes.map(m => `
              <article class="dsa-memory-card ${m.status === "coming_soon" ? "is-coming-soon" : ""}" data-mem-mode="${esc(m.id)}">
                <span class="dsa-memory-badge ${m.status === "playable" ? "is-live" : ""}">${esc(m.badge || "PLAYABLE NOW")}</span>
                <h3 style="margin:0;">${esc(m.title)}</h3>
                <p style="margin:0;font-size:0.86rem;color:#746354;line-height:1.45;">${esc(m.subtitle || m.description)}</p>
                <div style="margin-top:auto;padding-top:6px;">
                  ${m.status === "playable"
                    ? `<button type="button" class="dsa-memory-btn is-primary" data-mem-launch="${esc(m.id)}">Play ${esc(m.title)} →</button>`
                    : `<button type="button" class="dsa-memory-btn" disabled>Coming Soon</button>`}
                </div>
              </article>
            `).join("")}
          </div>
        </div>
      `;

      container.querySelector("#memBackToGamesBtn")?.addEventListener("click", () => {
        if (typeof onExit === "function") onExit();
      });

      container.querySelectorAll("[data-mem-launch]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const modeId = btn.dataset.memLaunch;
          btn.disabled = true;
          try {
            await launchTemplate(container, modeId, onExit);
          } catch (err) {
            if (typeof window.showToast === "function") window.showToast(err.message || "Could not open game.", "error");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="dsa-memory-root"><p style="margin:0;">${esc(err.message || "Could not load Memory Sharpening.")}</p><button type="button" class="dsa-memory-btn" id="memErrBackBtn">Back</button></div>`;
      container.querySelector("#memErrBackBtn")?.addEventListener("click", () => { if (typeof onExit === "function") onExit(); });
    }
  }

  window.DSAMemoryHub = { mountMemoryHub };
})();
