"use strict";

(function initDsaGamesHub() {
  let hubState = null;
  let selectedDifficulty = "Medium";

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function gamePreviewSvg(gameId) {
    if (gameId === "dsa-battle") {
      return `<svg viewBox="0 0 240 80" aria-hidden="true">
        <rect x="14" y="14" width="76" height="52" rx="10" fill="rgba(255,122,36,0.16)" stroke="#ff7a24" stroke-width="1.8"/>
        <text x="52" y="45" text-anchor="middle" font-size="13" font-weight="800" fill="#ffd978">AI BOT</text>
        <text x="120" y="46" text-anchor="middle" font-size="14" font-weight="900" fill="#ff7a24">VS</text>
        <rect x="150" y="14" width="76" height="52" rx="10" fill="rgba(255,194,71,0.16)" stroke="#ffc247" stroke-width="1.8"/>
        <text x="188" y="45" text-anchor="middle" font-size="13" font-weight="800" fill="#ffd978">YOU</text>
      </svg>`;
    }
    if (gameId === "dsa-quiz") {
      return `<svg viewBox="0 0 240 80" aria-hidden="true">
        <rect x="20" y="14" width="92" height="22" rx="7" fill="rgba(255,194,71,0.2)" stroke="#ffc247" stroke-width="1.5"/>
        <rect x="128" y="14" width="92" height="22" rx="7" fill="rgba(255,122,36,0.24)" stroke="#ff7a24" stroke-width="1.8"/>
        <rect x="20" y="44" width="92" height="22" rx="7" fill="rgba(255,194,71,0.12)" stroke="#746354" stroke-width="1.5"/>
        <rect x="128" y="44" width="92" height="22" rx="7" fill="rgba(255,194,71,0.12)" stroke="#746354" stroke-width="1.5"/>
        <text x="174" y="29" text-anchor="middle" font-size="11" font-weight="800" fill="#ffd978">O(log n) ✓</text>
      </svg>`;
    }
    if (gameId === "memory-sharpening") {
      return `<svg viewBox="0 0 240 80" aria-hidden="true">
        <circle cx="56" cy="40" r="24" fill="rgba(255,194,71,0.15)" stroke="#ffc247" stroke-width="1.8"/>
        <text x="56" y="45" text-anchor="middle" font-size="12" font-weight="800" fill="#ffd978">1→50</text>
        <path d="M126 56 L134 22 L158 22 L166 56 Z" fill="#ff7a24" opacity="0.88"/>
        <path d="M174 56 L182 22 L206 22 L214 56 Z" fill="#ffc247" opacity="0.88"/>
        <circle cx="194" cy="56" r="7" fill="#ffd978"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 240 80" aria-hidden="true">
      <rect x="18" y="14" width="44" height="52" rx="8" fill="rgba(255,194,71,0.16)" stroke="#ffc247" stroke-width="1.6"/>
      <circle cx="40" cy="40" r="10" fill="#ff7a24"/>
      <rect x="74" y="14" width="44" height="52" rx="8" fill="rgba(255,122,36,0.16)" stroke="#ff7a24" stroke-width="1.6"/>
      <text x="96" y="45" text-anchor="middle" font-size="15" font-weight="800" fill="#ffd978">2..?</text>
      <rect x="130" y="14" width="44" height="52" rx="8" fill="rgba(255,194,71,0.16)" stroke="#ffc247" stroke-width="1.6"/>
      <polygon points="152,26 164,50 140,50" fill="#ffd978"/>
      <rect x="186" y="14" width="38" height="52" rx="8" fill="rgba(255,122,36,0.28)" stroke="#ff7a24" stroke-width="1.6" stroke-dasharray="4 3"/>
      <text x="205" y="46" text-anchor="middle" font-size="16" font-weight="900" fill="#ffd978">▶</text>
    </svg>`;
  }

  async function apiCall(url, options = {}) {
    if (typeof window.apiRequest === "function") {
      return window.apiRequest(url, options);
    }
    const res = await fetch(url, { credentials: "same-origin", ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed.");
    return data;
  }

  function openGameIntroModal(container, game) {
    if (game.id === "dsa-quiz" && window.DSAQuizUI?.openQuizIntroModal) {
      window.DSAQuizUI.openQuizIntroModal(container, hubState, {
        onExit: () => renderGamesHub(container),
        onPlayAgain: () => openGameIntroModal(container, game)
      });
      return;
    }
    if (game.id === "memory-sharpening" && window.DSAMemoryHub?.mountMemoryHub) {
      window.DSAMemoryHub.mountMemoryHub(container, {
        onExit: () => renderGamesHub(container)
      });
      return;
    }
    if (game.id === "logical-building" && window.DSALogicalUI?.mountLogicalHub) {
      window.DSALogicalUI.mountLogicalHub(container, {
        isAdmin: Boolean(hubState?.isAdmin),
        onExit: () => renderGamesHub(container)
      });
      return;
    }

    const modal = container.querySelector("#dsaGamesIntroModal");
    const body = container.querySelector("#dsaGamesIntroBody");
    if (!modal || !body) return;

    const isBattle = game.id === "dsa-battle";
    const feeText = (hubState?.entryFee || 0) === 0 ? "Free (0 Coins during Phase 1 dev)" : `${hubState.entryFee} Coins`;
    const execAvailable = hubState?.executionAvailable !== false;

    body.innerHTML = `
      <span class="dsa-games-kicker">${isBattle ? "PLAYABLE NOW · PHASE 1" : "COMING SOON"}</span>
      <h2 style="margin:0;color:#ffd978;">${esc(game.title)}</h2>
      <p style="margin:0;font-size:0.9rem;line-height:1.45;opacity:0.9;">${esc(game.description)}</p>
      ${isBattle ? `
        <div class="dsa-battle-output" style="display:flex;flex-direction:column;gap:6px;">
          <div><strong>Format:</strong> 3 Rounds · 5 Minutes / Round · Hidden AI Code Until Reveal</div>
          <div><strong>Scoring (100 pts):</strong> Correctness 60 · Efficiency 20 · Runtime 10 · Speed 10</div>
          <div><strong>Entry Fee:</strong> ${esc(feeText)} (Your Balance: ${Number(hubState?.coins || 0).toLocaleString()} Coins)</div>
        </div>
        ${!execAvailable ? `
          <div class="dsa-battle-output" style="border-color:#ef4444;color:#fca5a5;" role="alert">
            <strong>Execution Sandbox Unavailable</strong>
            <div style="margin-top:4px;">${esc(hubState?.executionReason || "Remote code execution service is not configured for production.")}</div>
            <small style="display:block;margin-top:4px;opacity:0.85;">Verify your Judge0 environment settings (<code>JUDGE0_API_URL</code> + <code>JUDGE0_AUTH_TOKEN</code> for direct/OnlineCompiler Judge0, or <code>JUDGE0_API_KEY</code> for RapidAPI) and endpoint availability. No coins will be charged.</small>
          </div>
        ` : ""}
        <div>
          <span style="display:block;font-size:0.78rem;font-weight:700;margin-bottom:6px;">SELECT AI DIFFICULTY</span>
          <div class="dsa-games-diff-group" id="dsaBattleDiffPicker">
            ${["Easy", "Medium", "Hard"].map(d => `<button type="button" class="dsa-games-diff-btn ${selectedDifficulty === d ? "is-selected" : ""}" data-diff="${d}" ${!execAvailable ? "disabled" : ""}>${d}</button>`).join("")}
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px;">
          <button type="button" class="btn btn-light" id="dsaGamesCancelIntroBtn">Cancel</button>
          <button type="button" class="btn btn-primary" id="dsaGamesStartBattleBtn" ${!execAvailable ? "disabled" : ""}>${execAvailable ? "Confirm Entry &amp; Start Battle" : "Sandbox Unavailable"}</button>
        </div>
      ` : `
        <div class="dsa-battle-output">
          ${esc(game.subtitle)} — Stay tuned for upcoming DSAverse phases!
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button type="button" class="btn btn-primary" id="dsaGamesCancelIntroBtn">Got It</button>
        </div>
      `}
    `;

    modal.hidden = false;
    body.querySelector("#dsaGamesCancelIntroBtn")?.addEventListener("click", () => { modal.hidden = true; });
    body.querySelectorAll("[data-diff]").forEach(btn => {
      btn.addEventListener("click", () => {
        selectedDifficulty = btn.dataset.diff;
        body.querySelectorAll("[data-diff]").forEach(b => b.classList.toggle("is-selected", b === btn));
      });
    });

    body.querySelector("#dsaGamesStartBattleBtn")?.addEventListener("click", async e => {
      const startBtn = e.currentTarget;
      startBtn.disabled = true;
      startBtn.textContent = "Starting Battle…";
      try {
        const idempotencyKey = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, "");
        const res = await apiCall("/api/games/battle/matches", {
          method: "POST",
          body: JSON.stringify({ difficulty: selectedDifficulty, language: "python3", idempotencyKey })
        });
        modal.hidden = true;
        window.DSABattleUI.mountBattle(container, res.match, {
          onExit: () => renderGamesHub(container)
        });
      } catch (err) {
        if (typeof window.showToast === "function") window.showToast(err.message || "Could not start battle.", "error");
        startBtn.disabled = false;
        startBtn.textContent = "Confirm Entry & Start Battle";
      }
    });
  }

  function renderHubMarkup(container) {
    const games = hubState?.games || [];
    const charName = hubState?.character?.equippedCharacterId || "rogue-hooded";
    const prettyChar = charName.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    container.innerHTML = `
      <div class="dsa-games-root">
        <section class="dsa-games-hero" aria-label="DSA Games Hub">
          <div class="dsa-games-hero-copy">
            <span class="dsa-games-kicker">COMMUNITY &amp; ARENA</span>
            <h2 class="dsa-games-title">DSA Games Hub</h2>
            <p class="dsa-games-subtitle">Step into competitive algorithmic arenas with your CharacterVerse champion.</p>
          </div>
          <div class="dsa-games-hero-player">
            <div class="dsa-games-char-stage" id="dsaGamesHubCharMount" aria-label="Equipped Character"></div>
            <div class="dsa-games-wallet-pill">
              <span>${esc(prettyChar)}</span>
              <strong>${Number(hubState?.coins || 0).toLocaleString()} Coins</strong>
            </div>
            ${hubState?.isAdmin ? `<button type="button" class="btn btn-light btn-sm" id="dsaGamesOpenQuizMgrBtn">Manage Quiz Bank (Admin)</button>` : ""}
          </div>
        </section>

        <section class="dsa-games-grid" aria-label="Available Games">
          ${games.map(g => `
            <article class="dsa-games-card ${g.status === "coming_soon" ? "is-coming-soon" : ""}" data-game-id="${esc(g.id)}" tabindex="0" role="button">
              <div class="dsa-games-card-preview">${gamePreviewSvg(g.id)}</div>
              <div class="dsa-games-card-top">
                <span class="dsa-games-badge ${g.status === "playable" ? "is-live" : "is-soon"}">
                  ${esc(g.phaseLabel || (g.status === "playable" ? "Playable · Phase 1" : "Coming Soon"))}
                </span>
                <span style="font-size:1.25rem;" aria-hidden="true">${g.id === "dsa-battle" ? "⚔️" : g.id === "dsa-quiz" ? "⚡" : g.id === "memory-sharpening" ? "🧠" : g.id === "logical-building" ? "🧩" : "🎮"}</span>
              </div>
              <h3>${esc(g.title)}</h3>
              <p>${esc(g.description)}</p>
              <div class="dsa-games-card-footer">
                <span>${esc(g.subtitle)}</span>
                <strong style="color:#ffc247;">${g.status === "playable" ? "Play →" : "Preview →"}</strong>
              </div>
            </article>
          `).join("")}
        </section>
      </div>

      <div id="dsaGamesIntroModal" class="dsa-games-modal" role="dialog" aria-modal="true" hidden>
        <div class="dsa-games-modal-backdrop" id="dsaGamesIntroBackdrop"></div>
        <div class="dsa-games-modal-dialog">
          <button type="button" class="dsa-games-modal-close" id="dsaGamesIntroCloseBtn" aria-label="Close">&times;</button>
          <div id="dsaGamesIntroBody"></div>
        </div>
      </div>
    `;

    window.DSAGamesCharacterUI?.mountGameCharacter(
      container.querySelector("#dsaGamesHubCharMount"),
      hubState?.character?.appearance,
      "hub-player"
    );

    const modal = container.querySelector("#dsaGamesIntroModal");
    container.querySelector("#dsaGamesIntroCloseBtn")?.addEventListener("click", () => { modal.hidden = true; });
    container.querySelector("#dsaGamesIntroBackdrop")?.addEventListener("click", () => { modal.hidden = true; });

    container.querySelector("#dsaGamesOpenQuizMgrBtn")?.addEventListener("click", () => {
      window.DSAQuizQuestionManager?.mountQuestionManager(container, {
        onExit: () => renderGamesHub(container)
      });
    });

    container.querySelectorAll("[data-game-id]").forEach(card => {
      const open = () => {
        const game = games.find(x => x.id === card.dataset.gameId);
        if (game) openGameIntroModal(container, game);
      };
      card.addEventListener("click", open);
      card.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
    });
  }

  async function renderGamesHub(container) {
    if (!container) return;
    window.DSABattleUI?.stopBattleTimer?.();
    window.DSAQuizUI?.stopQuizTimer?.();
    window.DSANumberRush?.stop?.();
    window.DSAFindTheBall?.stop?.();
    container.innerHTML = `<div class="dsa-games-root"><div class="dsa-games-hero"><p style="margin:0;">Loading DSA Games Hub…</p></div></div>`;
    try {
      hubState = await apiCall("/api/games/hub");
      if (window.DSAQuizUI?.tryResumeActiveQuiz) {
        const resumed = await window.DSAQuizUI.tryResumeActiveQuiz(container, {
          onExit: () => renderGamesHub(container),
          onPlayAgain: () => openGameIntroModal(container, { id: "dsa-quiz", title: "DSA Quiz" })
        });
        if (resumed) return;
      }
      if (window.DSANumberRush?.tryResumeActive) {
        const resumedNr = await window.DSANumberRush.tryResumeActive(container, {
          onReturnMemory: () => window.DSAMemoryHub?.mountMemoryHub(container, { onExit: () => renderGamesHub(container) }),
          onReturnGames: () => renderGamesHub(container)
        });
        if (resumedNr) return;
      }
      if (window.DSAFindTheBall?.tryResumeActive) {
        const resumedCup = await window.DSAFindTheBall.tryResumeActive(container, {
          onReturnMemory: () => window.DSAMemoryHub?.mountMemoryHub(container, { onExit: () => renderGamesHub(container) }),
          onReturnGames: () => renderGamesHub(container)
        });
        if (resumedCup) return;
      }
      renderHubMarkup(container);
    } catch (err) {
      container.innerHTML = `<div class="dsa-games-root"><div class="dsa-games-hero"><p style="margin:0;">${esc(err.message || "Sign in as a member to enter DSA Games.")}</p></div></div>`;
    }
  }

  window.DSAGamesHub = { renderGamesHub };
})();
