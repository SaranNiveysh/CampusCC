import type {
  AssignmentBucket,
  AssignmentLike,
  AssignmentStats,
  StudyGoalLike,
  StudyGoalProgress,
  StudySessionLike,
  StudyTimeSummary,
  TimetableClash,
  TimetableIntervalInput,
} from "./types";

export const WEEKDAY_LABELS: ReadonlyArray<{ day: number; short: string; full: string }> = [
  { day: 1, short: "Mon", full: "Monday" },
  { day: 2, short: "Tue", full: "Tuesday" },
  { day: 3, short: "Wed", full: "Wednesday" },
  { day: 4, short: "Thu", full: "Thursday" },
  { day: 5, short: "Fri", full: "Friday" },
  { day: 6, short: "Sat", full: "Saturday" },
  { day: 7, short: "Sun", full: "Sunday" },
];

/**
 * Parses `HH:MM` or `HH:MM:SS` into minutes since midnight.
 * Returns null if the string is not a valid 24-hour time.
 */
export function parseTimeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function formatMinutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(minutes)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function normalizeTimeString(value: string): string {
  const mins = parseTimeToMinutes(value);
  return mins === null ? value : formatMinutesToTime(mins);
}

/**
 * Detects pairwise time-slot overlaps on the same day of week.
 * Touching intervals (e.g. 09:00-10:00 and 10:00-11:00) do not clash.
 */
export function detectTimetableClashes(
  entries: TimetableIntervalInput[],
  options: { includeFfcsDrafts?: boolean } = {}
): TimetableClash[] {
  const includeDrafts = options.includeFfcsDrafts ?? true;
  const filtered = includeDrafts
    ? entries
    : entries.filter((entry) => !entry.isFfcsDraft);

  const byDay = new Map<number, Array<{ entry: TimetableIntervalInput; start: number; end: number }>>();
  for (const entry of filtered) {
    const start = parseTimeToMinutes(entry.startTime);
    const end = parseTimeToMinutes(entry.endTime);
    if (start === null || end === null || end <= start) continue;
    const list = byDay.get(entry.dayOfWeek) ?? [];
    list.push({ entry, start, end });
    byDay.set(entry.dayOfWeek, list);
  }

  const clashes: TimetableClash[] = [];
  for (const [dayOfWeek, items] of byDay.entries()) {
    const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
    for (let i = 0; i < sorted.length; i += 1) {
      for (let j = i + 1; j < sorted.length; j += 1) {
        const a = sorted[i];
        const b = sorted[j];
        if (b.start >= a.end) break;
        const overlapStart = Math.max(a.start, b.start);
        const overlapEnd = Math.min(a.end, b.end);
        if (overlapEnd > overlapStart) {
          clashes.push({
            dayOfWeek,
            entryAId: a.entry.id,
            entryBId: b.entry.id,
            entryACourseCode: a.entry.courseCode,
            entryBCourseCode: b.entry.courseCode,
            overlapStartMinutes: overlapStart,
            overlapEndMinutes: overlapEnd,
          });
        }
      }
    }
  }

  return clashes;
}

/**
 * Computes total scheduled weekly hours from timetable entries.
 */
export function computeWeeklyTimetableHours(entries: TimetableIntervalInput[]): number {
  let totalMinutes = 0;
  for (const entry of entries) {
    const start = parseTimeToMinutes(entry.startTime);
    const end = parseTimeToMinutes(entry.endTime);
    if (start !== null && end !== null && end > start) {
      totalMinutes += end - start;
    }
  }
  return Math.round((totalMinutes / 60) * 100) / 100;
}

/**
 * Formats a Date into local YYYY-MM-DD without UTC day-shift bugs.
 */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Classifies an assignment into completed, overdue, due_today, or upcoming
 * relative to `now` (in the caller's local calendar day).
 */
export function classifyAssignmentBucket(
  assignment: Pick<AssignmentLike, "status" | "dueAt">,
  now: Date = new Date()
): AssignmentBucket {
  if (assignment.status === "completed") {
    return "completed";
  }
  const dueDate = new Date(assignment.dueAt);
  if (Number.isNaN(dueDate.getTime())) {
    return "upcoming";
  }
  if (dueDate.getTime() < now.getTime()) {
    return "overdue";
  }
  if (toLocalDateKey(dueDate) === toLocalDateKey(now)) {
    return "due_today";
  }
  return "upcoming";
}

export function computeAssignmentStats(
  assignments: AssignmentLike[],
  now: Date = new Date()
): AssignmentStats {
  let completed = 0;
  let pending = 0;
  let inProgress = 0;
  let overdue = 0;
  let dueToday = 0;
  let upcoming = 0;

  for (const item of assignments) {
    if (item.status === "completed") completed += 1;
    else if (item.status === "in_progress") inProgress += 1;
    else pending += 1;

    const bucket = classifyAssignmentBucket(item, now);
    if (bucket === "overdue") overdue += 1;
    else if (bucket === "due_today") dueToday += 1;
    else if (bucket === "upcoming") upcoming += 1;
  }

  const total = assignments.length;
  return {
    total,
    completed,
    pending,
    inProgress,
    overdue,
    dueToday,
    upcoming,
    completionRatePercentage:
      total > 0 ? Math.round((completed / total) * 1000) / 10 : null,
  };
}

/**
 * Computes progress for a study goal from linked study sessions.
 * Only completed sessions contribute to loggedMinutes; actualMinutes falls back
 * to plannedMinutes only when a completed session has null actualMinutes.
 */
export function computeGoalProgress(
  goal: StudyGoalLike,
  sessions: StudySessionLike[]
): StudyGoalProgress {
  const linked = sessions.filter((session) => session.goalId === goal.id);
  let loggedMinutes = 0;
  let plannedMinutes = 0;

  for (const session of linked) {
    if (session.status !== "skipped") {
      plannedMinutes += session.plannedMinutes;
    }
    if (session.status === "completed") {
      loggedMinutes += session.actualMinutes ?? session.plannedMinutes;
    }
  }

  const rawPct = goal.targetMinutes > 0 ? (loggedMinutes / goal.targetMinutes) * 100 : 0;
  const progressPercentage = Math.min(100, Math.round(rawPct * 10) / 10);

  return {
    goalId: goal.id,
    loggedMinutes,
    plannedMinutes,
    targetMinutes: goal.targetMinutes,
    progressPercentage,
    isAchieved: goal.isCompleted || loggedMinutes >= goal.targetMinutes,
  };
}

export function summarizeStudyTime(sessions: StudySessionLike[]): StudyTimeSummary {
  let totalPlannedMinutes = 0;
  let totalActualMinutes = 0;
  let completedSessions = 0;

  for (const session of sessions) {
    if (session.status !== "skipped") {
      totalPlannedMinutes += session.plannedMinutes;
    }
    if (session.status === "completed") {
      completedSessions += 1;
      totalActualMinutes += session.actualMinutes ?? session.plannedMinutes;
    }
  }

  const totalSessions = sessions.length;
  return {
    totalPlannedMinutes,
    totalActualMinutes,
    completedSessions,
    totalSessions,
    completionRatePercentage:
      totalSessions > 0
        ? Math.round((completedSessions / totalSessions) * 1000) / 10
        : null,
  };
}
