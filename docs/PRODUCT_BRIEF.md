# CampusCC — Product Brief

> **"Your entire college life. One command centre."**

## 1. Executive Summary

**CampusCC** is a personal, academic-first student companion web application built specifically for **VIT Chennai** students. It consolidates fragmented university workflows—attendance tracking, internal marks, GPA/CGPA computation, timetable & FFCS planning, academic calendars, exam schedules, assignments, and campus utilities—into a single, fast, privacy-respecting command centre.

Unlike ad-hoc student portals or brittle scrapers, CampusCC is engineered as a **production-grade personal operating system** with deterministic academic math, strict TypeScript boundaries, hybrid local-first privacy, and a calm, intentional SaaS-quality interface.

---

## 2. Target User & Context

- **Primary User:** VIT Chennai undergraduate/postgraduate students (both **Hostellers** and **Day Scholars**).
- **Core Pain Points Addressed:**
  - Official VTOP portal is slow, session-fragile, non-responsive on mobile, and fragments related workflows across deep menus.
  - Students lack reliable, deterministic "what-if" tools (e.g., exact bunk/recovery counts at 75% vs 85% thresholds, CAT/FAT weightage projections, CGPA impact simulations).
  - Study planning, assignment deadlines, syllabus progress, and exam prep live in disconnected apps (spreadsheets, notes, LMS, WhatsApp).
  - Existing third-party companions often rely on shared proxy servers, unclear data retention, or tightly coupled frontend-scraper architectures.

---

## 3. Product Principles

1. **Academic-First:** Attendance, marks, GPA, and deadlines take priority over social noise.
2. **Student-Focused:** Tailored to VIT Chennai rules (FFCS slots, 75% mandatory / 85% day-scholar/relaxed thresholds, CAT-1/CAT-2/FAT/DA weightages, Lab vs Theory splits, OD handling).
3. **Fast & Responsive:** Instant navigation, optimistic local state, mobile-first touch ergonomics, and keyboard-driven desktop workflows (`Cmd/Ctrl + K`).
4. **Reliable Calculations:** Deterministic, unit-tested academic formulas—no floating-point surprises or silent rounding bugs.
5. **Privacy-First:** Hybrid privacy model—VTOP credentials never leave the device unencrypted or touch cloud databases; cloud-synced academic records use client-side encryption + PostgreSQL Row Level Security (RLS).
6. **Beautiful & Intuitive:** Sophisticated neutral palette with emerald accents, restrained motion, and clear visual hierarchy.
7. **Modular & Extensible:** Clean separation between UI, domain formulas, persistence, and future VTOP connectors.
8. **Mobile-Friendly:** Dedicated bottom navigation and touch-friendly cards on mobile; collapsible sidebar and contextual widgets on desktop.

---

## 4. Reference Research Summary (AmazeCC)

We studied public references for **AmazeCC** (`amazecc.com`, `github.com/AmazeContinuityProjects/AmazeCC`, `acp.amazecc.com`) as a functional and usability benchmark:

