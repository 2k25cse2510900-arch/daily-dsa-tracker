"use strict";

(function initMemorySharpeningHub() {
  let isLaunching = false;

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

  function numberRushPreviewSvg() {
    return `
      <svg viewBox="0 0 240 150" aria-hidden="true">
        <defs>
          <radialGradient id="nrPrevWheel" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="75%" stop-color="#FFF4DF"/>
            <stop offset="100%" stop-color="#F7E3C0"/>
          </radialGradient>
        </defs>
        <circle cx="120" cy="75" r="64" fill="url(#nrPrevWheel)" stroke="#DECBB4" stroke-width="2"/>
        <circle cx="120" cy="75" r="46" fill="none" stroke="#CBB79E" stroke-dasharray="3 3" stroke-width="1"/>
        <circle cx="120" cy="75" r="27" fill="none" stroke="#CBB79E" stroke-dasharray="3 3" stroke-width="1"/>
        <!-- Rotation arrows -->
        <path d="M52 46 A74 74 0 0 1 82 14" fill="none" stroke="#E87932" stroke-width="2.2" stroke-linecap="round"/>
        <polygon points="84,11 76,12 81,19" fill="#E87932"/>
        <path d="M188 104 A74 74 0 0 1 158 136" fill="none" stroke="#E87932" stroke-width="2.2" stroke-linecap="round"/>
        <polygon points="156,139 164,138 159,131" fill="#E87932"/>
        <!-- Concentric number nodes -->
        <g font-family="system-ui,sans-serif" font-size="9.5" font-weight="800" text-anchor="middle" dominant-baseline="central">
          <circle cx="120" cy="48" r="11" fill="#FFC247" stroke="#E87932" stroke-width="1.6"/>
          <text x="120" y="48" fill="#36291D">01</text>

          <circle cx="145" cy="79" r="10.5" fill="#FFFFFF" stroke="#DECBB4" stroke-width="1.2"/>
          <text x="145" y="79" fill="#36291D">12</text>

          <circle cx="96" cy="84" r="10.5" fill="#FFFFFF" stroke="#DECBB4" stroke-width="1.2"/>
          <text x="96" y="84" fill="#36291D">24</text>

          <circle cx="164" cy="52" r="10.5" fill="#FFFFFF" stroke="#DECBB4" stroke-width="1.2"/>
          <text x="164" y="52" fill="#36291D">07</text>

          <circle cx="76" cy="54" r="10.5" fill="#FFFFFF" stroke="#DECBB4" stroke-width="1.2"/>
          <text x="76" y="54" fill="#36291D">35</text>

          <circle cx="120" cy="121" r="10.5" fill="#FFFFFF" stroke="#DECBB4" stroke-width="1.2"/>
          <text x="120" y="121" fill="#36291D">42</text>

          <circle cx="174" cy="100" r="10.5" fill="#FFFFFF" stroke="#DECBB4" stroke-width="1.2"/>
          <text x="174" y="100" fill="#36291D">50</text>

          <circle cx="64" cy="96" r="10.5" fill="#FFFFFF" stroke="#DECBB4" stroke-width="1.2"/>
          <text x="64" y="96" fill="#36291D">18</text>
        </g>
      </svg>
    `;
  }

  function findTheBallPreviewSvg() {
    const miniCup = (x, y, lifted = false) => `
      <g transform="translate(${x}, ${lifted ? y - 14 : y})">
        <ellipse cx="0" cy="30" rx="16" ry="4" fill="rgba(54,41,29,0.16)"/>
        <ellipse cx="0" cy="3" rx="11" ry="3.2" fill="#E8B038"/>
        <path d="M-11 3 L-15 28 C-15 31 15 31 15 28 L11 3 Z" fill="#D95326" stroke="#8A240E" stroke-width="1"/>
        <ellipse cx="0" cy="28.5" rx="15" ry="3.6" fill="none" stroke="#FFC247" stroke-width="1.8"/>
        <path d="M-7 7 L-10 25" stroke="rgba(255,255,255,0.32)" stroke-width="2" stroke-linecap="round"/>
      </g>
    `;
    return `
      <svg viewBox="0 0 240 150" aria-hidden="true">
        <!-- Tilted gaming table -->
        <rect x="20" y="14" width="200" height="122" rx="16" fill="#F2DEC0" stroke="#D9BC92" stroke-width="2"/>
        <!-- Top row track -->
        <rect x="32" y="24" width="176" height="46" rx="10" fill="rgba(255,248,236,0.7)" stroke="#DFC5A0"/>
        <circle cx="120" cy="56" r="7.5" fill="#FFC247" stroke="#D96B16" stroke-width="1.2"/>
        ${miniCup(68, 30, false)}
        ${miniCup(120, 30, true)}
        ${miniCup(172, 30, false)}
        <!-- Bottom row track (multi-row indicator) -->
        <rect x="32" y="80" width="176" height="46" rx="10" fill="rgba(255,248,236,0.7)" stroke="#DFC5A0"/>
        <circle cx="172" cy="112" r="7.5" fill="#FFC247" stroke="#D96B16" stroke-width="1.2"/>
        ${miniCup(68, 86, false)}
        ${miniCup(120, 86, false)}
        ${miniCup(172, 86, true)}
        <!-- Swap arc -->
        <path d="M72 74 Q94 64 116 74" fill="none" stroke="#E87932" stroke-width="1.8" stroke-dasharray="3 2"/>
      </svg>
    `;
  }

  async function launchTemplate(container, modeId, onExit) {
    if (modeId === "number-rush") {
      if (!window.DSANumberRush?.mount) {
        throw new Error("Number Rush script failed to load. Please refresh the page.");
      }
      const idempotencyKey = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, "");
      const res = await apiCall("/api/games/memory/number-rush/attempts", {
        method: "POST",
        body: JSON.stringify({ idempotencyKey })
      });
      window.DSANumberRush.mount(container, res.attempt, {
        onReturnMemory: () => mountMemoryHub(container, { onExit }),
        onReturnGames: onExit
      });
    } else if (modeId === "find-the-ball") {
      if (!window.DSAFindTheBall?.openIntro) {
        throw new Error("Find the Ball script failed to load. Please refresh the page.");
      }
      window.DSAFindTheBall.openIntro(container, {
        onReturnMemory: () => mountMemoryHub(container, { onExit }),
        onReturnGames: onExit
      });
    } else {
      throw new Error(`Unknown memory game template: ${modeId}`);
    }
  }

  async function mountMemoryHub(container, { onExit } = {}) {
    if (!container) return;
    isLaunching = false;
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

          <div id="memHubErrorBanner" class="dsa-memory-error" hidden role="alert"></div>

          <div class="dsa-memory-grid">
            ${modes.map(m => {
              const ctaText = m.ctaLabel || (m.id === "find-the-ball" ? "PLAY FIND THE BALL" : m.id === "number-rush" ? "PLAY NUMBER RUSH" : `PLAY ${m.title}`);
              const preview = m.id === "find-the-ball" ? findTheBallPreviewSvg() : numberRushPreviewSvg();
              return `
                <button
                  type="button"
                  class="dsa-memory-card dsa-memory-card-btn ${m.status === "coming_soon" ? "is-coming-soon" : ""}"
                  data-mem-launch="${esc(m.id)}"
                  data-cta-default="${esc(ctaText)}"
                  ${m.status !== "playable" ? "disabled" : ""}
                >
                  <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
                    <span class="dsa-memory-badge ${m.status === "playable" ? "is-live" : ""}">${esc(m.badge || "PLAYABLE NOW")}</span>
                  </div>
                  <div class="dsa-memory-preview">${preview}</div>
                  <div>
                    <h3 style="margin:0 0 4px;font-size:1.08rem;">${esc(m.title)}</h3>
                    <p style="margin:0;font-size:0.84rem;color:#746354;line-height:1.4;">${esc(m.subtitle || m.description)}</p>
                  </div>
                  <span class="dsa-memory-cta" data-mem-cta>${esc(ctaText)} →</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      `;

      container.querySelector("#memBackToGamesBtn")?.addEventListener("click", () => {
        if (typeof onExit === "function") onExit();
      });

      const errBanner = container.querySelector("#memHubErrorBanner");
      container.querySelectorAll("[data-mem-launch]").forEach(cardBtn => {
        cardBtn.addEventListener("click", async () => {
          if (isLaunching || cardBtn.disabled) return;
          isLaunching = true;
          if (errBanner) errBanner.hidden = true;

          const modeId = cardBtn.dataset.memLaunch;
          const ctaEl = cardBtn.querySelector("[data-mem-cta]");
          const origCta = cardBtn.dataset.ctaDefault || "PLAY";
          cardBtn.disabled = true;
          if (ctaEl) ctaEl.textContent = "Opening…";

          try {
            await launchTemplate(container, modeId, onExit);
          } catch (err) {
            if (errBanner) {
              errBanner.hidden = false;
              errBanner.textContent = err.message || "Could not open the selected game.";
            }
            if (typeof window.showToast === "function") window.showToast(err.message || "Could not open game.", "error");
            cardBtn.disabled = false;
            if (ctaEl) ctaEl.textContent = `${origCta} →`;
            isLaunching = false;
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="dsa-memory-root"><div class="dsa-memory-error">${esc(err.message || "Could not load Memory Sharpening.")}</div><button type="button" class="dsa-memory-btn" id="memErrBackBtn">Back</button></div>`;
      container.querySelector("#memErrBackBtn")?.addEventListener("click", () => { if (typeof onExit === "function") onExit(); });
    }
  }

  window.DSAMemoryHub = { mountMemoryHub };
})();
