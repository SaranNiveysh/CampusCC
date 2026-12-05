import {
  PROVISIONAL_ACADEMIC_CONFIG,
  type GradeScaleConfig,
} from "../config";
import { roundValue } from "../shared/rounding";
import { AcademicValidationError, type RoundingPolicy } from "../shared/types";
import { assertNonNegativeNumber, assertRange } from "../shared/validation";
import type {
  CgpaResult,
  CourseGradeInput,
  GradeMappingResult,
  HistoricalSemesterInput,
  ProjectedSemesterGpaResult,
  SemesterGpaResult,
} from "./types";

export interface GradeCalculationOptions {
  scale?: GradeScaleConfig;
  rounding?: RoundingPolicy;
}

export function mapScoreToGrade(
  score: number,
  scale: GradeScaleConfig = PROVISIONAL_ACADEMIC_CONFIG.grades.scale
): GradeMappingResult {
  const validScore = assertRange(score, 0, 100, "score");
  if (scale.boundaries.length === 0) {
    throw new AcademicValidationError(
      "INVALID_CONFIGURATION",
      `Grade scale "${scale.id}" has no boundaries configured.`,
      "scale.boundaries"
    );
  }

  // Sort descending by minScore so highest matching boundary wins deterministically.
  const sorted = [...scale.boundaries].sort((a, b) => b.minScore - a.minScore);
  const matched = sorted.find(
    (b) => validScore >= b.minScore - 1e-9 && validScore <= b.maxScore + 1e-9
  );

  if (!matched) {
    throw new AcademicValidationError(
      "INVALID_CONFIGURATION",
      `No grade boundary matched score ${validScore} in scale "${scale.id}".`,
      "score"
    );
  }

  return {
    score: validScore,
    letter: matched.letter,
    gradePoint: matched.gradePoint,
    passing: matched.passing,
    isProvisional: scale.isProvisional,
    scaleId: scale.id,
    scaleLabel: scale.label,
  };
}

function resolveCourseGradePoint(
  course: CourseGradeInput,
  scale: GradeScaleConfig,
  useProjected: boolean
): number | null {
  if (useProjected) {
    if (
      course.projectedGradePoint !== null &&
      course.projectedGradePoint !== undefined
    ) {
      return assertNonNegativeNumber(
        course.projectedGradePoint,
        `${course.courseId}.projectedGradePoint`
      );
    }
    if (
      course.projectedScore !== null &&
      course.projectedScore !== undefined
    ) {
      return mapScoreToGrade(course.projectedScore, scale).gradePoint;
    }
    return null;
  }

  if (course.gradePoint !== null && course.gradePoint !== undefined) {
    return assertNonNegativeNumber(
      course.gradePoint,
      `${course.courseId}.gradePoint`
    );
  }
  if (course.score !== null && course.score !== undefined) {
    return mapScoreToGrade(course.score, scale).gradePoint;
  }
  return null;
}

export function calculateSemesterGPA(
  courses: CourseGradeInput[],
  options: GradeCalculationOptions = {}
): SemesterGpaResult {
  const scale = options.scale ?? PROVISIONAL_ACADEMIC_CONFIG.grades.scale;
  const rounding =
    options.rounding ?? PROVISIONAL_ACADEMIC_CONFIG.grades.gpaRounding;

  const inProgressCourseIds: string[] = [];
  const excludedCourseIds: string[] = [];
  const repeatedCourseIds: string[] = [];
  let totalCreditsAttempted = 0;
  let totalGradePoints = 0;
  let completedCourseCount = 0;

  for (const course of courses) {
    assertNonNegativeNumber(course.credits, `${course.courseId}.credits`);

    if (course.status === "excluded") {
      excludedCourseIds.push(course.courseId);
      continue;
    }
    if (course.status === "repeated") {
      repeatedCourseIds.push(course.courseId);
      continue;
    }
    if (course.status === "in_progress") {
      inProgressCourseIds.push(course.courseId);
      continue;
    }

    const gp = resolveCourseGradePoint(course, scale, false);
    if (gp === null) {
      // Completed status without score/gradePoint cannot be silently treated as 0.
      inProgressCourseIds.push(course.courseId);
      continue;
    }

    completedCourseCount += 1;
    if (course.credits > 0) {
      totalCreditsAttempted += course.credits;
      totalGradePoints += course.credits * gp;
    }
  }

  const gpa =
    totalCreditsAttempted === 0
      ? null
      : roundValue(
          totalGradePoints / totalCreditsAttempted,
          rounding.decimals,
          rounding.mode
        );

  return {
    gpa,
    totalCreditsAttempted: roundValue(totalCreditsAttempted, 2, "half-up"),
    totalGradePoints: roundValue(totalGradePoints, 4, "half-up"),
    completedCourseCount,
    inProgressCourseIds,
    excludedCourseIds,
    repeatedCourseIds,
    isCompleteSemester:
      courses.length > 0 && inProgressCourseIds.length === 0,
    isProvisional: scale.isProvisional,
    scaleId: scale.id,
  };
}

