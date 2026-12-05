import type {
  AssessmentType,
  CourseCompletionStatus,
  OdPolicyMode,
  RoundingMode,
} from "@/lib/academics";

export interface SemesterRecord {
  id: string;
  userId: string;
  name: string;
  code: string | null;
  isActive: boolean;
  isCompleted: boolean;
  createdAt: string;
}

export interface AttendanceSessionRecord {
  id: string;
  enrolmentId: string;
  sessionDate: string;
  status: "present" | "absent" | "od";
  units: number;
  durationHours: number;
  notes: string | null;
  createdAt: string;
}

export interface AssessmentComponentWithMark {
  id: string;
  enrolmentId: string;
  label: string;
  componentType: AssessmentType;
  maxMarks: number;
  weightage: number;
  dueDate: string | null;
  obtainedMarks: number | null;
  recordedAt: string | null;
  notes: string | null;
}

export interface CourseEnrolmentRecord {
  id: string;
  semesterId: string;
  courseId: string;
  courseCode: string;
  title: string;
  credits: number;
  courseType: "theory" | "lab" | "embedded" | "project";
  slot: string | null;
  faculty: string | null;
  status: CourseCompletionStatus;
  finalScore: number | null;
  gradePoint: number | null;
  projectedScore: number | null;
  targetAttendancePercentage: number | null;
  attendance: {
    attendedUnits: number;
    conductedUnits: number;
    odUnits: number;
    unitDurationHours: number;
    lastSyncedAt: string | null;
  };
  sessions: AttendanceSessionRecord[];
  assessments: AssessmentComponentWithMark[];
}

export interface AcademicConfigurationRecord {
  attendanceTargetPercentage: number;
  warningBufferPercentage: number;
  odPolicy: OdPolicyMode;
  roundingMode: RoundingMode;
  roundingDecimals: number;
  gradeScaleId: string;
  isProvisional: boolean;
}

export interface AcademicWorkspaceData {
  semesters: SemesterRecord[];
  enrolments: CourseEnrolmentRecord[];
  configuration: AcademicConfigurationRecord;
}
