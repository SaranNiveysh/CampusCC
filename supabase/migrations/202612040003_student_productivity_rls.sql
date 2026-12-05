-- CampusCC Sprint 3: Student Productivity Platform Schema & Row Level Security
-- Tables: timetable_slots, timetable_entries, assignments, study_goals, study_sessions
-- Every user-owned table enforces strict ownership via auth.uid() = user_id.

-- 1. Configurable Timetable Slot Definitions (user-defined; no hardcoded VIT mappings)
CREATE TABLE IF NOT EXISTS public.timetable_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slot_code text NOT NULL,
  label text,
  day_of_week integer NOT NULL CHECK (day_of_week >= 1 AND day_of_week <= 7),
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  UNIQUE (user_id, slot_code, day_of_week, start_time)
);

CREATE INDEX IF NOT EXISTS idx_timetable_slots_user_day
  ON public.timetable_slots(user_id, day_of_week, start_time);

-- 2. Recurring Timetable Entries & FFCS Draft Schedules
CREATE TABLE IF NOT EXISTS public.timetable_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE CASCADE,
  enrolment_id uuid REFERENCES public.course_enrolments(id) ON DELETE SET NULL,
  course_code text NOT NULL,
  course_title text NOT NULL,
  faculty text,
  room text,
  slot_code text,
  day_of_week integer NOT NULL CHECK (day_of_week >= 1 AND day_of_week <= 7),
  start_time time NOT NULL,
  end_time time NOT NULL,
  entry_type text NOT NULL DEFAULT 'lecture' CHECK (entry_type IN ('lecture', 'lab', 'tutorial', 'project')),
  is_ffcs_draft boolean NOT NULL DEFAULT false,
  color_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_timetable_entries_user_day
  ON public.timetable_entries(user_id, day_of_week, start_time);
CREATE INDEX IF NOT EXISTS idx_timetable_entries_semester
  ON public.timetable_entries(user_id, semester_id);

-- 3. Assignments & Deadlines
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE SET NULL,
  enrolment_id uuid REFERENCES public.course_enrolments(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  due_at timestamptz NOT NULL,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assignments_user_due
  ON public.assignments(user_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_assignments_enrolment
  ON public.assignments(user_id, enrolment_id);

-- 4. Study Goals
CREATE TABLE IF NOT EXISTS public.study_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE SET NULL,
  enrolment_id uuid REFERENCES public.course_enrolments(id) ON DELETE SET NULL,
  title text NOT NULL,
  target_minutes integer NOT NULL CHECK (target_minutes > 0 AND target_minutes <= 10080),
  period text NOT NULL DEFAULT 'weekly' CHECK (period IN ('daily', 'weekly', 'custom')),
  start_date date,
  end_date date,
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_study_goals_user
  ON public.study_goals(user_id, is_completed);

-- 5. Study Sessions (Daily/Weekly Planning & Actual Duration Tracking)
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE SET NULL,
  enrolment_id uuid REFERENCES public.course_enrolments(id) ON DELETE SET NULL,
  goal_id uuid REFERENCES public.study_goals(id) ON DELETE SET NULL,
  title text NOT NULL,
  notes text,
  scheduled_date date NOT NULL,
  planned_minutes integer NOT NULL CHECK (planned_minutes > 0 AND planned_minutes <= 720),
  actual_minutes integer CHECK (actual_minutes IS NULL OR (actual_minutes >= 0 AND actual_minutes <= 720)),
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed', 'skipped')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date
  ON public.study_sessions(user_id, scheduled_date DESC);
CREATE INDEX IF NOT EXISTS idx_study_sessions_goal
  ON public.study_sessions(user_id, goal_id);

-- Updated-at triggers (reusing public.set_profiles_updated_at)
DROP TRIGGER IF EXISTS timetable_slots_set_updated_at ON public.timetable_slots;
CREATE TRIGGER timetable_slots_set_updated_at
  BEFORE UPDATE ON public.timetable_slots
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS timetable_entries_set_updated_at ON public.timetable_entries;
CREATE TRIGGER timetable_entries_set_updated_at
  BEFORE UPDATE ON public.timetable_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS assignments_set_updated_at ON public.assignments;
CREATE TRIGGER assignments_set_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS study_goals_set_updated_at ON public.study_goals;
CREATE TRIGGER study_goals_set_updated_at
  BEFORE UPDATE ON public.study_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS study_sessions_set_updated_at ON public.study_sessions;
CREATE TRIGGER study_sessions_set_updated_at
  BEFORE UPDATE ON public.study_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

-- Enable Row Level Security on every new user-owned table
ALTER TABLE public.timetable_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

-- Strict ownership policies (auth.uid() = user_id) for all CRUD operations
CREATE POLICY "timetable_slots_owner_all"
  ON public.timetable_slots FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "timetable_entries_owner_all"
  ON public.timetable_entries FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "assignments_owner_all"
  ON public.assignments FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "study_goals_owner_all"
  ON public.study_goals FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "study_sessions_owner_all"
  ON public.study_sessions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