export function calculateCGPA(
  semesters: HistoricalSemesterInput[],
  options: GradeCalculationOptions = {}
): CgpaResult {
  const scale = options.scale ?? PROVISIONAL_ACADEMIC_CONFIG.grades.scale;
  const rounding =
    options.rounding ?? PROVISIONAL_ACADEMIC_CONFIG.grades.gpaRounding;

  let totalCredits = 0;
  let totalGradePoints = 0;
  const incompleteSemesterIds: string[] = [];

  for (const semester of semesters) {
    if ("courses" in semester) {
      const semResult = calculateSemesterGPA(semester.courses, options);
      totalCredits += semResult.totalCreditsAttempted;
      totalGradePoints += semResult.totalGradePoints;
      if (!semResult.isCompleteSemester) {
        incompleteSemesterIds.push(semester.semesterId);
      }
    } else {
      const credits = assertNonNegativeNumber(
        semester.completedCredits,
        `${semester.semesterId}.completedCredits`
      );
      const points = assertNonNegativeNumber(
        semester.earnedGradePoints,
        `${semester.semesterId}.earnedGradePoints`
      );
      totalCredits += credits;
      totalGradePoints += points;
      if (semester.isComplete === false || credits === 0) {
        incompleteSemesterIds.push(semester.semesterId);
      }
    }
  }

  const cgpa =
    totalCredits === 0
      ? null
      : roundValue(
          totalGradePoints / totalCredits,
          rounding.decimals,
          rounding.mode
        );

  return {
    cgpa,
    totalCredits: roundValue(totalCredits, 2, "half-up"),
    totalGradePoints: roundValue(totalGradePoints, 4, "half-up"),
    semesterCount: semesters.length,
    incompleteSemesterIds,
    isProvisional: scale.isProvisional,
    scaleId: scale.id,
  };
}

export function projectSemesterGPA(
  courses: CourseGradeInput[],
  options: GradeCalculationOptions = {}
): ProjectedSemesterGpaResult {
  const scale = options.scale ?? PROVISIONAL_ACADEMIC_CONFIG.grades.scale;
  const rounding =
    options.rounding ?? PROVISIONAL_ACADEMIC_CONFIG.grades.gpaRounding;

  const current = calculateSemesterGPA(courses, options);
  let projectedCredits = current.totalCreditsAttempted;
  let projectedPoints = current.totalGradePoints;
  let projectedAdditionalCredits = 0;
  const unprojectedCourseIds: string[] = [];

  for (const course of courses) {
    if (course.status === "excluded" || course.status === "repeated") {
      continue;
    }
    const isCompletedWithScore =
      course.status === "completed" &&
      resolveCourseGradePoint(course, scale, false) !== null;
    if (isCompletedWithScore) {
      continue;
    }

    const projectedGp = resolveCourseGradePoint(course, scale, true);
    if (projectedGp === null) {
      unprojectedCourseIds.push(course.courseId);
      continue;
    }

    if (course.credits > 0) {
      projectedCredits += course.credits;
      projectedAdditionalCredits += course.credits;
      projectedPoints += course.credits * projectedGp;
    }
  }

  const projectedGpa =
    projectedCredits === 0
      ? null
      : roundValue(
          projectedPoints / projectedCredits,
          rounding.decimals,
          rounding.mode
        );

  return {
    isProjection: true,
    currentGpa: current.gpa,
    projectedGpa,
    completedCredits: current.totalCreditsAttempted,
    projectedAdditionalCredits: roundValue(
      projectedAdditionalCredits,
      2,
      "half-up"
    ),
    unprojectedCourseIds,
    isProvisional: scale.isProvisional,
    scaleId: scale.id,
  };
}
