"use strict";

(function initDSALogicalUI() {
  const DEFAULT_CATEGORIES = [
    {
      id: "visual_logic",
      code: "01 · VISUAL",
      title: "Visual Logic Puzzles",
      description: "Pattern matrices, mirror symmetry, rotations, cube nets, and visual counting."
    },
    {
      id: "interview_brain_teasers",
      code: "02 · INTERVIEW",
      title: "Interview Brain Teasers",
      description: "Classic algorithmic and lateral-thinking puzzles with explicit assumptions and step-by-step solutions."
    },
    {
      id: "mathematical_logic",
      code: "03 · MATH",
      title: "Mathematical & Number Logic",
      description: "Number sequences, probability, combinatorics, modular arithmetic, and logical algebra."
    },
    {
      id: "deduction_strategy",
      code: "04 · DEDUCTION",
      title: "Deduction & Strategy Puzzles",
      description: "Truth-teller/liar logic, constraint seating, river crossings, scheduling, and game-theory strategy."
    }
  ];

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

  function categorySvgPreview(categoryId) {
    if (categoryId === "visual_logic") {
      return `
        <svg viewBox="0 0 240 100" aria-hidden="true">
          <rect x="16" y="16" width="54" height="54" rx="10" fill="#FFF3DE" stroke="#E87932" stroke-width="2"/>
          <circle cx="43" cy="43" r="14" fill="#E87932"/>
          <rect x="92" y="16" width="54" height="54" rx="10" fill="#FFF3DE" stroke="#E87932" stroke-width="2"/>
          <polygon points="119,26 135,58 103,58" fill="#36291D"/>
          <rect x="168" y="16" width="54" height="54" rx="10" fill="#FFF8EC" stroke="#E87932" stroke-width="2" stroke-dasharray="5 4"/>
          <text x="195" y="51" text-anchor="middle" font-size="24" font-weight="800" fill="#E87932">?</text>
          <path d="M74 43 L88 43 M150 43 L164 43" stroke="#746354" stroke-width="2.5" stroke-linecap="round"/>
        </svg>`;
    }
    if (categoryId === "interview_brain_teasers") {
      return `
        <svg viewBox="0 0 240 100" aria-hidden="true">
          <rect x="28" y="64" width="184" height="12" rx="6" fill="#E8DCCE"/>
          <ellipse cx="78" cy="46" rx="18" ry="24" fill="#FFF4DF" stroke="#E87932" stroke-width="2.5"/>
          <ellipse cx="122" cy="46" rx="18" ry="24" fill="#FFC247" stroke="#36291D" stroke-width="2"/>
          <path d="M162 28 L194 28 L194 58 L178 58 L170 68 L170 58 L162 58 Z" fill="#E87932"/>
          <text x="178" y="48" text-anchor="middle" font-size="14" font-weight="800" fill="#FFFFFF">!</text>
        </svg>`;
    }
    if (categoryId === "mathematical_logic") {
      return `
        <svg viewBox="0 0 240 100" aria-hidden="true">
          <rect x="16" y="22" width="44" height="44" rx="10" fill="#FFF4DF" stroke="#E8DCCE" stroke-width="2"/>
          <text x="38" y="50" text-anchor="middle" font-size="18" font-weight="800" fill="#36291D">2</text>
          <rect x="70" y="22" width="44" height="44" rx="10" fill="#FFF4DF" stroke="#E8DCCE" stroke-width="2"/>
          <text x="92" y="50" text-anchor="middle" font-size="18" font-weight="800" fill="#36291D">6</text>
          <rect x="124" y="22" width="44" height="44" rx="10" fill="#FFF4DF" stroke="#E8DCCE" stroke-width="2"/>
          <text x="146" y="50" text-anchor="middle" font-size="18" font-weight="800" fill="#36291D">12</text>
          <rect x="178" y="22" width="46" height="44" rx="10" fill="#E87932"/>
          <text x="201" y="50" text-anchor="middle" font-size="20" font-weight="900" fill="#FFFFFF">?</text>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 240 100" aria-hidden="true">
        <circle cx="52" cy="50" r="22" fill="#E8F5E9" stroke="#4CAF50" stroke-width="2.5"/>
        <text x="52" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#256029">A</text>
        <circle cx="120" cy="50" r="22" fill="#FFF4DF" stroke="#E87932" stroke-width="2.5"/>
        <text x="120" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#8A5300">B</text>
        <circle cx="188" cy="50" r="22" fill="#FCE9E5" stroke="#E57373" stroke-width="2.5"/>
        <text x="188" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#9C2B22">C</text>
        <path d="M76 50 L96 50 M144 50 L164 50" stroke="#746354" stroke-width="2" stroke-dasharray="4 3"/>
      </svg>`;
  }

  function difficultyBadge(diff) {
    const cls = diff === "Easy"
      ? "dsa-logical-pill-easy"
      : diff === "Hard"
        ? "dsa-logical-pill-hard"
        : "dsa-logical-pill-medium";
    return `<span class="dsa-logical-pill ${cls}">${esc(diff)}</span>`;
  }

  function mountLogicalHub(container, opts = {}) {
    if (!container) return;
    const isAdmin = Boolean(opts.isAdmin);
    const onExit = typeof opts.onExit === "function" ? opts.onExit : null;

    const state = {
      view: "hub",
      hubData: null,
      selectedCategory: null,
      difficulty: "All",
      search: "",
      puzzlesData: null,
      attempt: null,
      currentIndex: 0,
      draftMcqIndex: null,
      draftText: "",
      draftOrder: [],
      busy: false,
      error: ""
    };

    function resetDraftForCurrentQuestion() {
      const q = state.attempt?.questions?.[state.currentIndex];
      state.draftMcqIndex = null;
      state.draftText = "";
      state.draftOrder = q && q.answerType === "ordered_steps"
        ? (q.stepPool || []).slice()
        : [];
    }

    async function loadHub() {
      state.view = "hub";
      state.error = "";
      state.busy = true;
      render();
      try {
        state.hubData = await apiCall("/api/games/logical/hub");
      } catch (err) {
        state.error = err.message || "Failed to load Logical Building.";
      } finally {
        state.busy = false;
        render();
      }
    }

    async function openCategory(categoryId) {
      state.view = "category";
      state.selectedCategory = categoryId;
      state.difficulty = "All";
      state.search = "";
      state.error = "";
      await loadCategoryPuzzles();
    }

    async function loadCategoryPuzzles() {
      state.busy = true;
      state.error = "";
      render();
      try {
        const params = new URLSearchParams();
        params.set("category", state.selectedCategory);
        if (state.difficulty !== "All") params.set("difficulty", state.difficulty);
        if (state.search.trim()) params.set("search", state.search.trim());
        params.set("limit", "40");
        state.puzzlesData = await apiCall(`/api/games/logical/puzzles?${params.toString()}`);
      } catch (err) {
        state.error = err.message || "Could not load category puzzles.";
      } finally {
        state.busy = false;
        render();
      }
    }

    async function startAttempt({ mode, questionId = null }) {
      state.busy = true;
      state.error = "";
      render();
      try {
        const data = await apiCall("/api/games/logical/attempts", {
          method: "POST",
          body: JSON.stringify({
            category: state.selectedCategory,
            difficulty: state.difficulty,
            mode,
            questionId,
            count: 10
          })
        });
        state.attempt = data.attempt;
        state.currentIndex = 0;
        state.view = "solver";
        resetDraftForCurrentQuestion();
      } catch (err) {
        state.error = err.message || "Could not start puzzle challenge.";
      } finally {
        state.busy = false;
        render();
      }
    }

    async function submitCurrentAnswer() {
      const q = state.attempt?.questions?.[state.currentIndex];
      if (!q || q.answered || state.busy) return;

      let answerPayload = null;
      if (q.answerType === "mcq") {
        if (state.draftMcqIndex == null) {
          state.error = "Please select one of the options before confirming.";
          render();
          return;
        }
        answerPayload = { selectedIndex: state.draftMcqIndex };
      } else if (q.answerType === "ordered_steps") {
        answerPayload = { orderedSteps: state.draftOrder };
      } else {
        if (!state.draftText.trim()) {
          state.error = "Please enter your answer before submitting.";
          render();
          return;
        }
        answerPayload = { text: state.draftText.trim() };
      }

      state.busy = true;
      state.error = "";
      render();
      try {
        const res = await apiCall(`/api/games/logical/attempts/${encodeURIComponent(state.attempt.attemptId)}/answer`, {
          method: "POST",
          body: JSON.stringify({
            questionIndex: state.currentIndex,
            answer: answerPayload
          })
        });
        state.attempt = res.attempt;
      } catch (err) {
        state.error = err.message || "Failed to submit answer.";
      } finally {
        state.busy = false;
        render();
      }
    }

    function renderHeader(kicker, title, subtitle, rightButtonsHtml) {
      return `
        <div class="dsa-logical-header">
          <div class="dsa-logical-title-wrap">
            <span class="dsa-logical-kicker">${esc(kicker)}</span>
            <h2 class="dsa-logical-title">${esc(title)}</h2>
            ${subtitle ? `<p class="dsa-logical-subtitle">${esc(subtitle)}</p>` : ""}
          </div>
          <div class="dsa-logical-actions">
            ${rightButtonsHtml || ""}
          </div>
        </div>
      `;
    }

    function renderHubView() {
      const apiCats = state.hubData?.categories || [];
      const apiById = new Map(apiCats.map((c) => [c.id, c]));
      const categories = DEFAULT_CATEGORIES.map((def) => {
        const live = apiById.get(def.id);
        return live
          ? { ...def, ...live }
          : {
              ...def,
              totalPublished: 0,
              byDifficulty: { Easy: 0, Medium: 0, Hard: 0 },
              userSolved: 0
            };
      });
      const isInitialLoading = state.busy && !state.hubData;
      const totalPublished = state.hubData?.totalPublished ?? categories.reduce((s, c) => s + (c.totalPublished || 0), 0);
      const subtitleText = isInitialLoading
        ? "Loading visual patterns, interview brain teasers, mathematical reasoning, and deduction puzzles…"
        : `Master visual patterns, interview brain teasers, mathematical reasoning, and deduction (${totalPublished} active puzzles).`;
      const adminBtn = isAdmin && window.DSALogicalManager
        ? `<button type="button" class="dsa-logical-btn dsa-logical-btn-gold" data-action="open-admin">Manage Question Bank</button>`
        : "";
      const backBtn = onExit
        ? `<button type="button" class="dsa-logical-btn" data-action="exit-hub">← Back to DSA Games</button>`
        : "";

      return `
        ${renderHeader(
          "DSAverse · Phase 4",
          "Logical Building",
          subtitleText,
          `${adminBtn}${backBtn}`
        )}
        ${state.error ? `
          <div class="dsa-logical-error-banner" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <span>${esc(state.error)}</span>
            <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="back-hub">Retry</button>
          </div>
        ` : ""}
        <div class="dsa-logical-cat-grid">
          ${categories.map((cat) => {
            const count = Number(cat.totalPublished || 0);
            const hasPuzzles = count > 0;
            const badgeText = isInitialLoading ? "Loading…" : `${count} Puzzles`;
            const emptyHint = !isInitialLoading && !hasPuzzles
              ? `<div style="font-size:0.78rem;color:#9C2B22;font-weight:600;">No published puzzles available yet in this category.</div>`
              : "";
            return `
            <article class="dsa-logical-cat-card">
              <div class="dsa-logical-cat-preview">${categorySvgPreview(cat.id)}</div>
              <div class="dsa-logical-cat-top">
                <span class="dsa-logical-cat-code">${esc(cat.code)}</span>
                <span class="dsa-logical-pill">${esc(badgeText)}</span>
              </div>
              <h3 class="dsa-logical-cat-title">${esc(cat.title)}</h3>
              <p class="dsa-logical-cat-desc">${esc(cat.description)}</p>
              <div class="dsa-logical-cat-meta">
                <span>Easy ${cat.byDifficulty?.Easy || 0} · Med ${cat.byDifficulty?.Medium || 0} · Hard ${cat.byDifficulty?.Hard || 0}</span>
                <span>Solved: <strong>${cat.userSolved || 0}</strong></span>
              </div>
              ${emptyHint}
              <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="open-category" data-category="${esc(cat.id)}" ${!isInitialLoading && !hasPuzzles ? "disabled" : ""}>
                ${isInitialLoading ? "Loading…" : hasPuzzles ? "Explore & Solve →" : "No Puzzles Yet"}
              </button>
            </article>
          `;
          }).join("")}
        </div>
      `;
    }

    function renderCategoryView() {
      const meta = (state.hubData?.categories || []).find((c) => c.id === state.selectedCategory)
        || { code: "Category", title: state.selectedCategory, description: "" };
      const puzzles = state.puzzlesData?.puzzles || [];

      const diffPills = ["All", "Easy", "Medium", "Hard"].map((d) => `
        <button type="button" class="dsa-logical-filter-pill ${state.difficulty === d ? "is-active" : ""}" data-action="set-diff" data-diff="${d}">${d}</button>
      `).join("");

      return `
        ${renderHeader(
          `Logical Building · ${meta.code}`,
          meta.title,
          meta.description,
          `
            <button type="button" class="dsa-logical-btn" data-action="back-hub">← All Categories</button>
            <button type="button" class="dsa-logical-btn dsa-logical-btn-gold" data-action="start-practice" ${state.busy || puzzles.length === 0 ? "disabled" : ""}>Quick Practice (1)</button>
            <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="start-challenge" ${state.busy || puzzles.length === 0 ? "disabled" : ""}>Start Challenge (Up to 10)</button>
          `
        )}
        <div class="dsa-logical-toolbar">
          <div class="dsa-logical-filter-pills">${diffPills}</div>
          <div style="display:flex;gap:8px;align-items:center;min-width:240px;flex:0 1 320px;">
            <input type="text" class="dsa-logical-input" id="dsaLogicalCatSearch" placeholder="Search puzzle title or topic..." value="${esc(state.search)}" />
            <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="run-cat-search">Search</button>
          </div>
        </div>
        ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
        ${puzzles.length === 0
          ? `<div class="dsa-logical-solver-card"><p class="dsa-logical-subtitle">No published puzzles match the current filter.</p></div>`
          : `<div class="dsa-logical-puzzle-list">
              ${puzzles.map((p) => `
                <article class="dsa-logical-puzzle-item">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    ${difficultyBadge(p.difficulty)}
                    <span class="dsa-logical-pill">${esc(p.answerType.replace("_", " "))}</span>
                  </div>
                  <h4>${esc(p.title)}</h4>
                  <p>${esc(p.statement)}</p>
                  <button type="button" class="dsa-logical-btn dsa-logical-btn-sm dsa-logical-btn-primary" data-action="solve-one" data-question-id="${esc(p.id)}">
                    Solve Puzzle
                  </button>
                </article>
              `).join("")}
            </div>`
        }
      `;
    }

    function renderSolverView() {
      const att = state.attempt;
      const q = att?.questions?.[state.currentIndex];
      if (!q) return renderCategoryView();

      const progressPct = Math.round(((att.answeredCount || 0) / Math.max(1, att.totalQuestions)) * 100);
      const feedback = q.feedback;
      const letters = ["A", "B", "C", "D", "E", "F"];

      let inputHtml = "";
      if (q.answerType === "mcq") {
        inputHtml = `
          <div class="dsa-logical-options">
            ${(q.options || []).map((opt, idx) => {
              let cls = "";
              if (q.answered && feedback) {
                const subIdx = feedback.submittedAnswer?.selectedIndex;
                if (feedback.isCorrect && subIdx === idx) cls = "is-correct";
                else if (!feedback.isCorrect && subIdx === idx) cls = "is-wrong";
                else if (opt === feedback.correctAnswerDisplay) cls = "is-correct";
              } else if (state.draftMcqIndex === idx) {
                cls = "is-selected";
              }
              return `
                <button type="button" class="dsa-logical-option-btn ${cls}" data-action="pick-mcq" data-idx="${idx}" ${q.answered ? "disabled" : ""}>
                  <span class="dsa-logical-option-key">${letters[idx] || idx + 1}</span>
                  <span>${esc(opt)}</span>
                </button>
              `;
            }).join("")}
          </div>
        `;
      } else if (q.answerType === "ordered_steps") {
        const list = q.answered && feedback?.submittedAnswer?.orderedSteps
          ? feedback.submittedAnswer.orderedSteps
          : state.draftOrder;
        inputHtml = `
          <div class="dsa-logical-steps-list">
            ${list.map((step, idx) => `
              <div class="dsa-logical-step-row">
                <span class="dsa-logical-option-key">${idx + 1}</span>
                <span class="dsa-logical-step-text">${esc(step)}</span>
                ${!q.answered ? `
                  <div style="display:flex;gap:4px;">
                    <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="step-up" data-idx="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
                    <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="step-down" data-idx="${idx}" ${idx === list.length - 1 ? "disabled" : ""}>↓</button>
                  </div>
                ` : ""}
              </div>
            `).join("")}
          </div>
        `;
      } else if (q.answerType === "open_ended") {
        const val = q.answered ? (feedback?.submittedAnswer?.text || "") : state.draftText;
        inputHtml = `
          <textarea id="dsaLogicalTextInput" class="dsa-logical-textarea" rows="4" placeholder="Write your structured reasoning or key steps..." ${q.answered ? "disabled" : ""}>${esc(val)}</textarea>
        `;
      } else {
        const val = q.answered ? (feedback?.submittedAnswer?.text || "") : state.draftText;
        inputHtml = `
          <input id="dsaLogicalTextInput" type="text" class="dsa-logical-input" placeholder="Enter your numeric or exact short answer..." value="${esc(val)}" ${q.answered ? "disabled" : ""} />
        `;
      }

      let feedbackHtml = "";
      if (q.answered && feedback) {
        const boxCls = feedback.reviewStatus === "rubric_review"
          ? "is-review"
          : feedback.isCorrect
            ? "is-correct"
            : "is-wrong";
        const badgeLabel = feedback.reviewStatus === "rubric_review"
          ? "Rubric Self-Review (Compare Your Reasoning)"
          : feedback.isCorrect
            ? `Correct! (+${feedback.pointsAwarded} pts)`
            : `Not Quite — Correct Answer: ${feedback.correctAnswerDisplay}`;
        feedbackHtml = `
          <div class="dsa-logical-feedback ${boxCls}">
            <strong>${esc(badgeLabel)}</strong>
            ${feedback.explanation ? `<p style="margin:0;">${esc(feedback.explanation)}</p>` : ""}
            ${feedback.rubric ? `<p style="margin:0;"><strong>Evaluation Rubric:</strong> ${esc(feedback.rubric)}</p>` : ""}
            ${(feedback.solutionSteps || []).length > 0 ? `
              <div>
                <strong>Step-by-Step Solution:</strong>
                <ol>${feedback.solutionSteps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
              </div>
            ` : ""}
          </div>
        `;
      }

      const isLast = state.currentIndex >= att.totalQuestions - 1;
      const actionFooter = !q.answered
        ? `<button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="submit-answer" ${state.busy ? "disabled" : ""}>
             ${q.answerType === "open_ended" ? "Check Against Rubric" : "Confirm Answer"}
           </button>`
        : isLast
          ? `<button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="view-summary">View Results Summary →</button>`
          : `<button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="next-question">Next Puzzle →</button>`;

      return `
        ${renderHeader(
          `${att.mode === "challenge" ? "Challenge Mode" : "Practice Mode"} · Puzzle ${state.currentIndex + 1} of ${att.totalQuestions}`,
          q.title,
          `Score: ${att.score} pts · Solved: ${att.correctCount}/${att.evaluatedCount || 0} objective`,
          `<button type="button" class="dsa-logical-btn" data-action="back-category">← Back to Category</button>`
        )}
        <div class="dsa-logical-progress-bar">
          <div class="dsa-logical-progress-fill" style="width:${progressPct}%"></div>
        </div>
        ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
        <div class="dsa-logical-solver-card">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${difficultyBadge(q.difficulty)}
            <span class="dsa-logical-pill">${esc(q.answerType.replace("_", " "))}</span>
            ${q.subtype ? `<span class="dsa-logical-pill">${esc(q.subtype.replace(/_/g, " "))}</span>` : ""}
          </div>
          ${q.imageUrl ? `
            <div class="dsa-logical-image-stage">
              <img src="${esc(q.imageUrl)}" alt="${esc(q.imageAlt || q.title)}" />
            </div>
          ` : ""}
          <p class="dsa-logical-statement">${esc(q.statement)}</p>
          ${q.assumptions ? `<div class="dsa-logical-assumptions"><strong>Assumptions:</strong> ${esc(q.assumptions)}</div>` : ""}
          ${inputHtml}
          ${feedbackHtml}
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            ${actionFooter}
          </div>
        </div>
      `;
    }

    function renderSummaryView() {
      const att = state.attempt;
      if (!att) return renderHubView();
      return `
        ${renderHeader(
          "Logical Building · Session Complete",
          "Challenge Summary",
          `Score: ${att.score} pts · Accuracy: ${att.accuracy}% (${att.correctCount}/${att.evaluatedCount} objective puzzles)`,
          `
            <button type="button" class="dsa-logical-btn" data-action="back-category">← Category Puzzles</button>
            <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="back-hub">All Categories</button>
          `
        )}
        <div class="dsa-logical-stats-row">
          <div class="dsa-logical-stat-box">
            <div class="dsa-logical-stat-label">Total Score</div>
            <div class="dsa-logical-stat-val">${att.score}</div>
          </div>
          <div class="dsa-logical-stat-box">
            <div class="dsa-logical-stat-label">Accuracy</div>
            <div class="dsa-logical-stat-val">${att.accuracy}%</div>
          </div>
          <div class="dsa-logical-stat-box">
            <div class="dsa-logical-stat-label">Puzzles Completed</div>
            <div class="dsa-logical-stat-val">${att.answeredCount}/${att.totalQuestions}</div>
          </div>
        </div>
        <div class="dsa-logical-solver-card">
          ${(att.questions || []).map((q, i) => `
            <div class="dsa-logical-feedback ${q.feedback?.reviewStatus === "rubric_review" ? "is-review" : q.feedback?.isCorrect ? "is-correct" : "is-wrong"}">
              <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <strong>${i + 1}. ${esc(q.title)}</strong>
                <span>${q.feedback?.reviewStatus === "rubric_review" ? "Rubric Review" : q.feedback?.isCorrect ? "Correct" : "Incorrect"}</span>
              </div>
              <div style="font-size:0.87rem;">${esc(q.feedback?.explanation || "")}</div>
            </div>
          `).join("")}
        </div>
      `;
    }

    function render() {
      let html = "";
      if (state.view === "hub") html = renderHubView();
      else if (state.view === "category") html = renderCategoryView();
      else if (state.view === "solver") html = renderSolverView();
      else html = renderSummaryView();

      container.innerHTML = `<section class="dsa-logical-root">${html}</section>`;
      bindEvents();
    }

    function bindEvents() {
      const root = container.querySelector(".dsa-logical-root");
      if (!root) return;

      const catSearch = root.querySelector("#dsaLogicalCatSearch");
      if (catSearch) {
        catSearch.addEventListener("input", (e) => { state.search = e.target.value; });
        catSearch.addEventListener("keydown", (e) => {
          if (e.key === "Enter") loadCategoryPuzzles();
        });
      }

      const textInput = root.querySelector("#dsaLogicalTextInput");
      if (textInput) {
        textInput.addEventListener("input", (e) => { state.draftText = e.target.value; });
      }

      root.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-action]");
        if (!btn) return;
        const action = btn.getAttribute("data-action");
        if (action === "exit-hub" && onExit) return onExit();
        if (action === "back-hub") return loadHub();
        if (action === "open-admin" && window.DSALogicalManager) {
          return window.DSALogicalManager.mountManager(container, { onBack: () => loadHub() });
        }
        if (action === "open-category") return openCategory(btn.getAttribute("data-category"));
        if (action === "set-diff") {
          state.difficulty = btn.getAttribute("data-diff") || "All";
          return loadCategoryPuzzles();
        }
        if (action === "run-cat-search") return loadCategoryPuzzles();
        if (action === "start-practice") return startAttempt({ mode: "practice" });
        if (action === "start-challenge") return startAttempt({ mode: "challenge" });
        if (action === "solve-one") {
          return startAttempt({ mode: "practice", questionId: btn.getAttribute("data-question-id") });
        }
        if (action === "back-category") {
          state.view = "category";
          return loadCategoryPuzzles();
        }
        if (action === "pick-mcq") {
          state.draftMcqIndex = Number(btn.getAttribute("data-idx"));
          state.error = "";
          return render();
        }
        if (action === "step-up") {
          const i = Number(btn.getAttribute("data-idx"));
          if (i > 0) {
            [state.draftOrder[i - 1], state.draftOrder[i]] = [state.draftOrder[i], state.draftOrder[i - 1]];
            render();
          }
          return;
        }
        if (action === "step-down") {
          const i = Number(btn.getAttribute("data-idx"));
          if (i < state.draftOrder.length - 1) {
            [state.draftOrder[i + 1], state.draftOrder[i]] = [state.draftOrder[i], state.draftOrder[i + 1]];
            render();
          }
          return;
        }
        if (action === "submit-answer") return submitCurrentAnswer();
        if (action === "next-question") {
          state.currentIndex += 1;
          state.error = "";
          resetDraftForCurrentQuestion();
          return render();
        }
        if (action === "view-summary") {
          state.view = "summary";
          return render();
        }
      });
    }

    loadHub();
  }

  window.DSALogicalUI = { mountLogicalHub };
})();
