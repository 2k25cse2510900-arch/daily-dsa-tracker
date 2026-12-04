"use strict";

(function initDsaBattleUI() {
  let activeMatch = null;
  let editorInstance = null;
  let timerInterval = null;
  let onExitCallback = null;
  let currentLang = "python3";
  let draftByRound = new Map();
  let serverOffsetMs = 0;
  let visibilityHandler = null;
  let timeoutInFlight = false;

  const AI_SOLVE_MS = { Easy: 145000, Medium: 95000, Hard: 52000 };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stopBattleTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (visibilityHandler) {
      document.removeEventListener("visibilitychange", visibilityHandler);
      visibilityHandler = null;
    }
  }

  // Presentation-only pacing indicator for the opponent panel; never affects scoring or evaluation.
  function computeLocalAiProgress(difficulty, startedAt) {
    const targetMs = AI_SOLVE_MS[difficulty] || 95000;
    const elapsedMs = Math.max(0, (Date.now() + serverOffsetMs) - new Date(startedAt).getTime());
    const pct = Math.min(100, Math.round((elapsedMs / targetMs) * 100));
    const status = elapsedMs >= targetMs
      ? "Solution Locked Until Reveal"
      : elapsedMs > 12000
        ? "Preparing Solution (Locked)"
        : "Simulated Opponent Active";
    return { pct, status, simulated: true };
  }

  function syncServerClock(match) {
    if (match?.serverNow) {
      const serverMs = new Date(match.serverNow).getTime();
      if (Number.isFinite(serverMs)) serverOffsetMs = serverMs - Date.now();
    }
  }

  function formatTimer(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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

  function renderMatchView(container) {
    stopBattleTimer();
    const m = activeMatch;
    if (!m) return;
    const roundIdx = m.currentRoundIndex || 0;
    const round = m.rounds?.[roundIdx];
    if (!round) return;
    const problem = round.problem;
    const isRevealed = round.status === "revealed";
    const isMatchCompleted = m.status === "completed";

    if (!draftByRound.has(roundIdx)) {
      if (round.pendingSubmission?.code) {
        draftByRound.set(roundIdx, {
          lang: round.pendingSubmission.language || currentLang,
          code: round.pendingSubmission.code
        });
      } else {
        const starter = problem?.starterCode?.[currentLang] || problem?.starterCode?.python3 || "";
        draftByRound.set(roundIdx, { lang: currentLang, code: starter });
      }
    }
    const draft = draftByRound.get(roundIdx);
    currentLang = draft.lang;

    const winnerBanner = isRevealed ? `
      <div class="dsa-battle-reveal-banner">
        <div>
          <strong>${round.winner === "user" ? "Round Victory — You Won!" : round.winner === "ai" ? "AI Won This Round" : round.winner === "cancelled" ? "Round Cancelled — Sandbox Unavailable" : "Round Draw"}</strong>
          <p style="margin:4px 0 0;font-size:0.84rem;opacity:0.9;">${esc(round.efficiencyExplanation || "")}</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          ${!isMatchCompleted
            ? `<button type="button" class="btn btn-primary" id="dsaBattleNextRoundBtn">Next Round (${roundIdx + 2}/3) &#8594;</button>`
            : `<button type="button" class="btn btn-light" id="dsaBattleBackToHubBtn">Back to Games Hub</button>`}
        </div>
      </div>
    ` : "";

    const matchSummary = isMatchCompleted ? `
      <section class="dsa-battle-problem-bar" aria-label="Match Summary">
        <span class="dsa-games-kicker">MATCH COMPLETE</span>
        <h3 style="margin:0;color:#ffd978;">
          ${m.matchWinner === "user" ? "🏆 Victory! You defeated the AI!" : m.matchWinner === "ai" ? "🤖 AI Opponent Won the Match" : "🤝 Match Ended in a Draw"}
          · Final Score: ${m.userTotalScore} vs ${m.aiTotalScore}
        </h3>
        <div class="dsa-battle-samples">
          ${m.rounds.map(r => `
            <div class="dsa-battle-sample-box">
              <strong>Round ${r.roundNumber}: ${esc(r.problem?.title)}</strong>
              <div>You: ${r.userSubmission?.score?.totalPoints ?? 0} pts (${r.userSubmission?.passedCount ?? 0}/${r.userSubmission?.totalCount ?? 0} passed)</div>
              <div>AI: ${r.aiSubmission?.score?.totalPoints ?? 0} pts (${r.aiSubmission?.passedCount ?? 0}/${r.aiSubmission?.totalCount ?? 0} passed)</div>
              <div>Winner: ${r.winner === "user" ? "You" : r.winner === "ai" ? "AI" : "Draw"}</div>
            </div>
          `).join("")}
        </div>
      </section>
    ` : "";

    container.innerHTML = `
      <div class="dsa-battle-shell">
        <div class="dsa-battle-hud">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <button type="button" class="btn btn-light btn-sm" id="dsaBattleExitBtn">&#8592; Games Hub</button>
            <span class="dsa-games-badge is-live">ROUND ${round.roundNumber} / ${m.rounds.length}</span>
            <span class="dsa-games-badge is-soon">AI: ${esc(m.difficulty.toUpperCase())}</span>
          </div>
          <div class="dsa-battle-timer" id="dsaBattleTimer" aria-live="off">--:--</div>
        </div>

        ${winnerBanner}
        ${matchSummary}

        <section class="dsa-battle-problem-bar" aria-label="Problem Statement">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <span class="dsa-games-kicker">${esc(problem.topic)} · ${esc(problem.difficulty)}</span>
              <h2 style="margin:2px 0 0;font-size:1.25rem;">${esc(problem.title)}</h2>
            </div>
            <small style="opacity:0.78;">Constraints: ${esc(problem.constraints)}</small>
          </div>
          <p style="margin:0;font-size:0.88rem;line-height:1.45;">${esc(problem.statement)}</p>
          <div class="dsa-battle-samples">
            ${(problem.sampleCases || []).map((sc, i) => `
              <div class="dsa-battle-sample-box">
                <strong>Sample ${i + 1}</strong>
                <div>Input:\n${esc(sc.input)}</div>
                <div>Expected:\n${esc(sc.expectedOutput)}</div>
              </div>
            `).join("")}
          </div>
        </section>

        <!-- EXACT POSITIONING: LEFT = Player B (AI), RIGHT = Player A (User) -->
        <div class="dsa-battle-arena-grid">
          <!-- LEFT SIDE: PLAYER B (AI OPPONENT) -->
          <section class="dsa-battle-side is-ai" id="dsaBattleLeftSide" aria-label="Player B AI Opponent">
            <div class="dsa-battle-player-header">
              <div class="dsa-battle-player-id">
                <div class="dsa-battle-avatar-stage" id="dsaBattleAiAvatar"></div>
                <div>
                  <span class="dsa-games-kicker">PLAYER B · AI OPPONENT</span>
                  <h3 style="margin:0;font-size:1.05rem;">${esc(m.playerB.name)}</h3>
                  <small id="dsaBattleAiHeaderStatus" style="opacity:0.78;">${esc(round.aiProgress?.status || "Active")}</small>
                </div>
              </div>
              <div class="dsa-battle-score-box">
                <small style="opacity:0.7;">SCORE</small>
                <strong>${m.aiTotalScore}</strong>
              </div>
            </div>

            ${!isRevealed ? `
              <div class="dsa-battle-locked-cover" id="dsaBattleAiLockedPanel" role="status">
                <div class="dsa-battle-locked-icon" aria-hidden="true">🔒</div>
                <strong>Opponent Code Locked</strong>
                <p style="margin:0;font-size:0.84rem;max-width:300px;opacity:0.85;">
                  AI solution is sealed on the server during the active round and will reveal when both sides finalize or the timer ends.
                </p>
                <div class="dsa-battle-progress-bar">
                  <div class="dsa-battle-progress-fill" id="dsaBattleAiProgressFill" style="width:${round.aiProgress?.progressPercent || 15}%"></div>
                </div>
                <small id="dsaBattleAiProgressStatus" style="opacity:0.72;">${esc(round.aiProgress?.status || "Solving…")}</small>
              </div>
            ` : `
              <div class="dsa-battle-output">
                <strong>AI Score: ${round.aiSubmission?.score?.totalPoints ?? 0}/100</strong>
                · Tests: ${round.aiSubmission?.passedCount ?? 0}/${round.aiSubmission?.totalCount ?? 0}
                · ${esc(round.aiSubmission?.complexityNote || "")}
              </div>
              <pre class="dsa-battle-code-readonly">${esc(round.aiSubmission?.code || "")}</pre>
            `}
          </section>

          <!-- RIGHT SIDE: PLAYER A (USER) -->
          <section class="dsa-battle-side is-user" id="dsaBattleRightSide" aria-label="Player A User">
            <div class="dsa-battle-player-header">
              <div class="dsa-battle-player-id">
                <div class="dsa-battle-avatar-stage" id="dsaBattleUserAvatar"></div>
                <div>
                  <span class="dsa-games-kicker">PLAYER A · YOU</span>
                  <h3 style="margin:0;font-size:1.05rem;">${esc(m.playerA.name)}</h3>
                  <small style="opacity:0.78;">${isRevealed ? "Submitted & Scored" : "Coding Active"}</small>
                </div>
              </div>
              <div class="dsa-battle-score-box">
                <small style="opacity:0.7;">SCORE</small>
                <strong>${m.userTotalScore}</strong>
              </div>
            </div>

            <div class="dsa-battle-editor-toolbar">
              <label style="display:inline-flex;align-items:center;gap:8px;font-size:0.82rem;">
                <span>Language</span>
                <select id="dsaBattleLangSelect" ${isRevealed ? "disabled" : ""}>
                  <option value="python3" ${currentLang === "python3" ? "selected" : ""}>Python 3</option>
                  <option value="javascript" ${currentLang === "javascript" ? "selected" : ""}>JavaScript (Node)</option>
                  <option value="java" ${currentLang === "java" ? "selected" : ""}>Java</option>
                  <option value="cpp" ${currentLang === "cpp" ? "selected" : ""}>C++</option>
                </select>
              </label>
              <button type="button" class="btn btn-light btn-sm" id="dsaBattleClearCodeBtn" ${isRevealed ? "disabled" : ""}>Clear Code</button>
            </div>

            <div id="dsaBattleEditorMount"></div>

            <div class="dsa-battle-actions">
              <button type="button" class="btn btn-light" id="dsaBattleRunBtn" ${isRevealed ? "disabled" : ""}>Run Sample Tests</button>
              <button type="button" class="btn btn-primary" id="dsaBattleSubmitBtn" ${isRevealed ? "disabled" : ""}>Submit Solution</button>
            </div>

            <div class="dsa-battle-output" id="dsaBattleOutput">
              ${isRevealed
                ? `<strong>Your Score: ${round.userSubmission?.score?.totalPoints ?? 0}/100</strong> · Correctness: ${round.userSubmission?.score?.correctnessPoints ?? 0}/60 · Efficiency: ${round.userSubmission?.score?.efficiencyPoints ?? 0}/20 · Runtime: ${round.userSubmission?.score?.runtimePoints ?? 0}/10 · Speed: ${round.userSubmission?.score?.speedPoints ?? 0}/10`
                : round.pendingSubmission
                  ? (round.pendingSubmission.status === "pending_evaluation"
                      ? `<strong>Submission accepted</strong> (${esc(round.pendingSubmission.submissionId)}). Evaluation is in progress…`
                      : `<strong>Submission accepted</strong> (${esc(round.pendingSubmission.submissionId)}), but evaluation failed: ${esc(round.pendingSubmission.lastError || "Sandbox unavailable")}. Click <em>Submit Solution</em> to retry.`)
                  : "Run sample tests to verify your code before submitting."}
            </div>
          </section>
        </div>
      </div>
    `;

    // Mount 3D CharacterVerse characters on both sides
    window.DSAGamesCharacterUI?.mountGameCharacter(container.querySelector("#dsaBattleAiAvatar"), m.playerB.appearance, "battle-ai");
    window.DSAGamesCharacterUI?.mountGameCharacter(container.querySelector("#dsaBattleUserAvatar"), m.playerA.appearance, "battle-user");

    // Mount syntax-highlighted editor
    const editorMount = container.querySelector("#dsaBattleEditorMount");
    editorInstance = window.DSABattleEditor.createBattleEditor(editorMount, {
      language: currentLang,
      code: isRevealed ? (round.userSubmission?.code || "") : draft.code,
      onChange: val => {
        draftByRound.set(roundIdx, { lang: currentLang, code: val });
      }
    });
    if (isRevealed) editorInstance.setReadOnly(true);

    // Event bindings
    container.querySelector("#dsaBattleExitBtn")?.addEventListener("click", () => {
      stopBattleTimer();
      window.DSAGamesCharacterUI?.unmountAllGameCharacters();
      if (typeof onExitCallback === "function") onExitCallback();
    });
    container.querySelector("#dsaBattleBackToHubBtn")?.addEventListener("click", () => {
      stopBattleTimer();
      window.DSAGamesCharacterUI?.unmountAllGameCharacters();
      if (typeof onExitCallback === "function") onExitCallback();
    });

    container.querySelector("#dsaBattleLangSelect")?.addEventListener("change", e => {
      currentLang = e.target.value;
      const nextStarter = problem?.starterCode?.[currentLang] || "";
      draftByRound.set(roundIdx, { lang: currentLang, code: nextStarter });
      editorInstance.setLanguage(currentLang);
      editorInstance.setValue(nextStarter);
    });

    container.querySelector("#dsaBattleClearCodeBtn")?.addEventListener("click", () => {
      if (window.confirm("Clear your editor code and restore starter template?")) {
        const starter = problem?.starterCode?.[currentLang] || "";
        draftByRound.set(roundIdx, { lang: currentLang, code: starter });
        editorInstance.setValue(starter);
      }
    });

    container.querySelector("#dsaBattleRunBtn")?.addEventListener("click", async () => {
      const outEl = container.querySelector("#dsaBattleOutput");
      const btn = container.querySelector("#dsaBattleRunBtn");
      if (btn.disabled) return;
      const origLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Running…";
      outEl.textContent = "Running sample test cases…";
      try {
        const res = await apiCall(`/api/games/battle/matches/${encodeURIComponent(m.id)}/run`, {
          method: "POST",
          body: JSON.stringify({ language: currentLang, sourceCode: editorInstance.getValue() })
        });
        const timeText = res.avgRuntimeMs ? ` · Avg ${res.avgRuntimeMs} ms` : "";
        outEl.innerHTML = `<strong>Sample Results: ${res.passedCount}/${res.totalCount} passed${timeText}</strong>` +
          (res.results || []).map(r => {
            const detail = r.passed
              ? "✓ Passed"
              : r.compileOutput
                ? `✕ Compile Error: ${esc(r.compileOutput)}`
                : r.error
                  ? `✕ ${esc(r.status)}: ${esc(r.error)}`
                  : `✕ ${esc(r.status)} (got "${esc(r.actualOutput)}", expected "${esc(r.expectedOutput)}")`;
            return `<div>Case ${r.index}: ${detail}</div>`;
          }).join("");
      } catch (err) {
        outEl.textContent = err.message || "Could not run sample tests.";
      } finally {
        btn.disabled = false;
        btn.textContent = origLabel;
      }
    });

    container.querySelector("#dsaBattleSubmitBtn")?.addEventListener("click", async () => {
      const btn = container.querySelector("#dsaBattleSubmitBtn");
      const runBtn = container.querySelector("#dsaBattleRunBtn");
      const outEl = container.querySelector("#dsaBattleOutput");
      if (btn.disabled) return;
      const origLabel = btn.textContent;
      btn.disabled = true;
      if (runBtn) runBtn.disabled = true;
      btn.textContent = "Submitting…";
      outEl.textContent = "Evaluating against sample + hidden test cases…";
      try {
        const data = await apiCall(`/api/games/battle/matches/${encodeURIComponent(m.id)}/submit`, {
          method: "POST",
          body: JSON.stringify({ language: currentLang, sourceCode: editorInstance.getValue() })
        });
        activeMatch = data.match;
        syncServerClock(activeMatch);
        renderMatchView(container);
      } catch (err) {
        outEl.textContent = err.message || "Submission failed.";
        btn.disabled = false;
        if (runBtn) runBtn.disabled = false;
        btn.textContent = origLabel;
      }
    });

    container.querySelector("#dsaBattleNextRoundBtn")?.addEventListener("click", async () => {
      try {
        const data = await apiCall(`/api/games/battle/matches/${encodeURIComponent(m.id)}/next`, { method: "POST", body: "{}" });
        activeMatch = data.match;
        renderMatchView(container);
      } catch (err) {
        if (typeof window.showToast === "function") window.showToast(err.message, "error");
      }
    });

    // Server-authoritative countdown timer + AI progress milestones + background-tab sync
    const timerEl = container.querySelector("#dsaBattleTimer");
    const aiHdrStatus = container.querySelector("#dsaBattleAiHeaderStatus");
    const aiProgFill = container.querySelector("#dsaBattleAiProgressFill");
    const aiProgStatus = container.querySelector("#dsaBattleAiProgressStatus");

    const triggerTimeoutFinalize = async () => {
      if (timeoutInFlight) return;
      timeoutInFlight = true;
      const outEl = container.querySelector("#dsaBattleOutput");
      if (outEl) outEl.textContent = "Time expired — finalizing round and revealing results…";
      try {
        const data = await apiCall(`/api/games/battle/matches/${encodeURIComponent(m.id)}/timeout`, {
          method: "POST",
          body: JSON.stringify({ language: currentLang, sourceCode: editorInstance?.getValue() || "" })
        });
        activeMatch = data.match;
        syncServerClock(activeMatch);
        renderMatchView(container);
      } catch (err) {
        if (outEl) {
          outEl.innerHTML = `<strong>Round Finalization Delayed:</strong> ${esc(err.message || "Could not finalize round.")} <button type="button" class="btn btn-light btn-sm" id="dsaBattleRetryTimeoutBtn" style="margin-left:8px;">Retry Finalization</button>`;
          container.querySelector("#dsaBattleRetryTimeoutBtn")?.addEventListener("click", () => {
            timeoutInFlight = false;
            triggerTimeoutFinalize();
          });
        }
      } finally {
        timeoutInFlight = false;
      }
    };

    if (isRevealed || !round.endsAt) {
      if (timerEl) timerEl.textContent = isRevealed ? "REVEALED" : "00:00";
    } else {
      const tick = async () => {
        const rem = new Date(round.endsAt).getTime() - (Date.now() + serverOffsetMs);
        if (timerEl) timerEl.textContent = formatTimer(rem);
        const aiProg = computeLocalAiProgress(m.difficulty, round.startedAt || m.createdAt);
        if (aiHdrStatus) aiHdrStatus.textContent = aiProg.status;
        if (aiProgFill) aiProgFill.style.width = `${aiProg.pct}%`;
        if (aiProgStatus) aiProgStatus.textContent = aiProg.status;
        if (rem <= 0) {
          stopBattleTimer();
          await triggerTimeoutFinalize();
        }
      };
      visibilityHandler = async () => {
        if (!document.hidden && activeMatch?.id) {
          try {
            const refreshed = await apiCall(`/api/games/battle/matches/${encodeURIComponent(activeMatch.id)}`);
            if (refreshed?.match) {
              activeMatch = refreshed.match;
              syncServerClock(activeMatch);
              if (activeMatch.rounds?.[activeMatch.currentRoundIndex || 0]?.status === "revealed") {
                renderMatchView(container);
              }
            }
          } catch {}
        }
      };
      document.addEventListener("visibilitychange", visibilityHandler);
      tick();
      timerInterval = setInterval(tick, 1000);
    }
  }

  function mountBattle(container, match, { onExit } = {}) {
    activeMatch = match;
    syncServerClock(match);
    draftByRound = new Map();
    currentLang = match?.language || "python3";
    onExitCallback = onExit || null;
    renderMatchView(container);
  }

  window.DSABattleUI = { mountBattle, stopBattleTimer };
})();
