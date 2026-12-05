import type {
  AssignmentPriority,
  AssignmentStatus,
  StudyGoalPeriod,
  StudySessionStatus,
  TimetableEntryType,
} from "@/lib/academics";

export interface TimetableSlotRecord {
  id: string;
  userId: string;
  slotCode: string;
  label: string | null;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  createdAt: string;
}

export interface TimetableEntryRecord {
  id: string;
  userId: string;
  semesterId: string | null;
  enrolmentId: string | null;
  courseCode: string;
  courseTitle: string;
  faculty: string | null;
  room: string | null;
  slotCode: string | null;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  entryType: TimetableEntryType;
  isFfcsDraft: boolean;
  colorToken: string | null;
  createdAt: string;
}

export interface AssignmentRecord {
  id: string;
  userId: string;
  semesterId: string | null;
  enrolmentId: string | null;
  title: string;
  description: string | null;
  dueAt: string;
  priority: AssignmentPriority;
  status: AssignmentStatus;
  completedAt: string | null;
  createdAt: string;
}

export interface StudyGoalRecord {
  id: string;
  userId: string;
  semesterId: string | null;
  enrolmentId: string | null;
  title: string;
  targetMinutes: number;
  period: StudyGoalPeriod;
  startDate: string | null;
  endDate: string | null;
  isCompleted: boolean;
  createdAt: string;
}

export interface StudySessionRecord {
  id: string;
  userId: string;
  semesterId: string | null;
  enrolmentId: string | null;
  goalId: string | null;
  title: string;
  notes: string | null;
  scheduledDate: string;
  plannedMinutes: number;
  actualMinutes: number | null;
  status: StudySessionStatus;
  completedAt: string | null;
  createdAt: string;
}

export interface ProductivityWorkspaceData {
  timetableSlots: TimetableSlotRecord[];
  timetableEntries: TimetableEntryRecord[];
  assignments: AssignmentRecord[];
  studyGoals: StudyGoalRecord[];
  studySessions: StudySessionRecord[];
}
