# CampusCC — Feature Matrix (AmazeCC vs CampusCC)

This document compares **AmazeCC**'s publicly documented capabilities with **CampusCC**'s planned architecture, categorizing each feature into **Adopt Conceptually**, **Improve**, **Postpone**, or **Net-New**.

---

## 1. Strategic Decisions Summary

- **Adopt Conceptually:** Proven student-centric UX patterns (unified dashboard, 75%/85% threshold toggle, bunk calculator, clash-free FFCS planner, `Cmd/Ctrl+K` command palette, desktop sidebar + mobile bottom nav, offline-capable caching).
- **Improve:** Security & privacy model (hybrid local-encrypted credentials + Supabase RLS + client-side encrypted sync), deterministic unit-tested academic math, clean modular VTOP connector boundaries, intentional emerald/neutral SaaS design system, and structured syllabus/assignment tracking.
- **Postpone:** Real VTOP live login & scraping (deferred until connector contract & local/edge isolation are ready), social/friend-finder features, peer timetable sharing, cab-sharing, and crowd-sourced question banks.

---

## 2. Detailed Feature Comparison

| Domain | AmazeCC Functionality | CampusCC Proposed Functionality | Decision | Rationale |
|---|---|---|---|---|
| **Core Workspace** | Unified VTOP replacement dashboard with quick stats cards | Academic-first Command Centre with 14-widget intelligent dashboard & explicit Demo Data labeling | **Adopt & Improve** | Cleaner hierarchy, strict separation of business logic and UI, zero fake sync states. |
| **Attendance Tracking** | Color-coded percentages, calendar view, heatmap, notes, OD analysis, 85% day-scholar toggle | Deterministic attendance engine, 75%/85% toggle, OD-aware math, bunk/recovery simulator, risk alerts, calendar/heatmap | **Adopt & Improve** | Unit-tested formulas (`canBunk`, `classesToRecover`) ensure 100% reliable calculations. |
| **Marks & Assessments** | Revamped marks page, assessment breakdowns, Welford-based grade predictor | CAT-1/CAT-2/DA/Lab/FAT weightage engine, target-score "what-if" simulator, clear internal-vs-external split | **Adopt & Improve** | Focus on deterministic weightage math first; add statistical/cohort estimators later if data permits. |
| **GPA & CGPA** | Semester-wise grades, CGPA tracking, GPA predictor | Deterministic VIT 10-point grade scale engine, credit-weighted GPA/CGPA simulator, multi-semester trend charts | **Adopt & Improve** | Exact VIT Chennai grading rules with Vitest coverage. |
| **Timetable** | Clean schedule view synced from VTOP, room venues | Interactive daily/weekly grid, current/next-class highlight, venue/faculty metadata, mobile agenda view | **Adopt Conceptually** | Essential daily-driver feature; works with mock/manual data in Sprint 1, VTOP sync later. |
| **FFCS Planner** | Visual clash-free builder, auto-generator, optimization modes (half-days, min gaps), share links | Interactive slot-matrix builder, clash detection, multiple saved drafts, credit & load summary | **Adopt (Core) / Postpone (Auto-Gen & Share)** | Build rock-solid manual clash-free planner first; add auto-generator and sharing in later sprints. |
| **Academic Calendar** | Integrated calendar with event overlays & exam windows | VIT Chennai semester calendar + exam windows + personal/assignment overlays | **Adopt Conceptually** | High utility for planning CAT/FAT prep and holidays. |
| **Exam Schedule** | Cleaner CAT/FAT exam cards | Dedicated Exam Schedule module with CAT-1/CAT-2/FAT countdowns, venues, and prep links | **Adopt Conceptually** | Pairs directly with Study Planner and Dashboard upcoming-exams widget. |
| **Course & Syllabus Tracker** | Curriculum viewer | Full per-course module/unit checklist, faculty contacts, resource links, completion % | **Net-New / Improve** | Bridges the gap between passive VTOP data and active daily studying. |
| **Assignment Tracker** | Moodle/LMS deadline surfacing | Unified DA, Lab, and project tracker with due dates, priority, status, and course linking | **Improve** | Works independently of LMS scraping via manual entry first, connector sync later. |
| **Study Planner** | Not a dedicated core module | Deep-work / Pomodoro blocks, exam-prep scheduling linked to syllabus & deadlines | **Net-New** | Turns CampusCC from a read-only viewer into a daily productivity OS. |
| **Reminders & Notifications** | Basic deadline/UI alerts | Rule-based academic alerts (attendance drop risk, exam countdown, DA due) + notification centre | **Improve** | Deterministic triggers based on user thresholds. |
| **Academic Analytics** | Performance charts & grade history | Recharts-powered cross-semester GPA, credit distribution, and attendance-vs-marks insights | **Adopt & Improve** | Cohesive visual language using our emerald/neutral chart palette. |
| **AI Academic Assistant** | AI-extracted question bank (admin-supervised) | Opt-in personal AI assistant with explicit per-category data-sharing toggles & zero credential access | **Net-New** | Privacy-first personal tutor/planner rather than scraped question banks. |
| **Campus Services** | Bus search, mess menu, laundry, leave, KOHA library, fee receipts | VIT Chennai bus routes, mess/quick links, campus directory (local static/curated data initially) | **Adopt (Subset) / Postpone (Live Scrapers)** | Static/curated bus & campus info is immediately useful without brittle scrapers. |
| **Social / Friend Features** | Friend groups, common free slots, classmate finder, cab sharing | Postponed | **Postpone** | Requires multi-user social graph & privacy controls; out of scope for personal MVP. |
| **Events & Opportunities** | EventHub discovery | Curated/manual campus events, hackathons, and club deadlines tracker | **Adopt Conceptually (Later Sprint)** | Valuable, but secondary to core academic reliability. |
| **VTOP Integration** | Multi-host failover (`hono.amazecc.com`, `api.amazecc.com`, `cache.amazecc.com`, UniCC) | Isolated modular connector architecture with Zod normalization & change detection (no live login in initial stage) | **Improve (Architecture) / Postpone (Live Login)** | Never depend on third-party proxies; build clean, lawful, user-owned connector boundaries. |
| **Themes & Navigation** | Light/Dark/Midnight themes, collapsible sidebar, bottom nav, `Ctrl+K` palette, PWA | Light/Dark/System (`next-themes`), emerald/neutral palette, collapsible sidebar, bottom nav, `Cmd/Ctrl+K` | **Adopt & Improve** | Intentional, restrained SaaS aesthetic using Tailwind v4 + shadcn/ui + Radix. |
| **Privacy & Sync** | Local credential caching, temporary server processing | Hybrid E2EE: local-only encrypted credentials, Supabase Auth + RLS, client-side encrypted academic sync | **Improve** | Eliminates cloud credential exposure and enforces DB-level tenant isolation. |
