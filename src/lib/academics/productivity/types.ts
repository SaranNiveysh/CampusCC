export type TimetableEntryType = "lecture" | "lab" | "tutorial" | "project";
export type AssignmentPriority = "low" | "medium" | "high" | "urgent";
export type AssignmentStatus = "pending" | "in_progress" | "completed";
export type StudyGoalPeriod = "daily" | "weekly" | "custom";
export type StudySessionStatus = "planned" | "in_progress" | "completed" | "skipped";

export interface TimetableIntervalInput {
  id: string;
  courseCode: string;
  courseTitle: string;
  slotCode: string | null;
  dayOfWeek: number; // 1 = Monday .. 7 = Sunday
  startTime: string; // HH:MM or HH:MM:SS
  endTime: string;
  isFfcsDraft: boolean;
}

export interface TimetableClash {
  dayOfWeek: number;
  entryAId: string;
  entryBId: string;
  entryACourseCode: string;
  entryBCourseCode: string;
  overlapStartMinutes: number;
  overlapEndMinutes: number;
}

export type AssignmentBucket = "overdue" | "due_today" | "upcoming" | "completed";

export interface AssignmentLike {
  id: string;
  status: AssignmentStatus;
  dueAt: string; // ISO timestamptz
  priority: AssignmentPriority;
  enrolmentId: string | null;
}

export interface AssignmentStats {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  overdue: number;
  dueToday: number;
  upcoming: number;
  completionRatePercentage: number | null;
}

export interface StudySessionLike {
  id: string;
  goalId: string | null;
  enrolmentId: string | null;
  scheduledDate: string; // YYYY-MM-DD
  plannedMinutes: number;
  actualMinutes: number | null;
  status: StudySessionStatus;
}

export interface StudyGoalLike {
  id: string;
  title: string;
  targetMinutes: number;
  period: StudyGoalPeriod;
  startDate: string | null;
  endDate: string | null;
  isCompleted: boolean;
}

export interface StudyGoalProgress {
  goalId: string;
  loggedMinutes: number;
  plannedMinutes: number;
  targetMinutes: number;
  progressPercentage: number;
  isAchieved: boolean;
}

export interface StudyTimeSummary {
  totalPlannedMinutes: number;
  totalActualMinutes: number;
  completedSessions: number;
  totalSessions: number;
  completionRatePercentage: number | null;
}
