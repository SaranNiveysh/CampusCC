import type { VtopConnector } from "../contracts";
import type {
  ConnectorAvailability,
  NormalizedAssessmentRecord,
  NormalizedAttendanceRecord,
  NormalizedSyncMetadata,
} from "../types";

export class VtopUnsupportedError extends Error {
  readonly code = "VTOP_UNSUPPORTED_BOUNDARY";

  constructor(
    message = "Live VTOP synchronization is intentionally disabled until an official, authorized API or user-controlled local connector is configured. CampusCC never bypasses CAPTCHAs or stores VTOP credentials in the cloud."
  ) {
    super(message);
    this.name = "VtopUnsupportedError";
  }
}

/**
 * Secure boundary for future authorized VTOP integration.
 * Explicitly refuses automated scraping, CAPTCHA bypassing, or credential storage.
 */
export class LiveVtopBoundaryAdapter implements VtopConnector {
  readonly kind = "vtop" as const;

  async checkAvailability(): Promise<ConnectorAvailability> {
    return {
      supported: false,
      status: "unsupported",
      reason:
        "No official VTOP API is configured. Automated login/scraping and CAPTCHA bypass are strictly prohibited.",
      requiredAction:
        "Use Manual Import or Simulated Dry-Run, or configure an officially authorized local student connector.",
    };
  }

  async getSyncMetadata(): Promise<NormalizedSyncMetadata> {
    return {
      source: "vtop",
      lastSyncedAtIso: new Date().toISOString(),
      isDemoData: false,
    };
  }

  async fetchAttendance(): Promise<NormalizedAttendanceRecord[]> {
    throw new VtopUnsupportedError();
  }

  async fetchAssessments(): Promise<NormalizedAssessmentRecord[]> {
    throw new VtopUnsupportedError();
  }
}
