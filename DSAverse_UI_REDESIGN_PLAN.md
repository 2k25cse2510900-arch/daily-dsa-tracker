# DSAverse — Controlled UI/UX Theme Transformation Plan

> **Date**: November 25, 2026  
> **Branch**: `main` (`8eb1beb` + preserved uncommitted modifications)  
> **Reference Aesthetic**: Atlassian Confluence clarity + Spexo structured composition (`#F4F6F8` / `#FFFFFF` / `#24364B` / `#2864D7`)

---

## 1. Step 1 Audit Summary (Empirical Baseline)

### 1.1 Git Status & Preserved Uncommitted Work
All existing uncommitted changes are preserved untouched:
- **Modified tracked files**: `index.html`, `public/index.html`, `script.js`, `public/script.js`, `style.css`, `public/style.css` (comprising AI Code Mentor 4-tab redesign work + recent urgent Session Gate & TDZ `script.js:5757` login bug fix).
- **Untracked files**: `test/ai-code-mentor-redesign.test.js`, `test/frontend-boot-security-gate.test.js`, `DSAverse_Master_Blueprint.md`, `DSAverse_AUDIT_REPORT.md`, `DSAverse_COMPLETION_ROADMAP.md`, `DSAverse_DESIGN_SYSTEM.md`, `DSAverse_MODULE_STATUS.md`.

### 1.2 CSS & UI Visual Debt in `style.css` (`11,367` lines) & `index.html`
- **Visual Clutter**: `259` gradients (`linear-gradient`/`radial-gradient`), `231` box-shadows, `35` pill/circle `999px`/`50%` radii, `14` `backdrop-filter` rules, `.sidebar::after` decorative concentric circles (`style.css:2115`), pulsing card rings (`#overviewPage .stat-card::after`), and full-screen animated SVG background (`div.ambient-code-scene` at `index.html:47-75`).
- **Conflicting Layers**: 4 competing `:root` token blocks (`L2`, `L1128`, `L1135`, `L2101`), `10` duplicate `.sidebar` definitions, `10` duplicate `.topbar` definitions, `43` scattered `.btn` rules, and the "Jewel arcade finish" (`#ebe6f0` lavender / `#7544ae` purple / `#b34487` magenta) overriding cleaner base tokens.
- **Unstyled Buttons & Missing Icons**: 19 `.btn-*` classes used in HTML/JS lack CSS rules (including `.btn-secondary`, `.btn-danger`, `.btn-sm`, `.btn-lg`, `.btn-icon`, `.btn-link`, `.btn-subtle`), plus 26+ unbundled `<i class="fa fa-*">` tags that render blank.
- **Existing Functional Defects to Preserve/Resolve During Module Phases**:
  - CSP inline attributes (`script-src-attr 'none'`) across Race Arena, Visualizer, Community Library, Mock Interview.
  - Community Library `*[hidden] !important` modal lock, `data-lib-tab` vs `dataset.panel` mismatch, unhandled `<form>` submits, broken `\s\S` regex, `viewerProfile`/`currentUser` -> `memberProfile.id`.
  - `#memberHome` routing bug (`setRoleUI`/`showMemberPersonalDashboard`), `closeAiCodeMentorWorkspace` return trap (`L8467`), `openVisualizerFromMentor` `.app-shell` unhide omission.
  - Algorithm Visualizer `pseudocodeLine` vs `lineExecuted`, `two-sum` `hashMap` mapping, Tree/Graph/Linked-List SVG renderers.

### 1.3 Extracted Design Principles (Confluence + Spexo)
- **From Confluence**: Persistent dark-navy left sidebar (`#24364B`) with logical sections and subtle active border indicator; clean top header with breadcrumbs/page context and right-aligned utility controls; white `#FFFFFF` document/workspace cards on `#F4F6F8` canvas; clean underline tabs.
- **From Spexo**: Purpose-built module compositions (analytics KPI row + summary tables on Overview; structured matrix on Daily; searchable knowledge cards on Library; split code/analysis IDE on AI Mentor); disciplined `6-10px` radii; clear single primary action per panel.

---

## 2. Controlled Phased Implementation Sequence

Every phase updates root files, runs `node scripts/prepare-vercel-assets.js` to sync `public/`, executes `npm.cmd test` + headless browser checks, and reports before proceeding to the next phase:

