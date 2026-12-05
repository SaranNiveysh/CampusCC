-- CampusCC Sprint 2: Core Academic Platform Schema & Row Level Security
-- Every user-owned table enforces strict ownership via auth.uid() = user_id.

-- 1. Semesters
CREATE TABLE IF NOT EXISTS public.semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  start_date date,
  end_date date,
  is_active boolean NOT NULL DEFAULT false,
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_semesters_user_id ON public.semesters(user_id);

-- 2. Courses
CREATE TABLE IF NOT EXISTS public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_code text NOT NULL,
  title text NOT NULL,
  credits numeric(4,2) NOT NULL CHECK (credits >= 0 AND credits <= 20),
  course_type text NOT NULL DEFAULT 'theory' CHECK (course_type IN ('theory', 'lab', 'embedded', 'project')),
  slot text,
  faculty text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_code)
);

CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);

-- 3. Course Enrolments
CREATE TABLE IF NOT EXISTS public.course_enrolments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('completed', 'in_progress', 'excluded', 'repeated')),
  final_score numeric(5,2) CHECK (final_score IS NULL OR (final_score >= 0 AND final_score <= 100)),
  grade_point numeric(4,2) CHECK (grade_point IS NULL OR (grade_point >= 0 AND grade_point <= 10)),
  projected_score numeric(5,2) CHECK (projected_score IS NULL OR (projected_score >= 0 AND projected_score <= 100)),
  target_attendance_percentage numeric(5,2) CHECK (target_attendance_percentage IS NULL OR (target_attendance_percentage >= 0 AND target_attendance_percentage <= 100)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, semester_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_enrolments_user_id ON public.course_enrolments(user_id);
CREATE INDEX IF NOT EXISTS idx_enrolments_semester_id ON public.course_enrolments(semester_id);

-- 4. Attendance Records (Aggregate per enrolment)
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enrolment_id uuid NOT NULL REFERENCES public.course_enrolments(id) ON DELETE CASCADE,
  attended_units integer NOT NULL DEFAULT 0 CHECK (attended_units >= 0),
  conducted_units integer NOT NULL DEFAULT 0 CHECK (conducted_units >= 0),
  od_units integer NOT NULL DEFAULT 0 CHECK (od_units >= 0),
  unit_duration_hours numeric(4,2) NOT NULL DEFAULT 1 CHECK (unit_duration_hours > 0),
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (attended_units <= conducted_units),
  UNIQUE (user_id, enrolment_id)
);

CREATE INDEX IF NOT EXISTS idx_attendance_records_user_id ON public.attendance_records(user_id);

-- 5. Attendance Sessions (Dated history & manual entries; OD tracked separately)
CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enrolment_id uuid NOT NULL REFERENCES public.course_enrolments(id) ON DELETE CASCADE,
  session_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'od')),
  units integer NOT NULL DEFAULT 1 CHECK (units > 0),
  duration_hours numeric(4,2) NOT NULL DEFAULT 1 CHECK (duration_hours > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_user_enrolment ON public.attendance_sessions(user_id, enrolment_id, session_date DESC);

-- 6. Assessment Components
CREATE TABLE IF NOT EXISTS public.assessment_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enrolment_id uuid NOT NULL REFERENCES public.course_enrolments(id) ON DELETE CASCADE,
  label text NOT NULL,
  component_type text NOT NULL CHECK (component_type IN ('CAT', 'DA', 'FAT', 'ASSIGNMENT', 'QUIZ', 'CUSTOM')),
  max_marks numeric(6,2) NOT NULL CHECK (max_marks > 0),
  weightage numeric(5,2) NOT NULL CHECK (weightage >= 0 AND weightage <= 100),
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assessment_components_user_enrolment ON public.assessment_components(user_id, enrolment_id);

-- 7. Assessment Marks (obtained_marks is nullable; NULL = missing, never treated as 0)
CREATE TABLE IF NOT EXISTS public.assessment_marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  component_id uuid NOT NULL REFERENCES public.assessment_components(id) ON DELETE CASCADE,
  obtained_marks numeric(6,2) CHECK (obtained_marks IS NULL OR obtained_marks >= 0),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, component_id)
);

CREATE INDEX IF NOT EXISTS idx_assessment_marks_user_id ON public.assessment_marks(user_id);

-- 8. Academic Configurations (Configurable thresholds, OD policy, rounding, provisional flag)
CREATE TABLE IF NOT EXISTS public.academic_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  attendance_target_percentage numeric(5,2) NOT NULL DEFAULT 75 CHECK (attendance_target_percentage >= 0 AND attendance_target_percentage <= 100),
  warning_buffer_percentage numeric(5,2) NOT NULL DEFAULT 5 CHECK (warning_buffer_percentage >= 0 AND warning_buffer_percentage <= 100),
  od_policy text NOT NULL DEFAULT 'separate_uncounted' CHECK (od_policy IN ('separate_uncounted', 'count_as_attended', 'count_as_excluded')),
  rounding_mode text NOT NULL DEFAULT 'half-up' CHECK (rounding_mode IN ('half-up', 'half-even', 'floor', 'ceil', 'none')),
  rounding_decimals integer NOT NULL DEFAULT 2 CHECK (rounding_decimals >= 0 AND rounding_decimals <= 4),
  grade_scale_id text NOT NULL DEFAULT 'provisional-10pt-v1',
  is_provisional boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Updated-at triggers
DROP TRIGGER IF EXISTS semesters_set_updated_at ON public.semesters;
CREATE TRIGGER semesters_set_updated_at BEFORE UPDATE ON public.semesters FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS courses_set_updated_at ON public.courses;
CREATE TRIGGER courses_set_updated_at BEFORE UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS enrolments_set_updated_at ON public.course_enrolments;
CREATE TRIGGER enrolments_set_updated_at BEFORE UPDATE ON public.course_enrolments FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS attendance_records_set_updated_at ON public.attendance_records;
CREATE TRIGGER attendance_records_set_updated_at BEFORE UPDATE ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS attendance_sessions_set_updated_at ON public.attendance_sessions;
CREATE TRIGGER attendance_sessions_set_updated_at BEFORE UPDATE ON public.attendance_sessions FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS assessment_components_set_updated_at ON public.assessment_components;
CREATE TRIGGER assessment_components_set_updated_at BEFORE UPDATE ON public.assessment_components FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS assessment_marks_set_updated_at ON public.assessment_marks;
CREATE TRIGGER assessment_marks_set_updated_at BEFORE UPDATE ON public.assessment_marks FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

DROP TRIGGER IF EXISTS academic_configurations_set_updated_at ON public.academic_configurations;
CREATE TRIGGER academic_configurations_set_updated_at BEFORE UPDATE ON public.academic_configurations FOR EACH ROW EXECUTE FUNCTION public.set_profiles_updated_at();

-- Enable Row Level Security on every user-owned table
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrolments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_configurations ENABLE ROW LEVEL SECURITY;

-- Strict ownership policies (auth.uid() = user_id) for all CRUD operations
CREATE POLICY "semesters_owner_all" ON public.semesters FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "courses_owner_all" ON public.courses FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "enrolments_owner_all" ON public.course_enrolments FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "attendance_records_owner_all" ON public.attendance_records FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "attendance_sessions_owner_all" ON public.attendance_sessions FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "assessment_components_owner_all" ON public.assessment_components FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "assessment_marks_owner_all" ON public.assessment_marks FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "academic_configurations_owner_all" ON public.academic_configurations FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
