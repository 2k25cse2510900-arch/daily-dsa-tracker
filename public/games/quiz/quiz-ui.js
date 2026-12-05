"use strict";

(function initDsaQuizUI() {
  const ACTIVE_ATTEMPT_STORAGE_KEY = "dsaQuizActiveAttemptId";
  let activeAttempt = null;
  let selectedOptionIndex = null;
  let timerInterval = null;
  let visibilityHandler = null;
  let serverOffsetMs = 0;
  let timeoutInFlight = false;
  let submitInFlight = false;
  let exitHandler = null;
  let playAgainHandler = null;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightQuizCode(code) {
    let html = esc(code);
    html = html.replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span class="dsa-quiz-tok-cmt">$1</span>');
    html = html.replace(/(&quot;[^&\n]*&quot;|&#39;[^&\n]*&#39;|'[^'\n]*')/g, '<span class="dsa-quiz-tok-str">$1</span>');
    html = html.replace(/\b(def|return|if|elif|else|for|while|in|import|from|class|public|static|void|int|boolean|String|vector|const|let|var|function|using|namespace|std|auto|true|false|True|False|None|null|max|min|range|len|print|console)\b/g, '<span class="dsa-quiz-tok-kw">$1</span>');
    html = html.replace(/\b(\d+)\b/g, '<span class="dsa-quiz-tok-num">$1</span>');
    return html;
  }

  function syncServerClock(attempt) {
    if (attempt?.serverNow) {
      const sMs = new Date(attempt.serverNow).getTime();
      if (Number.isFinite(sMs)) serverOffsetMs = sMs - Date.now();
    }
  }

  function stopQuizTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (visibilityHandler) {
      document.removeEventListener("visibilitychange", visibilityHandler);
      visibilityHandler = null;
    }
  }

  async function apiCall(url, options = {}) {
    if (typeof window.apiRequest === "function") {
      return window.apiRequest(url, options);
    }
    const res = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function formatSeconds(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    return `${String(sec).padStart(2, "0")}s`;
  }

  function formatDuration(ms) {
    const totalSec = Math.max(1, Math.round((Number(ms) || 0) / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  function saveActiveAttemptId(id) {
    try {
      if (id) sessionStorage.setItem(ACTIVE_ATTEMPT_STORAGE_KEY, id);
      else sessionStorage.removeItem(ACTIVE_ATTEMPT_STORAGE_KEY);
    } catch { /* ignore */ }
  }

  function getSavedAttemptId() {
    try {
      return sessionStorage.getItem(ACTIVE_ATTEMPT_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  async function tryResumeActiveQuiz(container, { onExit, onPlayAgain } = {}) {
    try {
      const savedId = getSavedAttemptId();
      const data = savedId
        ? await apiCall(`/api/games/quiz/attempts/${encodeURIComponent(savedId)}`).catch(() => apiCall("/api/games/quiz/active"))
        : await apiCall("/api/games/quiz/active");
      const attempt = data?.attempt;
      if (attempt && attempt.status === "active") {
        mountQuiz(container, attempt, { onExit, onPlayAgain });
        return true;
      }
      saveActiveAttemptId(null);
      return false;
    } catch {
      return false;
    }
  }

  async function openQuizIntroModal(container, hubState, { onExit, onPlayAgain } = {}) {
    const existingModal = container.querySelector("#dsaQuizIntroModal");
    if (existingModal) existingModal.remove();

    const modal = document.createElement("div");
    modal.id = "dsaQuizIntroModal";
    modal.className = "dsa-games-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");

    let difficulty = "Medium";
    let mode = "mixed";
    let selectedTopic = "Arrays";
    let availability = null;

    const quizGame = (hubState?.games || []).find(g => g.id === "dsa-quiz") || {};
    const fee = Number(quizGame.entryFee ?? 0);
    const feeText = fee === 0 ? "Free (0 Coins)" : `${fee} Coins`;
    const topics = quizGame.topics || ["Arrays", "Strings", "Hashing", "Two Pointers", "Binary Search", "Sorting", "Stack and Queue", "Linked Lists", "Recursion", "Trees", "Graphs", "Dynamic Programming"];

    modal.innerHTML = `
      <div class="dsa-games-modal-backdrop" id="dsaQuizIntroBackdrop"></div>
      <div class="dsa-quiz-modal-dialog">
        <button type="button" class="dsa-games-modal-close" id="dsaQuizIntroCloseBtn" aria-label="Close" style="background:#FFF2DC;color:#36291D;border:1px solid #E8DCCE;">&times;</button>
        <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:14px;">
          <div class="dsa-quiz-avatar-stage is-large" id="dsaQuizIntroCharMount" aria-label="Equipped Character"></div>
          <div style="flex:1;min-width:220px;">
            <span class="dsa-quiz-pill is-primary">DSA GAMES · PHASE 2</span>
            <h2 style="margin:8px 0 4px;font-size:1.55rem;color:#36291D;">DSA Quiz</h2>
            <p style="margin:0;color:#746354;font-size:0.94rem;font-weight:600;">Challenge Your Mind. Master DSA.</p>
          </div>
        </div>

        <div class="dsa-quiz-config-grid" style="margin-bottom:14px;">
          <div class="dsa-quiz-stat-box"><small>Questions</small><strong>10 MCQs</strong></div>
          <div class="dsa-quiz-stat-box"><small>Time / Question</small><strong>30 Sec</strong></div>
          <div class="dsa-quiz-stat-box"><small>Max Score</small><strong>100 Pts</strong></div>
          <div class="dsa-quiz-stat-box"><small>Entry / Balance</small><strong>${esc(feeText)} · ${Number(hubState?.coins || 0)}</strong></div>
        </div>

        <p style="margin:0 0 12px;font-size:0.82rem;color:#746354;">
          10 points per correct answer · No negative marking · No speed bonus · Answers &amp; explanations reveal after completion.
        </p>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <strong style="display:block;font-size:0.78rem;color:#746354;margin-bottom:6px;">DIFFICULTY</strong>
            <div class="dsa-quiz-chip-row" id="dsaQuizDiffRow">
              ${["Easy", "Medium", "Hard"].map(d => `<button type="button" class="dsa-quiz-chip ${d === difficulty ? "is-active" : ""}" data-qz-diff="${d}">${d}</button>`).join("")}
            </div>
          </div>

          <div>
            <strong style="display:block;font-size:0.78rem;color:#746354;margin-bottom:6px;">QUIZ MODE</strong>
            <div class="dsa-quiz-chip-row" id="dsaQuizModeRow">
              <button type="button" class="dsa-quiz-chip is-active" data-qz-mode="mixed">Mixed Topics</button>
              <button type="button" class="dsa-quiz-chip" data-qz-mode="topic">Choose a Topic</button>
            </div>
          </div>

          <div id="dsaQuizTopicPickerWrap" hidden>
            <strong style="display:block;font-size:0.78rem;color:#746354;margin-bottom:6px;">SELECT TOPIC</strong>
            <select class="dsa-quiz-select" id="dsaQuizTopicSelect">
              ${topics.map(t => `<option value="${esc(t)}" ${t === selectedTopic ? "selected" : ""}>${esc(t)}</option>`).join("")}
            </select>
          </div>

          <div id="dsaQuizAvailStatus" class="dsa-quiz-alert is-ok">Checking published question availability…</div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
          <button type="button" class="dsa-quiz-btn" id="dsaQuizIntroCancelBtn">Cancel</button>
          <button type="button" class="dsa-quiz-btn is-primary" id="dsaQuizStartBtn" disabled>Start Quiz</button>
        </div>
      </div>
    `;

    container.appendChild(modal);
    window.DSAGamesCharacterUI?.mountGameCharacter(
      modal.querySelector("#dsaQuizIntroCharMount"),
      hubState?.character?.appearance,
      "quiz-intro"
    );

    const closeModal = () => modal.remove();
    modal.querySelector("#dsaQuizIntroCloseBtn")?.addEventListener("click", closeModal);
    modal.querySelector("#dsaQuizIntroCancelBtn")?.addEventListener("click", closeModal);
    modal.querySelector("#dsaQuizIntroBackdrop")?.addEventListener("click", closeModal);

    const availEl = modal.querySelector("#dsaQuizAvailStatus");
    const startBtn = modal.querySelector("#dsaQuizStartBtn");
    const topicWrap = modal.querySelector("#dsaQuizTopicPickerWrap");
    const topicSelect = modal.querySelector("#dsaQuizTopicSelect");

    async function refreshAvailability() {
      startBtn.disabled = true;
      availEl.className = "dsa-quiz-alert is-ok";
      availEl.textContent = "Checking published question availability…";
      try {
        const qs = new URLSearchParams({ difficulty, mode, ...(mode === "topic" ? { topic: selectedTopic } : {}) });
        availability = await apiCall(`/api/games/quiz/availability?${qs.toString()}`);
        if (availability.available) {
          availEl.className = "dsa-quiz-alert is-ok";
          availEl.textContent = `Ready: ${availability.publishedCount} published ${difficulty} question(s) available${mode === "topic" ? ` for ${selectedTopic}` : " across DSA topics"}.`;
          startBtn.disabled = false;
        } else {
          availEl.className = "dsa-quiz-alert";
          availEl.textContent = availability.reason || "Insufficient published questions for this configuration.";
          startBtn.disabled = true;
        }
      } catch (err) {
        availEl.className = "dsa-quiz-alert";
        availEl.textContent = err.message || "Could not verify question bank availability.";
        startBtn.disabled = true;
      }
    }

    modal.querySelectorAll("[data-qz-diff]").forEach(btn => {
      btn.addEventListener("click", () => {
        difficulty = btn.dataset.qzDiff;
        modal.querySelectorAll("[data-qz-diff]").forEach(b => b.classList.toggle("is-active", b === btn));
        refreshAvailability();
      });
    });

    modal.querySelectorAll("[data-qz-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.qzMode;
        modal.querySelectorAll("[data-qz-mode]").forEach(b => b.classList.toggle("is-active", b === btn));
        topicWrap.hidden = mode !== "topic";
        refreshAvailability();
      });
    });

    topicSelect?.addEventListener("change", () => {
      selectedTopic = topicSelect.value;
      refreshAvailability();
    });

    startBtn?.addEventListener("click", async () => {
      startBtn.disabled = true;
      startBtn.textContent = "Preparing Quiz…";
      try {
        const idempotencyKey = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, "");
        const res = await apiCall("/api/games/quiz/attempts", {
          method: "POST",
          body: JSON.stringify({
            difficulty,
            mode,
            topic: mode === "topic" ? selectedTopic : null,
            idempotencyKey
          })
        });
        closeModal();
        mountQuiz(container, res.attempt, { onExit, onPlayAgain });
      } catch (err) {
        availEl.className = "dsa-quiz-alert";
        availEl.textContent = err.message || "Could not start quiz.";
        startBtn.disabled = false;
        startBtn.textContent = "Start Quiz";
      }
    });

    refreshAvailability();
  }

  function renderResultsScreen(container) {
    stopQuizTimer();
    saveActiveAttemptId(null);
    const m = activeAttempt;
    const reviewList = m.review || [];
    const prettyChar = (m.player?.appearance?.equippedCharacterId || "rogue-hooded")
      .split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    container.innerHTML = `
      <div class="dsa-quiz-root">
        <div class="dsa-quiz-hud">
          <div class="dsa-quiz-hud-left">
            <button type="button" class="dsa-quiz-btn is-sm" id="dsaQuizResultsBackBtn">&#8592; Return to Games Hub</button>
            <span class="dsa-quiz-pill is-primary">QUIZ COMPLETE</span>
            <span class="dsa-quiz-pill">${esc(m.difficulty)} · ${m.mode === "topic" ? esc(m.topic) : "Mixed Topics"}</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="dsa-quiz-btn is-sm" id="dsaQuizJumpReviewBtn">Review All Answers</button>
            <button type="button" class="dsa-quiz-btn is-primary is-sm" id="dsaQuizPlayAgainBtn">Play Again</button>
          </div>
        </div>

        <section class="dsa-quiz-results-hero" aria-label="Quiz Results Summary">
          <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
            <div class="dsa-quiz-avatar-stage is-large" id="dsaQuizResultCharMount" aria-label="Equipped Character"></div>
            <div>
              <span class="dsa-quiz-pill" style="margin-bottom:6px;">${esc(prettyChar)}</span>
              <h2 style="margin:4px 0 6px;color:#36291D;">Final Score: ${m.score} / ${m.maxScore}</h2>
              <p style="margin:0;color:#746354;font-size:0.94rem;max-width:520px;">${esc(m.summaryMessage)}</p>
            </div>
          </div>
          <div class="dsa-quiz-score-circle">
            <strong>${m.accuracy}%</strong>
            <span>Accuracy</span>
          </div>
        </section>

        <div class="dsa-quiz-config-grid">
          <div class="dsa-quiz-stat-box"><small>Correct</small><strong style="color:#2E7D32;">${m.correctCount}</strong></div>
          <div class="dsa-quiz-stat-box"><small>Incorrect</small><strong style="color:#C62828;">${m.incorrectCount}</strong></div>
          <div class="dsa-quiz-stat-box"><small>Unanswered</small><strong>${m.unansweredCount}</strong></div>
          <div class="dsa-quiz-stat-box"><small>Time Taken</small><strong>${formatDuration(m.totalTimeMs)}</strong></div>
        </div>

        <section class="dsa-quiz-card" aria-label="Topic Performance">
          <h3 style="margin:0;font-size:1rem;">Topic Performance</h3>
          <div class="dsa-quiz-chip-row">
            ${(m.topicBreakdown || []).map(tb => `
              <span class="dsa-quiz-pill">${esc(tb.topic)}: ${tb.correct}/${tb.total} (${tb.accuracy}%)</span>
            `).join("")}
          </div>
        </section>

        <section class="dsa-quiz-card" id="dsaQuizReviewSection" aria-label="Full Answer Review">
          <h3 style="margin:0;font-size:1.05rem;">Full Answer Review (${reviewList.length} Questions)</h3>
          <div class="dsa-quiz-review-list">
            ${reviewList.map(item => {
              const cls = item.status === "correct" ? "is-correct" : item.status === "incorrect" ? "is-incorrect" : "is-unanswered";
              const badge = item.status === "correct" ? "✓ Correct (+10)" : item.status === "incorrect" ? "✕ Incorrect (0)" : "⏱ Unanswered (0)";
              const userChoice = item.selectedIndex !== null ? `${["A", "B", "C", "D"][item.selectedIndex]}. ${item.options[item.selectedIndex]}` : "No answer recorded";
              const correctChoice = `${["A", "B", "C", "D"][item.correctIndex]}. ${item.options[item.correctIndex]}`;
              return `
                <article class="dsa-quiz-review-item ${cls}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <span class="dsa-quiz-pill">Q${String(item.questionNumber).padStart(2, "0")} · ${esc(item.typeLabel)} · ${esc(item.topic)}</span>
                    <strong>${badge}</strong>
                  </div>
                  <p style="margin:0;font-weight:700;">${esc(item.statement)}</p>
                  ${item.codeSnippet ? `
                    <div class="dsa-quiz-code-wrap">
                      ${item.language ? `<span class="dsa-quiz-code-lang">${esc(item.language)}</span>` : ""}
                      <pre class="dsa-quiz-code-pre">${highlightQuizCode(item.codeSnippet)}</pre>
                    </div>
                  ` : ""}
                  <div style="font-size:0.86rem;display:flex;flex-direction:column;gap:4px;">
                    <div><strong>Your Answer:</strong> ${esc(userChoice)}</div>
                    <div><strong>Correct Answer:</strong> ${esc(correctChoice)}</div>
                    <div style="color:#4E3D2E;margin-top:4px;"><strong>Explanation:</strong> ${esc(item.explanation)}</div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        </section>
      </div>
    `;

    window.DSAGamesCharacterUI?.mountGameCharacter(
      container.querySelector("#dsaQuizResultCharMount"),
      m.player?.appearance,
      "quiz-results"
    );

    container.querySelector("#dsaQuizResultsBackBtn")?.addEventListener("click", () => {
      window.DSAGamesCharacterUI?.unmountAllGameCharacters();
      if (typeof exitHandler === "function") exitHandler();
    });
    container.querySelector("#dsaQuizPlayAgainBtn")?.addEventListener("click", () => {
      window.DSAGamesCharacterUI?.unmountAllGameCharacters();
      if (typeof playAgainHandler === "function") playAgainHandler();
      else if (typeof exitHandler === "function") exitHandler();
    });
    container.querySelector("#dsaQuizJumpReviewBtn")?.addEventListener("click", () => {
      container.querySelector("#dsaQuizReviewSection")?.scrollIntoView({ behavior: "smooth" });
    });
  }

  function renderActiveQuiz(container) {
    stopQuizTimer();
    const m = activeAttempt;
    if (!m) return;
    if (m.status === "completed") {
      renderResultsScreen(container);
      return;
    }

    saveActiveAttemptId(m.id);
    const q = m.currentQuestion;
    if (!q) return;
    selectedOptionIndex = null;
    const pct = Math.round(((q.questionNumber - 1) / Math.max(1, m.totalQuestions)) * 100);
    const letters = ["A", "B", "C", "D"];

    container.innerHTML = `
      <div class="dsa-quiz-root">
        <div class="dsa-quiz-hud">
          <div class="dsa-quiz-hud-left">
            <button type="button" class="dsa-quiz-btn is-sm" id="dsaQuizExitBtn">&#8592; Games Hub</button>
            <span class="dsa-quiz-pill is-primary">QUESTION ${String(q.questionNumber).padStart(2, "0")} / ${String(m.totalQuestions).padStart(2, "0")}</span>
            <span class="dsa-quiz-pill">${esc(q.difficulty)}</span>
            <span class="dsa-quiz-pill">${esc(q.typeLabel)}</span>
            <span class="dsa-quiz-pill">${esc(q.topic)}</span>
          </div>
          <div class="dsa-quiz-timer" id="dsaQuizTimer" aria-live="off">--s</div>
        </div>

        <div class="dsa-quiz-progress-track" aria-label="Quiz Progress">
          <div class="dsa-quiz-progress-fill" style="width:${pct}%"></div>
        </div>

        <section class="dsa-quiz-card" aria-label="Active Question">
          <div class="dsa-quiz-question-head">
            <p class="dsa-quiz-statement">${esc(q.statement)}</p>
            <div class="dsa-quiz-mini-avatar">
              <div class="dsa-quiz-avatar-stage" id="dsaQuizActiveCharMount" aria-label="Your Character"></div>
              <small style="font-weight:700;color:#746354;">${esc(m.player?.name || "You")}</small>
            </div>
          </div>

          ${q.codeSnippet ? `
            <div class="dsa-quiz-code-wrap">
              ${q.language ? `<span class="dsa-quiz-code-lang">${esc(q.language)}</span>` : ""}
              <pre class="dsa-quiz-code-pre">${highlightQuizCode(q.codeSnippet)}</pre>
            </div>
          ` : ""}

          <div class="dsa-quiz-options" id="dsaQuizOptionsGrid" role="radiogroup" aria-label="Answer Options">
            ${(q.options || []).map((opt, idx) => `
              <button type="button" class="dsa-quiz-option-btn" data-opt-idx="${idx}" aria-pressed="false">
                <span class="dsa-quiz-option-key">${letters[idx]}</span>
                <span>${esc(opt)}</span>
              </button>
            `).join("")}
          </div>

          <div class="dsa-quiz-actions">
            <small id="dsaQuizStatusNote" style="color:#746354;">Select an option and confirm. Correct answers unlock after question ${m.totalQuestions}.</small>
            <button type="button" class="dsa-quiz-btn is-primary" id="dsaQuizConfirmBtn" disabled>Confirm Answer</button>
          </div>
        </section>
      </div>
    `;

    window.DSAGamesCharacterUI?.mountGameCharacter(
      container.querySelector("#dsaQuizActiveCharMount"),
      m.player?.appearance,
      "quiz-active"
    );

    const confirmBtn = container.querySelector("#dsaQuizConfirmBtn");
    const statusNote = container.querySelector("#dsaQuizStatusNote");
    const timerEl = container.querySelector("#dsaQuizTimer");

    container.querySelector("#dsaQuizExitBtn")?.addEventListener("click", () => {
      stopQuizTimer();
      window.DSAGamesCharacterUI?.unmountAllGameCharacters();
      if (typeof exitHandler === "function") exitHandler();
    });

    container.querySelectorAll("[data-opt-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (submitInFlight) return;
        selectedOptionIndex = Number(btn.dataset.optIdx);
        container.querySelectorAll("[data-opt-idx]").forEach(b => {
          const active = b === btn;
          b.classList.toggle("is-selected", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        confirmBtn.disabled = false;
      });
    });

    confirmBtn?.addEventListener("click", async () => {
      if (submitInFlight || selectedOptionIndex === null) return;
      submitInFlight = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Locking Answer…";
      container.querySelectorAll("[data-opt-idx]").forEach(b => { b.disabled = true; });
      try {
        const res = await apiCall(`/api/games/quiz/attempts/${encodeURIComponent(m.id)}/answer`, {
          method: "POST",
          body: JSON.stringify({ questionIndex: q.index, selectedIndex: selectedOptionIndex })
        });
        activeAttempt = res.attempt;
        syncServerClock(activeAttempt);
        renderActiveQuiz(container);
      } catch (err) {
        statusNote.textContent = err.message || "Could not lock answer. Refreshing state…";
        try {
          const synced = await apiCall(`/api/games/quiz/attempts/${encodeURIComponent(m.id)}`);
          activeAttempt = synced.attempt;
          syncServerClock(activeAttempt);
          renderActiveQuiz(container);
        } catch {
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Confirm Answer";
        }
      } finally {
        submitInFlight = false;
      }
    });

    async function triggerTimeout() {
      if (timeoutInFlight || submitInFlight) return;
      timeoutInFlight = true;
      stopQuizTimer();
      if (statusNote) statusNote.textContent = "Time expired — recording unanswered and advancing…";
      try {
        const res = await apiCall(`/api/games/quiz/attempts/${encodeURIComponent(m.id)}/timeout`, {
          method: "POST",
          body: JSON.stringify({ questionIndex: q.index })
        });
        activeAttempt = res.attempt;
        syncServerClock(activeAttempt);
        renderActiveQuiz(container);
      } catch (err) {
        if (statusNote) statusNote.textContent = err.message || "Timer sync error.";
      } finally {
        timeoutInFlight = false;
      }
    }

    if (m.questionEndsAt) {
      const endMs = new Date(m.questionEndsAt).getTime();
      const tick = () => {
        const remaining = endMs - (Date.now() + serverOffsetMs);
        if (timerEl) {
          timerEl.textContent = formatSeconds(remaining);
          timerEl.classList.toggle("is-urgent", remaining <= 7000);
        }
        if (remaining <= 0) triggerTimeout();
      };
      tick();
      timerInterval = setInterval(tick, 500);
      visibilityHandler = async () => {
        if (!document.hidden && activeAttempt?.status === "active") {
          try {
            const res = await apiCall(`/api/games/quiz/attempts/${encodeURIComponent(m.id)}`);
            activeAttempt = res.attempt;
            syncServerClock(activeAttempt);
            renderActiveQuiz(container);
          } catch { /* ignore */ }
        }
      };
      document.addEventListener("visibilitychange", visibilityHandler);
    }
  }

  function mountQuiz(container, attempt, { onExit, onPlayAgain } = {}) {
    activeAttempt = attempt;
    exitHandler = onExit || null;
    playAgainHandler = onPlayAgain || null;
    syncServerClock(attempt);
    renderActiveQuiz(container);
  }

  window.DSAQuizUI = {
    openQuizIntroModal,
    tryResumeActiveQuiz,
    mountQuiz,
    stopQuizTimer
  };
})();
