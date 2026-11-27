# DSAverse — Enterprise SaaS Design System Specification

> **System Version**: 2.0.0  
> **Direction**: Clean Enterprise Educational & Developer Workspace (Atlassian Confluence & Spexo-inspired)  
> **Target Platform**: Responsive Web Application (Desktop, Laptop, Tablet, Mobile)  
> **Primary Font**: Inter (UI / Prose) & JetBrains Mono / monospace fallback (Code & Tabular Metrics)

---

## 1. Design Philosophy & Reference Principles

DSAverse transitions away from gradient-heavy, glow-centric, jewel-toned, and glassmorphic dashboard templates toward a calm, high-clarity SaaS productivity platform grounded in two visual references (adapted without copying branding or layouts):

1. **Atlassian Confluence (Workspace Clarity & Navigation Discipline)**:
   - Persistent **dark navy left sidebar (`#24364B`)** anchored for fast cross-module switching paired with crisp **light `#F4F6F8` / `#FFFFFF` content canvases**.
   - Scannable **top workspace header** combining context breadcrumbs, page title, compact session/group controls, and high-priority actions without duplicated headings or oversized hero banners.
   - Structured information hierarchy separating prose, metadata, tables, and code cleanly.
2. **Spexo Elementor Templates (Modular Section Rhythm & Card Variety)**:
   - Purpose-built layouts tailored to each workflow (analytics dashboard, activity workspace, knowledge base, code IDE, visual lab) instead of repeating identical card grids everywhere.
   - Predictable spacing cadence (`4px` / `8px` grid), balanced multi-column grids, thin `#DCE2E8` borders, and unified button/form component styling.

### Explicit Anti-Patterns Removed
- **No decorative gradients** (`linear-gradient` / `radial-gradient` bloat on buttons, cards, sidebar, banners).
- **No glow effects or ambient animations** (remove `.sidebar::after` concentric circles, `#overviewPage .stat-card::after` pulsing rings, `ambient-code-scene` floating SVG glyphs).
- **No frosted glassmorphism** (`backdrop-filter` reserved only for native modal overlays if needed).
- **No oversized pills or random per-card rainbow accents**.

---

## 2. Core Design Tokens

### 2.1 Color Palette

```css
:root {
  /* Application Surfaces */
  --ds-bg-page: #F4F6F8;          /* Main canvas background */
  --ds-bg-surface: #FFFFFF;       /* Primary card, panel, table & modal surface */
  --ds-bg-subtle: #F8FAFC;        /* Secondary surface, table header, code gutter */
  --ds-bg-hover: #EEF2F6;         /* Subtle row/control hover */
  --ds-bg-sidebar: #24364B;       /* Dark navy global navigation sidebar */
  --ds-bg-sidebar-hover: rgba(255, 255, 255, 0.08);
  --ds-bg-sidebar-active: rgba(255, 255, 255, 0.14);

  /* Typography */
  --ds-text-primary: #243244;     /* Headings, primary body, table values */
  --ds-text-secondary: #667085;   /* Subtitles, table headers, secondary labels */
  --ds-text-muted: #8492A6;       /* Small metadata, timestamps, placeholders */
  --ds-text-sidebar: #CBD5E1;     /* Default sidebar link text */
  --ds-text-sidebar-active: #FFFFFF;

  /* Borders & Dividers */
  --ds-border: #DCE2E8;           /* Standard 1px hairline border */
  --ds-border-strong: #C5D0DC;    /* Hover/active control borders */
  --ds-border-sidebar: rgba(255, 255, 255, 0.10);

  /* Brand & Action Accent (Blue) */
  --ds-primary: #2864D7;          /* Solid Primary CTA & active indicators */
  --ds-primary-hover: #1E50B5;    /* Primary hover */
  --ds-primary-active: #184299;   /* Primary pressed */
  --ds-primary-soft: #EBF2FC;     /* Soft tint for active pills/selections */
  --ds-focus-ring: #60A5FA;       /* Accessible keyboard focus outline */

  /* Semantic Status Colors */
  --ds-success: #16803C;
  --ds-success-bg: #ECFDF3;
  --ds-success-border: #ABEFC6;

  --ds-warning: #B7791F;
  --ds-warning-bg: #FFFAEB;
  --ds-warning-border: #FEDF89;

  --ds-error: #D92D20;
  --ds-error-bg: #FEF3F2;
  --ds-error-border: #FECDCA;

  --ds-info: #026AA2;
  --ds-info-bg: #F0F9FF;
  --ds-info-border: #B9E6FE;
}
```

### 2.2 Typography Scale (`Inter` + Monospace)

| Role | Size | Line Height | Weight | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Page Title (`h1`)** | `22px` (`1.375rem`) | `1.3` | `600` | Single topbar page heading |
| **Section Heading (`h2`)** | `16px` (`1rem`) | `1.35` | `600` | Section / panel headers |
| **Card Heading (`h3`)** | `14px` (`0.875rem`) | `1.4` | `600` | Card titles & sub-panels |
| **Body Text** | `14px` (`0.875rem`) | `1.55` | `400` / `500` | Standard prose, table cells, descriptions |
| **Secondary Label** | `12px` (`0.75rem`) | `1.4` | `500` | Form labels, table column headers, nav items |
| **Small Metadata** | `11px` (`0.6875rem`) | `1.35` | `500` | Timestamps, category tags, breadcrumbs |
| **Code / Numeric KPIs** | `13px` / KPI `24px` | `1.45` | `500` / `600` | `JetBrains Mono` / `ui-monospace`, `font-variant-numeric: tabular-nums` |

