import type { RoundingPolicy } from "../shared/types";

/**
 * Controls how On-Duty (OD) records are treated in attendance math.
 * Default is "separate_uncounted" until official VIT Chennai policy is verified.
 */
export type OdPolicyMode =
  | "separate_uncounted"
  | "count_as_attended"
  | "count_as_excluded";

export interface AttendanceConfig {
  /** Target threshold percentage (e.g. 75, 85, or custom). */
  targetPercentage: number;
  /** Buffer above target where attendance is still flagged as "warning". */
  warningBufferPercentage: number;
  /** How OD units are treated. */
  odPolicy: OdPolicyMode;
  rounding: RoundingPolicy;
}

export interface GradeBoundary {
  letter: string;
  minScore: number;
  maxScore: number;
  gradePoint: number;
  passing: boolean;
}

export interface GradeScaleConfig {
  id: string;
  label: string;
  isProvisional: boolean;
  boundaries: GradeBoundary[];
}

export interface AcademicRuleConfig {
  version: string;
  isProvisional: boolean;
  unverifiedRules: string[];
  attendance: AttendanceConfig;
  assessments: {
    expectedTotalWeightage: number;
    rounding: RoundingPolicy;
  };
  grades: {
    scale: GradeScaleConfig;
    gpaRounding: RoundingPolicy;
  };
}
