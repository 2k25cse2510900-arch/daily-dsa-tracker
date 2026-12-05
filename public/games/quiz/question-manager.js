"use strict";

(function initDsaQuizQuestionManager() {
  let state = {
    stats: null,
    questions: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
    filters: { search: "", status: "", topic: "", difficulty: "", type: "" }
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

  async function loadData(page = 1) {
    const qs = new URLSearchParams({
      page: String(page),
      limit: "15",
      ...(state.filters.search ? { search: state.filters.search } : {}),
      ...(state.filters.status ? { status: state.filters.status } : {}),
      ...(state.filters.topic ? { topic: state.filters.topic } : {}),
      ...(state.filters.difficulty ? { difficulty: state.filters.difficulty } : {}),
      ...(state.filters.type ? { type: state.filters.type } : {})
    });
    const [stats, list] = await Promise.all([
      apiCall("/api/games/quiz/admin/stats"),
      apiCall(`/api/games/quiz/admin/questions?${qs.toString()}`)
    ]);
    state.stats = stats;
    state.questions = list.questions || [];
    state.pagination = list.pagination || { page: 1, totalPages: 1, total: 0 };
  }

  function openQuestionEditorModal(container, existing = null, onSaved = () => {}) {
    const isEdit = Boolean(existing);
    const modal = document.createElement("div");
    modal.className = "dsa-games-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");

    const topics = state.stats?.topics || ["Arrays", "Strings", "Hashing", "Two Pointers", "Binary Search", "Sorting", "Stack and Queue", "Linked Lists", "Recursion", "Trees", "Graphs", "Dynamic Programming"];
    const types = state.stats?.types || ["time_complexity", "output_prediction", "algorithm_selection", "data_structure_selection", "why_this_algorithm", "code_analysis"];
    const typeLabels = state.stats?.typeLabels || {};
    const opts = existing?.options || ["", "", "", ""];

    modal.innerHTML = `
      <div class="dsa-games-modal-backdrop" id="qmEditBackdrop"></div>
      <div class="dsa-quiz-modal-dialog" style="width:min(760px,100%);">
        <button type="button" class="dsa-games-modal-close" id="qmEditCloseBtn" aria-label="Close" style="background:#FFF2DC;color:#36291D;border:1px solid #E8DCCE;">&times;</button>
        <h3 style="margin:0 0 12px;">${isEdit ? "Edit Quiz Question" : "Add New Quiz Question"}</h3>

        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:10px;">
          <label><small>Type</small><select class="dsa-quiz-select" id="qmType">${types.map(t => `<option value="${t}" ${existing?.type === t ? "selected" : ""}>${esc(typeLabels[t] || t)}</option>`).join("")}</select></label>
          <label><small>Topic</small><select class="dsa-quiz-select" id="qmTopic">${topics.map(t => `<option value="${esc(t)}" ${existing?.topic === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
          <label><small>Difficulty</small><select class="dsa-quiz-select" id="qmDiff">${["Easy", "Medium", "Hard"].map(d => `<option value="${d}" ${(existing?.difficulty || "Medium") === d ? "selected" : ""}>${d}</option>`).join("")}</select></label>
          <label><small>Language</small><select class="dsa-quiz-select" id="qmLang"><option value="">None</option>${["python3", "javascript", "java", "cpp"].map(l => `<option value="${l}" ${existing?.language === l ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        </div>

        <label style="display:block;margin-bottom:8px;"><small>Question Statement</small><textarea class="dsa-quiz-textarea" id="qmStmt" rows="3">${esc(existing?.statement || "")}</textarea></label>
        <label style="display:block;margin-bottom:8px;"><small>Code Snippet (Optional)</small><textarea class="dsa-quiz-textarea" id="qmCode" rows="4" style="font-family:monospace;">${esc(existing?.codeSnippet || "")}</textarea></label>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:8px;">
          <label><small>Option A</small><input class="dsa-quiz-input" id="qmOpt0" value="${esc(opts[0])}"></label>
          <label><small>Option B</small><input class="dsa-quiz-input" id="qmOpt1" value="${esc(opts[1])}"></label>
          <label><small>Option C</small><input class="dsa-quiz-input" id="qmOpt2" value="${esc(opts[2])}"></label>
          <label><small>Option D</small><input class="dsa-quiz-input" id="qmOpt3" value="${esc(opts[3])}"></label>
        </div>

        <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-bottom:8px;">
          <label><small>Correct Option</small><select class="dsa-quiz-select" id="qmCorrect">${[0, 1, 2, 3].map(i => `<option value="${i}" ${Number(existing?.correctIndex) === i ? "selected" : ""}>Option ${["A", "B", "C", "D"][i]}</option>`).join("")}</select></label>
          <label><small>Source / Reference</small><input class="dsa-quiz-input" id="qmSource" value="${esc(existing?.source || "DSAverse Original")}"></label>
        </div>

        <label style="display:block;margin-bottom:10px;"><small>Explanation</small><textarea class="dsa-quiz-textarea" id="qmExp" rows="2">${esc(existing?.explanation || "")}</textarea></label>

        <div id="qmPreviewBox" class="dsa-quiz-code-wrap" hidden style="margin-bottom:10px;"></div>
        <div id="qmFormErr" class="dsa-quiz-alert" hidden style="margin-bottom:10px;"></div>

        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <button type="button" class="dsa-quiz-btn is-sm" id="qmPreviewBtn">Preview Question</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="dsa-quiz-btn is-sm" id="qmSaveDraftBtn">Save Draft</button>
            <button type="button" class="dsa-quiz-btn is-sm" id="qmSaveReviewBtn">Submit for Review</button>
            <button type="button" class="dsa-quiz-btn is-primary is-sm" id="qmPublishBtn">Publish</button>
          </div>
        </div>
      </div>
    `;

    container.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector("#qmEditCloseBtn")?.addEventListener("click", close);
    modal.querySelector("#qmEditBackdrop")?.addEventListener("click", close);

    function gather() {
      return {
        type: modal.querySelector("#qmType").value,
        topic: modal.querySelector("#qmTopic").value,
        difficulty: modal.querySelector("#qmDiff").value,
        language: modal.querySelector("#qmLang").value || null,
        statement: modal.querySelector("#qmStmt").value,
        codeSnippet: modal.querySelector("#qmCode").value || null,
        options: [
          modal.querySelector("#qmOpt0").value,
          modal.querySelector("#qmOpt1").value,
          modal.querySelector("#qmOpt2").value,
          modal.querySelector("#qmOpt3").value
        ],
        correctIndex: Number(modal.querySelector("#qmCorrect").value),
        source: modal.querySelector("#qmSource").value,
        explanation: modal.querySelector("#qmExp").value
      };
    }

    modal.querySelector("#qmPreviewBtn")?.addEventListener("click", () => {
      const p = gather();
      const box = modal.querySelector("#qmPreviewBox");
      box.hidden = false;
      box.innerHTML = `
        <strong>Preview (${esc(p.difficulty)} · ${esc(p.topic)})</strong>
        <p style="margin:6px 0;">${esc(p.statement)}</p>
        ${p.codeSnippet ? `<pre class="dsa-quiz-code-pre">${esc(p.codeSnippet)}</pre>` : ""}
        <ul style="margin:6px 0;padding-left:18px;">${p.options.map((o, i) => `<li>${["A", "B", "C", "D"][i]}. ${esc(o)} ${i === p.correctIndex ? "<strong>(Correct)</strong>" : ""}</li>`).join("")}</ul>
      `;
    });

    async function saveWithStatus(status) {
      const errBox = modal.querySelector("#qmFormErr");
      errBox.hidden = true;
      try {
        const payload = { ...gather(), status };
        if (isEdit) {
          await apiCall(`/api/games/quiz/admin/questions/${encodeURIComponent(existing._id)}`, {
            method: "PATCH",
            body: JSON.stringify(payload)
          });
        } else {
          await apiCall("/api/games/quiz/admin/questions", {
            method: "POST",
            body: JSON.stringify(payload)
          });
        }
        close();
        onSaved();
      } catch (err) {
        errBox.hidden = false;
        errBox.textContent = err.message || "Validation failed.";
      }
    }

    modal.querySelector("#qmSaveDraftBtn")?.addEventListener("click", () => saveWithStatus("draft"));
    modal.querySelector("#qmSaveReviewBtn")?.addEventListener("click", () => saveWithStatus("review"));
    modal.querySelector("#qmPublishBtn")?.addEventListener("click", () => saveWithStatus("published"));
  }

  function openImportModal(container, onImported = () => {}) {
    const modal = document.createElement("div");
    modal.className = "dsa-games-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");

    modal.innerHTML = `
      <div class="dsa-games-modal-backdrop" id="qmImpBackdrop"></div>
      <div class="dsa-quiz-modal-dialog" style="width:min(720px,100%);">
        <button type="button" class="dsa-games-modal-close" id="qmImpCloseBtn" aria-label="Close" style="background:#FFF2DC;color:#36291D;border:1px solid #E8DCCE;">&times;</button>
        <h3 style="margin:0 0 8px;">Bulk Import Questions (JSON / CSV)</h3>
        <p style="margin:0 0 10px;font-size:0.84rem;color:#746354;">Imported questions remain in Draft or Review status until an admin reviews and publishes them.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
          <label><small>Format</small><select class="dsa-quiz-select" id="qmImpFmt"><option value="json">JSON</option><option value="csv">CSV</option></select></label>
          <label><small>Import As Status</small><select class="dsa-quiz-select" id="qmImpStatus"><option value="draft">Draft</option><option value="review">Pending Review</option></select></label>
        </div>
        <textarea class="dsa-quiz-textarea" id="qmImpContent" rows="8" placeholder="Paste JSON array or CSV rows here..."></textarea>
        <div id="qmImpReport" class="dsa-quiz-code-wrap" hidden style="margin-top:10px;font-size:0.82rem;"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
          <button type="button" class="dsa-quiz-btn is-sm" id="qmImpPreviewBtn">Preview &amp; Validate</button>
          <button type="button" class="dsa-quiz-btn is-primary is-sm" id="qmImpCommitBtn">Import Valid Drafts</button>
        </div>
      </div>
    `;
    container.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector("#qmImpCloseBtn")?.addEventListener("click", close);
    modal.querySelector("#qmImpBackdrop")?.addEventListener("click", close);

    const reportEl = modal.querySelector("#qmImpReport");
    modal.querySelector("#qmImpPreviewBtn")?.addEventListener("click", async () => {
      try {
        const res = await apiCall("/api/games/quiz/admin/import/preview", {
          method: "POST",
          body: JSON.stringify({
            format: modal.querySelector("#qmImpFmt").value,
            content: modal.querySelector("#qmImpContent").value
          })
        });
        reportEl.hidden = false;
        reportEl.innerHTML = `<strong>Preview:</strong> ${res.readyCount} ready · ${res.duplicateCount} duplicate(s) · ${res.errorCount} error(s)` +
          (res.errors?.length ? `<div style="color:#A6281A;margin-top:6px;">${res.errors.map(e => `Row ${e.row}: ${esc(e.errors.join("; "))}`).join("<br>")}</div>` : "");
      } catch (err) {
        reportEl.hidden = false;
        reportEl.textContent = err.message || "Preview failed.";
      }
    });

    modal.querySelector("#qmImpCommitBtn")?.addEventListener("click", async () => {
      try {
        const res = await apiCall("/api/games/quiz/admin/import/commit", {
          method: "POST",
          body: JSON.stringify({
            format: modal.querySelector("#qmImpFmt").value,
            content: modal.querySelector("#qmImpContent").value,
            targetStatus: modal.querySelector("#qmImpStatus").value
          })
        });
        close();
        if (typeof window.showToast === "function") {
          window.showToast(`Imported ${res.importedCount} question(s) as ${res.statusAssigned}.`, "success");
        }
        onImported();
      } catch (err) {
        reportEl.hidden = false;
        reportEl.textContent = err.message || "Import failed.";
      }
    });
  }

  function renderManager(container, onExit) {
    const counts = state.stats?.counts || { total: 0, published: 0, draft: 0, review: 0, archived: 0 };
    const topics = state.stats?.topics || [];
    const types = state.stats?.types || [];
    const typeLabels = state.stats?.typeLabels || {};

    container.innerHTML = `
      <div class="dsa-quiz-root">
        <div class="dsa-quiz-hud">
          <div class="dsa-quiz-hud-left">
            <button type="button" class="dsa-quiz-btn is-sm" id="qmBackBtn">&#8592; Games Hub</button>
            <span class="dsa-quiz-pill is-primary">ADMIN QUESTION MANAGER</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a class="dsa-quiz-btn is-sm" href="/api/games/quiz/admin/export?format=json" download>Export JSON</a>
            <a class="dsa-quiz-btn is-sm" href="/api/games/quiz/admin/export?format=csv" download>Export CSV</a>
            <button type="button" class="dsa-quiz-btn is-sm" id="qmImportBtn">Import JSON/CSV</button>
            <button type="button" class="dsa-quiz-btn is-primary is-sm" id="qmAddBtn">+ Add Question</button>
          </div>
        </div>

        <div class="dsa-quiz-config-grid" style="grid-template-columns:repeat(5,minmax(0,1fr));">
          <div class="dsa-quiz-stat-box"><small>Total</small><strong>${counts.total}</strong></div>
          <div class="dsa-quiz-stat-box"><small>Published</small><strong style="color:#2E7D32;">${counts.published}</strong></div>
          <div class="dsa-quiz-stat-box"><small>Draft</small><strong>${counts.draft}</strong></div>
          <div class="dsa-quiz-stat-box"><small>Pending Review</small><strong style="color:#B45309;">${counts.review}</strong></div>
          <div class="dsa-quiz-stat-box"><small>Archived</small><strong>${counts.archived}</strong></div>
        </div>

        <div class="dsa-quiz-filters">
          <input class="dsa-quiz-input" id="qmSearchInput" placeholder="Search statement, topic, tags…" value="${esc(state.filters.search)}">
          <select class="dsa-quiz-select" id="qmFilterStatus"><option value="">All Statuses</option>${["published", "draft", "review", "archived"].map(s => `<option value="${s}" ${state.filters.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          <select class="dsa-quiz-select" id="qmFilterTopic"><option value="">All Topics</option>${topics.map(t => `<option value="${esc(t)}" ${state.filters.topic === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
          <select class="dsa-quiz-select" id="qmFilterDiff"><option value="">All Difficulties</option>${["Easy", "Medium", "Hard"].map(d => `<option value="${d}" ${state.filters.difficulty === d ? "selected" : ""}>${d}</option>`).join("")}</select>
          <select class="dsa-quiz-select" id="qmFilterType"><option value="">All Types</option>${types.map(t => `<option value="${t}" ${state.filters.type === t ? "selected" : ""}>${esc(typeLabels[t] || t)}</option>`).join("")}</select>
        </div>

        <div class="dsa-quiz-qm-table-wrap">
          <table class="dsa-quiz-qm-table">
            <thead>
              <tr><th>Statement</th><th>Topic / Diff</th><th>Type</th><th>Status / Ver</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${state.questions.length === 0 ? `<tr><td colspan="5" style="text-align:center;color:#746354;">No questions match the current filters.</td></tr>` : state.questions.map(q => `
                <tr>
                  <td style="max-width:340px;"><strong>${esc(q.statement)}</strong></td>
                  <td>${esc(q.topic)}<br><small style="color:#746354;">${esc(q.difficulty)}</small></td>
                  <td>${esc(typeLabels[q.type] || q.type)}</td>
                  <td><span class="dsa-quiz-pill">${esc(q.status)} · v${q.version || 1}</span></td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="dsa-quiz-btn is-sm" data-qm-edit="${esc(q._id)}">Edit</button>
                      ${q.status !== "published"
                        ? `<button type="button" class="dsa-quiz-btn is-primary is-sm" data-qm-status="published" data-qm-id="${esc(q._id)}">Publish</button>`
                        : `<button type="button" class="dsa-quiz-btn is-sm" data-qm-status="draft" data-qm-id="${esc(q._id)}">Unpublish</button>`}
                      ${q.status !== "archived"
                        ? `<button type="button" class="dsa-quiz-btn is-sm" data-qm-status="archived" data-qm-id="${esc(q._id)}">Archive</button>`
                        : ""}
                    </div>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        <div class="dsa-quiz-actions">
          <small style="color:#746354;">Page ${state.pagination.page} of ${state.pagination.totalPages} (${state.pagination.total} total)</small>
          <div style="display:flex;gap:8px;">
            <button type="button" class="dsa-quiz-btn is-sm" id="qmPrevBtn" ${state.pagination.page <= 1 ? "disabled" : ""}>Prev</button>
            <button type="button" class="dsa-quiz-btn is-sm" id="qmNextBtn" ${state.pagination.page >= state.pagination.totalPages ? "disabled" : ""}>Next</button>
          </div>
        </div>
      </div>
    `;

    const reload = async (page = state.pagination.page) => {
      await loadData(page);
      renderManager(container, onExit);
    };

    container.querySelector("#qmBackBtn")?.addEventListener("click", () => {
      if (typeof onExit === "function") onExit();
    });
    container.querySelector("#qmAddBtn")?.addEventListener("click", () => openQuestionEditorModal(container, null, () => reload(1)));
    container.querySelector("#qmImportBtn")?.addEventListener("click", () => openImportModal(container, () => reload(1)));

    const bindFilter = (id, key) => {
      container.querySelector(id)?.addEventListener("change", e => {
        state.filters[key] = e.target.value;
        reload(1);
      });
    };
    bindFilter("#qmFilterStatus", "status");
    bindFilter("#qmFilterTopic", "topic");
    bindFilter("#qmFilterDiff", "difficulty");
    bindFilter("#qmFilterType", "type");

    let searchTimer = null;
    container.querySelector("#qmSearchInput")?.addEventListener("input", e => {
      state.filters.search = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => reload(1), 250);
    });

    container.querySelector("#qmPrevBtn")?.addEventListener("click", () => reload(Math.max(1, state.pagination.page - 1)));
    container.querySelector("#qmNextBtn")?.addEventListener("click", () => reload(Math.min(state.pagination.totalPages, state.pagination.page + 1)));

    container.querySelectorAll("[data-qm-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        const q = state.questions.find(x => x._id === btn.dataset.qmEdit);
        if (q) openQuestionEditorModal(container, q, () => reload(state.pagination.page));
      });
    });

    container.querySelectorAll("[data-qm-status]").forEach(btn => {
      btn.addEventListener("click", async () => {
        try {
          await apiCall(`/api/games/quiz/admin/questions/${encodeURIComponent(btn.dataset.qmId)}/status`, {
            method: "POST",
            body: JSON.stringify({ status: btn.dataset.qmStatus })
          });
          await reload(state.pagination.page);
        } catch (err) {
          if (typeof window.showToast === "function") window.showToast(err.message || "Status update failed.", "error");
        }
      });
    });
  }

  async function mountQuestionManager(container, { onExit } = {}) {
    container.innerHTML = `<div class="dsa-quiz-root"><p style="margin:0;">Loading Admin Question Manager…</p></div>`;
    try {
      await loadData(1);
      renderManager(container, onExit);
    } catch (err) {
      container.innerHTML = `<div class="dsa-quiz-root"><div class="dsa-quiz-alert">${esc(err.message || "Administrator access required.")}</div><button type="button" class="dsa-quiz-btn is-sm" id="qmErrBackBtn">Back</button></div>`;
      container.querySelector("#qmErrBackBtn")?.addEventListener("click", () => { if (typeof onExit === "function") onExit(); });
    }
  }

  window.DSAQuizQuestionManager = { mountQuestionManager };
})();