### Key Functional Strengths Observed
- **Unified Workspace:** Consolidates VTOP attendance, marks, grades, exam schedules, and campus utilities into one dashboard.
- **Attendance UX:** Color-coded percentages, calendar/heatmap views, On-Duty (OD) analysis, and a day-scholar **85% threshold toggle**.
- **Marks & Grade Analytics:** Internal assessment breakdowns, grade history, and statistical grade estimation (e.g., Welford's algorithm).
- **FFCS Planner:** Visual clash-free timetable builder with stream generation and schedule optimization (minimizing gaps, half-days, balanced load).
- **Navigation & Ergonomics:** Desktop collapsible sidebar + mobile bottom navigation + `Ctrl+K` fuzzy command palette + Light/Dark/Midnight themes + PWA offline caching.
- **Campus Utilities:** Bus route search for day scholars, hostel mess/laundry, KOHA library search, fee receipts, and event discovery.

### Boundaries & Differentiation
- CampusCC **does not** copy AmazeCC's branding, assets, source code, or UI layout, nor does it reuse AmazeCC's private APIs or backend (`hono.amazecc.com`, `api.amazecc.com`, etc.).
- CampusCC **improves** upon the reference by introducing:
  - Strict separation between frontend, deterministic domain logic, and isolated VTOP connectors.
  - Supabase Auth + PostgreSQL RLS + client-side academic data encryption.
  - Explicit **Demo Mode** labeling during pre-VTOP development.
  - Integrated **Course & Syllabus Tracker**, **Assignment Tracker**, **Study Planner**, and **opt-in AI Academic Assistant**.

---

## 5. Complete Product Modules (17-Module Blueprint)

| # | Module | Core Purpose |
|---|---|---|
| 1 | **Dashboard** | Intelligent daily command centre (attendance risk, today's classes, marks, predicted GPA, deadlines, recommendations). |
| 2 | **Attendance** | Subject-wise tracking, bunk/recovery calculator, 75%/85% threshold toggle, OD tracking, calendar & heatmap views. |
| 3 | **Marks & Assessments** | CAT-1, CAT-2, DA/Quiz, Lab, and FAT breakdowns; weightage conversion; target-score calculator. |
| 4 | **GPA & CGPA** | Semester GPA & cumulative CGPA calculator, credit-weighted simulations, grade-history trends. |
| 5 | **Timetable** | Daily/weekly grid, slot & venue details, faculty info, next-class countdown, mobile agenda view. |
| 6 | **FFCS Planner** | Interactive clash-free slot builder, multiple draft plans, credit counter, optimization heuristics. |
| 7 | **Academic Calendar** | VIT Chennai semester dates, holidays, instructional days, CAT/FAT windows, personal overlays. |
| 8 | **Exam Schedule** | CAT-1, CAT-2, Lab FAT, Theory FAT dates, seat/venue/slot details, countdowns. |
| 9 | **Course & Syllabus Tracker** | Module-by-module syllabus checklist, credit/slot metadata, faculty & material links. |
| 10 | **Assignment Tracker** | Digital Assignments (DA), Lab submissions, Moodle/LMS deadlines, priority & status tracking. |
| 11 | **Study Planner** | Focused study blocks, Pomodoro/deep-work timer, exam-prep schedules tied to syllabus gaps. |
| 12 | **Reminders & Notifications** | Attendance risk alerts, upcoming class/exam reminders, assignment due alerts. |
| 13 | **Academic Analytics** | Cross-semester GPA trends, attendance-vs-marks correlation, credit distribution charts. |
| 14 | **AI Academic Assistant** | Opt-in study & planning assistant with strict user-controlled data sharing (no credentials). |
| 15 | **Campus Services** | VIT Chennai bus routes, hostel mess/laundry info, key contacts, library/quick links. |
| 16 | **Events & Opportunities** | Campus clubs, hackathons, workshops, placement/internship deadlines. |
| 17 | **Settings & Privacy** | Theme (Light/Dark/System), student profile (Hosteller/Day Scholar), encryption keys, data export/import, AI consent. |

---

## 6. Initial Home Dashboard Requirements

The home dashboard (`/dashboard`) must surface high-signal academic state at a glance:
1. **Welcome Section:** Student greeting, current date/day-order, active semester badge, and **Demo Data** banner when using mock data.
2. **Semester Overview:** Total registered credits, active courses count, instructional week progress.
3. **Overall Attendance:** Aggregate percentage with status indicator (Safe / Warning / Critical).
4. **Subject-Wise Attendance:** Compact list with progress bars and per-course percentage.
5. **Attendance Risk:** Highlighted courses below target threshold (75% or 85%).
6. **Bunk Calculator:** Quick interactive widget showing safe bunks remaining or classes needed to recover.
7. **Current Marks:** Recent assessment scores and weighted internal total out of 60 (or course-specific split).
8. **Predicted GPA:** Projected semester GPA based on current internal marks and target grades.
9. **Today's Timetable:** Chronological class cards with time, slot, course, and room/block.
10. **Upcoming Exams:** Next CAT/FAT dates with days-remaining countdown.
11. **Assignment Deadlines:** Urgent DAs/labs sorted by due date.
12. **Academic Performance Trends:** Clean Recharts visualization of GPA/attendance/marks trajectory.
13. **Important Notifications:** Actionable alerts (e.g., low attendance, tomorrow's DA deadline).
14. **Personalised Recommendations:** Deterministic rule-based insights initially (e.g., *"Attend next 2 CSE3001 classes to stay above 75%"*), later enhanced by opt-in AI.

> [!IMPORTANT]
> All initial development uses **fictional mock data** clearly labeled with a persistent, non-intrusive `Demo Data` indicator. No fake VTOP sync success states are permitted.
