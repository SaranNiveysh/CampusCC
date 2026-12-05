import type {
  ConnectorAvailability,
  ConnectorKind,
  NormalizedAssessmentRecord,
  NormalizedAttendanceRecord,
  NormalizedSyncMetadata,
} from "./types";

/**
 * Isolated VTOP connector boundary.
 *
 * Security rules:
 * - Never bypass CAPTCHA or scrape protected endpoints.
 * - Never store VTOP passwords or live session tokens in cloud/Supabase or logs.
 * - Live VTOP sync must use only official/authorized integration methods.
 */
export interface VtopConnector {
  readonly kind: ConnectorKind;
  checkAvailability(): Promise<ConnectorAvailability>;
  getSyncMetadata(): Promise<NormalizedSyncMetadata>;
  fetchAttendance(): Promise<NormalizedAttendanceRecord[]>;
  fetchAssessments?(): Promise<NormalizedAssessmentRecord[]>;
}
