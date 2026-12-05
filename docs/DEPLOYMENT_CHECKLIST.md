# CampusCC — Production Deployment Checklist & Operational Runbook

**Status:** Ready for user-approved provisioning (no remote projects created or linked yet).  
**Isolation Policy:** CampusCC must use its own **dedicated** Supabase project and hosting project. Never share projects, credentials, or databases with Namma Illam or any other application.

---

## 1. Pre-Deployment Checklist

1. **Dedicated Supabase Project (Requires User Approval)**
   - Create a new, dedicated Supabase project for CampusCC production.
   - Verify `supabase status` on local dev remains `campuscc-local` (`linked_project: null`) unless intentionally deploying from a CI/release environment.
2. **Database Migrations (Apply in Exact Order)**
   - `202612040001_profiles_rls.sql`
   - `202612040002_academic_core_rls.sql`
   - `202612040003_student_productivity_rls.sql`
   - `202612040004_vtop_sync_runs_rls.sql`
   - `202612040005_ai_assistant_rls.sql`
   - Verify `relrowsecurity = true` on all 17 `public.*` tables and run live two-user JWT RLS verification against staging/production before opening to users.
3. **Supabase Auth & Redirect URLs**
   - Set **Site URL** to `https://<your-campuscc-domain>`.
   - Add **Redirect URLs**: `https://<your-campuscc-domain>/auth/callback`.
   - Enable email confirmations (`enable_confirmations = true`) and configure a production SMTP provider (SPF/DKIM/DMARC verified).
4. **Environment Variables (Hosting Provider)**
   - Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from the dedicated CampusCC Supabase project.
   - Do **not** set `SUPABASE_SERVICE_ROLE_KEY` in browser-exposed variables (`NEXT_PUBLIC_*`).
   - Optionally set server-only `GEMINI_API_KEY` or `OPENAI_API_KEY` if enabling external AI provider mode; otherwise `/api/assistant` runs in Local Advisory Mode.
5. **Security Headers, CSP & CORS**
   - Configured in [next.config.ts](file:///Users/saranniveysh/Developer/CAMPUSCC/next.config.ts): `poweredByHeader: false`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `CSP`, and `Cache-Control: no-store` on `/api/*` and `/auth/*`.
   - Update `connect-src` in `next.config.ts` if using a custom Supabase domain.
6. **Observability, Rate Limiting & Backups**
   - Enable Supabase daily automated backups / Point-in-Time Recovery (PITR) before launch.
   - For multi-instance / serverless hosting, upgrade `/api/assistant` rate limiting from in-memory buckets to Redis/Upstash or edge rate limiting.
   - Configure hosting error monitoring and HTTP health checks (`/demo`, `/manifest.webmanifest`).

---

## 2. Rollback Runbook

1. **Application Rollback:** Redeploy the previous known-good Next.js build in your hosting provider; verify `/demo`, `/login`, and `/manifest.webmanifest` return `200 OK`.
2. **Database Rollback:** Restore from pre-migration Supabase snapshot/PITR if a schema change causes regressions; never disable RLS (`ENABLE ROW LEVEL SECURITY`) as a workaround.
3. **Cache / Service Worker Rollback:** Bump `CACHE_NAME` in [public/sw.js](file:///Users/saranniveysh/Developer/CAMPUSCC/public/sw.js) so clients purge stale static shell assets on next load.
