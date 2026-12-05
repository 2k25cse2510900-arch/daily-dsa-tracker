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

  async function mountMemoryHub(container, { onExit } = {}) {
    if (!container) return;
    window.DSANumberRush?.stop?.();
    container.innerHTML = `<div class="dsa-memory-root"><p style="margin:0;">Loading Memory Sharpening…</p></div>`;

    try {
      const data = await apiCall("/api/games/memory/hub");
      const modes = data.modes || [];
      const pb = data.personalBest || null;

      container.innerHTML = `
        <div class="dsa-memory-root">
          <div class="dsa-memory-header">
            <div>
              <button type="button" class="dsa-memory-btn" id="memBackToGamesBtn" style="margin-bottom:8px;">&#8592; Games Hub</button>
              <h2 style="margin:0;font-size:1.35rem;">Memory Sharpening</h2>
              <p style="margin:4px 0 0;color:#746354;font-size:0.88rem;">Focused cognitive challenges for rapid visual scanning and working memory.</p>
            </div>
            ${pb ? `
              <div class="dsa-number-rush-stat">
                Best: ${pb.completedCount}/50 · ${pb.status === "completed" ? formatMs(pb.timeUsedMs) : `${pb.accuracy}% acc`}
              </div>
            ` : ""}
          </div>

          <div class="dsa-memory-grid">
            ${modes.map(m => `
              <article class="dsa-memory-card ${m.status === "coming_soon" ? "is-coming-soon" : ""}">
                <span class="dsa-memory-badge ${m.status === "playable" ? "is-live" : ""}">${esc(m.badge || m.status)}</span>
                <h3 style="margin:0;">${esc(m.title)}</h3>
                <p style="margin:0;font-size:0.86rem;color:#746354;line-height:1.45;">${esc(m.description)}</p>
                <div style="margin-top:auto;padding-top:6px;">
                  ${m.status === "playable"
                    ? `<button type="button" class="dsa-memory-btn is-primary" id="memStartNumberRushBtn">Play Number Rush →</button>`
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
      container.querySelector("#memStartNumberRushBtn")?.addEventListener("click", async () => {
        const btn = container.querySelector("#memStartNumberRushBtn");
        btn.disabled = true;
        btn.textContent = "Preparing Board…";
        try {
          const idempotencyKey = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, "");
          const res = await apiCall("/api/games/memory/number-rush/attempts", {
            method: "POST",
            body: JSON.stringify({ idempotencyKey })
          });
          window.DSANumberRush?.mount(container, res.attempt, {
            onReturnMemory: () => mountMemoryHub(container, { onExit }),
            onReturnGames: onExit
          });
        } catch (err) {
          if (typeof window.showToast === "function") window.showToast(err.message || "Could not start Number Rush.", "error");
          btn.disabled = false;
          btn.textContent = "Play Number Rush →";
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="dsa-memory-root"><p style="margin:0;">${esc(err.message || "Could not load Memory Sharpening.")}</p><button type="button" class="dsa-memory-btn" id="memErrBackBtn">Back</button></div>`;
      container.querySelector("#memErrBackBtn")?.addEventListener("click", () => { if (typeof onExit === "function") onExit(); });
    }
  }

  window.DSAMemoryHub = { mountMemoryHub };
})();