### 2.3 Spacing, Radii & Elevation

- **Spacing Scale (`4px` / `8px` grid)**: `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`.
- **Standard Card Padding**: `16px`–`20px`; page container gutter: `24px` desktop, `16px` tablet/mobile.
- **Corner Radii**: `6px` (compact inputs, badges, small buttons), `8px` (buttons, standard cards, table containers), `10px` (dialogs, major workspace panels). Avoid `999px` pill styling except small single-line status tags (`radius: 6px` preferred for clarity).
- **Elevation**: Default `1px solid var(--ds-border)` with zero shadow; interactive hover or dialogs use restrained elevation (`--ds-shadow-sm: 0 1px 2px rgba(36, 50, 68, 0.05)`, `--ds-shadow-md: 0 4px 12px rgba(36, 50, 68, 0.08)`).

---

## 3. Standardized Component Library

### 3.1 Button System (Zero Gradients, Zero Glows, Max 1 Primary CTA per Section)

| Variant | Classes | Visual Style | Hover | Disabled |
| :--- | :--- | :--- | :--- | :--- |
| **Primary** | `.btn.btn-primary` | Bg `#2864D7`, border `#2864D7`, text `#FFFFFF` | Bg `#1E50B5` | `opacity: 0.55; cursor: not-allowed` |
| **Secondary** | `.btn.btn-secondary`, `.btn-light` | Bg `#FFFFFF`, border `1px solid #DCE2E8`, text `#243244` | Bg `#F8FAFC`, border `#C5D0DC` | `opacity: 0.55` |
| **Tertiary / Ghost** | `.btn.btn-tertiary`, `.btn-subtle`, `.btn-ghost` | Transparent bg, no border, text `#667085` | Bg `#EEF2F6`, text `#243244` | `opacity: 0.5` |
| **Danger** | `.btn.btn-danger` | Bg `#FFFFFF` or `#FEF3F2`, border `#FECDCA`, text `#D92D20` | Solid `#D92D20`, white text | `opacity: 0.55` |
| **Success (Semantic)** | `.btn.btn-success` | Bg `#ECFDF3`, border `#ABEFC6`, text `#16803C` | Bg `#DCFCE7` | `opacity: 0.55` |
| **Icon Button** | `.btn.btn-icon` | Square `36px x 36px` (`32px` sm), centered `16px` SVG, accessible `aria-label` + `title` | Bg `#EEF2F6` | `opacity: 0.5` |

- **Unified Sizing**: `.btn-sm` (`height: 32px`, `padding: 0 10px`, `12px`), default `.btn` (`height: 36px`, `padding: 0 14px`, `13px`), `.btn-lg` (`height: 42px`, `padding: 0 18px`, `14px`). Radius: `6px` (`btn-sm`) / `8px` (`btn`, `btn-lg`).

### 3.2 Form Controls, Tables, Badges, Tabs & Dialogs
- **Inputs / Selects / Search Bars**: `#FFFFFF` bg, `1px solid #DCE2E8`, `height: 36px`, `padding: 0 12px`, `6px` radius, `#243244` text, `2px solid #2864D7` focus ring (`box-shadow: 0 0 0 3px rgba(40, 100, 215, 0.14)`).
- **Tables**: Full-width with `1px solid #DCE2E8` outer border (`8px` radius container), `#F8FAFC` header (`12px` uppercase `#667085` `font-weight: 600`), subtle horizontal row dividers, crisp right-aligned tabular numbers, responsive `overflow-x: auto` wrapper.
- **Badges & Status Indicators**: Compact rectangular/soft-corner (`6px` radius, `12px` text, `font-weight: 500`) separating **LeetCode Verdict**, **Local Execution**, and **AI Review** without fabrication.
- **Tabs**: Crisp underline tab bar (`border-bottom: 1px solid #DCE2E8`; active tab has `2px solid #2864D7` bottom border and `#2864D7` text) modeled after Confluence workspace tabs.
- **Modals / Dialogs**: `#FFFFFF` card, `1px solid #DCE2E8`, `10px` radius, `0 12px 32px rgba(36, 50, 68, 0.14)` shadow, `rgba(36, 50, 68, 0.45)` backdrop, explicit `[hidden]` respect, clear header/body/footer (`Cancel` Secondary + `Confirm` Primary).
- **Empty / Loading / Error States**: Calm bordered card (`#FFFFFF`), muted inline SVG icon, concise 1-line explanation + single recovery action; inline Coral error banner (`#FEF3F2` bg, `#FECDCA` border, `#D92D20` text).

---

## 4. Responsive Layout Grid

- **Desktop (`>= 1025px`)**: Fixed `#24364B` left sidebar (`240px`) grouped logically (`Tracking`, `Learning Workspace`, `Community & Practice`) + sticky `#FFFFFF` / `#F4F6F8` topbar (`60px`) + `max-width: 1440px` workspace content (`24px` padding).
- **Tablet (`641px - 1024px`)**: Collapsible/compact sidebar (`200px` or drawer), 2-column stats & stacked two-pane editors.
- **Mobile (`<= 640px`)**: Slide-over navigation drawer with accessible toggle button, single-column grids, scrollable tab strips and tables, vertical button groups where needed (`width: 100%` for primary modal actions).
