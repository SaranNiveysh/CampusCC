# CampusCC — System Architecture

## 1. Technology Stack

| Layer | Choice | Purpose |
|---|---|---|
| **Framework** | Next.js 16 (App Router) | Routing, React Server Components, layouts, API route handlers |
| **Language** | TypeScript (strict mode) | End-to-end type safety across domain, UI, and persistence |
| **Styling** | Tailwind CSS v4 | Utility-first styling with CSS-variable design tokens |
| **UI Primitives** | shadcn/ui + Radix UI | Accessible dialogs, popovers, dropdowns, tabs, command palette |
| **Icons** | Lucide React | Consistent, crisp iconography |
| **Charts** | Recharts | Responsive academic trend, attendance, and GPA visualizations |
| **Database & Auth** | Supabase PostgreSQL + `@supabase/ssr` | Auth sessions, Row Level Security (RLS), encrypted cloud sync |
| **Validation** | Zod | Runtime schema validation for forms, APIs, and VTOP parser outputs |
| **Server/Async State** | TanStack Query | Caching, optimistic updates, sync status management |
| **Forms** | React Hook Form | Performant form state with Zod resolver |
| **Theming** | `next-themes` | Light, Dark, and System theme switching without FOUC |
| **Unit Testing** | Vitest | Deterministic academic formulas, encryption helpers, parsers |
| **E2E Testing** | Playwright | Critical user flows, responsive layout checks, accessibility |

---

## 2. Layered Application Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│  1. Presentation Layer (src/app, src/components)                   │
│     App Router pages, layouts, shadcn/ui, Recharts, ErrorBoundary  │
└───────────────────────────────┬────────────────────────────────────┘
                                │
