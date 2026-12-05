# CampusCC — Design System

## 1. Visual Direction & Philosophy

CampusCC is engineered as a **calm, high-craft academic SaaS product** tailored for daily use at VIT Chennai. It avoids excessive gradients, oversized decorative headings, unnecessary animations, and generic AI-dashboard aesthetics.

- **Neutral Foundation:** Crisp off-white (`oklch(0.985 0.002 247.8)`) in Light mode and deep zinc (`oklch(0.135 0.005 285.8)`) in Dark mode.
- **Emerald Primary Accent:** Purposeful emerald green (`oklch(0.596 0.145 163.225)` light / `oklch(0.696 0.17 162.48)` dark) reserved for primary actions, active states, and focus rings.
- **Restrained Depth:** Subtle `1px` borders (`--border`), minimal shadows (`shadow-2xs`), and clear typographic hierarchy.

---

## 2. Final Colour Tokens (`src/app/globals.css`)

All colours are defined as OKLCH CSS custom properties in `:root` (Light) and `.dark` (Dark) and mapped into Tailwind v4 via `@theme inline`.

### Core Surface & Interactive Tokens

| Token | Light Value | Dark Value | Usage |
|---|---|---|---|
| `--background` | `oklch(0.985 0.002 247.8)` | `oklch(0.135 0.005 285.8)` | App canvas |
| `--foreground` | `oklch(0.145 0.005 285.8)` | `oklch(0.975 0.003 247.8)` | Primary text & headings |
| `--card` / `--popover` | `oklch(1 0 0)` | `oklch(0.175 0.005 285.8)` | Card & overlay surfaces |
| `--card-foreground` | `oklch(0.145 0.005 285.8)` | `oklch(0.975 0.003 247.8)` | Text on cards |
| `--primary` | `oklch(0.596 0.145 163.225)` | `oklch(0.696 0.17 162.48)` | Emerald primary accent |
| `--primary-foreground` | `oklch(0.985 0 0)` | `oklch(0.145 0.03 163)` | Text on primary accent |
| `--secondary` / `--muted` | `oklch(0.967 0.003 264.5)` | `oklch(0.235 0.006 285.9)` | Subtle panels & secondary buttons |
| `--muted-foreground` | `oklch(0.52 0.012 285.9)` | `oklch(0.69 0.012 286)` | Labels, metadata, timestamps |
| `--accent` | `oklch(0.955 0.025 163.2)` | `oklch(0.24 0.045 163)` | Soft emerald highlight surface |
| `--destructive` | `oklch(0.577 0.245 27.325)` | `oklch(0.68 0.19 25)` | Destructive actions |
| `--border` / `--input` | `oklch(0.915 0.004 286.3)` | `oklch(0.275 0.006 286)` | 1px borders & input outlines |
| `--ring` | `oklch(0.596 0.145 163.225)` | `oklch(0.696 0.17 162.48)` | Keyboard focus ring |

### Academic Semantic Tokens

> [!IMPORTANT]
> Academic risk is **never** communicated by colour alone. `StatusBadge` always pairs a semantic Lucide icon with an explicit text label.

| Semantic State | Tokens (`--status-*`, `-bg`, `-border`) | Meaning |
|---|---|---|
| **Success** | Emerald (`oklch(0.47 0.13 163.2)` light / `oklch(0.76 0.15 163)` dark) | Healthy attendance / performance |
| **Warning** | Amber (`oklch(0.55 0.15 65)` light / `oklch(0.82 0.15 78)` dark) | Attendance or deadline risk, estimate |
| **Critical** | Red (`oklch(0.52 0.21 27)` light / `oklch(0.76 0.17 25)` dark) | Attendance shortage or urgent issue |
| **Informational** | Slate (`oklch(0.45 0.03 260)` light / `oklch(0.78 0.02 260)` dark) | Neutral academic metadata |
| **Demo** | Indigo (`oklch(0.46 0.16 270)` light / `oklch(0.76 0.14 270)` dark) | `DEMO DATA` notice (never confused with VTOP) |

---

## 3. Theme Architecture (`next-themes`)

