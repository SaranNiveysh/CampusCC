/**
 * Normalized academic data transfer objects (DTOs) produced by any VTOP
 * connector implementation (demo, manual import, or future authorized adapter).
 *
 * Kept strictly isolated from React UI components.
 * NEVER stores VTOP credentials or session tokens.
 */

export type AttendanceCategory = "regular" | "od";
export type ConnectorKind = "demo" | "manual" | "vtop";
export type SyncRunStatus =
  | "pending"
  | "running"
  | "succeeded"
  | "failed"
  | "unsupported";

export interface NormalizedAttendanceRecord {
  courseCode: string;
  courseTitle: string;
  slot: string;
  courseType: "theory" | "lab" | "embedded";
  attendedClasses: number;
  conductedClasses: number;
  /**
   * On-Duty (OD) hours/classes tracked as a separate category until official
   * VIT Chennai treatment is verified per course/regulation.
   */
  odClasses: number;
  lastUpdatedIso: string;
}

export interface NormalizedAssessmentRecord {
  courseCode: string;
  label: string;
  componentType: "CAT" | "DA" | "FAT" | "ASSIGNMENT" | "QUIZ" | "CUSTOM";
  maxMarks: number;
  weightage: number;
  obtainedMarks: number | null;
}

export interface NormalizedSyncMetadata {
  source: ConnectorKind;
  lastSyncedAtIso: string;
  isDemoData: boolean;
}

export interface ConnectorAvailability {
  supported: boolean;
  status: "ready" | "unsupported" | "auth_required";
  reason: string;
  requiredAction?: string;
}

export interface NormalizedSyncPayload {
  metadata: NormalizedSyncMetadata;
  attendance: NormalizedAttendanceRecord[];
  assessments: NormalizedAssessmentRecord[];
}

export interface SyncDiffItem {
  courseCode: string;
  action: "create" | "update" | "unchanged";
  changedFields: string[];
}

export interface SyncDiffResult {
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  items: SyncDiffItem[];
}

export interface SyncExecutionResult {
  runId: string | null;
  source: ConnectorKind;
  status: SyncRunStatus;
  idempotencyKey: string;
  isDemoData: boolean;
  duplicateSkipped: boolean;
  diff: SyncDiffResult;
  errorCode: string | null;
  errorMessage: string | null;
}
