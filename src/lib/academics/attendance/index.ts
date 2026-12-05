export type {
  AttendancePercentageResult,
  AttendanceRecord,
  AttendanceRiskLevel,
  AttendanceRiskResult,
  AttendanceSimulationInput,
  AttendanceSimulationResult,
  ProjectedAttendanceResult,
  RecoveryClassesResult,
  SafeAbsencesResult,
} from "./types";
export {
  calculateAttendancePercentage,
  calculateProjectedAttendance,
  calculateRequiredRecoveryClasses,
  calculateSafeAbsences,
  classifyAttendanceRisk,
  simulateAttendance,
} from "./calculations";
