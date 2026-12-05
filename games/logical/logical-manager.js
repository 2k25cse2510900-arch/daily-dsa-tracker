"use strict";

(function initDSALogicalManager() {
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

  function blankForm() {
    return {
      id: null,
      category: "visual_logic",
      subtype: "",
      difficulty: "Easy",
      status: "draft",
      answerType: "mcq",
      title: "",
      statement: "",
      assumptions: "",
      imageUrl: "",
      imageAlt: "",
      mediaType: "none",
      videoUrl: "",
      videoPosterUrl: "",
      videoDurationSec: "",
      videoTranscript: "",
      allowReplay: true,
      optionsText: "Option A\nOption B\nOption C\nOption D",
      correctIndex: 0,
      correctAnswer: "",
      acceptedAnswersText: "",
      correctOrderText: "",
      rubric: "",
      explanation: "",
      solutionStepsText: "",
      rewardCoins: "",
      unlockCostCoins: ""
    };
  }

  function questionToForm(q) {
    return {
      id: q.id,
      category: q.category || "visual_logic",
      subtype: q.subtype || "",
      difficulty: q.difficulty || "Easy",
      status: q.status || "draft",
      answerType: q.answerType || "mcq",
      title: q.title || "",
      statement: q.statement || "",
      assumptions: q.assumptions || "",
      imageUrl: q.imageUrl || "",
      imageAlt: q.imageAlt || "",
      mediaType: q.mediaType || (q.videoUrl ? "video" : q.imageUrl ? "image" : "none"),
      videoUrl: q.videoUrl || "",
      videoPosterUrl: q.videoPosterUrl || "",
      videoDurationSec: q.videoDurationSec != null ? String(q.videoDurationSec) : "",
      videoTranscript: q.videoTranscript || "",
      allowReplay: q.allowReplay !== false,
      optionsText: Array.isArray(q.options) ? q.options.join("\n") : "",
      correctIndex: Number(q.correctIndex) || 0,
      correctAnswer: q.correctAnswer || "",
      acceptedAnswersText: Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers.join(", ") : "",
      correctOrderText: Array.isArray(q.correctOrder) ? q.correctOrder.join("\n") : "",
      rubric: q.rubric || "",
      explanation: q.explanation || "",
      solutionStepsText: Array.isArray(q.solutionSteps) ? q.solutionSteps.join("\n") : "",
      rewardCoins: q.rewardCoins != null ? String(q.rewardCoins) : "",
      unlockCostCoins: q.unlockCostCoins != null ? String(q.unlockCostCoins) : ""
    };
  }

  function formToPayload(f) {
    const options = String(f.optionsText || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const acceptedAnswers = String(f.acceptedAnswersText || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const correctOrder = String(f.correctOrderText || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const solutionSteps = String(f.solutionStepsText || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      category: f.category,
      subtype: f.subtype.trim(),
      difficulty: f.difficulty,
      status: f.status,
      answerType: f.answerType,
      title: f.title.trim(),
      statement: f.statement.trim(),
      assumptions: f.assumptions.trim(),
      imageUrl: f.imageUrl.trim(),
      imageAlt: f.imageAlt.trim(),
      mediaType: f.mediaType || (f.videoUrl.trim() ? "video" : f.imageUrl.trim() ? "image" : "none"),
      videoUrl: f.videoUrl.trim(),
      videoPosterUrl: f.videoPosterUrl.trim(),
      videoDurationSec: f.videoDurationSec === "" ? null : Number(f.videoDurationSec),
      videoTranscript: f.videoTranscript.trim(),
      allowReplay: Boolean(f.allowReplay),
      options,
      correctIndex: Number(f.correctIndex) || 0,
      correctAnswer: f.correctAnswer.trim(),
      acceptedAnswers,
      correctOrder,
      rubric: f.rubric.trim(),
      explanation: f.explanation.trim(),
      solutionSteps,
      rewardCoins: f.rewardCoins === "" ? null : Number(f.rewardCoins),
      unlockCostCoins: f.unlockCostCoins === "" ? null : Number(f.unlockCostCoins)
    };
  }

  function mountManager(container, opts = {}) {
    if (!container) return;
    const onBack = typeof opts.onBack === "function" ? opts.onBack : null;

    const state = {
      stats: null,
      list: { questions: [], total: 0, page: 1, totalPages: 1 },
      filters: { category: "All", difficulty: "All", status: "All", answerType: "All", search: "", page: 1 },
      modal: null, // null | "edit" | "import"
      form: blankForm(),
      showPreview: false,
      importFormat: "json",
      importText: "",
      busy: false,
      error: "",
      notice: ""
    };

    async function refresh() {
      state.busy = true;
      state.error = "";
      render();
      try {
        const params = new URLSearchParams();
        Object.entries(state.filters).forEach(([k, v]) => {
          if (v && v !== "All") params.set(k, String(v));
        });
        params.set("limit", "15");
        const [stats, list] = await Promise.all([
          apiCall("/api/games/logical/admin/stats"),
          apiCall(`/api/games/logical/admin/questions?${params.toString()}`)
        ]);
        state.stats = stats;
        state.list = list;
      } catch (err) {
        state.error = err.message || "Could not load Question Manager.";
      } finally {
        state.busy = false;
        render();
      }
    }

    async function saveModalQuestion() {
      state.busy = true;
      state.error = "";
      render();
      try {
        const payload = formToPayload(state.form);
        if (state.form.id) {
          await apiCall(`/api/games/logical/admin/questions/${encodeURIComponent(state.form.id)}`, {
            method: "PUT",
            body: JSON.stringify(payload)
          });
          state.notice = "Puzzle updated (version incremented).";
        } else {
          await apiCall("/api/games/logical/admin/questions", {
            method: "POST",
            body: JSON.stringify(payload)
          });
          state.notice = "New puzzle created.";
        }
        state.modal = null;
        await refresh();
      } catch (err) {
        state.error = err.message || "Could not save puzzle.";
        state.busy = false;
        render();
      }
    }

    async function toggleStatus(id, targetStatus) {
      state.error = "";
      state.notice = "";
      try {
        await apiCall(`/api/games/logical/admin/questions/${encodeURIComponent(id)}/status`, {
          method: "POST",
          body: JSON.stringify({ status: targetStatus })
        });
        state.notice = `Updated puzzle status to ${targetStatus}.`;
        await refresh();
      } catch (err) {
        state.error = err.message || "Could not update status.";
        render();
      }
    }

    async function archiveQuestion(id) {
      state.error = "";
      state.notice = "";
      try {
        await apiCall(`/api/games/logical/admin/questions/${encodeURIComponent(id)}`, {
          method: "DELETE"
        });
        state.notice = "Puzzle archived.";
        await refresh();
      } catch (err) {
        state.error = err.message || "Could not archive puzzle.";
        render();
      }
    }

    async function uploadImageFile(file) {
      if (!file) return;
      state.busy = true;
      state.error = "";
      render();
      try {
        const buf = await file.arrayBuffer();
        const res = await fetch("/api/games/logical/admin/upload-image", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": file.type || "image/png" },
          body: buf
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
        state.form.imageUrl = data.imageUrl;
        if (!state.form.imageAlt) state.form.imageAlt = state.form.title || file.name;
        state.notice = "Image uploaded and attached.";
      } catch (err) {
        state.error = err.message || "Image upload failed.";
      } finally {
        state.busy = false;
        render();
      }
    }

    async function runImport() {
      state.busy = true;
      state.error = "";
      render();
      try {
        const res = await apiCall("/api/games/logical/admin/import", {
          method: "POST",
          body: JSON.stringify({ format: state.importFormat, content: state.importText })
        });
        state.notice = `Imported ${res.importedCount} draft(s). Skipped ${res.skippedDuplicates?.length || 0} duplicate(s), ${res.errors?.length || 0} error(s).`;
        state.modal = null;
        await refresh();
      } catch (err) {
        state.error = err.message || "Import failed.";
        state.busy = false;
        render();
      }
    }

    function renderEditModal() {
      const f = state.form;
      const previewBlock = state.showPreview
        ? `
          <div class="dsa-logical-solver-card" style="background:#FFFDF8;">
            <div class="dsa-logical-kicker">Live Preview</div>
            <strong>${esc(f.title || "(Untitled Puzzle)")}</strong>
            ${f.imageUrl ? `<div class="dsa-logical-image-stage"><img src="${esc(f.imageUrl)}" alt="${esc(f.imageAlt || f.title)}" /></div>` : ""}
            <p class="dsa-logical-statement">${esc(f.statement)}</p>
            ${f.assumptions ? `<div class="dsa-logical-assumptions">${esc(f.assumptions)}</div>` : ""}
          </div>
        `
        : "";

      return `
        <div class="dsa-logical-modal-backdrop">
          <div class="dsa-logical-modal">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <h3 style="margin:0;">${f.id ? "Edit Logical Puzzle" : "Add Logical Puzzle"}</h3>
              <div style="display:flex;gap:8px;">
                <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="toggle-preview">${state.showPreview ? "Hide Preview" : "Live Preview"}</button>
                <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="close-modal">Close</button>
              </div>
            </div>
            ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
            ${previewBlock}
            <div class="dsa-logical-form-grid">
              <div class="dsa-logical-field">
                <label>Category</label>
                <select class="dsa-logical-select" data-field="category">
                  <option value="visual_logic" ${f.category === "visual_logic" ? "selected" : ""}>Visual Logic Puzzles</option>
                  <option value="interview_brain_teasers" ${f.category === "interview_brain_teasers" ? "selected" : ""}>Interview Brain Teasers</option>
                  <option value="mathematical_logic" ${f.category === "mathematical_logic" ? "selected" : ""}>Mathematical & Number Logic</option>
                  <option value="deduction_strategy" ${f.category === "deduction_strategy" ? "selected" : ""}>Deduction & Strategy Puzzles</option>
                </select>
              </div>
              <div class="dsa-logical-field">
                <label>Subtype Tag</label>
                <input type="text" class="dsa-logical-input" data-field="subtype" value="${esc(f.subtype)}" placeholder="e.g. pattern_completion, two_eggs" />
              </div>
              <div class="dsa-logical-field">
                <label>Difficulty</label>
                <select class="dsa-logical-select" data-field="difficulty">
                  <option value="Easy" ${f.difficulty === "Easy" ? "selected" : ""}>Easy</option>
                  <option value="Medium" ${f.difficulty === "Medium" ? "selected" : ""}>Medium</option>
                  <option value="Hard" ${f.difficulty === "Hard" ? "selected" : ""}>Hard</option>
                </select>
              </div>
              <div class="dsa-logical-field">
                <label>Status</label>
                <select class="dsa-logical-select" data-field="status">
                  <option value="draft" ${f.status === "draft" ? "selected" : ""}>Draft</option>
                  <option value="review" ${f.status === "review" ? "selected" : ""}>Review</option>
                  <option value="published" ${f.status === "published" ? "selected" : ""}>Published</option>
                  <option value="archived" ${f.status === "archived" ? "selected" : ""}>Archived</option>
                </select>
              </div>
              <div class="dsa-logical-field">
                <label>Answer Type</label>
                <select class="dsa-logical-select" data-field="answerType">
                  <option value="mcq" ${f.answerType === "mcq" ? "selected" : ""}>MCQ (Multiple Choice)</option>
                  <option value="numeric" ${f.answerType === "numeric" ? "selected" : ""}>Numeric / Exact Text</option>
                  <option value="ordered_steps" ${f.answerType === "ordered_steps" ? "selected" : ""}>Ordered Steps</option>
                  <option value="open_ended" ${f.answerType === "open_ended" ? "selected" : ""}>Open-Ended (Rubric)</option>
                </select>
              </div>
              <div class="dsa-logical-field">
                <label>Title</label>
                <input type="text" class="dsa-logical-input" data-field="title" value="${esc(f.title)}" />
              </div>
              <div class="dsa-logical-field">
                <label>Reward Coins (blank = difficulty default)</label>
                <input type="number" min="0" max="500" class="dsa-logical-input" data-field="rewardCoins" value="${esc(f.rewardCoins)}" placeholder="Default (3/5/8)" />
              </div>
              <div class="dsa-logical-field">
                <label>Solution Unlock Cost (blank = default)</label>
                <input type="number" min="0" max="500" class="dsa-logical-input" data-field="unlockCostCoins" value="${esc(f.unlockCostCoins)}" placeholder="Default (5/10/15)" />
              </div>
            </div>
            <div class="dsa-logical-field">
              <label>Puzzle Statement</label>
              <textarea class="dsa-logical-textarea" rows="3" data-field="statement">${esc(f.statement)}</textarea>
            </div>
            <div class="dsa-logical-field">
              <label>Assumptions (optional)</label>
              <input type="text" class="dsa-logical-input" data-field="assumptions" value="${esc(f.assumptions)}" />
            </div>
            <div class="dsa-logical-form-grid">
              <div class="dsa-logical-field">
                <label>Image URL (required for Visual Logic)</label>
                <input type="text" class="dsa-logical-input" data-field="imageUrl" value="${esc(f.imageUrl)}" placeholder="/games/logical/assets/vl-01.svg or /uploads/logical-puzzles/..." />
              </div>
              <div class="dsa-logical-field">
                <label>Upload PNG / JPEG / WebP (max 2MB)</label>
                <input type="file" id="dsaLogicalImageUploadInput" accept="image/png,image/jpeg,image/webp" />
              </div>
            </div>
            <div class="dsa-logical-field">
              <label>Image Alt Text</label>
              <input type="text" class="dsa-logical-input" data-field="imageAlt" value="${esc(f.imageAlt)}" />
            </div>
            <div class="dsa-logical-form-grid">
              <div class="dsa-logical-field">
                <label>Media Type</label>
                <select class="dsa-logical-select" data-field="mediaType">
                  <option value="none" ${f.mediaType === "none" ? "selected" : ""}>Text Only</option>
                  <option value="image" ${f.mediaType === "image" ? "selected" : ""}>Image Puzzle</option>
                  <option value="animated_svg" ${f.mediaType === "animated_svg" ? "selected" : ""}>Animated Diagram (SVG)</option>
                  <option value="video" ${f.mediaType === "video" ? "selected" : ""}>Video Puzzle</option>
                </select>
              </div>
              <div class="dsa-logical-field">
                <label>Video URL (/learning-videos/*.mp4, HTTPS MP4/WebM, YouTube, Vimeo)</label>
                <input type="text" class="dsa-logical-input" data-field="videoUrl" value="${esc(f.videoUrl)}" placeholder="/learning-videos/binary-search.mp4" />
              </div>
              <div class="dsa-logical-field">
                <label>Video Poster URL (optional)</label>
                <input type="text" class="dsa-logical-input" data-field="videoPosterUrl" value="${esc(f.videoPosterUrl)}" placeholder="/games/logical/assets/vl-01.svg" />
              </div>
              <div class="dsa-logical-field">
                <label>Video Duration (seconds, optional)</label>
                <input type="number" min="1" max="1800" class="dsa-logical-input" data-field="videoDurationSec" value="${esc(f.videoDurationSec)}" placeholder="e.g. 45" />
              </div>
            </div>
            <div class="dsa-logical-field">
              <label>Video Transcript / Captions (optional)</label>
              <textarea class="dsa-logical-textarea" rows="2" data-field="videoTranscript">${esc(f.videoTranscript)}</textarea>
            </div>
            ${f.answerType === "mcq" ? `
              <div class="dsa-logical-form-grid">
                <div class="dsa-logical-field">
                  <label>Options (one per line, 2–6)</label>
                  <textarea class="dsa-logical-textarea" rows="4" data-field="optionsText">${esc(f.optionsText)}</textarea>
                </div>
                <div class="dsa-logical-field">
                  <label>Correct Option Index (0-based)</label>
                  <input type="number" min="0" max="5" class="dsa-logical-input" data-field="correctIndex" value="${esc(f.correctIndex)}" />
                </div>
              </div>
            ` : f.answerType === "numeric" ? `
              <div class="dsa-logical-form-grid">
                <div class="dsa-logical-field">
                  <label>Correct Answer</label>
                  <input type="text" class="dsa-logical-input" data-field="correctAnswer" value="${esc(f.correctAnswer)}" />
                </div>
                <div class="dsa-logical-field">
                  <label>Accepted Aliases (comma-separated)</label>
                  <input type="text" class="dsa-logical-input" data-field="acceptedAnswersText" value="${esc(f.acceptedAnswersText)}" />
                </div>
              </div>
            ` : f.answerType === "ordered_steps" ? `
              <div class="dsa-logical-field">
                <label>Correct Ordered Steps (one step per line)</label>
                <textarea class="dsa-logical-textarea" rows="4" data-field="correctOrderText">${esc(f.correctOrderText)}</textarea>
              </div>
            ` : `
              <div class="dsa-logical-field">
                <label>Evaluation Rubric (for open-ended self-review)</label>
                <textarea class="dsa-logical-textarea" rows="3" data-field="rubric">${esc(f.rubric)}</textarea>
              </div>
            `}
            <div class="dsa-logical-field">
              <label>Explanation (required to publish)</label>
              <textarea class="dsa-logical-textarea" rows="2" data-field="explanation">${esc(f.explanation)}</textarea>
            </div>
            <div class="dsa-logical-field">
              <label>Solution Steps (one per line)</label>
              <textarea class="dsa-logical-textarea" rows="3" data-field="solutionStepsText">${esc(f.solutionStepsText)}</textarea>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button type="button" class="dsa-logical-btn" data-action="close-modal">Cancel</button>
              <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="save-question" ${state.busy ? "disabled" : ""}>Save Puzzle</button>
            </div>
          </div>
        </div>
      `;
    }

    function renderSettingsModal() {
      const cfg = state.stats?.settings || {
        dailyRewardCap: 100,
        rewardsByDifficulty: { Easy: 3, Medium: 5, Hard: 8 },
        unlockCostsByDifficulty: { Easy: 5, Medium: 10, Hard: 15 }
      };
      return `
        <div class="dsa-logical-modal-backdrop">
          <div class="dsa-logical-modal">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h3 style="margin:0;">Logical Building Coin &amp; Unlock Defaults</h3>
              <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="close-modal">Close</button>
            </div>
            ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
            <div class="dsa-logical-form-grid">
              <div class="dsa-logical-field"><label>Easy Reward (Coins)</label><input type="number" min="0" max="500" class="dsa-logical-input" id="cfgRewEasy" value="${esc(cfg.rewardsByDifficulty?.Easy ?? 3)}" /></div>
              <div class="dsa-logical-field"><label>Easy Unlock Cost (Coins)</label><input type="number" min="0" max="500" class="dsa-logical-input" id="cfgCostEasy" value="${esc(cfg.unlockCostsByDifficulty?.Easy ?? 5)}" /></div>
              <div class="dsa-logical-field"><label>Medium Reward (Coins)</label><input type="number" min="0" max="500" class="dsa-logical-input" id="cfgRewMed" value="${esc(cfg.rewardsByDifficulty?.Medium ?? 5)}" /></div>
              <div class="dsa-logical-field"><label>Medium Unlock Cost (Coins)</label><input type="number" min="0" max="500" class="dsa-logical-input" id="cfgCostMed" value="${esc(cfg.unlockCostsByDifficulty?.Medium ?? 10)}" /></div>
              <div class="dsa-logical-field"><label>Hard Reward (Coins)</label><input type="number" min="0" max="500" class="dsa-logical-input" id="cfgRewHard" value="${esc(cfg.rewardsByDifficulty?.Hard ?? 8)}" /></div>
              <div class="dsa-logical-field"><label>Hard Unlock Cost (Coins)</label><input type="number" min="0" max="500" class="dsa-logical-input" id="cfgCostHard" value="${esc(cfg.unlockCostsByDifficulty?.Hard ?? 15)}" /></div>
            </div>
            <div class="dsa-logical-field">
              <label>Daily Reward Cap per Member (Coins, 0 = unlimited)</label>
              <input type="number" min="0" max="10000" class="dsa-logical-input" id="cfgDailyCap" value="${esc(cfg.dailyRewardCap ?? 100)}" />
            </div>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button type="button" class="dsa-logical-btn" data-action="close-modal">Cancel</button>
              <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="save-settings" ${state.busy ? "disabled" : ""}>Save Settings</button>
            </div>
          </div>
        </div>
      `;
    }

    async function saveSettings() {
      const root = container.querySelector(".dsa-logical-root");
      if (!root) return;
      state.busy = true;
      state.error = "";
      try {
        await apiCall("/api/games/logical/admin/settings", {
          method: "PUT",
          body: JSON.stringify({
            dailyRewardCap: Number(root.querySelector("#cfgDailyCap")?.value ?? 100),
            rewardsByDifficulty: {
              Easy: Number(root.querySelector("#cfgRewEasy")?.value ?? 3),
              Medium: Number(root.querySelector("#cfgRewMed")?.value ?? 5),
              Hard: Number(root.querySelector("#cfgRewHard")?.value ?? 8)
            },
            unlockCostsByDifficulty: {
              Easy: Number(root.querySelector("#cfgCostEasy")?.value ?? 5),
              Medium: Number(root.querySelector("#cfgCostMed")?.value ?? 10),
              Hard: Number(root.querySelector("#cfgCostHard")?.value ?? 15)
            }
          })
        });
        state.notice = "Coin reward and unlock settings updated.";
        state.modal = null;
        await refresh();
      } catch (err) {
        state.error = err.message || "Could not save settings.";
        state.busy = false;
        render();
      }
    }

    function renderImportModal() {
      return `
        <div class="dsa-logical-modal-backdrop">
          <div class="dsa-logical-modal">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h3 style="margin:0;">Import Logical Puzzles (Drafts)</h3>
              <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="close-modal">Close</button>
            </div>
            ${state.error ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}
            <div class="dsa-logical-field">
              <label>Format</label>
              <select class="dsa-logical-select" id="dsaLogicalImportFormat">
                <option value="json" ${state.importFormat === "json" ? "selected" : ""}>JSON Array</option>
                <option value="csv" ${state.importFormat === "csv" ? "selected" : ""}>CSV</option>
              </select>
            </div>
            <div class="dsa-logical-field">
              <label>Paste JSON or CSV Content</label>
              <textarea class="dsa-logical-textarea" rows="8" id="dsaLogicalImportText" placeholder='[{"category":"mathematical_logic","difficulty":"Easy","answerType":"numeric","title":"...","statement":"...","correctAnswer":"42","explanation":"..."}]'>${esc(state.importText)}</textarea>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button type="button" class="dsa-logical-btn" data-action="close-modal">Cancel</button>
              <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="run-import" ${state.busy ? "disabled" : ""}>Import as Drafts</button>
            </div>
          </div>
        </div>
      `;
    }

    function render() {
      const s = state.stats || { totalQuestions: 0, totalAttempts: 0, byStatus: {}, byCategory: {} };
      const rows = state.list?.questions || [];

      container.innerHTML = `
        <section class="dsa-logical-root">
          <div class="dsa-logical-header">
            <div class="dsa-logical-title-wrap">
              <span class="dsa-logical-kicker">Admin Only · Question Bank</span>
              <h2 class="dsa-logical-title">Logical Building Question Manager</h2>
              <p class="dsa-logical-subtitle">Create, edit, upload visual puzzles, publish, and import/export across all 4 categories.</p>
            </div>
            <div class="dsa-logical-actions">
              <button type="button" class="dsa-logical-btn dsa-logical-btn-primary" data-action="new-question">+ Add Puzzle</button>
              <button type="button" class="dsa-logical-btn dsa-logical-btn-gold" data-action="open-settings">⚙ Coin Defaults</button>
              <button type="button" class="dsa-logical-btn" data-action="open-import">Import JSON/CSV</button>
              <a class="dsa-logical-btn" href="/api/games/logical/admin/export?format=json" download="dsa-logical-questions.json" style="text-decoration:none;">Export JSON</a>
              <a class="dsa-logical-btn" href="/api/games/logical/admin/export?format=csv" download="dsa-logical-questions.csv" style="text-decoration:none;">Export CSV</a>
              ${onBack ? `<button type="button" class="dsa-logical-btn" data-action="back-logical">← Back to Logical Building</button>` : ""}
            </div>
          </div>

          <div class="dsa-logical-stats-row">
            <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Total Puzzles</div><div class="dsa-logical-stat-val">${s.totalQuestions || 0}</div></div>
            <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Published</div><div class="dsa-logical-stat-val">${s.byStatus?.published || 0}</div></div>
            <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Draft / Review</div><div class="dsa-logical-stat-val">${(s.byStatus?.draft || 0) + (s.byStatus?.review || 0)}</div></div>
            <div class="dsa-logical-stat-box"><div class="dsa-logical-stat-label">Player Attempts</div><div class="dsa-logical-stat-val">${s.totalAttempts || 0}</div></div>
          </div>

          <div class="dsa-logical-toolbar">
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <select class="dsa-logical-select" style="width:auto;" data-filter="category">
                <option value="All">All Categories</option>
                <option value="visual_logic" ${state.filters.category === "visual_logic" ? "selected" : ""}>Visual Logic</option>
                <option value="interview_brain_teasers" ${state.filters.category === "interview_brain_teasers" ? "selected" : ""}>Interview Teasers</option>
                <option value="mathematical_logic" ${state.filters.category === "mathematical_logic" ? "selected" : ""}>Mathematical Logic</option>
                <option value="deduction_strategy" ${state.filters.category === "deduction_strategy" ? "selected" : ""}>Deduction & Strategy</option>
              </select>
              <select class="dsa-logical-select" style="width:auto;" data-filter="difficulty">
                <option value="All">All Difficulties</option>
                <option value="Easy" ${state.filters.difficulty === "Easy" ? "selected" : ""}>Easy</option>
                <option value="Medium" ${state.filters.difficulty === "Medium" ? "selected" : ""}>Medium</option>
                <option value="Hard" ${state.filters.difficulty === "Hard" ? "selected" : ""}>Hard</option>
              </select>
              <select class="dsa-logical-select" style="width:auto;" data-filter="status">
                <option value="All">All Statuses</option>
                <option value="published" ${state.filters.status === "published" ? "selected" : ""}>Published</option>
                <option value="draft" ${state.filters.status === "draft" ? "selected" : ""}>Draft</option>
                <option value="review" ${state.filters.status === "review" ? "selected" : ""}>Review</option>
                <option value="archived" ${state.filters.status === "archived" ? "selected" : ""}>Archived</option>
              </select>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <input type="text" class="dsa-logical-input" id="dsaLogicalAdminSearch" placeholder="Search title/statement..." value="${esc(state.filters.search)}" />
              <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="apply-search">Filter</button>
            </div>
          </div>

          ${state.notice ? `<div class="dsa-logical-feedback is-correct"><strong>${esc(state.notice)}</strong></div>` : ""}
          ${state.error && !state.modal ? `<div class="dsa-logical-error-banner">${esc(state.error)}</div>` : ""}

          <div class="dsa-logical-table-wrap">
            <table class="dsa-logical-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Difficulty</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Ver</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((q) => `
                  <tr>
                    <td><strong>${esc(q.title)}</strong></td>
                    <td>${esc(q.category)}</td>
                    <td>${esc(q.difficulty)}</td>
                    <td>${esc(q.answerType)}</td>
                    <td><span class="dsa-logical-pill">${esc(q.status)}</span></td>
                    <td>v${q.version || 1}</td>
                    <td>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="edit-question" data-id="${esc(q.id)}">Edit</button>
                        ${q.status !== "published"
                          ? `<button type="button" class="dsa-logical-btn dsa-logical-btn-sm dsa-logical-btn-gold" data-action="set-status" data-status="published" data-id="${esc(q.id)}">Publish</button>`
                          : `<button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="set-status" data-status="draft" data-id="${esc(q.id)}">Unpublish</button>`
                        }
                        ${q.status !== "archived"
                          ? `<button type="button" class="dsa-logical-btn dsa-logical-btn-sm dsa-logical-btn-danger" data-action="archive-question" data-id="${esc(q.id)}">Archive</button>`
                          : ""
                        }
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="dsa-logical-subtitle">Page ${state.list.page} of ${state.list.totalPages} (${state.list.total} total)</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="prev-page" ${state.list.page <= 1 ? "disabled" : ""}>Previous</button>
              <button type="button" class="dsa-logical-btn dsa-logical-btn-sm" data-action="next-page" ${state.list.page >= state.list.totalPages ? "disabled" : ""}>Next</button>
            </div>
          </div>

          ${state.modal === "edit" ? renderEditModal() : state.modal === "import" ? renderImportModal() : state.modal === "settings" ? renderSettingsModal() : ""}
        </section>
      `;

      bindEvents();
    }

    function bindEvents() {
      const root = container.querySelector(".dsa-logical-root");
      if (!root) return;

      root.querySelectorAll("[data-filter]").forEach((sel) => {
        sel.addEventListener("change", (e) => {
          state.filters[sel.getAttribute("data-filter")] = e.target.value;
          state.filters.page = 1;
          refresh();
        });
      });

      const searchEl = root.querySelector("#dsaLogicalAdminSearch");
      if (searchEl) {
        searchEl.addEventListener("input", (e) => { state.filters.search = e.target.value; });
        searchEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            state.filters.page = 1;
            refresh();
          }
        });
      }

      root.querySelectorAll("[data-field]").forEach((el) => {
        const key = el.getAttribute("data-field");
        const handler = (e) => {
          state.form[key] = e.target.value;
          if (key === "answerType") render();
        };
        el.addEventListener(el.tagName === "SELECT" ? "change" : "input", handler);
      });

      const uploadEl = root.querySelector("#dsaLogicalImageUploadInput");
      if (uploadEl) {
        uploadEl.addEventListener("change", (e) => {
          const file = e.target.files?.[0];
          if (file) uploadImageFile(file);
        });
      }

      const impFmt = root.querySelector("#dsaLogicalImportFormat");
      if (impFmt) impFmt.addEventListener("change", (e) => { state.importFormat = e.target.value; });
      const impTxt = root.querySelector("#dsaLogicalImportText");
      if (impTxt) impTxt.addEventListener("input", (e) => { state.importText = e.target.value; });

      root.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-action]");
        if (!btn) return;
        const action = btn.getAttribute("data-action");
        if (action === "back-logical" && onBack) return onBack();
        if (action === "apply-search") { state.filters.page = 1; return refresh(); }
        if (action === "prev-page") { state.filters.page = Math.max(1, state.filters.page - 1); return refresh(); }
        if (action === "next-page") { state.filters.page += 1; return refresh(); }
        if (action === "new-question") {
          state.form = blankForm();
          state.showPreview = false;
          state.error = "";
          state.modal = "edit";
          return render();
        }
        if (action === "edit-question") {
          const id = btn.getAttribute("data-id");
          const q = (state.list.questions || []).find((item) => item.id === id);
          if (q) {
            state.form = questionToForm(q);
            state.showPreview = false;
            state.error = "";
            state.modal = "edit";
            render();
          }
          return;
        }
        if (action === "set-status") {
          return toggleStatus(btn.getAttribute("data-id"), btn.getAttribute("data-status"));
        }
        if (action === "archive-question") {
          return archiveQuestion(btn.getAttribute("data-id"));
        }
        if (action === "open-settings") {
          state.modal = "settings";
          state.error = "";
          return render();
        }
        if (action === "save-settings") return saveSettings();
        if (action === "open-import") {
          state.modal = "import";
          state.error = "";
          return render();
        }
        if (action === "close-modal") {
          state.modal = null;
          state.error = "";
          return render();
        }
        if (action === "toggle-preview") {
          state.showPreview = !state.showPreview;
          return render();
        }
        if (action === "save-question") return saveModalQuestion();
        if (action === "run-import") return runImport();
      });
    }

    refresh();
  }

  window.DSALogicalManager = { mountManager };
})();
