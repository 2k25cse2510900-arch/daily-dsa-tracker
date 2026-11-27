# DSAverse — AI & Engineering Context

## Architecture Overview
- **Frontend**: Vanilla HTML (`index.html`), CSS (`style.css`), and modular client JavaScript (`script.js`, `activity-date.js`, `firebase-client.js`), synchronized into `public/` via `node scripts/prepare-vercel-assets.js` for Vercel parity.
- **Backend**: Node.js + Express (`server.js`), MongoDB persistence (`mongo-indexes.js`), Helmet CSP (`script-src 'self'`), Express sessions (`session-config.js`), and Firebase Auth verification (`firebase-auth.js`, `member-auth.js`, `admin-auth.js`).
- **Key Modules**:
  - **Authentication & Gate**: `#securityGate`, `#loginDialog` (Admin email/password -> `/api/admin/login`), `#memberLoginDialog` (Firebase Google Sign-In -> `/api/member/login`), `#memberEmailDialog`.
  - **Dashboard & Navigation**: `.sidebar` (`#appSidebar`), `.topbar`, `#overviewPage` (`renderStats`, `renderViewerOverview`, `renderOverviewActivityAndContext`, `renderMemberSummary`, `renderArenaAchievements`, `renderPreview`), plus `#dailyPage`, `#conceptsPage`, `#membersPage`, `#leaderboardPage`, `#arenaPage`, `#reportPage`, `#visualizerPage`, `#libraryPage`, `#aiMentorPage`.
  - **Real Data Sources for Overview**: Scheduled DSA phase calendar (`DSA_PHASES`, `workingDayIndexes`, `possibleForWeek`, `currentScheduleSummary`), group member statuses (`state.members`, `daily`, `concepts`), `/api/page-data/overview`, Arena weekly honors, and weekly report preview.

## Visual & Design Decisions (Global Overhaul)
- **Dual-Theme Design System**:
  - **Dark Mode (`[data-theme="dark"]`)**: Obsidian cybersecurity minimalism (`#080B09` canvas, `#151815` main surface, `#1D211E` raised surface, `#39393D` borders, `#F0F3F5` primary text, `#A0ABA4` secondary text, `#11A414` active green highlight, `#74856E` muted green).
  - **Light Mode (`[data-theme="light"]`)**: Warm editorial workspace (`#F5F3ED` canvas, `#FFFFFF` main surface, `#EAE7DF` secondary surface, `#D8D5CD` borders, `#20231F` primary text, `#77776E` secondary text, `#E68A27` warm amber accent).
  - **Accent Discipline**: A single contrasting blue highlight panel (`--ds-contrast-blue`) used intentionally for secondary contrast, never repeated globally.
- **Anti-FOUC Theme Initialization**: Synchronous `<script src="/activity-date.js">` in `<head>` applies saved `dsaverse_theme` or OS `prefers-color-scheme` to `<html>` before first paint (CSP-compliant `'self'`).
- **Authentication Experience**: Split-screen portal inside `#securityGate` pairing an accessible Auth/Onboarding card with an animated SVG+CSS DSA algorithm-progression showcase (`prefers-reduced-motion` aware, stacked cleanly on mobile).

## Test Verification
- Suite: `npm.cmd test` (`node --test test/*.test.js`), enforcing root/`public/` parity (`vercel-assets.test.js`) and security gate VM boot (`frontend-boot-security-gate.test.js`, `mode-separation-ui.test.js`).

## AI Code Mentor Intelligence & UI/UX Upgrade
- **3-Language Execution Focus**: UI selects (`#mentorLangSelect`, `#mentorImportLangSelect`) intentionally support **Python**, **Java**, and **C++**.
- **Sandboxed Execution (`code-execution-engine.js`)**: Compiles and executes real code in isolated OS temp directories with a secret-purged environment (`PATH`, `SYSTEMROOT`, `TEMP`, `TMP`), execution timeout guards, custom stdin/expected output support, stdout/stderr capture, and multi-type LeetCode harness helpers (`python`, `javac`/`java`, `g++`).
- **Problem Discovery & Grounding (`problem-intelligence-engine.js`, `ai-code-mentor-routes.js`)**: `GET /api/ai-code-mentor/problems/search` searches the verified catalog (`searchProblems`), and `POST /api/ai-code-mentor/problems/resolve` looks up problem metadata via LeetCode GraphQL with honest `retrieved: false` fallback to manual problem input when unavailable. Supports **General Code Review** when problem context is omitted without inventing specs.
- **Structured AI Review & Consistency (`ai-code-mentor.js`, `script.js`)**:
  - Explicit UI state machine (`Not Analysed` -> `Analysing…` -> `Analysed` / `Analysis Failed` / `Outdated`), initialized without fake `Accepted` or `O(n)` defaults when opening an empty editor.
  - Reliable SHA-256 `codeHash` tracked on backend reviews (`validateRequest`) and synchronous workspace signature tracking in `script.js` (`computeMentorWorkspaceHash`) so editing code, language, or problem context immediately marks prior analysis `Outdated` and clears stale execution badges.
  - Review tab renders 6 clear sections (**A. Overall Assessment**, **B. Understand My Code**, **C. Complexity Analysis**, **D. Detect Mistakes & Edge Cases**, **E. TLE Explanation** explicitly distinguishing `Measured TLE` vs `Theoretical Prediction`, **F. Improvements**) plus **Solutions** (Brute Force & Optimal when context is available) and **Review History** persistence.
  - **Normal Mode** vs. **Animated Mode** primary toggle with `Conceptual Walkthrough` vs `Submitted Code Walkthrough` labeling and preserved secondary tools (`Learning Coach`, `Mock Interview`, `Algorithm Lab`, `Save Note`).
- **Warm Educational Aesthetic (`style.css`)**: `#aiMentorPage` uses warm off-white surfaces (`#FAF8F4` / `#FFFFFF`), crisp slate ink (`#1F2937`), emerald primary actions (`#15803D`), warm amber accents (`#D97706`), and a dark coding editor (`#141815`).
