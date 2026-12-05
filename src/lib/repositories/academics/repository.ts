import type { SupabaseClient } from "@supabase/supabase-js";
import {
  PROVISIONAL_ACADEMIC_CONFIG,
  createAcademicConfig,
  type AcademicRuleConfig,
} from "@/lib/academics";
import {
  academicConfigurationInputSchema,
  assessmentComponentInputSchema,
  assessmentMarkInputSchema,
  attendanceBaselineSchema,
  attendanceSessionInputSchema,
  courseEnrolmentInputSchema,
  enrolmentOutcomeSchema,
  semesterInputSchema,
} from "@/lib/validations/academics";
import type {
  AcademicConfigurationRecord,
  AcademicWorkspaceData,
  AssessmentComponentWithMark,
  AttendanceSessionRecord,
  CourseEnrolmentRecord,
  SemesterRecord,
} from "./types";

const DEFAULT_CONFIG_RECORD: AcademicConfigurationRecord = {
  attendanceTargetPercentage:
    PROVISIONAL_ACADEMIC_CONFIG.attendance.targetPercentage,
  warningBufferPercentage:
    PROVISIONAL_ACADEMIC_CONFIG.attendance.warningBufferPercentage,
  odPolicy: PROVISIONAL_ACADEMIC_CONFIG.attendance.odPolicy,
  roundingMode: PROVISIONAL_ACADEMIC_CONFIG.attendance.rounding.mode,
  roundingDecimals: PROVISIONAL_ACADEMIC_CONFIG.attendance.rounding.decimals,
  gradeScaleId: PROVISIONAL_ACADEMIC_CONFIG.grades.scale.id,
  isProvisional: PROVISIONAL_ACADEMIC_CONFIG.isProvisional,
};

export function toAcademicRuleConfig(
  record: AcademicConfigurationRecord
): AcademicRuleConfig {
  return createAcademicConfig({
    isProvisional: record.isProvisional,
    attendance: {
      targetPercentage: record.attendanceTargetPercentage,
      warningBufferPercentage: record.warningBufferPercentage,
      odPolicy: record.odPolicy,
      rounding: {
        mode: record.roundingMode,
        decimals: record.roundingDecimals,
      },
    },
    assessments: {
      rounding: {
        mode: record.roundingMode,
        decimals: record.roundingDecimals,
      },
    },
    grades: {
      gpaRounding: {
        mode: record.roundingMode,
        decimals: record.roundingDecimals,
      },
    },
  });
}

