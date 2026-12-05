"use strict";

(function initFindTheBallUI() {
  const STORAGE_KEY = "dsaFindBallActiveAttemptId";
  let activeAttempt = null;
  let uiPhase = "ready"; // ready | revealing | covering | shuffling | selection | revealing_result | completed | timed_out | cancelled
  let rafId = null;
  let timerInterval = null;
  let visibilityHandler = null;
  let serverOffsetMs = 0;
  let selectInFlight = false;
  let timeoutInFlight = false;
  let selectedDifficulty = "Easy";
  let callbacks = { onReturnMemory: null, onReturnGames: null };

  const DIFF_INFO = {
    Easy: { rows: 1, cups: 3, balls: 1, swaps: "4–5", preview: "2.0s", target: "20s" },
    Medium: { rows: 2, cups: 6, balls: 2, swaps: "7–9", preview: "1.5s", target: "18s" },
    Hard: { rows: 3, cups: 9, balls: 3, swaps: "12–15", preview: "1.0s", target: "15s" }
  };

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
  }

  function cupSvgMarkup() {
    return `
      <svg viewBox="0 0 80 88" width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="dsaCupBodyGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#B93818"/>
            <stop offset="32%" stop-color="#E87932"/>
            <stop offset="68%" stop-color="#C94E1E"/>
            <stop offset="100%" stop-color="#8A240E"/>
          </linearGradient>
          <linearGradient id="dsaCupRimGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#C48318"/>
            <stop offset="50%" stop-color="#FFE082"/>
            <stop offset="100%" stop-color="#B9770E"/>
          </linearGradient>
        </defs>
        <ellipse cx="40" cy="14" rx="22" ry="6.5" fill="url(#dsaCupRimGrad)"/>
        <path d="M18 14 L10 74 C10 81 70 81 70 74 L62 14 Z" fill="url(#dsaCupBodyGrad)" stroke="#7A200D" stroke-width="1.4"/>
        <ellipse cx="40" cy="75" rx="30" ry="7.5" fill="none" stroke="url(#dsaCupRimGrad)" stroke-width="3.2"/>
        <path d="M25 22 L20 68" stroke="rgba(255,255,255,0.28)" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `;
  }

  function slotXPercent(slot) {
    return slot === 0 ? 20 : slot === 1 ? 50 : 80;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function openIntro(container, cbs = {}) {
    stop();
    callbacks = cbs;
    let startInFlight = false;
    const info = DIFF_INFO[selectedDifficulty] || DIFF_INFO.Easy;
    const startLabel = `START ${selectedDifficulty.toUpperCase()} CHALLENGE`;

    container.innerHTML = `
      <div class="dsa-cup-shell">
        <div class="dsa-cup-intro-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="dsa-memory-btn" id="cupIntroBackBtn" style="padding:6px 12px;font-size:0.8rem;">&#8592; Memory Sharpening</button>
            <span class="dsa-memory-badge is-live">3D CUP TRACKING</span>
          </div>
          <h2 style="margin:0;font-size:1.45rem;">FIND THE BALL</h2>
          <p style="margin:0;color:#746354;font-size:0.9rem;">Watch where the ball hides, follow its cup through every swap, and pick its final position.</p>

          <div class="dsa-cup-diff-grid" id="cupDiffGrid">
            ${["Easy", "Medium", "Hard"].map(d => {
              const cfg = DIFF_INFO[d];
              return `
                <button type="button" class="dsa-cup-diff-btn ${selectedDifficulty === d ? "is-selected" : ""}" data-cup-diff="${d}">
                  <strong style="display:block;">${d}</strong>
                  <small style="color:#746354;">${cfg.rows} Row${cfg.rows > 1 ? "s" : ""} · ${cfg.cups} Cups</small>
                </button>
              `;
            }).join("")}
          </div>

          <div class="dsa-number-rush-result-grid" id="cupDiffSummary">
            <div class="dsa-number-rush-result-box"><small>Grid &amp; Balls</small><strong>${info.rows}×3 (${info.balls} Ball${info.balls > 1 ? "s" : ""})</strong></div>
            <div class="dsa-number-rush-result-box"><small>Swaps / Row</small><strong>${info.swaps}</strong></div>
            <div class="dsa-number-rush-result-box"><small>Preview Time</small><strong>${info.preview}</strong></div>
            <div class="dsa-number-rush-result-box"><small>Target Timer</small><strong>${info.target}</strong></div>
          </div>

          <div id="cupIntroError" class="dsa-memory-error" hidden role="alert"></div>

          <div class="dsa-cup-intro-actions">
            <button type="button" class="dsa-memory-btn" id="cupIntroCancelBtn">Cancel</button>
            <button type="button" class="dsa-memory-btn is-primary dsa-cup-start-btn" id="cupStartBtn">${startLabel}</button>
          </div>
        </div>
      </div>
    `;

    const goBack = () => {
      if (typeof callbacks.onReturnMemory === "function") callbacks.onReturnMemory();
    };
    container.querySelector("#cupIntroBackBtn")?.addEventListener("click", goBack);
    container.querySelector("#cupIntroCancelBtn")?.addEventListener("click", goBack);

    container.querySelectorAll("[data-cup-diff]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (startInFlight) return;
        selectedDifficulty = btn.dataset.cupDiff;
        openIntro(container, callbacks);
      });
    });

    const errEl = container.querySelector("#cupIntroError");
    container.querySelector("#cupStartBtn")?.addEventListener("click", async e => {
      if (startInFlight) return;
      startInFlight = true;
      if (errEl) errEl.hidden = true;
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "Setting Table…";
      try {
        const idempotencyKey = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, "");
        const res = await apiCall("/api/games/memory/find-the-ball/attempts", {
          method: "POST",
          body: JSON.stringify({ difficulty: selectedDifficulty, idempotencyKey })
        });
        mount(container, res.attempt, callbacks);
      } catch (err) {
        if (errEl) {
          errEl.hidden = false;
          errEl.textContent = err.message || "Could not start Find the Ball.";
        }
        if (typeof window.showToast === "function") window.showToast(err.message || "Could not start Find the Ball.", "error");
        btn.disabled = false;
        btn.textContent = startLabel;
        startInFlight = false;
      }
    });
  }

  function renderResultsSummary(container, m) {
    stop();
    saveAttemptId(null);
    const isPerfect = m.correctRows === m.totalRows && m.status === "completed";
    const timeSec = ((m.timeUsedMs || 0) / 1000).toFixed(1);

    const summaryEl = container.querySelector("#cupResultsMount");
    if (!summaryEl) return;
    summaryEl.hidden = false;
    summaryEl.innerHTML = `
      <div class="dsa-number-rush-results" style="margin:6px auto 0;">
        <span class="dsa-memory-badge ${isPerfect ? "is-live" : ""}">${isPerfect ? "PERFECT TRACKING" : m.status === "timed_out" ? "TIME EXPIRED" : "ROUND COMPLETE"}</span>
        <h3 style="margin:0;">${m.correctRows} / ${m.totalRows} Row${m.totalRows > 1 ? "s" : ""} Correct</h3>
        <div class="dsa-number-rush-result-grid">
          <div class="dsa-number-rush-result-box"><small>Difficulty</small><strong>${esc(m.difficulty)}</strong></div>
          <div class="dsa-number-rush-result-box"><small>Points</small><strong>${m.points} / 100</strong></div>
          <div class="dsa-number-rush-result-box"><small>Accuracy</small><strong>${m.accuracy}%</strong></div>
          <div class="dsa-number-rush-result-box"><small>Time Used</small><strong>${timeSec}s</strong></div>
        </div>
        ${m.personalBest ? `<div style="font-size:0.84rem;color:#746354;">Personal Best: <strong>${m.personalBest.points} pts</strong> (${esc(m.personalBest.difficulty)})</div>` : ""}
        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
          <button type="button" class="dsa-memory-btn is-primary" id="cupPlayAgainBtn">Play Again</button>
          <button type="button" class="dsa-memory-btn" id="cupReturnMemBtn">Return to Memory Sharpening</button>
          <button type="button" class="dsa-memory-btn" id="cupReturnGamesBtn">Return to Games Hub</button>
        </div>
      </div>
    `;

    summaryEl.querySelector("#cupPlayAgainBtn")?.addEventListener("click", () => openIntro(container, callbacks));
    summaryEl.querySelector("#cupReturnMemBtn")?.addEventListener("click", () => {
      if (typeof callbacks.onReturnMemory === "function") callbacks.onReturnMemory();
    });
    summaryEl.querySelector("#cupReturnGamesBtn")?.addEventListener("click", () => {
      if (typeof callbacks.onReturnGames === "function") callbacks.onReturnGames();
    });
  }

  function renderTable(container) {
    stop();
    const m = activeAttempt;
    if (!m) return;
    const isFinal = m.status === "completed" || m.status === "timed_out" || m.status === "cancelled";
    if (!isFinal) saveAttemptId(m.id);

    const rows = m.rows || [];
    const statusLabel = uiPhase === "revealing"
      ? "Memorize the ball position…"
      : uiPhase === "covering"
        ? "Covering…"
        : uiPhase === "shuffling"
          ? "Watch carefully — shuffling!"
          : uiPhase === "selection"
            ? `Select 1 cup in ${rows.length === 1 ? "the row" : `each of the ${rows.length} rows`}`
            : m.status === "completed"
              ? "Reveal Complete"
              : "Time Expired";

    container.innerHTML = `
      <div class="dsa-cup-shell">
        <div class="dsa-number-rush-hud">
          <div class="dsa-number-rush-hud-group">
            <button type="button" class="dsa-memory-btn" id="cupExitBtn" style="padding:5px 11px;font-size:0.78rem;">Exit</button>
            <strong>Find the Ball · ${esc(m.difficulty)}</strong>
          </div>
          <span class="dsa-memory-badge is-live" id="cupPhaseBadge">${esc(statusLabel)}</span>
          <div class="dsa-number-rush-hud-group">
            <span class="dsa-number-rush-stat" id="cupTimerStat">${m.status === "ready" ? `${m.config?.overallTargetSec || 20}s` : "--s"}</span>
          </div>
        </div>

        <div class="dsa-cup-stage-perspective">
          <div class="dsa-cup-table" id="cupTable">
            ${rows.map(r => {
              const rev = (m.reveal || []).find(x => x.rowId === r.rowId);
              const rowCls = rev ? (rev.isCorrect ? "is-row-correct" : "is-row-incorrect") : "";
              const slots = rev ? rev.finalSlots : r.cups;
              const selSlot = rev ? rev.selectedSlot : (m.selections || []).find(s => s.rowId === r.rowId)?.selectedSlot;
              return `
                <div class="dsa-cup-row-track ${rowCls}" data-cup-row="${r.rowId}">
                  <span class="dsa-cup-row-label">ROW ${r.rowId}</span>
                  ${[0, 1, 2].map(s => `<div class="dsa-cup-slot-coaster" style="left:${slotXPercent(s)}%;"></div>`).join("")}
                  <div class="dsa-cup-ball" data-ball-row="${r.rowId}" style="left:50%;"></div>
                  ${slots.map(c => {
                    const isGolden = rev && c.cupId === rev.ballUnderCupId;
                    const isSelected = selSlot === c.slot;
                    return `
                      <button
                        type="button"
                        class="dsa-cup-actor ${isFinal ? "is-lifted" : ""} ${isGolden ? "is-golden" : ""} ${isSelected ? "is-selected" : ""}"
                        data-cup-id="${esc(c.cupId)}"
                        data-row-id="${r.rowId}"
                        data-slot="${c.slot}"
                        style="transform:translate3d(${slotXPercent(c.slot)}%, 0, 0);left:0;"
                        ${uiPhase !== "selection" || selSlot !== undefined ? "disabled" : ""}
                      >
                        <div class="dsa-cup-body-wrap">${cupSvgMarkup()}</div>
                      </button>
                    `;
                  }).join("")}
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div id="cupResultsMount" hidden></div>
      </div>
    `;

    // Position cup actors in pixels relative to row width so translate3d is smooth & exact
    const rowTracks = [...container.querySelectorAll("[data-cup-row]")];
    const positionRowCups = () => {
      for (const track of rowTracks) {
        const w = track.clientWidth || 320;
        track.querySelectorAll(".dsa-cup-actor").forEach(btn => {
          const slot = Number(btn.dataset.slot);
          const px = (slotXPercent(slot) / 100) * w;
          btn.style.transform = `translate3d(${px}px, 0, 0)`;
        });
      }
    };
    positionRowCups();

    container.querySelector("#cupExitBtn")?.addEventListener("click", async () => {
      if (activeAttempt && (activeAttempt.status === "ready" || activeAttempt.status === "selection")) {
        if (!window.confirm("Exit Find the Ball? Your current attempt will be cancelled.")) return;
        try {
          await apiCall(`/api/games/memory/find-the-ball/attempts/${encodeURIComponent(activeAttempt.id)}/cancel`, { method: "POST" });
        } catch { /* ignore */ }
        saveAttemptId(null);
      }
      stop();
      if (typeof callbacks.onReturnMemory === "function") callbacks.onReturnMemory();
    });

    if (isFinal) {
      // Position revealed balls at finalBallSlot
      for (const rev of m.reveal || []) {
        const track = container.querySelector(`[data-cup-row="${rev.rowId}"]`);
        const ball = track?.querySelector(`[data-ball-row="${rev.rowId}"]`);
        if (ball) {
          ball.style.left = `${slotXPercent(rev.finalBallSlot)}%`;
          ball.classList.add("is-visible");
        }
      }
      renderResultsSummary(container, m);
      return;
    }

    // Bind cup selection clicks
    container.querySelectorAll(".dsa-cup-actor").forEach(btn => {
      btn.addEventListener("click", async () => {
        if (uiPhase !== "selection" || selectInFlight || timeoutInFlight) return;
        const rId = Number(btn.dataset.rowId);
        const slot = Number(btn.dataset.slot);
        selectInFlight = true;
        try {
          const res = await apiCall(`/api/games/memory/find-the-ball/attempts/${encodeURIComponent(m.id)}/select`, {
            method: "POST",
            body: JSON.stringify({ rowId: rId, selectedSlot: slot })
          });
          activeAttempt = res.attempt;
          syncServerClock(activeAttempt);
          if (activeAttempt.status === "completed" || activeAttempt.status === "timed_out") {
            uiPhase = activeAttempt.status;
            renderTable(container);
          } else {
            // Lock just this row while waiting for other rows
            const track = container.querySelector(`[data-cup-row="${rId}"]`);
            track?.querySelectorAll(".dsa-cup-actor").forEach(b => {
              b.disabled = true;
              b.classList.toggle("is-selected", Number(b.dataset.slot) === slot);
            });
          }
        } catch (err) {
          if (typeof window.showToast === "function") window.showToast(err.message || "Could not record selection.", "error");
        } finally {
          selectInFlight = false;
        }
      });
    });

    // Timer loop (server-authoritative)
    async function triggerTimeout() {
      if (timeoutInFlight || !activeAttempt || activeAttempt.status !== "selection") return;
      timeoutInFlight = true;
      stop();
      try {
        const res = await apiCall(`/api/games/memory/find-the-ball/attempts/${encodeURIComponent(m.id)}/timeout`, { method: "POST" });
        activeAttempt = res.attempt;
        uiPhase = activeAttempt.status;
        renderTable(container);
      } catch { /* ignore */ } finally {
        timeoutInFlight = false;
      }
    }

    const startTimerLoop = () => {
      if (!activeAttempt?.endsAt) return;
      const timerEl = container.querySelector("#cupTimerStat");
      const endMs = new Date(activeAttempt.endsAt).getTime();
      const tick = () => {
        const rem = endMs - (Date.now() + serverOffsetMs);
        if (timerEl) {
          const sec = Math.max(0, Math.ceil(rem / 1000));
          timerEl.textContent = `${String(sec).padStart(2, "0")}s`;
          timerEl.classList.toggle("is-urgent", rem <= 5000);
        }
        if (rem <= 0) triggerTimeout();
      };
      tick();
      timerInterval = setInterval(tick, 250);
    };

    if (m.status === "selection" && uiPhase === "selection") {
      // Recovered from refresh directly into selection phase
      startTimerLoop();
      return;
    }

    // Run full animated sequence: revealing -> covering -> sequential shuffling -> begin (selection timer)
    (async () => {
      try {
        const isPlayableState = () => activeAttempt && (activeAttempt.status === "ready" || activeAttempt.status === "selection");
        if (!isPlayableState()) return;

        uiPhase = "revealing";
        const badge = container.querySelector("#cupPhaseBadge");
        if (badge) badge.textContent = "Memorize the ball position…";

        // Lift preview cups & show balls
        for (const r of activeAttempt.rows || []) {
          const track = container.querySelector(`[data-cup-row="${r.rowId}"]`);
          const ballCupId = r.previewBallCupId;
          const ballCup = r.cups.find(c => c.cupId === ballCupId);
          if (track && ballCup) {
            const ballEl = track.querySelector(`[data-ball-row="${r.rowId}"]`);
            if (ballEl) {
              ballEl.style.left = `${slotXPercent(ballCup.slot)}%`;
              ballEl.classList.add("is-visible");
            }
            track.querySelector(`[data-cup-id="${ballCupId}"]`)?.classList.add("is-lifted");
          }
        }

        await new Promise(r => setTimeout(r, activeAttempt.config?.previewMs || 1500));
        if (!isPlayableState()) return;

        uiPhase = "covering";
        if (badge) badge.textContent = "Covering…";
        container.querySelectorAll(".dsa-cup-actor").forEach(b => b.classList.remove("is-lifted"));
        await new Promise(r => setTimeout(r, 340));
        container.querySelectorAll(".dsa-cup-ball").forEach(b => b.classList.remove("is-visible"));

        if (!isPlayableState()) return;
        uiPhase = "shuffling";
        if (badge) badge.textContent = "Watch carefully — shuffling!";

        // Build per-row state and a single sequential swap queue across the entire board
        const SWAP_PAUSE_MS = 160;
        const rowAnimStates = (activeAttempt.rows || []).map(r => {
          const track = container.querySelector(`[data-cup-row="${r.rowId}"]`);
          const width = track?.clientWidth || 320;
          const slotMap = new Map(r.cups.map(c => [c.cupId, c.slot]));
          const elements = new Map();
          track?.querySelectorAll(".dsa-cup-actor").forEach(el => elements.set(el.dataset.cupId, el));
          return {
            rowId: r.rowId,
            width,
            slotMap,
            elements,
            swaps: r.swaps || []
          };
        });

        const swapQueue = [];
        const maxSteps = Math.max(0, ...rowAnimStates.map(rs => rs.swaps.length));
        for (let stepIdx = 0; stepIdx < maxSteps; stepIdx++) {
          for (const rs of rowAnimStates) {
            if (stepIdx < rs.swaps.length) {
              swapQueue.push({ rs, sw: rs.swaps[stepIdx] });
            }
          }
        }

        await new Promise(resolve => {
          if (swapQueue.length === 0) {
            resolve();
            return;
          }
          let queueIdx = 0;
          let stepStartTs = performance.now();
          let activePair = null;
          let settledCurrent = false;

          const frame = (nowTs) => {
            if (!isPlayableState()) {
              rafId = null;
              resolve();
              return;
            }
            if (queueIdx >= swapQueue.length) {
              rafId = null;
              resolve();
              return;
            }

            const { rs, sw } = swapQueue[queueIdx];
            if (!activePair) {
              let cupA = null;
              let cupB = null;
              for (const [cid, s] of rs.slotMap.entries()) {
                if (s === sw.slotA) cupA = cid;
                else if (s === sw.slotB) cupB = cid;
              }
              activePair = { cupA, cupB };
              settledCurrent = false;
            }

            const elapsed = nowTs - stepStartTs;
            const rawT = Math.min(1, elapsed / sw.durationMs);
            const t = easeInOutCubic(rawT);
            const xA = (slotXPercent(sw.slotA) / 100) * rs.width;
            const xB = (slotXPercent(sw.slotB) / 100) * rs.width;
            const arcPx = 22;
            const { cupA, cupB } = activePair;

            if (!settledCurrent && rawT < 1) {
              if (cupA && rs.elements.has(cupA)) {
                const elA = rs.elements.get(cupA);
                const x = xA + (xB - xA) * t;
                const y = sw.arcDir * arcPx * Math.sin(Math.PI * t);
                const sc = 1 + sw.arcDir * 0.08 * Math.sin(Math.PI * t);
                elA.style.zIndex = sw.arcDir > 0 ? "20" : "10";
                elA.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
              }
              if (cupB && rs.elements.has(cupB)) {
                const elB = rs.elements.get(cupB);
                const x = xB + (xA - xB) * t;
                const y = -sw.arcDir * arcPx * 0.75 * Math.sin(Math.PI * t);
                const sc = 1 - sw.arcDir * 0.05 * Math.sin(Math.PI * t);
                elB.style.zIndex = sw.arcDir > 0 ? "10" : "20";
                elB.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
              }
            } else if (!settledCurrent) {
              // Settle slots cleanly before starting the inter-swap pause
              if (cupA) {
                rs.slotMap.set(cupA, sw.slotB);
                const elA = rs.elements.get(cupA);
                if (elA) {
                  elA.dataset.slot = String(sw.slotB);
                  elA.style.zIndex = "12";
                  elA.style.transform = `translate3d(${xB.toFixed(1)}px, 0, 0)`;
                }
              }
              if (cupB) {
                rs.slotMap.set(cupB, sw.slotA);
                const elB = rs.elements.get(cupB);
                if (elB) {
                  elB.dataset.slot = String(sw.slotA);
                  elB.style.zIndex = "12";
                  elB.style.transform = `translate3d(${xA.toFixed(1)}px, 0, 0)`;
                }
              }
              settledCurrent = true;
            }

            const isLastSwap = queueIdx === swapQueue.length - 1;
            const stepTotalMs = sw.durationMs + (isLastSwap ? 0 : SWAP_PAUSE_MS);
            if (elapsed >= stepTotalMs) {
              queueIdx += 1;
              stepStartTs = nowTs;
              activePair = null;
              settledCurrent = false;
            }

            if (queueIdx < swapQueue.length) rafId = requestAnimationFrame(frame);
            else {
              rafId = null;
              resolve();
            }
          };
          rafId = requestAnimationFrame(frame);
        });

        if (!isPlayableState()) return;
        if (activeAttempt.status === "ready") {
          const begun = await apiCall(`/api/games/memory/find-the-ball/attempts/${encodeURIComponent(m.id)}/begin`, { method: "POST" });
          activeAttempt = begun.attempt;
          syncServerClock(activeAttempt);
        }
        startTimerLoop();

        if (!activeAttempt || activeAttempt.status !== "selection") return;
        uiPhase = "selection";
        if (badge) badge.textContent = `Select 1 cup in ${(activeAttempt.rows || []).length === 1 ? "the row" : `each of the ${activeAttempt.rows.length} rows`}`;
        container.querySelectorAll(".dsa-cup-actor").forEach(b => { b.disabled = false; });
      } catch { /* ignore */ }
    })();
  }

  async function tryResumeActive(container, cbs = {}) {
    try {
      const savedId = getSavedAttemptId();
      const data = savedId
        ? await apiCall(`/api/games/memory/find-the-ball/attempts/${encodeURIComponent(savedId)}`).catch(() => apiCall("/api/games/memory/find-the-ball/active"))
        : await apiCall("/api/games/memory/find-the-ball/active");
      const attempt = data?.attempt;
      if (attempt && attempt.status === "selection") {
        callbacks = cbs;
        activeAttempt = attempt;
        uiPhase = "selection";
        syncServerClock(attempt);
        renderTable(container);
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
    uiPhase = attempt.status === "ready" ? "revealing" : attempt.status;
    syncServerClock(attempt);
    renderTable(container);
  }

  window.DSAFindTheBall = {
    openIntro,
    mount,
    tryResumeActive,
    stop
  };
})();
