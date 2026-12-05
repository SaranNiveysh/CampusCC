# CampusCC — Development Roadmap & Sprint 1 Plan

## 1. Multi-Sprint Product Roadmap

| Phase / Sprint | Focus | Key Deliverables |
|---|---|---|
| **Sprint 1: Foundation & Command Centre MVP** | Project scaffold, design system, deterministic academic engine, app shell, and intelligent Home Dashboard (Demo Mode) | Next.js 16 + Tailwind v4 + shadcn/ui + `next-themes`, Desktop/Mobile navigation + `Cmd/Ctrl+K`, Vitest academic formulas, Home Dashboard with all 14 widgets & Demo badge, Playwright smoke tests. |
| **Sprint 2: Core Academic Modules** | Deep-dive Attendance, Marks, and GPA/CGPA modules | Subject-wise attendance + bunk/recovery simulator + 75%/85% toggle + OD tracker; CAT/DA/Lab/FAT marks & target-score calculator; Semester GPA & CGPA simulator. |
| **Sprint 3: Auth, Database & E2EE Sync** | Supabase Auth, PostgreSQL schema + RLS, client-side AES-GCM encryption, Settings & Privacy | Supabase SSR auth flow, RLS migrations for all user-owned tables, Web Crypto vault, JSON/CSV export & backup, real persistence for user-created data. |
| **Sprint 4: Schedule & Planning Suite** | Timetable, FFCS Planner, Academic Calendar, Exam Schedule | Daily/weekly timetable + mobile agenda; clash-free FFCS slot builder with draft saving; VIT Chennai academic calendar; CAT/FAT exam countdowns. |
| **Sprint 5: Study Productivity & Analytics** | Course & Syllabus Tracker, Assignment Tracker, Study Planner, Academic Analytics, Notifications | Module-by-module syllabus checklist, DA/lab deadline tracker, Pomodoro/study blocks, Recharts cross-semester analytics, rule-based notification centre. |
| **Sprint 6: VTOP Connector & Campus Utilities** | Isolated VTOP connector (when ready), Campus Services, Events, Opt-in AI Assistant | Defensive VTOP parsers + diff engine (respecting all security/CAPTCHA rules), VIT Chennai bus/mess/campus directory, opt-in AI assistant with granular sharing controls. |

---

## 2. Proposed Sprint 1 Implementation Sequence

Before writing application code, **Node.js (v20+ LTS) and npm/pnpm** must be available in the workspace environment (see Environment Prerequisites Report). Once ready, Sprint 1 will execute in **6 small, verifiable milestones**:

### Milestone 1.1 — Project Scaffold & Tooling
- Initialize Next.js 16 (App Router, TypeScript `strict: true`, Tailwind CSS v4, ESLint).
- Install core dependencies: `lucide-react`, `next-themes`, `zod`, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `recharts`, `vitest`, `@playwright/test`.
- Initialize `shadcn/ui` primitives and configure `vitest.config.ts` & `playwright.config.ts`.
- **Verify:** `tsc --noEmit`, `npm run build`.

### Milestone 1.2 — Design System & Theme Infrastructure
- Configure `src/app/globals.css` with neutral + emerald design tokens, semantic status colors, and typography (`Inter` + `JetBrains Mono`).
- Set up `ThemeProvider` (`next-themes`: Light/Dark/System) and `QueryProvider` (`@tanstack/react-query`) in `src/app/layout.tsx`.
- Build reusable feedback components: `DemoBanner`, `LoadingSkeleton`, `EmptyState`, `ErrorBoundary`.
- **Verify:** `tsc --noEmit`, visual theme toggle check.

### Milestone 1.3 — Deterministic Academic Formula Engine (`src/lib/academics/`)
- Implement pure, typed functions with zero UI dependencies and **configuration separated from calculation logic**:
  - `config.ts`: Configurable attendance thresholds (`75`, `85`, or custom %), separate **OD (On-Duty) record/category** handling (kept distinct from regular attended classes until official VIT Chennai treatment is verified), and externalized VIT Chennai grading/assessment config (marked as unverified draft config until confirmed).
  - `attendance.ts`: regular percentage, separate OD count/percentage, configurable `canBunkCount(attended, conducted, targetPct)`, `classesNeededToRecover(attended, conducted, targetPct)`, risk classification (`safe` | `warning` | `critical`).
  - `marks.ts`: CAT-1/CAT-2/DA/Lab weightage normalization and target-FAT score calculator with explicit assumptions & confidence metadata.
  - `gpa.ts`: Configurable grade-point mapping (separated from calculation logic), semester GPA, and cumulative CGPA with prediction assumptions & limitations.
- Write comprehensive Vitest unit tests in `tests/unit/academics/`.
- **Verify:** `npx vitest run`, `tsc --noEmit`.

### Milestone 1.4 — App Shell & Navigation
- Build responsive `(app)/layout.tsx`:
  - Desktop: Collapsible left sidebar (grouped 17-module navigation, marking unbuilt modules cleanly as `Planned` / `Coming Soon` without fake functionality), Top bar with semester pill, Demo badge, theme switcher.
  - Mobile: Compact header + 5-tab bottom navigation (`Dashboard`, `Attendance`, `Timetable`, `Marks`, `More` drawer).
  - Global `Cmd/Ctrl + K` Command Palette using `cmdk` / shadcn `Command`.
- **Verify:** `tsc --noEmit`, `npm run build`.

### Milestone 1.5 — Fictional VIT Chennai Demo Dataset & Dashboard (`/dashboard`)
- Create `src/lib/mock/vit-chennai-demo.ts` validated by Zod schemas (`courses`, `attendance`, `marks`, `timetable`, `exams`, `assignments`, `notifications`, `gpaHistory`).
- Implement the 14-section Home Dashboard using real calculations from `src/lib/academics/` and Recharts visualizations, clearly labeled with `Demo Data` indicators.
- **Verify:** `tsc --noEmit`, `npx vitest run`, `npm run build`.

### Milestone 1.6 — End-to-End Verification & Polish
- Write Playwright E2E tests in `tests/e2e/` covering:
  - Dashboard load & Demo Data visibility
  - Desktop sidebar collapse & `Cmd/Ctrl + K` navigation
  - Mobile viewport bottom navigation
  - Interactive Bunk Calculator & Theme persistence
- Run full verification suite (`tsc --noEmit`, `vitest`, `next build`, `playwright test`).
- **Verify:** All checks pass with zero errors.
