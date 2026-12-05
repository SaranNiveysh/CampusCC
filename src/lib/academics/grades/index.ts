export type {
  CgpaResult,
  CourseCompletionStatus,
  CourseGradeInput,
  GradeMappingResult,
  HistoricalSemesterInput,
  ProjectedSemesterGpaResult,
  SemesterGpaResult,
} from "./types";
export {
  calculateCGPA,
  calculateSemesterGPA,
  mapScoreToGrade,
  projectSemesterGPA,
  type GradeCalculationOptions,
} from "./calculations";
