export type RoundingMode = "half-up" | "half-even" | "floor" | "ceil" | "none";

export interface RoundingPolicy {
  mode: RoundingMode;
  decimals: number;
}

export type ConfidenceLevel = "high" | "medium" | "low";

export interface PredictionMetadata {
  isProjection: true;
  isGuaranteed: false;
  assumptions: string[];
  limitations: string[];
  confidence: ConfidenceLevel;
  confidenceReason: string;
  configVersion: string;
  isProvisionalConfig: boolean;
  lastSyncedAt: string | null;
}

export type AcademicErrorCode =
  | "INVALID_NUMBER"
  | "NEGATIVE_VALUE"
  | "INVALID_RANGE"
  | "INVALID_INTEGER"
  | "INVALID_CONFIGURATION"
  | "DUPLICATE_IDENTIFIER"
  | "NOT_FOUND";

export class AcademicValidationError extends Error {
  readonly code: AcademicErrorCode;
  readonly field?: string;

  constructor(code: AcademicErrorCode, message: string, field?: string) {
    super(message);
    this.name = "AcademicValidationError";
    this.code = code;
    this.field = field;
  }
}
