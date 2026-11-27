# DSAverse — UI/UX Audit & Cleanup Inventory

This document catalogs UI/UX issues, redundant elements, theme contrast defects, and cleanup decisions across all DSAverse modules.

## Classification Legend
- **KEEP**: Useful, clear, and should remain as part of the workspace.
- **SIMPLIFY**: Useful, but presentation, wording, or layout was simplified for clarity.
- **REMOVE**: Genuinely redundant or unnecessary; safely removed.
- **REVIEW**: Requires owner decision before removal because it duplicates another module's view.

## Module-by-Module Inventory

| Module | Element | Current Problem | Recommendation | Reason | Status |
|---|---|---|---|---|---|
| **Overview** | Band 1 Welcome + 3D Binary Search Stage | Good centerpiece, but `.overview-3d-shell` needed `overflow: hidden` and Light theme had dark bleed on `body.is-overview-active` | **KEEP** (Fixed Light theme & overflow) | Interactive 3D search helps visual learning; fixed container bounds and dual-theme parity | Applied |
| **Overview** | Band 2 Analytics & Today's Focus | Hardcoded dark `#181614` / `#1F1D1A` overrides broke Warm Light mode | **KEEP** (Fixed Warm Light contrast) | Core daily & weekly tracking metrics; now renders cleanly in both Ember Dark and Warm Ivory Light | Applied |
| **Overview** | My Groups (`#groupManagementPanel`) | Cluttered in production by duplicate `MYTH` / `STRAWHAT` / pending `1/20` groups | **KEEP** (Cleanup blocked by Atlas TLS) | Panel itself is needed for group switching; live Atlas cleanup requires network access to MongoDB Atlas | Documented |
| **Overview** | Band 4: Arena Honors (`#arenaAchievements`) & Weekly Report Breakdown (`#previewRows`) | Makes Overview very tall and feels like Weekly Report & Race Arena are attached below Overview | **REVIEW** | Both already have dedicated pages (`Race Arena`, `Weekly Report`) with `"Enter Race Arena ->"` and `"Full report ->"` buttons; kept intact pending owner approval to remove | Needs Review |
| **Overview** | Quick Status Bulk Actions (`.bulk-actions`) | Hidden unless admin, useful for bulk week marking | **KEEP** | Admin workflow control | Kept |
| **Leaderboard** | `.leaderboard-eligibility-note` blue banner | Clashed with Ember & Gold theme and repeated the 75% / 6-of-8 rule shown in 3 places | **REMOVE** | Qualification rule is already shown in the Top Achievers subtitle and `75% TO QUALIFY` badge | Removed |
| **Leaderboard** | `.leaderboard-month-note` | Overly wordy two-sentence helper text | **SIMPLIFY** | Shortened to one concise sentence (`Monthly rankings need dated tracker records; this view displays weekly standings.`) | Applied |
| **Leaderboard** | `.podium-section` empty state | Empty podium consumed ~260px height with purple/teal gradient (`#2c203d`) | **SIMPLIFY** | Collapses cleanly via `.podium-section.is-empty` into a compact dashed Ember/Ivory callout when no members qualify | Applied |
| **Leaderboard** | `.leaderboard-table tbody tr:nth-child(even)` | Hardcoded `#f5f8fb` pale row background made warm-white member names invisible in Dark mode | **SIMPLIFY** | Migrated to `--ds-bg-surface`, `--ds-bg-subtle`, `--ds-bg-hover`, and `--ds-text-primary` so every name is readable without hover | Applied |
| **Daily Submissions** | Tracker table & calendar legend | Needed Warm Light alternating row parity and readable contrast | **KEEP** | Core daily tracking view; aligned with `--ds-*` tokens | Applied |
| **Weekly Concepts** | Concept proof table | Same shared `.tracker-table` tokens | **KEEP** | Aligned with `--ds-*` tokens in both themes | Applied |
| **Weekly Report** | Printable report & summary stats | Legacy `#reportPage` colors needed Warm Light parity | **KEEP** | Preserved print layout and aligned screen colors | Applied |
| **Members** | Member manager cards & LeetCode badges | Member names & progress tracks aligned to `--ds-text-primary` and `--ds-primary` | **KEEP** | All member names remain visible without hover | Applied |
| **Race Arena** | Coding Race Arena (`.cr-*`) & 3D Track | Legacy white cards and dark navy heading clashed with Ember Dark | **KEEP** | Migrated `.cr-*` panels, subnav, inputs, and buttons to `--ds-*` tokens | Applied |
| **Learning Coach** | Inline DSA Roadmap Sheet | Unified 23-topic inline expandable sheet; needed Light mode overrides for cards/nodes | **KEEP** | All 356 trackable items across Fundamentals, Arrays, and Strings preserved with dual-theme parity | Applied |
| **AI Code Mentor** | `#aiMentorPage` workspace | Hardcoded dark `#141311` canvas overrode Light mode | **KEEP** | Scoped dark vars and added `:root[data-theme="light"]` parity | Applied |
| **Virtual Playground** | 12-video Algorithm Video Library | Clean 3-column grid with custom Ember & Gold SVG covers | **KEEP** | Dual-theme card & header support verified | Applied |
| **DSA Library** | Subnav tabs & Topic pills | Tabs read `dataset.panel` instead of `dataset.libTab` and panels stayed `hidden`; topic pills listened for `change` instead of `click` | **KEEP** (Fixed interactions) | All 6 subnav tabs and 13 topic pills now work cleanly in both themes | Applied |
| **CharacterVerse** | `TopNav` Gems pill & Profile `PlaceholderModal` | Static fake `140 Gems` pill and "Coming Soon" modal on Profile button | **REMOVE** / **SIMPLIFY** | Removed fake static Gems pill; Profile button now links directly to DSA Member Profile | Applied |
| **Global Shell** | `#dsaLiveBg` canvas + Sun/Moon Toggle | Background initializes once (`dataset.bound`), pauses when hidden, respects `prefers-reduced-motion`, and theme persists in `localStorage` | **KEEP** | Smooth navigation without re-initializing background or layout shifts | Verified |