- Configured in [layout.tsx](file:///Users/saranniveysh/Desktop/CAMPUSCC/src/app/layout.tsx) via [theme-provider.tsx](file:///Users/saranniveysh/Desktop/CAMPUSCC/src/components/providers/theme-provider.tsx) (`attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`).
- `<html suppressHydrationWarning>` prevents hydration mismatches.
- [theme-toggle.tsx](file:///Users/saranniveysh/Desktop/CAMPUSCC/src/components/layout/theme-toggle.tsx) provides a 3-way **Light / Dark / System** control with a `mounted` guard and `localStorage` persistence.

---

## 4. Typography & Spacing Scale

- **Primary Sans (`--font-sans`):** `"Inter", ui-sans-serif, system-ui, -apple-system, ...`
- **Numeric / Code Mono (`--font-mono`):** `"JetBrains Mono", ui-monospace, SFMono-Regular, ...`
- **Tabular Numbers:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) enforced on all attendance percentages, marks, GPA/CGPA, credits, and timestamps.

| Role | Classes |
|---|---|
| **Page Title** | `text-xl sm:text-2xl font-semibold tracking-tight` |
| **Section Heading** | `text-base font-semibold tracking-tight` |
| **Card Heading** | `text-sm font-medium text-muted-foreground` |
| **Body Text** | `text-sm leading-relaxed` |
| **Labels / Metadata** | `text-xs text-muted-foreground` / `text-[11px]` |
| **Numeric Metrics** | `font-mono text-2xl sm:text-3xl font-semibold tabular-nums` |

- **Spacing & Radius:** `4px` base grid; `p-4 sm:p-5` card padding; `gap-4 sm:gap-5` grid gaps; `rounded-xl` (`12px`) cards, `rounded-lg` (`8px`) buttons/inputs, `rounded-full` status pills.

---

## 5. Component Inventory (`src/components/design-system/index.ts`)

| Component | Path | Responsibility |
|---|---|---|
| `ThemeProvider` | `src/components/providers/theme-provider.tsx` | `next-themes` Light/Dark/System provider |
| `ThemeToggle` | `src/components/layout/theme-toggle.tsx` | Accessible 3-mode theme switcher |
| `PageContainer` | `src/components/layout/page-container.tsx` | Max-width (`1360px`/`1440px`), margins, `min-w-0` |
| `ResponsiveContainer` | `src/components/layout/responsive-container.tsx` | Adaptive 1/2/3/4-column grid |
| `PageHeader` | `src/components/layout/page-header.tsx` | Title, description, badge, action slots |
| `SectionHeader` | `src/components/layout/section-header.tsx` | Section title, metadata, action slots |
| `StatusBadge` | `src/components/feedback/status-badge.tsx` | Icon + label semantic status pill |
| `MetricCard` | `src/components/feedback/metric-card.tsx` | KPI card with `DEMO DATA` & prediction transparency |
| `DemoBanner` | `src/components/feedback/demo-banner.tsx` | Unmistakable fictional data notice |
| `LoadingSkeleton` | `src/components/feedback/loading-skeleton.tsx` | Structural `card`, `list`, `table`, `page` skeletons |
| `EmptyState` | `src/components/feedback/empty-state.tsx` | Empty list/module state with optional CTA |
| `ErrorState` | `src/components/feedback/error-state.tsx` | `role="alert"` error panel with retry action |

---

## 6. Responsive Breakpoints & Accessibility (WCAG 2.2 AA)

- **Breakpoints:** Mobile `< 640px` (single column, touch-friendly `>= 32px–44px` targets, zero horizontal overflow), Tablet `640px–1023px` (`sm`/`md` 2-column grids), Desktop `>= 1024px` (`lg`/`xl` 3–4 column grids, sidebar-compatible `min-w-0` containers).
- **Accessibility:**
  - Keyboard-accessible controls with visible `focus-visible:ring-2 focus-visible:ring-ring` indicators.
  - Semantic landmarks (`<header>`, `<article>`, `<aside role="status">`, `<div role="alert">`), `aria-pressed` on theme buttons, `aria-hidden="true"` on decorative icons.
  - `@media (prefers-reduced-motion: reduce)` disables non-essential animations and transitions.
- **Academic Prediction & Demo Rules:**
  - Every prediction inside `MetricCard` renders `Assumptions`, `Limitations`, and `Last sync` timestamp.
  - All demo records display `DEMO DATA` badges and `DemoBanner`.
