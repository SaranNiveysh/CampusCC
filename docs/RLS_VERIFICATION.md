# CampusCC — Live PostgreSQL RLS Verification

**Verification Date:** 2026-12-04  
**Workspace:** `/Users/saranniveysh/Developer/CAMPUSCC`  
**Target Environment:** Isolated Local Supabase (`campuscc-local`)  
**Result:** **PASS** (83/83 live JWT-authenticated checks passed; 0 failures)

---

## 1. Verified Target & Isolation

Confirmed via `supabase/config.toml` and `supabase status`:

| Property | Verified Value |
|---|---|
| `project_id` | `campuscc-local` |
| `linked_project` | `null` (not linked to any remote project) |
| `API_URL` | `http://127.0.0.1:54421` |
| `DB_URL` | `postgresql://postgres:postgres@127.0.0.1:54422/postgres` |
| `STUDIO_URL` | `http://127.0.0.1:54423` |
| PostgreSQL Engine | `PostgreSQL 15.20` (`supabase_db_campuscc-local`) |
| Applied Migrations | `202612040001` (`profiles_rls`), `202612040002` (`academic_core_rls`) |

---

## 2. Schema, Trigger, and Policy Inspection

### 2.1 RLS Status Across All Nine User-Owned Tables

Queried from `pg_class` (`relrowsecurity`, `relforcerowsecurity`) and `pg_policies`:

| Table | RLS Enabled | Policy Name(s) | Role | Command(s) | Expression (`USING` / `WITH CHECK`) |
|---|---|---|---|---|---|
| `public.profiles` | `true` | `profiles_select_own`, `profiles_insert_own`, `profiles_update_own` | `authenticated` | `SELECT`, `INSERT`, `UPDATE` | `auth.uid() = id` |
| `public.semesters` | `true` | `semesters_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |
| `public.courses` | `true` | `courses_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |
| `public.course_enrolments` | `true` | `enrolments_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |
| `public.attendance_records` | `true` | `attendance_records_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |
| `public.attendance_sessions` | `true` | `attendance_sessions_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |
| `public.assessment_components` | `true` | `assessment_components_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |
| `public.assessment_marks` | `true` | `assessment_marks_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |
| `public.academic_configurations` | `true` | `academic_configurations_owner_all` | `authenticated` | `ALL` | `auth.uid() = user_id` |

### 2.2 Triggers & Column-Level Privileges

- **Auth Signup Trigger:** `on_auth_user_created` on `auth.users` executes `public.handle_new_user()` (`SECURITY DEFINER`).
- **`updated_at` Triggers:** Active `BEFORE UPDATE` triggers (`*_set_updated_at`) calling `public.set_profiles_updated_at()` on all 9 `public.*` tables.
- **`public.profiles` Column-Level `UPDATE` Privileges (`authenticated`):** Restricted strictly to `full_name`, `registration_number`, `campus`, `programme`, `current_semester`, and `onboarding_completed` (verified in `information_schema.column_privileges`; `id`, `created_at`, and `updated_at` are excluded).

---

## 3. Live JWT Verification Methodology

All RLS checks were executed over the live PostgREST API (`http://127.0.0.1:54421`) using `@supabase/supabase-js` with:
- **Two newly registered users** (`User A` and `User B`) created via `supabase.auth.signUp()` with `ANON_KEY`, each using their own real authenticated JWT (`Authorization: Bearer <access_token>`).
- **One unauthenticated client** (`anon` role with `ANON_KEY` only).
- **Zero service-role usage** for any RLS assertion.

---

## 4. Verification Results

### 4.1 Profile Creation Trigger (`on_auth_user_created`)

- **User A (`signUp`):** `public.profiles` row automatically provisioned with `id = userA.id`, `full_name = "RLS Test User A"`, `campus = "VIT Chennai"`, `onboarding_completed = false`. **PASS**
- **User B (`signUp`):** `public.profiles` row automatically provisioned with `id = userB.id`, `full_name = "RLS Test User B"`. **PASS**

### 4.2 `public.profiles` Access & Column-Privilege Matrix

