-- CampusCC Sprint 4 Task 1: VTOP Synchronization History & Idempotency
-- Stores sync execution metadata only. NEVER stores VTOP credentials or session tokens.

CREATE TABLE IF NOT EXISTS public.sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('demo', 'manual', 'vtop')),
  status text NOT NULL CHECK (status IN ('pending', 'running', 'succeeded', 'failed', 'unsupported')),
  idempotency_key text NOT NULL,
  records_processed integer NOT NULL DEFAULT 0 CHECK (records_processed >= 0),
  records_created integer NOT NULL DEFAULT 0 CHECK (records_created >= 0),
  records_updated integer NOT NULL DEFAULT 0 CHECK (records_updated >= 0),
  error_code text,
  error_message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_user_started
  ON public.sync_runs(user_id, started_at DESC);

DROP TRIGGER IF EXISTS sync_runs_set_updated_at ON public.sync_runs;
CREATE TRIGGER sync_runs_set_updated_at
  BEFORE UPDATE ON public.sync_runs
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sync_runs_owner_all"
  ON public.sync_runs FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
