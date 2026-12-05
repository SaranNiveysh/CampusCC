import type { VtopConnector } from "../contracts";
import { normalizeAssessmentBatch, normalizeAttendanceBatch } from "../normalizer";
import type {
  ConnectorAvailability,
  NormalizedAssessmentRecord,
  NormalizedAttendanceRecord,
  NormalizedSyncMetadata,
} from "../types";

const SIMULATED_ATTENDANCE_FIXTURE: NormalizedAttendanceRecord[] = [
  {
    courseCode: "CSE2001",
    courseTitle: "Data Structures & Algorithms (Simulated)",
    slot: "A1+TA1",
    courseType: "theory",
    attendedClasses: 28,
    conductedClasses: 32,
    odClasses: 2,
    lastUpdatedIso: "2026-12-04T08:00:00.000Z",
  },
  {
    courseCode: "MAT2002",
    courseTitle: "Discrete Mathematics (Simulated)",
    slot: "B1+TB1",
    courseType: "theory",
    attendedClasses: 22,
    conductedClasses: 30,
    odClasses: 0,
    lastUpdatedIso: "2026-12-04T08:00:00.000Z",
  },
];

const SIMULATED_ASSESSMENT_FIXTURE: NormalizedAssessmentRecord[] = [
  {
    courseCode: "CSE2001",
    label: "CAT-1 (Simulated)",
    componentType: "CAT",
    maxMarks: 50,
    weightage: 15,
    obtainedMarks: 41,
  },
];

/**
 * Fixture-backed simulated VTOP adapter for local dry-runs, demos, and tests.
 * Always marks `isDemoData: true`.
 */
export class MockVtopAdapter implements VtopConnector {
  readonly kind = "demo" as const;

  async checkAvailability(): Promise<ConnectorAvailability> {
    return {
      supported: true,
      status: "ready",
      reason: "Simulated fixture adapter is ready for dry-run synchronization.",
    };
  }

  async getSyncMetadata(): Promise<NormalizedSyncMetadata> {
    return {
      source: "demo",
      lastSyncedAtIso: new Date().toISOString(),
      isDemoData: true,
    };
  }

  async fetchAttendance(): Promise<NormalizedAttendanceRecord[]> {
    return normalizeAttendanceBatch(SIMULATED_ATTENDANCE_FIXTURE);
  }

  async fetchAssessments(): Promise<NormalizedAssessmentRecord[]> {
    return normalizeAssessmentBatch(SIMULATED_ASSESSMENT_FIXTURE);
  }
}
