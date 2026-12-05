-- CampusCC Sprint 4 Task 2: AI Assistant Opt-In Preferences & Message History
-- All opt-in sharing flags default to FALSE (privacy-first).

CREATE TABLE IF NOT EXISTS public.ai_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  share_attendance boolean NOT NULL DEFAULT false,
  share_marks_gpa boolean NOT NULL DEFAULT false,
  share_deadlines boolean NOT NULL DEFAULT false,
  share_timetable_study boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  mode text NOT NULL DEFAULT 'local_advisory' CHECK (mode IN ('local_advisory', 'provider')),
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  shared_scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_user_created
  ON public.ai_messages(user_id, created_at DESC);

DROP TRIGGER IF EXISTS ai_preferences_set_updated_at ON public.ai_preferences;
CREATE TRIGGER ai_preferences_set_updated_at
  BEFORE UPDATE ON public.ai_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS ai_messages_set_updated_at ON public.ai_messages;
CREATE TRIGGER ai_messages_set_updated_at
  BEFORE UPDATE ON public.ai_messages
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

ALTER TABLE public.ai_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_preferences_owner_all"
  ON public.ai_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "ai_messages_owner_all"
  ON public.ai_messages FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
