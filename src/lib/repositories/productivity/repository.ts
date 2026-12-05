import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeTimeString } from "@/lib/academics";
import {
  assignmentInputSchema,
  studyGoalInputSchema,
  studySessionInputSchema,
  timetableEntryInputSchema,
  timetableSlotInputSchema,
  type AssignmentInput,
  type StudyGoalInput,
  type StudySessionInput,
  type TimetableEntryInput,
  type TimetableSlotInput,
} from "@/lib/validations/productivity";
import type {
  AssignmentRecord,
  ProductivityWorkspaceData,
  StudyGoalRecord,
  StudySessionRecord,
  TimetableEntryRecord,
  TimetableSlotRecord,
} from "./types";

async function resolveAuthenticatedUserId(
  supabase: SupabaseClient,
  expectedUserId?: string
): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error("Authentication required to access productivity records.");
  }
  if (expectedUserId && expectedUserId !== user.id) {
    throw new Error("Authenticated user mismatch.");
  }
  return user.id;
}

function mapTimetableSlot(row: {
  id: string;
  user_id: string;
  slot_code: string;
  label: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  created_at: string;
}): TimetableSlotRecord {
  return {
    id: row.id,
    userId: row.user_id,
    slotCode: row.slot_code,
    label: row.label,
    dayOfWeek: row.day_of_week,
    startTime: normalizeTimeString(row.start_time),
    endTime: normalizeTimeString(row.end_time),
    createdAt: row.created_at,
  };
}

function mapTimetableEntry(row: {
  id: string;
  user_id: string;
  semester_id: string | null;
  enrolment_id: string | null;
  course_code: string;
  course_title: string;
  faculty: string | null;
  room: string | null;
  slot_code: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  entry_type: TimetableEntryRecord["entryType"];
  is_ffcs_draft: boolean;
  color_token: string | null;
  created_at: string;
}): TimetableEntryRecord {
  return {
    id: row.id,
    userId: row.user_id,
    semesterId: row.semester_id,
    enrolmentId: row.enrolment_id,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    faculty: row.faculty,
    room: row.room,
    slotCode: row.slot_code,
    dayOfWeek: row.day_of_week,
    startTime: normalizeTimeString(row.start_time),
    endTime: normalizeTimeString(row.end_time),
    entryType: row.entry_type,
    isFfcsDraft: row.is_ffcs_draft,
    colorToken: row.color_token,
    createdAt: row.created_at,
  };
}

function mapAssignment(row: {
  id: string;
  user_id: string;
  semester_id: string | null;
  enrolment_id: string | null;
  title: string;
  description: string | null;
  due_at: string;
  priority: AssignmentRecord["priority"];
  status: AssignmentRecord["status"];
  completed_at: string | null;
  created_at: string;
}): AssignmentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    semesterId: row.semester_id,
    enrolmentId: row.enrolment_id,
    title: row.title,
    description: row.description,
    dueAt: row.due_at,
    priority: row.priority,
    status: row.status,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

function mapStudyGoal(row: {
  id: string;
  user_id: string;
  semester_id: string | null;
  enrolment_id: string | null;
  title: string;
  target_minutes: number;
  period: StudyGoalRecord["period"];
  start_date: string | null;
  end_date: string | null;
  is_completed: boolean;
  created_at: string;
}): StudyGoalRecord {
  return {
    id: row.id,
    userId: row.user_id,
    semesterId: row.semester_id,
    enrolmentId: row.enrolment_id,
    title: row.title,
    targetMinutes: row.target_minutes,
    period: row.period,
    startDate: row.start_date,
    endDate: row.end_date,
    isCompleted: row.is_completed,
    createdAt: row.created_at,
  };
}