| Check | Outcome | Observed Result |
|---|---|---|
| Owner `SELECT` | **PASS** | Returns User A's own row |
| Owner `UPDATE` permitted columns | **PASS** | Updated `full_name`, `current_semester`, `onboarding_completed` |
| Owner `UPDATE` restricted column (`created_at`) | **PASS** | Denied with `42501: permission denied for table profiles` |
| Cross-user `SELECT` (User B → User A) | **PASS** | 0 rows returned |
| Cross-user `UPDATE` (User B → User A) | **PASS** | 0 rows updated |
| Cross-user `INSERT` (User B spoofing `id = userA.id`) | **PASS** | Denied with `42501: new row violates row-level security policy for table "profiles"` |
| `DELETE` (Owner / Cross-user, no DELETE policy) | **PASS** | 0 rows deleted |
| `anon` `SELECT` | **PASS** | 0 rows returned |

### 4.3 Academic Core Tables (8 Tables) Cross-User & Anon Matrix

Each of the 8 `user_id`-owned tables (`semesters`, `courses`, `course_enrolments`, `attendance_records`, `attendance_sessions`, `assessment_components`, `assessment_marks`, `academic_configurations`) passed all 9 checks:

| Check | Outcome | Observed Result across All 8 Tables |
|---|---|---|
| Owner `INSERT` (`user_id = auth.uid()`) | **PASS** | Row inserted and returned |
| Cross-user `INSERT` (User B spoofing `user_id = userA.id`) | **PASS** | Denied with `42501: new row violates row-level security policy` |
| Owner `SELECT` | **PASS** | 1 row returned |
| Cross-user `SELECT` (User B → User A row) | **PASS** | 0 rows returned |
| Owner `UPDATE` | **PASS** | 1 row updated |
| Cross-user `UPDATE` (User B → User A row) | **PASS** | 0 rows updated |
| Cross-user `DELETE` (User B → User A row) | **PASS** | 0 rows deleted |
| Owner `DELETE` | **PASS** | 1 row deleted |
| `anon` `SELECT` | **PASS** | 0 rows returned |

Additionally, `anon` `INSERT` on `public.semesters` was explicitly tested and denied with `42501: new row violates row-level security policy for table "semesters"`.

---

## 5. Cleanup Verification

After completing the test suite:
- Temporary test users were removed from `auth.users` (cascading to `public.profiles`).
- Verified `0` remaining test users in `auth.users` and `0` rows across all 9 `public.*` tables.

---

## 6. Sprint 3 Tables — Live JWT RLS Verification (`202612040003_student_productivity_rls`)

Verified on `campuscc-local` (`http://127.0.0.1:54421`, `linked_project: null`) using two newly registered authenticated users (`User A`, `User B` with real JWTs) and an unauthenticated `anon` client (zero service-role usage).

| Table | RLS Enabled | Policy Name | Checks Passed (9/9 + Owner DELETE) |
|---|---|---|---|
| `public.timetable_slots` | `true` | `timetable_slots_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |
| `public.timetable_entries` | `true` | `timetable_entries_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |
| `public.assignments` | `true` | `assignments_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |
| `public.study_goals` | `true` | `study_goals_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |
| `public.study_sessions` | `true` | `study_sessions_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |

- **Total Sprint 3 Live Checks:** 50/50 passed.
- **Cleanup:** Deleted both temporary test users from `auth.users` and verified `0` remaining rows across all 5 Sprint 3 tables.

---

## 7. Sprint 4 Tables — Live JWT RLS Verification (`202612040004_vtop_sync_runs_rls`, `202612040005_ai_assistant_rls`)

Verified on `campuscc-local` (`http://127.0.0.1:54421`, `linked_project: null`) using two newly registered authenticated users (`User A`, `User B` with real JWTs) and an unauthenticated `anon` client (zero service-role usage).

| Table | RLS Enabled | Policy Name | Checks Passed (10/10) |
|---|---|---|---|
| `public.sync_runs` | `true` | `sync_runs_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |
| `public.ai_preferences` | `true` | `ai_preferences_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |
| `public.ai_messages` | `true` | `ai_messages_owner_all` | Owner CRUD, Cross-user INSERT/SELECT/UPDATE/DELETE denied, Anon SELECT/INSERT denied (10/10) |

- **Total Sprint 4 Live Checks:** 30/30 passed.
- **Cleanup:** Deleted both temporary test users from `auth.users` and verified `0` remaining rows across all 3 Sprint 4 tables.
