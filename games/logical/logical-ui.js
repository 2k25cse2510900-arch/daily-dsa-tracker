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
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.body = data;
      throw err;
    }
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

  function formatTypeLabel(q) {
    if (q.mediaType === "video" || q.videoUrl) return "Video Puzzle";
    if (q.mediaType === "animated_svg") return "Animated Diagram";
    if (q.mediaType === "image" || q.imageUrl) return "Image Puzzle";
    if (q.answerType === "numeric") return "Numeric Answer";
    if (q.answerType === "open_ended") return "Written Reasoning";
    if (q.answerType === "ordered_steps") return "Interactive Puzzle";
    return "MCQ";
  }

  function completionRingHtml(percent, mastered) {
    const pct = Math.max(0, Math.min(100, Number(percent) || 0));
    const r = 40;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - pct / 100);
    return `
      <div class="dsa-logical-ring-wrap" aria-label="Completion ${pct}%">
        <svg class="dsa-logical-ring-svg" viewBox="0 0 96 96">
          <circle cx="48" cy="48" r="${r}" fill="none" stroke="#F1E4D1" stroke-width="9"/>
          <circle cx="48" cy="48" r="${r}" fill="none" stroke="${mastered ? "#FFC247" : "#E87932"}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>
        </svg>
        <div class="dsa-logical-ring-center">
          <span>${pct}%</span>
          <small>Done</small>
        </div>
      </div>
    `;
  }

  function renderPuzzleMedia(q) {
    if (q.videoUrl) {
      const isEmbed = q.videoSourceType === "youtube" || q.videoSourceType === "vimeo";
      const durText = q.videoDurationSec ? `${q.videoDurationSec}s` : "";
      const playerHtml = isEmbed
        ? `<iframe src="${esc(q.videoUrl)}" title="${esc(q.title)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
        : `<video controls playsinline preload="metadata" ${q.videoPosterUrl ? `poster="${esc(q.videoPosterUrl)}"` : ""} ${q.allowReplay === false ? 'data-no-replay="1"' : ""}>
             <source src="${esc(q.videoUrl)}" type="${q.videoSourceType === "webm" ? "video/webm" : "video/mp4"}" />
             Your browser does not support HTML5 video playback.
           </video>`;
      return `
        <div class="dsa-logical-video-stage">${playerHtml}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:0.8rem;color:#746354;">
          <span>🎬 Video Puzzle${durText ? ` · ${esc(durText)}` : ""}</span>
          ${q.allowReplay === false ? `<span>· Single-play mode</span>` : q.maxReplays ? `<span>· Max ${q.maxReplays} replays</span>` : ""}
        </div>
        ${q.videoTranscript ? `
          <details class="dsa-logical-assumptions" style="cursor:pointer;">
            <summary style="font-weight:700;">Video Transcript / Captions</summary>
            <p style="margin:6px 0 0;">${esc(q.videoTranscript)}</p>
          </details>
        ` : ""}
      `;
    }
    if (q.imageUrl) {
      return `
        <div class="dsa-logical-image-stage">
          <img src="${esc(q.imageUrl)}" alt="${esc(q.imageAlt || q.title)}" loading="lazy" />
        </div>
      `;
    }
    return "";
  }

  function mountLogicalHub(container, opts = {}) {
    if (!container) return;
    const isAdmin = Boolean(opts.isAdmin);
    const onExit = typeof opts.onExit === "function" ? opts.onExit : null;

    const state = {
      view: "hub",
      hubData: null,
      walletBalance: 0,
      progressData: null,
      progressPage: 1,
      selectedCategory: null,
      difficulty: "All",
      search: "",
      puzzlesPage: 1,
      puzzlesData: null,
      attempt: null,
      currentIndex: 0,
      draftMcqIndex: null,
      draftText: "",
      draftOrder: [],
      confirmUnlockQuestionId: null,
      toast: "",
      busy: false,
      error: ""
    };

    let hubFetchPromise = null;

    function resetDraftForCurrentQuestion() {
      const q = state.attempt?.questions?.[state.currentIndex];
      state.draftMcqIndex = null;
      state.draftText = "";
      state.confirmUnlockQuestionId = null;
      state.draftOrder = q && q.answerType === "ordered_steps"
        ? (q.stepPool || []).slice()
        : [];
    }

    async function loadHub(force = false) {
      state.view = "hub";
      state.error = "";
      if (state.hubData && !force) {
        render();
        return;
      }
      if (hubFetchPromise) return hubFetchPromise;

      state.busy = true;
      render();
      hubFetchPromise = apiCall("/api/games/logical/hub")
        .then((data) => {
          state.hubData = data;
          if (typeof data.walletBalance === "number") state.walletBalance = data.walletBalance;
        })
        .catch((err) => {
          state.error = err.message || "Failed to load Logical Building.";
        })
        .finally(() => {
          hubFetchPromise = null;
          state.busy = false;
          render();
        });
      return hubFetchPromise;
    }

    async function loadProgress(page = 1) {
      state.view = "progress";
      state.progressPage = page;
      state.busy = true;
      state.error = "";
      render();
      try {
        const data = await apiCall(`/api/games/logical/progress?page=${page}&limit=10`);
        state.progressData = data;
        if (typeof data.walletBalance === "number") state.walletBalance = data.walletBalance;
      } catch (err) {
        state.error = err.message || "Could not load progress dashboard.";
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
      state.puzzlesPage = 1;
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
        params.set("page", String(state.puzzlesPage || 1));
        params.set("limit", "12");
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
      state.toast = "";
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
        if (typeof data.attempt?.walletBalance === "number") {
          state.walletBalance = data.attempt.walletBalance;
        }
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
      state.toast = "";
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
        if (typeof res.attempt?.walletBalance === "number") {
          state.walletBalance = res.attempt.walletBalance;
        }
        const fb = res.attempt?.questions?.[state.currentIndex]?.feedback;
        if (fb?.isCorrect) {
          state.toast = fb.coinsEarned > 0
            ? `+${fb.coinsEarned} Coins earned! Progress and streak updated.`
            : fb.alreadyRewarded
              ? "Solved! (Reward already claimed for this puzzle earlier.)"
              : fb.capReached
                ? "Solved! (Daily coin reward cap reached for today.)"
                : "Solved! Progress updated.";
          // Mark hubData stale so returning to hub refreshes counts
          state.hubData = null;
        }
      } catch (err) {
        state.error = err.message || "Failed to submit answer.";
      } finally {
        state.busy = false;
        render();
      }
    }

    async function confirmSolutionUnlock(questionId) {
      if (state.busy) return;
      state.busy = true;
      state.error = "";
      try {
        const res = await apiCall(`/api/games/logical/puzzles/${encodeURIComponent(questionId)}/unlock`, {
          method: "POST",
          body: JSON.stringify({ attemptId: state.attempt?.attemptId || null })
        });
        if (typeof res.walletBalance === "number") {
          state.walletBalance = res.walletBalance;
        }
        state.confirmUnlockQuestionId = null;
        // Refresh current attempt so feedback now includes unlocked solution
        if (state.attempt?.attemptId) {
          const attRes = await apiCall(`/api/games/logical/attempts/${encodeURIComponent(state.attempt.attemptId)}`);
          state.attempt = attRes.attempt;
        }
        state.toast = res.alreadyUnlocked
          ? "Solution already unlocked — revealed at no extra cost."
          : `Solution unlocked (-${res.costCoins} Coins). Permanent access saved!`;
        state.hubData = null;
      } catch (err) {
        state.error = err.message || "Could not unlock solution.";
      } finally {
        state.busy = false;
        render();
      }
    }

    function walletPillHtml() {
      return `<span class="dsa-logical-wallet-pill" title="DSAverse Wallet Balance"><svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#FFC247" stroke="#C85F1E" stroke-width="2"/><text x="10" y="13.5" text-anchor="middle" font-size="10" font-weight="900" fill="#36291D">C</text></svg>${Number(state.walletBalance || 0).toLocaleString()} Coins</span>`;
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
            ${walletPillHtml()}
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
              userSolved: 0,
              userAccuracy: 0
            };
      });
      const isInitialLoading = state.busy && !state.hubData;
      const totalPublished = state.hubData?.totalPublished ?? categories.reduce((s, c) => s + (c.totalPublished || 0), 0);
      const prog = state.hubData?.progressSummary;
      const subtitleText = isInitialLoading
        ? "Loading visual patterns, interview brain teasers, mathematical reasoning, and deduction puzzles…"
        : `Master visual patterns, interview brain teasers, mathematical reasoning, and deduction (${totalPublished} active puzzles).`;

      const adminBtn = isAdmin && window.DSALogicalManager
        ? `<button type="button" class="dsa-logical-btn dsa-logical-btn-gold" data-action="open-admin">Manage Question Bank</button>`
        : "";
      const progressBtn = `<button type="button" class="dsa-logical-btn" data-action="open-progress">📊 Progress</button>`;
      const backBtn = onExit
        ? `<button type="button" class="dsa-logical-btn" data-action="exit-hub">← Back to DSA Games</button>`
        : "";

      return `
        ${renderHeader(
          "DSAverse · Phase 4",
          "Logical Building",
          subtitleText,
          `${progressBtn}${adminBtn}${backBtn}`
        )}
        ${prog ? `
          <div class="dsa-logical-progress-hero">
            ${completionRingHtml(prog.completionPercent, prog.mastered)}
            <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>Completion: ${prog.uniqueSolvedCount}/${prog.totalPublished || totalPublished} Unique Puzzles</strong>
                ${prog.mastered ? `<span class="dsa-logical-mastered-badge">★ 100% MASTERED</span>` : ""}
              </div>
              <div class="dsa-logical-stats-row">
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Attempted</div><div class="dsa-logical-stat-val">${prog.totalAttempted}</div></div>
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Unique Solved</div><div class="dsa-logical-stat-val">${prog.uniqueSolvedCount}</div></div>
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Accuracy</div><div class="dsa-logical-stat-val">${prog.overallAccuracy}%</div></div>
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Coins Earned</div><div class="dsa-logical-stat-val">+${prog.coinsEarned}</div></div>
              </div>
            </div>
          </div>
        ` : ""}
        ${state.error ? `
          <div class="dsa-logical-error-banner" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <span>${esc(state.error)}</span>
            <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="retry-hub">Retry</button>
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

    function renderProgressView() {
      const p = state.progressData;
      return `
        ${renderHeader(
          "Logical Building · Analytics",
          "Your Logical Progress Dashboard",
          "Server-verified accuracy, streaks, category mastery, and coin history.",
          `<button type="button" class="dsa-logical-btn" data-action="back-hub">← All Categories</button>`
        )}
        ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
        ${!p ? `<div class="dsa-logical-solver-card"><p class="dsa-logical-subtitle">Loading your progress metrics…</p></div>` : `
          <div class="dsa-logical-progress-hero">
            ${completionRingHtml(p.completionPercent, p.mastered)}
            <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>Overall Completion: ${p.uniqueSolvedCount}/${p.totalPublished || 0} Unique Puzzles</strong>
                ${p.mastered ? `<span class="dsa-logical-mastered-badge">★ 100% MASTERED</span>` : ""}
              </div>
              <div class="dsa-logical-stats-row">
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Attempted</div><div class="dsa-logical-stat-val">${p.totalAttempted}</div></div>
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Unique Solved</div><div class="dsa-logical-stat-val">${p.uniqueSolvedCount}</div></div>
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Accuracy</div><div class="dsa-logical-stat-val">${p.overallAccuracy}%</div></div>
                <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Coins Earned</div><div class="dsa-logical-stat-val">+${p.coinsEarned}</div></div>
              </div>
            </div>
          </div>

          <div class="dsa-logical-cat-progress-grid">
            ${(p.categories || []).map((c) => `
              <article class="dsa-logical-cat-card">
                <div class="dsa-logical-cat-top">
                  <span class="dsa-logical-cat-code">${esc(c.code)}</span>
                  <span class="dsa-logical-pill">${c.accuracy}% Accuracy</span>
                </div>
                <h3 class="dsa-logical-cat-title">${esc(c.title)}</h3>
                <div class="dsa-logical-cat-meta">
                  <span>Attempted: <strong>${c.attempted}</strong></span>
                  <span>Correct: <strong>${c.correct}</strong></span>
                  <span>Incorrect: <strong>${c.incorrect}</strong></span>
                </div>
                <div class="dsa-logical-cat-meta">
                  <span>Solved: Easy ${c.completedByDifficulty?.Easy || 0}/${c.availableByDifficulty?.Easy || 0} · Med ${c.completedByDifficulty?.Medium || 0}/${c.availableByDifficulty?.Medium || 0} · Hard ${c.completedByDifficulty?.Hard || 0}/${c.availableByDifficulty?.Hard || 0}</span>
                </div>
                <div class="dsa-logical-cat-meta">
                  <span>Unique Solved: <strong>${c.uniqueSolved}/${c.totalPublished}</strong></span>
                  <span>Best Challenge Score: <strong>${c.bestScore}</strong></span>
                </div>
              </article>
            `).join("")}
          </div>

          <div class="dsa-logical-solver-card">
            <h3 style="margin:0;font-size:1rem;">Recent Puzzle &amp; Coin History</h3>
            ${(p.history?.items || []).length === 0
              ? `<p class="dsa-logical-subtitle">No puzzle attempts recorded yet. Solve your first puzzle to start tracking progress!</p>`
              : `
                <div class="dsa-logical-table-wrap">
                  <table class="dsa-logical-table">
                    <thead>
                      <tr>
                        <th>Puzzle</th>
                        <th>Category</th>
                        <th>Difficulty</th>
                        <th>Status</th>
                        <th>Coins</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${p.history.items.map((h) => `
                        <tr>
                          <td><strong>${esc(h.title)}</strong></td>
                          <td>${esc(h.category)}</td>
                          <td>${difficultyBadge(h.difficulty)}</td>
                          <td>${esc(String(h.status).replace(/_/g, " "))}</td>
                          <td>${h.coinsEarned > 0 ? `+${h.coinsEarned}` : h.coinsSpent > 0 ? `-${h.coinsSpent}` : "0"}</td>
                          <td>${new Date(h.timestamp).toLocaleDateString()}</td>
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="dsa-logical-subtitle">Page ${p.history.page} of ${p.history.totalPages} (${p.history.total} events)</span>
                  <div style="display:flex;gap:8px;">
                    <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="prog-prev" ${p.history.page <= 1 ? "disabled" : ""}>Previous</button>
                    <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="prog-next" ${p.history.page >= p.history.totalPages ? "disabled" : ""}>Next</button>
                  </div>
                </div>
              `
            }
          </div>
        `}
      `;
    }

    function renderCategoryView() {
      const meta = (state.hubData?.categories || DEFAULT_CATEGORIES).find((c) => c.id === state.selectedCategory)
        || { code: "Category", title: state.selectedCategory, description: "" };
      const puzzles = state.puzzlesData?.puzzles || [];
      const page = state.puzzlesData?.page || 1;
      const totalPages = state.puzzlesData?.totalPages || 1;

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
            <button type="button" class="dsa-logical-btn dsa-logical-btn-gold" data-action="start-practice" ${state.busy || puzzles.length === 0 ? "disabled" : ""}>Quick Practice (1 Random Puzzle)</button>
            <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="start-challenge" ${state.busy || puzzles.length === 0 ? "disabled" : ""}>Start Challenge (Up to 10)</button>
          `
        )}
        <div class="dsa-logical-toolbar">
          <div class="dsa-logical-filter-pills">${diffPills}</div>
          <div style="display:flex;gap:8px;align-items:center;min-width:220px;flex:0 1 320px;">
            <input type="text" class="dsa-logical-input" id="dsaLogicalCatSearch" placeholder="Search puzzle title or topic..." value="${esc(state.search)}" />
            <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="run-cat-search">Search</button>
          </div>
        </div>
        ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
        ${puzzles.length === 0
          ? `<div class="dsa-logical-solver-card"><p class="dsa-logical-subtitle">${state.busy ? "Loading puzzles…" : "No published puzzles match the current filter."}</p></div>`
          : `<div class="dsa-logical-puzzle-list">
              ${puzzles.map((p) => {
                const thumbSrc = p.videoPosterUrl || p.imageUrl || "";
                const isVideo = Boolean(p.videoUrl || p.mediaType === "video");
                const typeLabel = formatTypeLabel(p);
                return `
                <article class="dsa-logical-puzzle-item">
                  ${(thumbSrc || isVideo) ? `
                    <div class="dsa-logical-puzzle-thumb">
                      ${thumbSrc ? `<img src="${esc(thumbSrc)}" alt="${esc(p.imageAlt || p.title)}" loading="lazy" />` : `<span style="font-size:1.5rem;">🎬</span>`}
                      ${isVideo ? `<span class="dsa-logical-thumb-play">▶ Video${p.videoDurationSec ? ` · ${p.videoDurationSec}s` : ""}</span>` : ""}
                    </div>
                  ` : ""}
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                    ${difficultyBadge(p.difficulty)}
                    <span class="dsa-logical-pill">${esc(typeLabel)}</span>
                    <span class="dsa-logical-pill">+${p.rewardCoins} Coins</span>
                    ${p.solvedByMe ? `<span class="dsa-logical-pill dsa-logical-pill-easy">✓ Solved</span>` : ""}
                    ${p.solutionUnlocked ? `<span class="dsa-logical-pill">🔓 Unlocked</span>` : ""}
                  </div>
                  <h4>${esc(p.title)}</h4>
                  <p>${esc(p.statement)}</p>
                  <button type="button" class="dsa-logical-btn dsa-logical-btn-sm dsa-logical-btn-primary" data-action="solve-one" data-question-id="${esc(p.id)}">
                    Solve Puzzle
                  </button>
                </article>
              `;
              }).join("")}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
              <span class="dsa-logical-subtitle">Page ${page} of ${totalPages} (${state.puzzlesData?.total || puzzles.length} puzzles)</span>
              <div style="display:flex;gap:8px;">
                <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="cat-prev" ${page <= 1 ? "disabled" : ""}>Previous</button>
                <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="cat-next" ${page >= totalPages ? "disabled" : ""}>Next</button>
              </div>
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
      const unlockCost = feedback?.unlockCostCoins ?? q.unlockCostCoins ?? 10;
      const isConfirmingUnlock = state.confirmUnlockQuestionId === q.questionId;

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
                else if ((feedback.solutionRevealed || feedback.solutionUnlocked) && opt === feedback.correctAnswerDisplay) cls = "is-correct";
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
            ? `Correct Answer! ${feedback.coinsEarned > 0 ? `(+${feedback.coinsEarned} Coins)` : "(+0 Coins — already claimed or cap reached)"}`
            : "Incorrect Answer";

        feedbackHtml = `
          <div class="dsa-logical-feedback ${boxCls}">
            <strong>${esc(badgeLabel)}</strong>
            ${(feedback.solutionRevealed || feedback.solutionUnlocked || feedback.isCorrect === true) ? `
              <div><strong>Correct Answer:</strong> ${esc(feedback.correctAnswerDisplay || "")}</div>
              ${feedback.explanation ? `<p style="margin:0;">${esc(feedback.explanation)}</p>` : ""}
              ${(feedback.solutionSteps || []).length > 0 ? `
                <div>
                  <strong>Step-by-Step Solution:</strong>
                  <ol>${feedback.solutionSteps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
                </div>
              ` : ""}
            ` : feedback.reviewStatus === "rubric_review" ? `
              ${feedback.rubric ? `<p style="margin:0;"><strong>Evaluation Rubric:</strong> ${esc(feedback.rubric)}</p>` : ""}
            ` : `
              <div class="dsa-logical-unlock-card">
                <div class="dsa-logical-unlock-head">
                  <strong>🔒 Detailed Solution Locked</strong>
                  <span class="dsa-logical-wallet-pill">Price: ${unlockCost} Coins</span>
                </div>
                <p style="margin:0;font-size:0.86rem;color:#5E4B38;">
                  ${feedback.isCorrect
                    ? "Want to review the official reasoning and step-by-step breakdown? Unlock permanent access to this solution."
                    : "The correct answer and explanation remain hidden. Unlock permanent access to this puzzle's solution using your DSAverse coins."}
                </p>
                ${isConfirmingUnlock ? `
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <button type="button" class="dsa-logical-btn dsa-logical-btn-primary dsa-logical-btn-sm" data-action="confirm-unlock" data-qid="${esc(q.questionId)}" ${state.busy ? "disabled" : ""}>
                      Confirm Unlock (-${unlockCost} Coins)
                    </button>
                    <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="cancel-unlock">Cancel</button>
                    <span class="dsa-logical-subtitle">Your balance: ${Number(state.walletBalance || 0)} Coins</span>
                  </div>
                ` : `
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <button type="button" class="dsa-logical-btn dsa-logical-btn-gold dsa-logical-btn-sm" data-action="request-unlock" data-qid="${esc(q.questionId)}" ${state.busy ? "disabled" : ""}>
                      🔓 Unlock Solution (${unlockCost} Coins)
                    </button>
                    <span class="dsa-logical-subtitle">Your balance: ${Number(state.walletBalance || 0)} Coins</span>
                  </div>
                `}
              </div>
            `}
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
          `Score: ${att.score} pts · Coins Earned: +${att.coinsEarnedTotal || 0} · Solved: ${att.correctCount}/${att.evaluatedCount || 0}`,
          `<button type="button" class="dsa-logical-btn" data-action="back-category">← Back to Category</button>`
        )}
        <div class="dsa-logical-progress-bar">
          <div class="dsa-logical-progress-fill" style="width:${progressPct}%"></div>
        </div>
        ${state.toast ? `<div class="dsa-logical-toast"><span>🎉 ${esc(state.toast)}</span></div>` : ""}
        ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
        <div class="dsa-logical-solver-card">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${difficultyBadge(q.difficulty)}
            <span class="dsa-logical-pill">${esc(formatTypeLabel(q))}</span>
            <span class="dsa-logical-pill">+${q.rewardCoins ?? 5} Coins Reward</span>
          </div>
          ${renderPuzzleMedia(q)}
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
            <button type="button" class="dsa-logical-btn" data-action="open-progress">📊 Progress Dashboard</button>
            <button type="button" class="dsa-logical-btn" data-action="back-category">← Category Puzzles</button>
            <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="back-hub">All Categories</button>
          `
        )}
        <div class="dsa-logical-stats-row">
          <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Total Score</div><div class="dsa-logical-stat-val">${att.score}</div></div>
          <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Accuracy</div><div class="dsa-logical-stat-val">${att.accuracy}%</div></div>
          <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Coins Earned</div><div class="dsa-logical-stat-val">+${att.coinsEarnedTotal || 0}</div></div>
          <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Completed</div><div class="dsa-logical-stat-val">${att.answeredCount}/${att.totalQuestions}</div></div>
        </div>
        <div class="dsa-logical-solver-card">
          ${(att.questions || []).map((q, i) => `
            <div class="dsa-logical-feedback ${q.feedback?.reviewStatus === "rubric_review" ? "is-review" : q.feedback?.isCorrect ? "is-correct" : "is-wrong"}">
              <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <strong>${i + 1}. ${esc(q.title)}</strong>
                <span>${q.feedback?.reviewStatus === "rubric_review" ? "Rubric Review" : q.feedback?.isCorrect ? `Correct (+${q.feedback?.coinsEarned || 0} Coins)` : "Incorrect (Solution Locked)"}</span>
              </div>
              ${q.feedback?.solutionUnlocked ? `<div style="font-size:0.87rem;">${esc(q.feedback.explanation || "")}</div>` : ""}
            </div>
          `).join("")}
        </div>
      `;
    }

    function render() {
      let html = "";
      if (state.view === "hub") html = renderHubView();
      else if (state.view === "progress") html = renderProgressView();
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
          if (e.key === "Enter") { state.puzzlesPage = 1; loadCategoryPuzzles(); }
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
        if (action === "retry-hub") return loadHub(true);
        if (action === "open-progress") return loadProgress(1);
        if (action === "prog-prev") return loadProgress(Math.max(1, state.progressPage - 1));
        if (action === "prog-next") return loadProgress(state.progressPage + 1);
        if (action === "open-admin" && window.DSALogicalManager) {
          return window.DSALogicalManager.mountManager(container, { onBack: () => loadHub(true) });
        }
        if (action === "open-category") return openCategory(btn.getAttribute("data-category"));
        if (action === "set-diff") {
          state.difficulty = btn.getAttribute("data-diff") || "All";
          state.puzzlesPage = 1;
          return loadCategoryPuzzles();
        }
        if (action === "run-cat-search") { state.puzzlesPage = 1; return loadCategoryPuzzles(); }
        if (action === "cat-prev") { state.puzzlesPage = Math.max(1, state.puzzlesPage - 1); return loadCategoryPuzzles(); }
        if (action === "cat-next") { state.puzzlesPage += 1; return loadCategoryPuzzles(); }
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
        if (action === "request-unlock") {
          state.confirmUnlockQuestionId = btn.getAttribute("data-qid");
          state.error = "";
          return render();
        }
        if (action === "cancel-unlock") {
          state.confirmUnlockQuestionId = null;
          return render();
        }
        if (action === "confirm-unlock") {
          return confirmSolutionUnlock(btn.getAttribute("data-qid"));
        }
        if (action === "next-question") {
          state.currentIndex += 1;
          state.error = "";
          state.toast = "";
          resetDraftForCurrentQuestion();
          return render();
        }
        if (action === "view-summary") {
          state.view = "summary";
          return render();
        }
      });
    }

    loadHub(true);
  }

  window.DSALogicalUI = { mountLogicalHub };
})();