1. **Phase 1 — Design System CSS Foundation (`Step 2`)**:
   - Establish unified `--ds-*` tokens (`#F4F6F8`, `#FFFFFF`, `#243244`, `#667085`, `#DCE2E8`, `#2864D7`, `#24364B`, `#16803C`, `#B7791F`, `#D92D20`) in `style.css`.
   - Standardize `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-light`, `.btn-tertiary`, `.btn-subtle`, `.btn-danger`, `.btn-success`, `.btn-sm`, `.btn-lg`, `.btn-icon`, inputs, selects, tables, badges, underline tabs, dialog modals, empty/loading/error states.
   - Remove Jewel Arcade gradient/glow overrides, decorative `.sidebar::after` circles, card orbit rings, and `ambient-code-scene` clutter cleanly.
2. **Phase 2 — Global Navigation Sidebar, Top Header & Responsive Shell (`Step 2`)**:
   - Restyle `<aside class="sidebar">` (`#24364B` flat navy, grouped links with SVG icons, crisp active state, mobile drawer toggle + overlay for `<= 1024px` without breaking `[data-target]` nav handlers).
   - Restyle `<header class="topbar">` (single clear page title, contextual group/session indicator, right-aligned profile & utility controls, no duplicated headings).
3. **Phase 3 — Main Dashboard (`#overviewPage`) Redesign (`Step 3`)**:
   - Clean compact 4-card KPI strip, scoped group management card, clean consistency progress bars, streamlined single-primary-CTA quick actions & weekly preview table. Remove competing bulk primary styles and raw sample aesthetics.
4. **Phase 4 — Daily Submissions (`#dailyPage`) & Weekly Concepts (`#conceptsPage`)**:
   - Clean activity tracking header, compact date/phase selector without purple gradient banners, high-legibility `#FFFFFF` bordered matrix table with semantic `#16803C` / `#B7791F` / `#D92D20` badges; clean learning/proof layout for Weekly Concepts.
5. **Phase 5 — Members (`#membersPage`), Groups & Leaderboard (`#leaderboardPage`)**:
   - Compact member directory table with clear identity, group role badge, Firebase/email link indicators, and restrained row actions; clean fair Leaderboard table + top-3 honor strip without arcade cartoon clutter.
6. **Phase 6 — Weekly Report (`#reportPage`)**:
   - Document/analytics-style `#FFFFFF` print-ready summary report with real stats tables, completion insights, and clean print styles.
7. **Phase 7 — Daily Workspace (`#memberHome`) & AI Code Mentor (`#aiMentorPage`, M1–7)**:
   - Fix `#memberHome` visibility routing & stale Module 3 copy; refine AI Code Mentor Home + 4-tab developer IDE layout (`Problem Specs`, `AI Review`, `Solutions`, `Visualizer`) in neutral Confluence/IDE light surfaces (`#FFFFFF` / `#F8FAFC` / `#2864D7` blue tabs, crisp monospace code pane), fix `index.html:1889` unmatched `</div>`, fix return navigation (`L8467`), restyle Learning Coach & Mock Interview cleanly without chatbot fluff, remove Mock Interview CSP inline `onclick`.
8. **Phase 8 — Algorithm Visualizer (`#visualizerPage`, M8)**:
   - Clean interactive learning studio layout (algorithm selector bar, clear canvas stage, playback transport controls, underline tabs, synchronized pseudocode highlighter), fixing `pseudocodeLine` vs `lineExecuted`, Two-Sum `hashMap`, DP `activeCell`, CSP inline `onclick`, and Tree/Graph/Linked-List SVG rendering.
9. **Phase 9 — DSA Community Library (`#libraryPage`, M9)**:
   - Knowledge-base composition modeled on Confluence (clean search & category filter bar, white article cards, readable markdown documentation modal reader), fixing `*[hidden]`, `data-lib-tab` vs `dataset.panel`, filter pills, form submit reloads, CSP `onclick`s, `\s\S` regex, `memberProfile.id` authorship, and FontAwesome replacements.
10. **Phase 10 — Coding Race Arena (`#arenaPage` M10)**:
    - Energetic yet cohesive blue/slate competitive interface matching DSAverse tokens; fix CSP `onsubmit`/`onclick`, `memberProfile.id` host/leaderboard identity, `.btn-secondary` & icons, and hardcoded `#crStatsModal` badges.
11. **Phase 11 — CharacterVerse 3D Nav & Visual Harmony**:
    - Preserve Three.js 3D track & vehicles untouched functionally while harmonizing top navigation bar, Inter typography, `#24364B`/`#2864D7` chrome, removing hardcoded `140 Gems`/`LVL 14` & broken placeholder modal friction, rebuilding `dist` + `dist-embed`.
12. **Phase 12 — Full Responsive, Functional & Regression Verification (`Step 5`)**:
    - Desktop (`1440x900`), laptop (`1280x800`), tablet (`768x1024`), mobile (`390x844`) headless Edge checks, zero console/CSP errors, full `npm.cmd test`, root/`public/` parity confirmation.
