import type { VtopConnector } from "../contracts";
import {
  manualImportPayloadSchema,
  normalizeAssessmentBatch,
  normalizeAttendanceBatch,
} from "../normalizer";
import type {
  ConnectorAvailability,
  NormalizedAssessmentRecord,
  NormalizedAttendanceRecord,
  NormalizedSyncMetadata,
} from "../types";

/**
 * User-initiated manual / JSON-import adapter.
 * Validates all imported payloads with Zod before normalization.
 */
export class ManualVtopAdapter implements VtopConnector {
  readonly kind = "manual" as const;
  private readonly payload: {
    attendance: NormalizedAttendanceRecord[];
    assessments: NormalizedAssessmentRecord[];
  };

  constructor(rawJson: unknown) {
    const parsed = manualImportPayloadSchema.parse(rawJson);
    const nowIso = new Date().toISOString();
    this.payload = {
      attendance: normalizeAttendanceBatch(parsed.attendance, nowIso),
      assessments: normalizeAssessmentBatch(parsed.assessments),
    };
  }

  async checkAvailability(): Promise<ConnectorAvailability> {
    return {
      supported: true,
      status: "ready",
      reason: "Manual JSON import adapter is ready.",
    };
  }

  async getSyncMetadata(): Promise<NormalizedSyncMetadata> {
    return {
      source: "manual",
      lastSyncedAtIso: new Date().toISOString(),
      isDemoData: false,
    };
  }

  async fetchAttendance(): Promise<NormalizedAttendanceRecord[]> {
    return this.payload.attendance;
  }

  async fetchAssessments(): Promise<NormalizedAssessmentRecord[]> {
    return this.payload.assessments;
  }
}