┌───────────────────────────────▼────────────────────────────────────┐
│  2. State & Query Layer (src/features/*/hooks, TanStack Query)     │
│     Client state, optimistic updates, demo-vs-synced data source   │
└───────────────────────────────┬────────────────────────────────────┘
                                │
┌───────────────────────────────▼────────────────────────────────────┐
│  3. Domain & Formula Engine (src/lib/academics/*)                  │
│     Pure, deterministic TypeScript functions (100% unit-tested)    │
│     Configurable thresholds & grading configs separated from math  │
│     Attendance + separate OD tracking, Marks, GPA/CGPA, FFCS       │
└───────────────┬───────────────────────────────┬────────────────────┘
                │                               │
┌───────────────▼───────────────┐ ┌─────────────▼────────────────────┐
│  4a. Persistence & Sync       │ │  4b. VTOP Connector Boundary     │
│  - Local Encrypted Vault      │ │  - Isolated server/local module  │
│  - Supabase PostgreSQL + RLS  │ │  - Auth/Session adapter (future) │
│  - Demo Mock Repository       │ │  - Modular parsers + Zod schemas │
└───────────────────────────────┘ └──────────────────────────────────┘
```

**Key Architectural Rule:** Presentation components never contain raw academic math or direct VTOP parsing logic. All calculations live in `src/lib/academics/` as pure functions.

---

## 3. Proposed Folder Structure

```text
campuscc/
├── docs/                           # Product, architecture, design, security, roadmap docs
├── public/                         # Static assets, manifest, icons
├── src/
│   ├── app/
│   │   ├── (auth)/                 # /login, /signup, /forgot-password, /reset-password
│   │   ├── auth/                   # /auth/callback, /auth/signout route handlers
│   │   ├── demo/                   # Public, isolated DEMO DATA preview (/demo)
│   │   ├── (app)/                  # Protected authenticated app shell
│   │   │   ├── layout.tsx          # Desktop sidebar + mobile bottom nav + top bar
│   │   │   ├── onboarding/         # Student profile & onboarding setup
│   │   │   ├── dashboard/          # Module 1: Home Dashboard
│   │   │   ├── attendance/         # Module 2: Attendance & Bunk Calculator
│   │   │   ├── marks/              # Module 3: Marks & Assessments
│   │   │   ├── gpa/                # Module 4: GPA & CGPA
│   │   │   ├── timetable/          # Module 5: Timetable
│   │   │   ├── ffcs/               # Module 6: FFCS Planner
│   │   │   ├── calendar/           # Module 7: Academic Calendar
│   │   │   ├── exams/              # Module 8: Exam Schedule
│   │   │   ├── courses/            # Module 9: Course & Syllabus Tracker
│   │   │   ├── assignments/        # Module 10: Assignment Tracker
│   │   │   ├── planner/            # Module 11: Study Planner
│   │   │   ├── analytics/          # Module 13: Academic Analytics
│   │   │   ├── assistant/          # Module 14: AI Academic Assistant
│   │   │   ├── campus/             # Module 15: Campus Services
│   │   │   ├── events/             # Module 16: Events & Opportunities
│   │   │   └── settings/           # Module 17: Settings & Privacy
│   │   ├── api/                    # Isolated server route handlers (health, sync, AI proxy)
│   │   ├── globals.css             # Tailwind v4 @theme & semantic CSS tokens
│   │   └── layout.tsx              # Root layout (ThemeProvider, QueryProvider, fonts)
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives
│   │   ├── layout/                 # Sidebar, TopNav, MobileBottomNav, CommandPalette
│   │   ├── feedback/               # EmptyState, ErrorBoundary, LoadingSkeleton, DemoBanner
│   │   └── charts/                 # Reusable Recharts wrappers
│   ├── features/                   # Feature-sliced UI + hooks per module
│   │   ├── dashboard/
│   │   ├── attendance/
│   │   ├── marks/
│   │   ├── gpa/
│   │   ├── timetable/
│   │   └── ...
│   ├── lib/
│   │   ├── academics/              # Pure deterministic formulas (attendance, gpa, marks, ffcs)
│   │   ├── crypto/                 # Web Crypto API AES-GCM client-side encryption helpers
│   │   ├── mock/                   # Clearly labeled fictional VIT Chennai demo datasets
│   │   ├── supabase/               # Browser, server, and middleware Supabase SSR clients
│   │   ├── validations/            # Shared Zod schemas
│   │   └── utils.ts                # cn(), formatters, date helpers
│   ├── connectors/
│   │   └── vtop/                   # Isolated VTOP connector boundary (interfaces + stubs)
│   │       ├── types.ts            # Normalized academic DTOs
│   │       ├── contracts.ts        # Connector interface (fetchAttendance, fetchMarks, etc.)
│   │       ├── diff.ts             # Sync change-detection engine
│   │       └── parsers/            # Individual HTML/JSON parsers (future)
│   └── types/                      # Global TypeScript definitions
├── supabase/
│   ├── config.toml
│   └── migrations/                 # Versioned PostgreSQL + RLS migrations
├── tests/
│   ├── unit/                       # Vitest specs (academics, crypto, diff, validations)
│   └── e2e/                        # Playwright specs
├── next.config.ts
├── tsconfig.json                   # strict: true
├── vitest.config.ts
└── playwright.config.ts
```

---

## 4. Main Navigation Architecture

### Desktop (`>= 1024px`)
- **Collapsible Left Sidebar** (240px expanded / 64px collapsed, persisted preference):
  - **Core:** Dashboard, Attendance, Marks, GPA & CGPA, Timetable
  - **Planning:** FFCS Planner, Academic Calendar, Exam Schedule, Assignments, Study Planner
  - **Insights & Campus:** Courses & Syllabus, Academic Analytics, AI Assistant, Campus Services, Events
  - **Footer:** Settings & Privacy, Theme toggle, Collapse toggle
- **Top Navigation Bar:** Current page title/breadcrumbs, active semester selector, Demo/Sync status pill, Notification bell, `Cmd/Ctrl + K` Command Palette trigger, User/Profile menu.
- **Command Palette (`Cmd/Ctrl + K`):** Instant fuzzy navigation to any module, course, or quick action (e.g., *"Open Bunk Calculator"*, *"Toggle Dark Mode"*).

### Mobile (`< 1024px`)
- **Compact Header:** App mark, current section title, Demo badge, Notifications, Profile/Menu drawer trigger (for secondary modules like Campus Services, Events, Settings).
- **Bottom Navigation Bar (5 primary tabs):**
  1. `Dashboard`
  2. `Attendance`
  3. `Timetable`
  4. `Marks`
  5. `More` (opens clean sheet/drawer with GPA, FFCS, Assignments, Planner, Settings, etc.)

---

## 5. Core Database Entities (Supabase PostgreSQL)

Every user-owned table includes `user_id uuid references auth.users(id) on delete cascade not null` and enforces **Row Level Security (RLS)**.

| Entity / Table | Purpose | Storage Model |
|---|---|---|
| `profiles` | Display name, campus (`VIT Chennai`), mode (`hosteller` \| `dayscholar`), default attendance threshold (`75` \| `85`), theme preference | Plaintext preferences |
| `semesters` | Semester label (e.g., `Fall 2026-27`), start/end dates, active flag | Plaintext metadata |
| `encrypted_academic_snapshots` | Client-side encrypted JSON blob of synced VTOP data (attendance, marks, grades, timetable) + `iv` + `salt` + `schema_version` | **AES-GCM Ciphertext** |
| `courses` | User-managed course metadata (code, title, slot, credits, category, faculty, syllabus JSON) | Plaintext or user-controlled |
| `assignments` | Course-linked DAs, labs, projects, due dates, priority, status (`todo` \| `in_progress` \| `done`) | User-owned planner data |
| `study_sessions` | Planned & completed study blocks, duration, linked course/exam | User-owned planner data |
| `ffcs_plans` | Saved FFCS draft timetables, selected slots, total credits, clash status | User-owned planner data |
| `notifications` | Generated academic alerts, read/dismissed state, deep link | User-owned |
| `sync_logs` | Timestamp, source (`manual` \| `vtop`), status, change-summary counts (never credentials) | Audit metadata |

---

## 6. VTOP Connector Boundaries

The VTOP integration is **strictly isolated** inside `src/connectors/vtop/` and never imported directly into React UI components.

```
[UI / Sync Hook] -> [Sync Orchestrator API] -> [VTOPConnector Interface]
                                                   ├── MockVTOPConnector (Sprint 1+)
                                                   └── DirectVTOPConnector (Future Phase)
                                                         ├── SessionManager (ephemeral, no cloud password)
                                                         ├── Individual Fetchers (attendance, marks, timetable, exams)
                                                         ├── Defensive Parsers + Zod Validation
                                                         └── Diff Engine (detects changes since last snapshot)
```

### Design Guarantees
1. **No CAPTCHA Bypass:** Never automate or bypass CAPTCHA/anti-bot gates. Any future real connector must use sanctioned user-assisted or manual-challenge flows.
2. **No Cloud Passwords:** VTOP credentials are never stored in Supabase or sent to analytics/logs.
3. **Graceful Layout-Change Handling:** Every parser validates extracted DOM/HTML against strict Zod schemas. If VTOP markup changes, the parser returns a typed `ParserLayoutChangedError` without corrupting existing cached data.
4. **Session Expiration:** Expired sessions emit `SessionExpiredError` and prompt re-authentication cleanly—never silent retries or fake success states.
5. **Initial Stage Rule:** Real VTOP login is **not** implemented in Sprint 1; `MockVTOPConnector` powers clearly labeled demo data.

---

## 7. Testing Strategy

| Test Type | Tool | Scope & Coverage Targets |
|---|---|---|
| **Unit Tests** | Vitest | 100% coverage on `src/lib/academics/*` (attendance percentage, bunk/recovery math, 75%/85% thresholds, CAT/FAT weightage, VIT 10-point GPA/CGPA, FFCS slot clash detection), `src/lib/crypto/*`, `src/connectors/vtop/diff.ts`, and Zod schemas. |
| **Component / Integration** | Vitest + Testing Library | Key interactive widgets (Bunk Calculator, Theme Switcher, Form validation). |
| **End-to-End (E2E)** | Playwright | Navigation (desktop sidebar + mobile bottom nav), Dashboard rendering with Demo badge, Theme persistence, Attendance & GPA interactive calculators, error/empty states. |
| **Static Checks** | `tsc --noEmit`, ESLint, `next build` | Enforced after every milestone. |