function mapStudySession(row: {
  id: string;
  user_id: string;
  semester_id: string | null;
  enrolment_id: string | null;
  goal_id: string | null;
  title: string;
  notes: string | null;
  scheduled_date: string;
  planned_minutes: number;
  actual_minutes: number | null;
  status: StudySessionRecord["status"];
  completed_at: string | null;
  created_at: string;
}): StudySessionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    semesterId: row.semester_id,
    enrolmentId: row.enrolment_id,
    goalId: row.goal_id,
    title: row.title,
    notes: row.notes,
    scheduledDate: row.scheduled_date,
    plannedMinutes: row.planned_minutes,
    actualMinutes: row.actual_minutes,
    status: row.status,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

export async function getProductivityWorkspace(
  supabase: SupabaseClient,
  userId: string
): Promise<ProductivityWorkspaceData> {
  const [slotsRes, entriesRes, assignmentsRes, goalsRes, sessionsRes] =
    await Promise.all([
      supabase
        .from("timetable_slots")
        .select("id, user_id, slot_code, label, day_of_week, start_time, end_time, created_at")
        .eq("user_id", userId)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("timetable_entries")
        .select(
          "id, user_id, semester_id, enrolment_id, course_code, course_title, faculty, room, slot_code, day_of_week, start_time, end_time, entry_type, is_ffcs_draft, color_token, created_at"
        )
        .eq("user_id", userId)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("assignments")
        .select(
          "id, user_id, semester_id, enrolment_id, title, description, due_at, priority, status, completed_at, created_at"
        )
        .eq("user_id", userId)
        .order("due_at", { ascending: true }),
      supabase
        .from("study_goals")
        .select(
          "id, user_id, semester_id, enrolment_id, title, target_minutes, period, start_date, end_date, is_completed, created_at"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("study_sessions")
        .select(
          "id, user_id, semester_id, enrolment_id, goal_id, title, notes, scheduled_date, planned_minutes, actual_minutes, status, completed_at, created_at"
        )
        .eq("user_id", userId)
        .order("scheduled_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

  if (slotsRes.error) throw new Error(slotsRes.error.message);
  if (entriesRes.error) throw new Error(entriesRes.error.message);
  if (assignmentsRes.error) throw new Error(assignmentsRes.error.message);
  if (goalsRes.error) throw new Error(goalsRes.error.message);
  if (sessionsRes.error) throw new Error(sessionsRes.error.message);

  return {
    timetableSlots: (slotsRes.data ?? []).map(mapTimetableSlot),
    timetableEntries: (entriesRes.data ?? []).map(mapTimetableEntry),
    assignments: (assignmentsRes.data ?? []).map(mapAssignment),
    studyGoals: (goalsRes.data ?? []).map(mapStudyGoal),
    studySessions: (sessionsRes.data ?? []).map(mapStudySession),
  };
}

// --- Timetable Slots ---

export async function createTimetableSlot(
  supabase: SupabaseClient,
  input: TimetableSlotInput
): Promise<TimetableSlotRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = timetableSlotInputSchema.parse(input);
  const { data, error } = await supabase
    .from("timetable_slots")
    .insert({
      user_id: userId,
      slot_code: parsed.slotCode,
      label: parsed.label,
      day_of_week: parsed.dayOfWeek,
      start_time: parsed.startTime,
      end_time: parsed.endTime,
    })
    .select("id, user_id, slot_code, label, day_of_week, start_time, end_time, created_at")
    .single();
  if (error) throw new Error(error.message);
  return mapTimetableSlot(data);
}

export async function deleteTimetableSlot(
  supabase: SupabaseClient,
  slotId: string
): Promise<void> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const { error } = await supabase
    .from("timetable_slots")
    .delete()
    .eq("id", slotId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

// --- Timetable Entries ---

export async function createTimetableEntry(
  supabase: SupabaseClient,
  input: TimetableEntryInput
): Promise<TimetableEntryRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = timetableEntryInputSchema.parse(input);
  const { data, error } = await supabase
    .from("timetable_entries")
    .insert({
      user_id: userId,
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      course_code: parsed.courseCode,
      course_title: parsed.courseTitle,
      faculty: parsed.faculty,
      room: parsed.room,
      slot_code: parsed.slotCode,
      day_of_week: parsed.dayOfWeek,
      start_time: parsed.startTime,
      end_time: parsed.endTime,
      entry_type: parsed.entryType,
      is_ffcs_draft: parsed.isFfcsDraft,
      color_token: parsed.colorToken,
    })
    .select(
      "id, user_id, semester_id, enrolment_id, course_code, course_title, faculty, room, slot_code, day_of_week, start_time, end_time, entry_type, is_ffcs_draft, color_token, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapTimetableEntry(data);
}

export async function updateTimetableEntry(
  supabase: SupabaseClient,
  entryId: string,
  input: TimetableEntryInput
): Promise<TimetableEntryRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = timetableEntryInputSchema.parse(input);
  const { data, error } = await supabase
    .from("timetable_entries")
    .update({
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      course_code: parsed.courseCode,
      course_title: parsed.courseTitle,
      faculty: parsed.faculty,
      room: parsed.room,
      slot_code: parsed.slotCode,
      day_of_week: parsed.dayOfWeek,
      start_time: parsed.startTime,
      end_time: parsed.endTime,
      entry_type: parsed.entryType,
      is_ffcs_draft: parsed.isFfcsDraft,
      color_token: parsed.colorToken,
    })
    .eq("id", entryId)
    .eq("user_id", userId)
    .select(
      "id, user_id, semester_id, enrolment_id, course_code, course_title, faculty, room, slot_code, day_of_week, start_time, end_time, entry_type, is_ffcs_draft, color_token, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapTimetableEntry(data);
}

export async function deleteTimetableEntry(
  supabase: SupabaseClient,
  entryId: string
): Promise<void> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const { error } = await supabase
    .from("timetable_entries")
    .delete()
    .eq("id", entryId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

// --- Assignments ---

export async function createAssignment(
  supabase: SupabaseClient,
  input: AssignmentInput
): Promise<AssignmentRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = assignmentInputSchema.parse(input);
  const completedAt =
    parsed.status === "completed" ? new Date().toISOString() : null;
  const { data, error } = await supabase
    .from("assignments")
    .insert({
      user_id: userId,
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      title: parsed.title,
      description: parsed.description,
      due_at: new Date(parsed.dueAt).toISOString(),
      priority: parsed.priority,
      status: parsed.status,
      completed_at: completedAt,
    })
    .select(
      "id, user_id, semester_id, enrolment_id, title, description, due_at, priority, status, completed_at, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapAssignment(data);
}

export async function updateAssignment(
  supabase: SupabaseClient,
  assignmentId: string,
  input: AssignmentInput
): Promise<AssignmentRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = assignmentInputSchema.parse(input);
  const completedAt =
    parsed.status === "completed" ? new Date().toISOString() : null;
  const { data, error } = await supabase
    .from("assignments")
    .update({
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      title: parsed.title,
      description: parsed.description,
      due_at: new Date(parsed.dueAt).toISOString(),
      priority: parsed.priority,
      status: parsed.status,
      completed_at: completedAt,
    })
    .eq("id", assignmentId)
    .eq("user_id", userId)
    .select(
      "id, user_id, semester_id, enrolment_id, title, description, due_at, priority, status, completed_at, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapAssignment(data);
}

export async function setAssignmentStatus(
  supabase: SupabaseClient,
  assignmentId: string,
  status: AssignmentRecord["status"]
): Promise<AssignmentRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const { data, error } = await supabase
    .from("assignments")
    .update({
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", assignmentId)
    .eq("user_id", userId)
    .select(
      "id, user_id, semester_id, enrolment_id, title, description, due_at, priority, status, completed_at, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapAssignment(data);
}

export async function deleteAssignment(
  supabase: SupabaseClient,
  assignmentId: string
): Promise<void> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const { error } = await supabase
    .from("assignments")
    .delete()
    .eq("id", assignmentId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

// --- Study Goals ---

export async function createStudyGoal(
  supabase: SupabaseClient,
  input: StudyGoalInput
): Promise<StudyGoalRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = studyGoalInputSchema.parse(input);
  const { data, error } = await supabase
    .from("study_goals")
    .insert({
      user_id: userId,
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      title: parsed.title,
      target_minutes: parsed.targetMinutes,
      period: parsed.period,
      start_date: parsed.startDate,
      end_date: parsed.endDate,
      is_completed: parsed.isCompleted,
    })
    .select(
      "id, user_id, semester_id, enrolment_id, title, target_minutes, period, start_date, end_date, is_completed, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapStudyGoal(data);
}

export async function updateStudyGoal(
  supabase: SupabaseClient,
  goalId: string,
  input: StudyGoalInput
): Promise<StudyGoalRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = studyGoalInputSchema.parse(input);
  const { data, error } = await supabase
    .from("study_goals")
    .update({
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      title: parsed.title,
      target_minutes: parsed.targetMinutes,
      period: parsed.period,
      start_date: parsed.startDate,
      end_date: parsed.endDate,
      is_completed: parsed.isCompleted,
    })
    .eq("id", goalId)
    .eq("user_id", userId)
    .select(
      "id, user_id, semester_id, enrolment_id, title, target_minutes, period, start_date, end_date, is_completed, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapStudyGoal(data);
}

export async function deleteStudyGoal(
  supabase: SupabaseClient,
  goalId: string
): Promise<void> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const { error } = await supabase
    .from("study_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

// --- Study Sessions ---

export async function createStudySession(
  supabase: SupabaseClient,
  input: StudySessionInput
): Promise<StudySessionRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = studySessionInputSchema.parse(input);
  const completedAt =
    parsed.status === "completed" ? new Date().toISOString() : null;
  const { data, error } = await supabase
    .from("study_sessions")
    .insert({
      user_id: userId,
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      goal_id: parsed.goalId,
      title: parsed.title,
      notes: parsed.notes,
      scheduled_date: parsed.scheduledDate,
      planned_minutes: parsed.plannedMinutes,
      actual_minutes: parsed.actualMinutes,
      status: parsed.status,
      completed_at: completedAt,
    })
    .select(
      "id, user_id, semester_id, enrolment_id, goal_id, title, notes, scheduled_date, planned_minutes, actual_minutes, status, completed_at, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapStudySession(data);
}

export async function updateStudySession(
  supabase: SupabaseClient,
  sessionId: string,
  input: StudySessionInput
): Promise<StudySessionRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const parsed = studySessionInputSchema.parse(input);
  const completedAt =
    parsed.status === "completed" ? new Date().toISOString() : null;
  const { data, error } = await supabase
    .from("study_sessions")
    .update({
      semester_id: parsed.semesterId,
      enrolment_id: parsed.enrolmentId,
      goal_id: parsed.goalId,
      title: parsed.title,
      notes: parsed.notes,
      scheduled_date: parsed.scheduledDate,
      planned_minutes: parsed.plannedMinutes,
      actual_minutes: parsed.actualMinutes,
      status: parsed.status,
      completed_at: completedAt,
    })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .select(
      "id, user_id, semester_id, enrolment_id, goal_id, title, notes, scheduled_date, planned_minutes, actual_minutes, status, completed_at, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapStudySession(data);
}

export async function completeStudySession(
  supabase: SupabaseClient,
  sessionId: string,
  actualMinutes: number
): Promise<StudySessionRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const { data, error } = await supabase
    .from("study_sessions")
    .update({
      status: "completed",
      actual_minutes: Math.max(0, Math.min(720, Math.round(actualMinutes))),
      completed_at: new Date().toISOString(),
    })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .select(
      "id, user_id, semester_id, enrolment_id, goal_id, title, notes, scheduled_date, planned_minutes, actual_minutes, status, completed_at, created_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapStudySession(data);
}

export async function deleteStudySession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<void> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const { error } = await supabase
    .from("study_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}
