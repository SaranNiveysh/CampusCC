export type {
  AcademicProjection,
  AcademicProjectionInput,
  AttendanceScenarioResult,
  GradeOutcomeScenario,
  GradeOutcomeSimulation,
  NamedAttendanceScenario,
  TargetMarksPrediction,
  TargetMarksPredictionInput,
} from "./types";
export {
  generateAcademicProjection,
  predictTargetMarks,
  simulateAttendanceScenarios,
  simulateGradeOutcomes,
} from "./calculations";