export async function getAcademicWorkspace(
  supabase: SupabaseClient,
  userId: string
): Promise<AcademicWorkspaceData> {
  const [
    semestersRes,
    enrolmentsRes,
    attendanceRes,
    sessionsRes,
    componentsRes,
    marksRes,
    configRes,
  ] = await Promise.all([
    supabase
      .from("semesters")
      .select("id, user_id, name, code, is_active, is_completed, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("course_enrolments")
      .select(
        "id, semester_id, course_id, status, final_score, grade_point, projected_score, target_attendance_percentage, courses!inner(id, course_code, title, credits, course_type, slot, faculty)"
      )
      .eq("user_id", userId),
    supabase
      .from("attendance_records")
      .select(
        "enrolment_id, attended_units, conducted_units, od_units, unit_duration_hours, last_synced_at"
      )
      .eq("user_id", userId),
    supabase
      .from("attendance_sessions")
      .select(
        "id, enrolment_id, session_date, status, units, duration_hours, notes, created_at"
      )
      .eq("user_id", userId)
      .order("session_date", { ascending: false }),
    supabase
      .from("assessment_components")
      .select(
        "id, enrolment_id, label, component_type, max_marks, weightage, due_date"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("assessment_marks")
      .select("component_id, obtained_marks, recorded_at, notes")
      .eq("user_id", userId),
    supabase
      .from("academic_configurations")
      .select(
        "attendance_target_percentage, warning_buffer_percentage, od_policy, rounding_mode, rounding_decimals, grade_scale_id, is_provisional"
      )
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const firstError =
    semestersRes.error ||
    enrolmentsRes.error ||
    attendanceRes.error ||
    sessionsRes.error ||
    componentsRes.error ||
    marksRes.error ||
    configRes.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  const semesters: SemesterRecord[] = (semestersRes.data ?? []).map((s) => ({
    id: s.id,
    userId: s.user_id,
    name: s.name,
    code: s.code,
    isActive: s.is_active,
    isCompleted: s.is_completed,
    createdAt: s.created_at,
  }));

  const attendanceByEnrolment = new Map<
    string,
    CourseEnrolmentRecord["attendance"]
  >();
  for (const row of attendanceRes.data ?? []) {
    attendanceByEnrolment.set(row.enrolment_id, {
      attendedUnits: row.attended_units,
      conductedUnits: row.conducted_units,
      odUnits: row.od_units,
      unitDurationHours: Number(row.unit_duration_hours),
      lastSyncedAt: row.last_synced_at,
    });
  }

  const sessionsByEnrolment = new Map<string, AttendanceSessionRecord[]>();
  for (const s of sessionsRes.data ?? []) {
    const list = sessionsByEnrolment.get(s.enrolment_id) ?? [];
    list.push({
      id: s.id,
      enrolmentId: s.enrolment_id,
      sessionDate: s.session_date,
      status: s.status,
      units: s.units,
      durationHours: Number(s.duration_hours),
      notes: s.notes,
      createdAt: s.created_at,
    });
    sessionsByEnrolment.set(s.enrolment_id, list);
  }

  const markByComponent = new Map<
    string,
    { obtainedMarks: number | null; recordedAt: string | null; notes: string | null }
  >();
  for (const m of marksRes.data ?? []) {
    markByComponent.set(m.component_id, {
      obtainedMarks: m.obtained_marks === null ? null : Number(m.obtained_marks),
      recordedAt: m.recorded_at,
      notes: m.notes,
    });
  }

  const assessmentsByEnrolment = new Map<
    string,
    AssessmentComponentWithMark[]
  >();
  for (const c of componentsRes.data ?? []) {
    const mark = markByComponent.get(c.id);
    const list = assessmentsByEnrolment.get(c.enrolment_id) ?? [];
    list.push({
      id: c.id,
      enrolmentId: c.enrolment_id,
      label: c.label,
      componentType: c.component_type,
      maxMarks: Number(c.max_marks),
      weightage: Number(c.weightage),
      dueDate: c.due_date,
      obtainedMarks: mark ? mark.obtainedMarks : null,
      recordedAt: mark ? mark.recordedAt : null,
      notes: mark ? mark.notes : null,
    });
    assessmentsByEnrolment.set(c.enrolment_id, list);
  }

  const enrolments: CourseEnrolmentRecord[] = (enrolmentsRes.data ?? []).map(
    (e) => {
      const course = Array.isArray(e.courses) ? e.courses[0] : e.courses;
      return {
        id: e.id,
        semesterId: e.semester_id,
        courseId: e.course_id,
        courseCode: course.course_code,
        title: course.title,
        credits: Number(course.credits),
        courseType: course.course_type,
        slot: course.slot,
        faculty: course.faculty,
        status: e.status,
        finalScore: e.final_score === null ? null : Number(e.final_score),
        gradePoint: e.grade_point === null ? null : Number(e.grade_point),
        projectedScore:
          e.projected_score === null ? null : Number(e.projected_score),
        targetAttendancePercentage:
          e.target_attendance_percentage === null
            ? null
            : Number(e.target_attendance_percentage),
        attendance: attendanceByEnrolment.get(e.id) ?? {
          attendedUnits: 0,
          conductedUnits: 0,
          odUnits: 0,
          unitDurationHours: 1,
          lastSyncedAt: null,
        },
        sessions: sessionsByEnrolment.get(e.id) ?? [],
        assessments: assessmentsByEnrolment.get(e.id) ?? [],
      };
    }
  );

  const configuration: AcademicConfigurationRecord = configRes.data
    ? {
        attendanceTargetPercentage: Number(
          configRes.data.attendance_target_percentage
        ),
        warningBufferPercentage: Number(
          configRes.data.warning_buffer_percentage
        ),
        odPolicy: configRes.data.od_policy,
        roundingMode: configRes.data.rounding_mode,
        roundingDecimals: configRes.data.rounding_decimals,
        gradeScaleId: configRes.data.grade_scale_id,
        isProvisional: configRes.data.is_provisional,
      }
    : DEFAULT_CONFIG_RECORD;

  return { semesters, enrolments, configuration };
}

export async function createSemester(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = semesterInputSchema.parse(input);
  const { data, error } = await supabase
    .from("semesters")
    .insert({
      user_id: userId,
      name: parsed.name,
      code: parsed.code || null,
      is_active: parsed.isActive,
      is_completed: parsed.isCompleted,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function createCourseWithEnrolment(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = courseEnrolmentInputSchema.parse(input);

  const { data: course, error: courseError } = await supabase
    .from("courses")
    .upsert(
      {
        user_id: userId,
        course_code: parsed.courseCode,
        title: parsed.title,
        credits: parsed.credits,
        course_type: parsed.courseType,
        slot: parsed.slot || null,
        faculty: parsed.faculty || null,
      },
      { onConflict: "user_id,course_code" }
    )
    .select("id")
    .single();
  if (courseError) throw new Error(courseError.message);

  const { data: enrolment, error: enrolmentError } = await supabase
    .from("course_enrolments")
    .insert({
      user_id: userId,
      semester_id: parsed.semesterId,
      course_id: course.id,
      target_attendance_percentage: parsed.targetAttendancePercentage ?? null,
    })
    .select("id")
    .single();
  if (enrolmentError) throw new Error(enrolmentError.message);

  const { error: attError } = await supabase
    .from("attendance_records")
    .insert({
      user_id: userId,
      enrolment_id: enrolment.id,
      attended_units: 0,
      conducted_units: 0,
      od_units: 0,
    });
  if (attError) throw new Error(attError.message);

  return enrolment;
}

export async function deleteEnrolment(
  supabase: SupabaseClient,
  userId: string,
  enrolmentId: string
) {
  const { error } = await supabase
    .from("course_enrolments")
    .delete()
    .eq("id", enrolmentId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function updateAttendanceBaseline(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = attendanceBaselineSchema.parse(input);
  const { error } = await supabase.from("attendance_records").upsert(
    {
      user_id: userId,
      enrolment_id: parsed.enrolmentId,
      attended_units: parsed.attendedUnits,
      conducted_units: parsed.conductedUnits,
      od_units: parsed.odUnits,
      unit_duration_hours: parsed.unitDurationHours,
      last_synced_at: new Date().toISOString(),
    },
    { onConflict: "user_id,enrolment_id" }
  );
  if (error) throw new Error(error.message);
}

export async function logAttendanceSession(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = attendanceSessionInputSchema.parse(input);

  const { data: current, error: fetchError } = await supabase
    .from("attendance_records")
    .select("attended_units, conducted_units, od_units")
    .eq("user_id", userId)
    .eq("enrolment_id", parsed.enrolmentId)
    .maybeSingle();
  if (fetchError) throw new Error(fetchError.message);

  const { error: sessionError } = await supabase
    .from("attendance_sessions")
    .insert({
      user_id: userId,
      enrolment_id: parsed.enrolmentId,
      session_date: parsed.sessionDate,
      status: parsed.status,
      units: parsed.units,
      duration_hours: parsed.durationHours,
      notes: parsed.notes || null,
    });
  if (sessionError) throw new Error(sessionError.message);

  const prevAttended = current?.attended_units ?? 0;
  const prevConducted = current?.conducted_units ?? 0;
  const prevOd = current?.od_units ?? 0;

  const nextAttended =
    parsed.status === "present" ? prevAttended + parsed.units : prevAttended;
  const nextConducted = prevConducted + parsed.units;
  const nextOd = parsed.status === "od" ? prevOd + parsed.units : prevOd;

  const { error: updateError } = await supabase
    .from("attendance_records")
    .upsert(
      {
        user_id: userId,
        enrolment_id: parsed.enrolmentId,
        attended_units: nextAttended,
        conducted_units: nextConducted,
        od_units: nextOd,
        last_synced_at: new Date().toISOString(),
      },
      { onConflict: "user_id,enrolment_id" }
    );
  if (updateError) throw new Error(updateError.message);
}

export async function deleteAttendanceSession(
  supabase: SupabaseClient,
  userId: string,
  session: AttendanceSessionRecord
) {
  const { error: delError } = await supabase
    .from("attendance_sessions")
    .delete()
    .eq("id", session.id)
    .eq("user_id", userId);
  if (delError) throw new Error(delError.message);

  const { data: current } = await supabase
    .from("attendance_records")
    .select("attended_units, conducted_units, od_units")
    .eq("user_id", userId)
    .eq("enrolment_id", session.enrolmentId)
    .maybeSingle();

  if (current) {
    const nextConducted = Math.max(0, current.conducted_units - session.units);
    const nextAttended =
      session.status === "present"
        ? Math.max(0, Math.min(nextConducted, current.attended_units - session.units))
        : Math.min(nextConducted, current.attended_units);
    const nextOd =
      session.status === "od"
        ? Math.max(0, current.od_units - session.units)
        : current.od_units;

    await supabase
      .from("attendance_records")
      .update({
        attended_units: nextAttended,
        conducted_units: nextConducted,
        od_units: nextOd,
      })
      .eq("user_id", userId)
      .eq("enrolment_id", session.enrolmentId);
  }
}

export async function createAssessmentComponent(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = assessmentComponentInputSchema.parse(input);
  const { data, error } = await supabase
    .from("assessment_components")
    .insert({
      user_id: userId,
      enrolment_id: parsed.enrolmentId,
      label: parsed.label,
      component_type: parsed.componentType,
      max_marks: parsed.maxMarks,
      weightage: parsed.weightage,
      due_date: parsed.dueDate || null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteAssessmentComponent(
  supabase: SupabaseClient,
  userId: string,
  componentId: string
) {
  const { error } = await supabase
    .from("assessment_components")
    .delete()
    .eq("id", componentId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function upsertAssessmentMark(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = assessmentMarkInputSchema.parse(input);
  const { error } = await supabase.from("assessment_marks").upsert(
    {
      user_id: userId,
      component_id: parsed.componentId,
      obtained_marks: parsed.obtainedMarks,
      notes: parsed.notes || null,
      recorded_at: new Date().toISOString(),
    },
    { onConflict: "user_id,component_id" }
  );
  if (error) throw new Error(error.message);
}

export async function updateEnrolmentOutcome(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = enrolmentOutcomeSchema.parse(input);
  const { error } = await supabase
    .from("course_enrolments")
    .update({
      status: parsed.status,
      final_score: parsed.finalScore ?? null,
      grade_point: parsed.gradePoint ?? null,
      projected_score: parsed.projectedScore ?? null,
    })
    .eq("id", parsed.enrolmentId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function upsertAcademicConfiguration(
  supabase: SupabaseClient,
  userId: string,
  input: unknown
) {
  const parsed = academicConfigurationInputSchema.parse(input);
  const { error } = await supabase.from("academic_configurations").upsert(
    {
      user_id: userId,
      attendance_target_percentage: parsed.attendanceTargetPercentage,
      warning_buffer_percentage: parsed.warningBufferPercentage,
      od_policy: parsed.odPolicy,
      rounding_mode: parsed.roundingMode,
      rounding_decimals: parsed.roundingDecimals,
    },
    { onConflict: "user_id" }
  );
  if (error) throw new Error(error.message);
}
