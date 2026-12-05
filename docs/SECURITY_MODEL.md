# CampusCC — Security & Privacy Model

## 1. Core Security Philosophy

CampusCC handles sensitive student academic records and, in future phases, interfaces with VIT Chennai's VTOP portal. Our architecture follows a **Hybrid Local-First + Encrypted Cloud Sync** model:

> **Golden Rule:** VTOP passwords and live VTOP session tokens **never** leave the user's device unencrypted and are **never** stored in Supabase PostgreSQL or any cloud database.

---

## 2. Data Classification: Local vs Cloud vs AI

| Data Category | Where It Lives | Encryption / Protection | Shared With |
|---|---|---|---|
| **VTOP Credentials** (future) | **Local Only** (Browser IndexedDB / OS Keychain in future desktop/local agent) | Encrypted at rest using Web Crypto API (`AES-GCM-256`) + user-derived passphrase/key | **Nobody** (never sent to Supabase, logs, or analytics) |
| **VTOP Session Cookies** (future) | **Ephemeral Memory / Local** | Short-lived, discarded on expiry or sign-out | Only the isolated VTOP connector during active user-initiated sync |
| **Supabase Auth Identity** | **Cloud (Supabase Auth)** | HTTP-only `SameSite=Lax` SSR cookies via `@supabase/ssr` | Supabase Auth service |
| **Synced Academic Snapshots** (Attendance, Marks, Grades, Timetable) | **Local Cache + Cloud (Supabase PostgreSQL)** | **Client-side AES-GCM encryption** before upload; decrypted only in browser memory | User's own authenticated devices only (enforced by RLS + E2EE key) |
| **User-Created Planner Data** (Assignments, Study Sessions, FFCS Drafts, Syllabus Progress) | **Cloud (Supabase PostgreSQL)** | TLS in transit, encrypted at rest by Supabase, isolated via **Row Level Security (RLS)** | User only (`auth.uid() = user_id`) |
| **AI Assistant Context** (future Module 14) | **Ephemeral API Request** | Explicit **per-category opt-in** toggles (e.g., *Share Syllabus*, *Share Deadlines*, *Exclude Marks/Identity*) | Selected AI provider only when user explicitly triggers a query |

---

## 3. Supabase Project Isolation, PostgreSQL & Row Level Security (RLS)

### Permanent Supabase Project Isolation Policy
CampusCC must remain **completely isolated** from every other local or cloud Supabase project (including Namma Illam):
1. **Unique Local Project ID & Ports:** [supabase/config.toml](file:///Users/saranniveysh/Desktop/CAMPUSCC/supabase/config.toml) pins `project_id = "campuscc-local"` and dedicated local ports (`54420–54429`: API `54421`, DB `54422`, Shadow `54420`, Studio `54423`, Inbucket `54424–54426`, Analytics `54427`, Pooler `54429`) so Docker containers, volumes, and ports never collide with default `54321–54329` projects.
2. **Dedicated Cloud Project & Credentials:** CampusCC must use its own dedicated cloud Supabase project and `.env.local` (gitignored via `.env*`). Never reuse another project's URL, anon/publishable key, service-role key, DB connection string, or auth settings.
3. **Target Verification Gate:** Before any state-changing database command, explicitly verify whether the target is local (`campuscc-local`) or CampusCC's dedicated cloud ref, and **stop** if uncertain. Never run `supabase link`, `supabase db push`, `supabase db reset --linked`, migration repair, or remote SQL without explicit user approval.
4. **No Shared Resources:** Never share Docker volumes, database containers, migration folders, or `.env*` files with any other project.

See [AUTHENTICATION.md](file:///Users/saranniveysh/Desktop/CAMPUSCC/docs/AUTHENTICATION.md) for the complete auth, session, and `public.profiles` RLS specification (`supabase/migrations/202612040001_profiles_rls.sql`, `supabase/migrations/202612040002_academic_core_rls.sql`).

Every user-owned table in `supabase/migrations/` **must**:
1. Enable RLS immediately upon creation:
   ```sql
   ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
   ```
2. Enforce strict ownership policies for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`:
   ```sql
   CREATE POLICY "Users can only access their own records"
   ON public.<table_name>
   FOR ALL
   USING (auth.uid() = user_id)
   WITH CHECK (auth.uid() = user_id);
   ```
3. Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser (`NEXT_PUBLIC_*` is strictly limited to `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

---

## 4. Client-Side Encryption Architecture & Key Lifecycle (`src/lib/crypto/`)

- **Key Derivation:** User's sync passphrase (separate from Supabase login password) generates a 256-bit key via `PBKDF2` (`SHA-256`, >= 310,000 iterations) with a per-user random 128-bit salt.
- **Payload Encryption:** Academic snapshots are serialized to JSON, validated with Zod, and encrypted using `AES-256-GCM` with a fresh 96-bit random IV per write.
- **Zero-Knowledge Sync:** Supabase stores `{ ciphertext, iv, salt, schema_version, updated_at }`. Even with database access, raw marks/attendance cannot be read without the user's decryption key.

### Complete Encryption Key Lifecycle

| Lifecycle Stage | Mechanism & Behaviour |
|---|---|
| **1. Generation** | On first encrypted sync setup, user sets a dedicated **Vault Passphrase**. A random 128-bit salt is generated; `PBKDF2` derives the 256-bit AES-GCM key in browser memory. Optionally wrapped in WebAuthn/local session cache if user opts in. |
| **2. Storage & Rotation** | The raw key is never persisted in plaintext on disk or in Supabase. Key rotation re-encrypts the local snapshot with a new salt + new IV + new passphrase and atomically replaces the cloud `ciphertext` row. |
| **3. Recovery (Recovery Kit)** | Upon vault creation, CampusCC generates a **24-word / high-entropy Recovery Key** (shown once for user download/print). A wrapped copy of the data-encryption key (encrypted with the Recovery Key) can be stored so the user can regain access if they forget their passphrase. |
| **4. Key Loss Scenario** | If **both** the Vault Passphrase and the Recovery Key are lost, **cloud-encrypted academic snapshots are permanently unrecoverable** (true zero-knowledge guarantee). The user can trigger a **Vault Reset** in Settings & Privacy, which deletes old undecryptable cloud snapshots and initializes a fresh vault for future syncs without losing plaintext planner data (`assignments`, `study_sessions`, `ffcs_plans`). |

---

## 5. VTOP Integration Boundaries & Ethics

1. **No CAPTCHA / Anti-Bot Bypass:** CampusCC will never use automated solvers, headless bypasses, or third-party proxy servers to defeat VTOP security controls.
2. **No Unauthorized Endpoints:** Only standard, user-accessible student portal pages/endpoints will be supported when the connector is built.
3. **No Real VTOP Login in Initial Stage:** Sprint 1–3 use `MockVTOPConnector` and manual/JSON import.
4. **No Fake Success States:** If a sync fails, expires, or encounters a changed VTOP DOM layout, the UI surfaces an honest, actionable error.

---

## 6. Secure Exports, Backups & Input Validation

- **Exports & Backups:** Users can export their full CampusCC workspace as a **JSON** (optionally password-encrypted `.campuscc.enc.json`) or **CSV** (for marks/attendance) directly from Settings & Privacy.
- **Input Validation:** Every API route handler, form submission (React Hook Form), and imported JSON file is validated with **Zod** before processing or persistence.
- **Environment Hygiene:** `.env.local` is gitignored; `.env.example` documents required keys with placeholder values only.
