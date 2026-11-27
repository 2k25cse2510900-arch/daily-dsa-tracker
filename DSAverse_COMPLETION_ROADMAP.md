# DSAverse — Complete Completion Roadmap & Execution Sequence

> **Document Version**: 1.1.0  
> **Date**: November 25, 2026  
> **Workspace**: `c:\Users\Dell\OneDrive\Desktop\dsa_admin_dashboard`  
> **Git Branch**: `main` (HEAD: `8eb1beb` — uncommitted redesign edits preserved)

---

## 1. Ground-Truth Baseline Summary

- **Archive Parity**: All **32,558** files in `C:\Users\Dell\OneDrive\Desktop\dsa_admin_dashboard.zip` (`8,677` app/config/test files, `3` env/backup files, `21,653` `node_modules/`, `2,225` `.git/`) match the working repository (`0` ZIP-only files, `0` content mismatches; repo-only = today's Markdown audit docs). The active working repository is the authoritative source of truth.
- **Test Baseline (`npm.cmd test`)**: **57/57** test files exited `0` -> **507 total tests: 504 pass, 0 fail, 3 skipped** (`test/characterverse-live-balance.test.js` offline skips). *(Note: `npm test` fails on Windows PowerShell due to Execution Policy blocking `npm.ps1`; use `npm.cmd`.)*
- **Build Parity**: Both CharacterVerse Vite builds (`npm.cmd --prefix characterverse run build` & `build:embed`) succeed cleanly and match `public/characterverse/` (`8/8`) and `public/characterverse-embed/` (`7/7`). Root dashboard files (`index.html`, `script.js`, `style.css`, `activity-date.js`, `firebase-client.js`) match `public/` 100%.
- **Why Interactive UI Fails Despite 504 Passing Tests**: Existing tests inspect static text/backend modules only; **no test executes `script.js` in a DOM/JS runtime**, allowing a fatal top-level TDZ crash at `script.js:5757` (plus CSP inline handlers, `*[hidden] !important`, undefined `viewerProfile`/`currentUser`, and routing traps) to go undetected.

---

## 2. Prioritized Implementation Sequence (12-Phase Execution Plan)

This exact 12-step sequence restores runtime stability first, eliminates broken wiring and fabricated placeholders, unifies the Deep Cosmos dark design system, transforms every module page-by-page cleanly, and concludes with full regression verification and manual Render deployment readiness.

### Phase 1: Critical Bugs (Immediate Stability Unblockers — P0/P1)
1. **Fix `script.js:5757` TDZ Crash** (and `public/script.js` via `prepare-vercel-assets.js`): Remove the premature `currentMentorHintRevealed = 1;` assignment at line 5757 above `let currentMentorHintRevealed = 1;` so `initializeApp()` (`line 14180`) executes cleanly on boot.
2. **Eliminate All CSP Inline Violations (`script-src-attr 'none'`)**:
   - Remove `onsubmit="return false;"` from `index.html:3332` (`#crCreateForm`); bind via JS `addEventListener`.
   - Replace inline `onclick=` attributes with delegated `addEventListener` (`data-*` attributes) in Mock Interview (`script.js:7614`), Algorithm Visualizer (`10947, 10951, 10954, 11602-11603, 11673-11674`), Community Library (`12220, 12250, 12832, 12912-12913, 12968-12969`), and Coding Race Arena (`13315-13316, 13353, 13657`).
3. **Resolve Global `*[hidden]` vs Modals/Toggles**: Update Library modal & card reveal/hide helpers (`#libDetailModal`, `#libEditorModal`, `#libReportModal`, `#libSuggestModal`, `#libNewCollectionFormCard`, `#libAiDropdownMenu`, `#libAiResponseBanner`, `#libDetail*`, `#libPreviewPane`) to explicitly toggle `el.hidden = false / true` rather than only `.active` / `style.display`.
4. **Fix Undefined Identity (`viewerProfile` / `currentUser` -> `memberProfile`)**: Create a single canonical `getCurrentUserId()` helper returning `memberProfile?.id || null` across Library (`12403, 12789`) and Coding Race Arena (`13329, 13554, 13950, 13981`).
5. **Fix DOM Structure & Navigation Traps**:
   - Remove extra closing `</div>` at `index.html:1889`.
   - Fix `showMemberPersonalDashboard()` (`2518`) / `memberVisualizerNav` / `memberLibraryNav` (`2554-2564`) to cleanly toggle `.app-shell` vs `#memberHome`.
   - Fix `closeAiCodeMentorWorkspace` (`8467`) so `else if ($("profileRoutePage"))` checks `currentMentorPreviousView === "profile"` instead of always evaluating true!
   - Fix `openVisualizerFromMentor` (`10632`) to set `document.querySelector(".app-shell").hidden = false`.
6. **Replace Broken FontAwesome `<i class="fa fa-*">` Icons**: Swap all 26+ HTML/JS `.fa-*` placeholders for crisp inline SVG icons matching the existing `.ui-icon` pattern.

### Phase 2: Missing Functionality & Backend-Frontend Sync Gaps
1. **Multi-Group Admin Sync (`server.js:1089` & `script.js:384`)**: Update `saveState()` to pass the active `groupId`, and update `app.post("/api/data")` to keep `groupMembers` synchronized when admin removes/renames members so `/api/arena/live` and `/api/groups/:groupId/members` never drift.
2. **Community Library Dead Handlers**:
   - Fix `data-lib-tab` vs `dataset.panel` (`script.js:11786, 12137`).
   - Replace `"change"` on `<div id="libTopicFilter">` (`11828`) with click delegation on `.lib-topic-pill`.
   - Attach `submit` (`e.preventDefault()`) handlers to `#libResourceForm`, `#libReportForm`, `#libSuggestForm`.
   - Wire `#libSavedCollectionSelect`, `#libContributionsPanel` `[data-contrib-status]` pills, `#libFormGroupSelect`, `#libFormAlgoSelect`, and `"ALL"` filter normalization.
   - Fix `\s\S` escaping in `renderSafeMarkdown` (`11738`) so fenced code blocks render cleanly.
3. **Wire Useful Unused Backend Capabilities**: Connect `GET /api/ai-code-mentor/provider-status` (real AI engine badge instead of guesses) and review/daily endpoints where needed; keep member navigation parity (add Coding Race Arena access for members).
4. **Add Styled Confirmation Modals**: Replace native `confirm()`/`prompt()` in Member Remove, Member Rename, and Bulk Clear/Mark actions.

### Phase 3: Main Dashboard UI/UX Redesign
1. Design & approve **Main Dashboard — Image 1** (command center overview matching real MongoDB group stats: Active Group switcher, Members/Weekly Daily/Weekly Concepts/Overall KPIs, Quick Actions with 1 primary CTA per card, Member Consistency meters, Arena highlights, Weekly Report preview, Admin actions).
2. Implement redesigned Overview, Sidebar Navigation, Topbar, Daily Submissions matrix, Weekly Concepts gallery, Members roster, Leaderboard (with podium), and Weekly Report in HTML/CSS/JS while preserving all IDs and real metrics.

### Phase 4: Global Theme & Standardized Button Redesign
1. Unify `style.css` under the **Deep Cosmos** token system (`#070B14`, `#0D1322`, `#131B2E`, `#19233C`, `#8B5CF6`/`#7C3AED`, `#EC4899`, `#14B8A6`, `#F59E0B`, `#F43F5E`), replacing the 780 legacy light/white/lavender rules (`--ink: #0f172a`, `--text: #334155`, `#ebe6f0`).
2. Define **ALL missing `.btn-*` classes** in `style.css` (`.btn-secondary`, `.btn-outline`, `.btn-ghost`, `.btn-destructive`, `.btn-sm`, `.btn-md`, `.btn-lg`, `.btn-icon`, `.btn-link`, `.btn-action`, and Module 6 dynamic action classes) enforcing crisp alignment, `:focus-visible` outlines, loading/disabled states, and the **1 primary CTA per panel** rule.

### Phase 5: CharacterVerse 3D Integration & Theme Harmony
1. Remove hardcoded **`140 Gems`** and **`LVL 14`** from `characterverse/src/components/navigation/TopNav.jsx` & `branding.js` (display verified coin balance & level/tier computed only from verified solved/coin records or remove gem badge cleanly).
2. Audit `PlaceholderModal` / `ComingSoonScreen` triggers so non-ready actions are clearly scoped/replaced with real links or clean drawers without broken promises.
3. Harmonize CharacterVerse UI chrome (`#ebe6f0` lavender surfaces) with Deep Cosmos dark tokens (`#0D1322`/`#131B2E`), rebuild `npm.cmd --prefix characterverse run build` + `build:embed`, and verify Three.js scenes remain crisp.

### Phase 6: Daily Workspace & LeetCode Sync
1. Fix `#memberHome` routing so members see Daily Workspace cleanly (`#dailyWorkspaceConnectionForm`, `#dailyWorkspaceSync`, Today's synced problems, direct "Analyze with AI Mentor" buttons).
2. Remove outdated copy (*"AI Review will be available in Module 3; no code is collected in this module."*).
3. Ensure decoupled badges clearly show LeetCode Sync Verdict independently of Local Execution and AI Review.

### Phase 7: AI Code Mentor Redesign (Home + 4-Tab Workspace + Animatic)
1. Implement **AI Mentor Home** as the primary landing page (`GET /api/daily-workspace/current` Today's Questions + `GET /api/ai-code-mentor/reviews` Recent Analyses + secondary Manual Code Review / Import flow).
2. Preserve the 4-tab Professional Code Workspace (`Problem Specs`, `AI Review`, `Solutions`, `Visualizer`) keeping the editor visible on the left, revealing or organizing the `.mentor-action-chip` controls (`index.html:2214` currently hidden), keeping **Advanced Animatic** separate for student code trace and **Visualize Algorithm** launching the Interactive Algorithm Lab, and enforcing strict anti-fabrication rules (separate `LeetCode Verdict` / `Local Execution` / `AI Review` badges, no hardcoded "Accepted" or fake stats).
3. Polish **Module 6 (Adaptive Coach)** and **Module 7 (Mock Interview)** inside the Mentor suite with unified Deep Cosmos cards, print CSS for interview reports, and CSP-safe history report viewers.

### Phase 8: Algorithm Visualizer & Interactive Lab (Module 8)
1. Fix `script.js:11122` (`step.pseudocodeLine` vs `step.lineExecuted`) so all 20 algorithms highlight active pseudocode lines.
2. Fix `algorithm-visualizer-engine.js:2083` to copy `st.hashMap` -> `step.hashTable` (plus emit `activeHashKey`/`lookupHashKey` for `two-sum`) and `st.activeCell` for `dp-climbing-stairs`.
3. Add structural SVG/Canvas renderers in `renderMemoryCanvas` (`script.js:11156`) + preserve graph/tree/linked-list topology in `generateAlgorithmSteps` for Linked Lists (nodes + arrows + pointers), Binary Trees (level hierarchy + node edges), and Graphs (force/circular vertices + edges + visited/queue state).
4. Add custom input support to Compare and Dry Run views, and unify `escapeHtml`/`escapeHTML`.

### Phase 9: Coding Race Arena (Module 10)
1. Complete dark theme styling for `#codingRaceContainer` (browse rooms grid, `#crCreateModal`, lobby, dual-pane editor/test runner, live SSE leaderboard, results podium).
2. Replace hardcoded `#crStatsModal` `.cr-achieve-pill.unlocked` elements (`index.html:3439-3444`) with real unlocked achievements computed from `GET /api/races/user/stats`.
3. Expose Coding Race navigation in Member mode too, verify two-player SSE room flow, test runner, and AI coach analysis.

### Phase 10: Remaining Modules (Community Library, Weekly Report, Profile, Docs)
1. Complete Community Library Dark Cosmos card/modal polish, safe Markdown/code fence rendering + copy button, moderation queue & suggestions workflow.
2. Polish Weekly Report print/export card & Member Profile route (`/profile/:memberId`).
3. Update `README.md` to accurately document Modules 1-10, Groups, Daily Workspace, and Chrome Extension, and correct/archive any inaccurate claims in `DSAverse_Master_Blueprint.md`.

### Phase 11: Full Regression & Runtime Testing
1. Add a real JS/DOM boot regression test (`test/frontend-boot-and-csp.test.js`) verifying `script.js` parses and initializes without TDZ/ReferenceError, zero `onclick=`/`onsubmit=` remain in `index.html`/`script.js`, every `.btn-*` & modal visibility rule resolves in `style.css`, and every Visualizer category matches frontend renderers.
2. Run full `npm.cmd test`, `npm.cmd --prefix characterverse run build`, `npm.cmd --prefix characterverse run build:embed`, and `node scripts/prepare-vercel-assets.js` (checking root/`public/` parity and offline/mock test completeness).
3. Perform interactive headless browser verification across desktop (`1440x900`) and mobile (`390x844`) viewports checking zero console/CSP errors.

### Phase 12: Git Commit, GitHub Push & Manual Render Deployment
1. Audit `git status` & `git diff` (ensuring `.env`, service account keys, `backups/`, scratch files, and PNG screenshots remain excluded).
2. Stage intended changes, commit with descriptive message, push to `origin/main`, verify local `main` == `origin/main`.
3. Provide explicit manual Render deployment instructions (Auto-Deploy disabled; verify Vercel public assets & env vars).
