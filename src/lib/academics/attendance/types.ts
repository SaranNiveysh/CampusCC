import type { OdPolicyMode } from "../config/types";

export interface AttendanceRecord {
  attendedUnits: number;
  conductedUnits: number;
  /** On-Duty (OD) units tracked separately from regular attendance. */
  odUnits?: number;
  /** Duration of each unit in hours (default 1). */
  unitDurationHours?: number;
}

export interface AttendancePercentageResult {
  percentage: number | null;
  effectiveAttendedUnits: number;
  effectiveConductedUnits: number;
  effectiveAttendedHours: number;
  effectiveConductedHours: number;
  odUnits: number;
  odHours: number;
  odPolicyApplied: OdPolicyMode;
  hasClasses: boolean;
}

export interface SafeAbsencesResult {
  safeAbsences: number | null;
  isUnlimited: boolean;
  targetPercentage: number;
  currentPercentage: number | null;
  resultingPercentageAtLimit: number | null;
}

export interface RecoveryClassesResult {
  requiredClasses: number | null;
  isPossible: boolean;
  reason?: string;
  targetPercentage: number;
  currentPercentage: number | null;
  resultingPercentageAfterRecovery: number | null;
}

export interface AttendanceSimulationInput {
  additionalAttendedUnits?: number;
  additionalMissedUnits?: number;
  additionalOdUnits?: number;
}

export interface AttendanceSimulationResult {
  isProjection: true;
  current: AttendancePercentageResult;
  projected: AttendancePercentageResult;
  deltaPercentage: number | null;
}

export interface ProjectedAttendanceResult {
  isProjection: true;
  current: AttendancePercentageResult;
  projected: AttendancePercentageResult;
  remainingUnits: number;
  plannedAttendUnits: number;
  plannedMissUnits: number;
  meetsTarget: boolean | null;
  targetPercentage: number;
}

export type AttendanceRiskLevel =
  | "healthy"
  | "warning"
  | "critical"
  | "insufficient_data";

export interface AttendanceRiskResult {
  riskLevel: AttendanceRiskLevel;
  targetPercentage: number;
  currentPercentage: number | null;
  marginPercentage: number | null;
  safeAbsences: number | null;
  requiredRecoveryClasses: number | null;
  odUnits: number;
  odPolicyApplied: OdPolicyMode;
}
