# CampusCC — Authentication & Profile Foundation

## 1. Auth Flow & Routes

CampusCC uses **Supabase Auth** via `@supabase/ssr` with HTTP-only SSR cookies.

| Route | Purpose | Access |
|---|---|---|
| `/login` | Email/password sign-in | Public (authenticated users redirect to `/dashboard` or safe `next`) |
| `/signup` | Account creation with email confirmation redirect | Public (authenticated users redirect) |
| `/forgot-password` | Non-enumerating password reset request | Public |
| `/reset-password` | Password update after recovery callback | Public / Recovery session |
| `/auth/callback` | Exchanges Supabase `code` for SSR session cookies | Route Handler (`GET`) |
| `/auth/signout` | Clears Supabase session and redirects to `/login` | Route Handler (`POST`) |
| `/demo` | Isolated fictional Demo Mode preview | Public (never touches user records) |
| `/dashboard`, `/attendance`, `/academics`, `/timetable`, `/courses`, `/assignments`, `/planner`, `/analytics`, `/settings`, `/onboarding` | Protected student workspace | Authenticated only (unauthenticated users redirect to `/login?next=...`) |

---

## 2. Session Lifecycle & Proxy Protection

- `src/proxy.ts` (Next.js 16 Proxy convention) calls `updateSession()` in `src/lib/supabase/proxy.ts`.
- On every matching request, `supabase.auth.getUser()` validates the session server-side and refreshes SSR cookies when needed.
- Redirect targets are sanitized via `sanitizeRedirectPath()` (`src/lib/auth/redirect.ts`) to allow **only** single-leading-slash relative paths, blocking external open redirects (`https://...`, `//...`, `/\...`).

---

## 3. Profile Ownership & Row Level Security (RLS)

Migration: `supabase/migrations/202612040001_profiles_rls.sql`.

- `public.profiles` is keyed by `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`.
- A `SECURITY DEFINER` trigger (`handle_new_user`) provisions a profile row automatically when a new user signs up.
- **RLS Policies (`ENABLE ROW LEVEL SECURITY`):**
  - `profiles_select_own`: `auth.uid() = id`
  - `profiles_insert_own`: `auth.uid() = id`
  - `profiles_update_own`: `auth.uid() = id` (plus column-level `GRANT UPDATE` restricting updates to `full_name`, `registration_number`, `campus`, `programme`, `current_semester`, `onboarding_completed`).
- Client updates pass through `toPermittedProfileUpdate()` (`src/lib/auth/profile.ts`) so `id` or `created_at` can never be supplied by the client.
- `registration_number` is optional display metadata only and is **never** used for authentication or student verification.

---

## 4. Environment Variables, Isolation & Local Setup

### Project Isolation Guarantees
- **Local `project_id`:** `campuscc-local` in [supabase/config.toml](file:///Users/saranniveysh/Desktop/CAMPUSCC/supabase/config.toml).
- **Local Ports:** `54420–54429` (API `54421`, DB `54422`, Studio `54423`, Inbucket `54424–54426`) — isolated from default `54321–54329` projects.
- **Credentials:** Stored exclusively in CampusCC's gitignored `.env.local` (never shared with or copied from other Supabase projects such as Namma Illam).
- **Remote Commands:** Never execute `supabase link`, `supabase db push`, `supabase db reset --linked`, or remote SQL without explicit user approval and verified CampusCC target ref.

Copy `.env.example` to `.env.local` and set:

```env
# Local (campuscc-local) or dedicated CampusCC cloud project ONLY:
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54421
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-campuscc-anon-key
```

- Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser or client bundles.
- Apply migrations exclusively to `campuscc-local` (`supabase migration up` locally) or CampusCC's dedicated cloud project after explicit approval.

---

## 5. Remaining Security Limitations

- **Local Supabase RLS Verification:** RLS policies in `202612040001_profiles_rls.sql` have not yet been executed against a live/local Supabase PostgreSQL instance in this environment (unit tests mock Supabase). Live RLS verification is required once a Supabase project or local `supabase start` instance is connected.
- **VTOP Integration:** Intentionally not implemented in Sprint 1; no VTOP credentials are collected or stored.
