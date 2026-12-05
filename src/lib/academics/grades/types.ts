export type CourseCompletionStatus =
  | "completed"
  | "in_progress"
  | "excluded"
  | "repeated";

export interface GradeMappingResult {
  score: number;
  letter: string;
  gradePoint: number;
  passing: boolean;
  isProvisional: boolean;
  scaleId: string;
  scaleLabel: string;
}

export interface CourseGradeInput {
  courseId: string;
  credits: number;
  status: CourseCompletionStatus;
  /** Final percentage score (0-100) for completed courses. */
  score?: number | null;
  /** Explicit grade point (used if score is not provided). */
  gradePoint?: number | null;
  /** Projected score (0-100) for in-progress courses in GPA projections. */
  projectedScore?: number | null;
  /** Projected grade point for in-progress courses in GPA projections. */
  projectedGradePoint?: number | null;
}

export interface SemesterGpaResult {
  gpa: number | null;
  totalCreditsAttempted: number;
  totalGradePoints: number;
  completedCourseCount: number;
  inProgressCourseIds: string[];
  excludedCourseIds: string[];
  repeatedCourseIds: string[];
  isCompleteSemester: boolean;
  isProvisional: boolean;
  scaleId: string;
}

export type HistoricalSemesterInput =
  | {
      semesterId: string;
      courses: CourseGradeInput[];
    }
  | {
      semesterId: string;
      completedCredits: number;
      earnedGradePoints: number;
      isComplete?: boolean;
    };

export interface CgpaResult {
  cgpa: number | null;
  totalCredits: number;
  totalGradePoints: number;
  semesterCount: number;
  incompleteSemesterIds: string[];
  isProvisional: boolean;
  scaleId: string;
}

export interface ProjectedSemesterGpaResult {
  isProjection: true;
  currentGpa: number | null;
  projectedGpa: number | null;
  completedCredits: number;
  projectedAdditionalCredits: number;
  unprojectedCourseIds: string[];
  isProvisional: boolean;
  scaleId: string;
}
