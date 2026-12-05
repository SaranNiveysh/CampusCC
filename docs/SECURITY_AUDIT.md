# CampusCC — Security & Privacy Audit (Sprint 5)

**Audit Date:** 2026-12-04  
**Workspace:** `/Users/saranniveysh/Developer/CAMPUSCC`  
**Scope:** Auth/session handling, Supabase SSR/proxy, API routes, repositories, PostgreSQL RLS/triggers/`SECURITY DEFINER` functions, VTOP connector boundary, AI assistant opt-in & PII isolation, PWA service worker & offline cache, HTTP security headers, and dependency vulnerabilities (`npm audit`).

---

## 1. Automated & Database Audit Evidence

- **Dependency Audit (`npm audit --json`):** `0` vulnerabilities (`critical: 0`, `high: 0`, `moderate: 0`, `low: 0`, `info: 0`).
- **PostgreSQL RLS (`pg_class`):** All **17** `public.*` tables have `relrowsecurity = t` (`academic_configurations`, `ai_messages`, `ai_preferences`, `assessment_components`, `assessment_marks`, `assignments`, `attendance_records`, `attendance_sessions`, `course_enrolments`, `courses`, `profiles`, `semesters`, `study_goals`, `study_sessions`, `sync_runs`, `timetable_entries`, `timetable_slots`).
- **Live Two-User JWT RLS Verification:** All 17 tables verified with two real JWT-authenticated users (`User A` / `User B`) and `anon` client (zero service-role assertions). See [docs/RLS_VERIFICATION.md](file:///Users/saranniveysh/Developer/CAMPUSCC/docs/RLS_VERIFICATION.md).
- **`SECURITY DEFINER` Functions (`pg_proc`):** Only `public.handle_new_user()` is `SECURITY DEFINER`, and it pins `SET search_path = public`. `public.set_profiles_updated_at()` is `SECURITY INVOKER`.
- **Open Redirect Protection:** [src/lib/auth/redirect.ts](file:///Users/saranniveysh/Developer/CAMPUSCC/src/lib/auth/redirect.ts) rejects external origins, `//`, `/\`, and control characters.
- **VTOP & AI Boundaries:**
  - [LiveVtopBoundaryAdapter](file:///Users/saranniveysh/Developer/CAMPUSCC/src/connectors/vtop/adapters/live-vtop-boundary.ts) blocks scraping/CAPTCHA bypass and never stores VTOP credentials or session tokens in Supabase, logs, `localStorage`, or service-worker caches.
  - [buildSanitizedAiContext](file:///Users/saranniveysh/Developer/CAMPUSCC/src/lib/assistant/context-builder.ts) enforces default-`false` opt-in scopes and strips user IDs, emails, and credentials.

---

## 2. Findings, Remediations & Residual Risks

| ID | Severity | Finding | Remediation Applied | Status |
|---|---|---|---|---|
| **SEC-01** | Medium | `next.config.ts` lacked HTTP security headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), `poweredByHeader: false`, and `Cache-Control: no-store` on `/api/*` and `/auth/*`. | Added security headers, `poweredByHeader: false`, and `no-store` cache headers in [next.config.ts](file:///Users/saranniveysh/Developer/CAMPUSCC/next.config.ts). | **Fixed** |
| **SEC-02** | Medium | Scoped offline `localStorage` snapshots (`campuscc:offline-read:v1:<userId>`) were isolated per `userId` but not automatically purged on `SIGNED_OUT` on shared devices. | Added `clearAllScopedOfflineSnapshots` in [scoped-cache.ts](file:///Users/saranniveysh/Developer/CAMPUSCC/src/lib/offline/scoped-cache.ts), wired `supabase.auth.onAuthStateChange` `SIGNED_OUT` cleanup in [offline-status-banner.tsx](file:///Users/saranniveysh/Developer/CAMPUSCC/src/components/pwa/offline-status-banner.tsx), and added unit regression tests in [insights-and-offline.test.ts](file:///Users/saranniveysh/Developer/CAMPUSCC/tests/unit/insights-and-offline.test.ts). | **Fixed** |
| **SEC-03** | Low | `/api/assistant` 500 error handler returned raw `error.message` to clients. | Replaced with generic `"Unable to process assistant request."` on HTTP 500 in [route.ts](file:///Users/saranniveysh/Developer/CAMPUSCC/src/app/api/assistant/route.ts). | **Fixed** |
| **SEC-04** | Info / Residual | `/api/assistant` uses an in-memory per-instance rate-limit bucket (`15 req / 60s`), which does not share state across multiple serverless/edge instances. | Documented as a residual risk; replace with Redis/Upstash or edge rate limiting when scaling horizontally. | **Accepted (Local/Single-Instance)** |
| **SEC-05** | Info / Residual | CSP `script-src` currently includes `'unsafe-inline' 'unsafe-eval'` for Next.js compatibility; nonces can tighten this further in production. | Documented for production hardening if strict nonce-based CSP is required. | **Accepted** |
