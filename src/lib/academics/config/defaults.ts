import type { AcademicRuleConfig, GradeScaleConfig } from "./types";

/**
 * Provisional 10-point grade boundary configuration.
 * Marked explicitly as provisional until official VIT Chennai relative/absolute
 * grading rules are verified.
 */
export const PROVISIONAL_GRADE_SCALE: GradeScaleConfig = {
  id: "provisional-10pt-v1",
  label: "Provisional 10-Point Scale (Unverified)",
  isProvisional: true,
  boundaries: [
    { letter: "S", minScore: 90, maxScore: 100, gradePoint: 10, passing: true },
    { letter: "A", minScore: 80, maxScore: 89.99, gradePoint: 9, passing: true },
    { letter: "B", minScore: 70, maxScore: 79.99, gradePoint: 8, passing: true },
    { letter: "C", minScore: 60, maxScore: 69.99, gradePoint: 7, passing: true },
    { letter: "D", minScore: 55, maxScore: 59.99, gradePoint: 6, passing: true },
    { letter: "E", minScore: 50, maxScore: 54.99, gradePoint: 5, passing: true },
    { letter: "F", minScore: 0, maxScore: 49.99, gradePoint: 0, passing: false },
  ],
};

export const PROVISIONAL_ACADEMIC_CONFIG: AcademicRuleConfig = {
  version: "0.1.0-provisional",
  isProvisional: true,
  unverifiedRules: [
    "VIT Chennai official On-Duty (OD) attendance inclusion policy",
    "VIT Chennai course-specific CAT/DA/FAT weightage splits",
    "VIT Chennai official relative/absolute grade boundaries",
  ],
  attendance: {
    targetPercentage: 75,
    warningBufferPercentage: 5,
    odPolicy: "separate_uncounted",
    rounding: { mode: "half-up", decimals: 2 },
  },
  assessments: {
    expectedTotalWeightage: 100,
    rounding: { mode: "half-up", decimals: 2 },
  },
  grades: {
    scale: PROVISIONAL_GRADE_SCALE,
    gpaRounding: { mode: "half-up", decimals: 2 },
  },
};

export interface AcademicConfigOverrides {
  version?: string;
  isProvisional?: boolean;
  attendance?: Partial<AcademicRuleConfig["attendance"]>;
  assessments?: Partial<AcademicRuleConfig["assessments"]>;
  grades?: Partial<AcademicRuleConfig["grades"]>;
}

/**
 * Builds a custom AcademicRuleConfig by merging partial overrides onto
 * PROVISIONAL_ACADEMIC_CONFIG without mutating the defaults.
 */
export function createAcademicConfig(
  overrides: AcademicConfigOverrides = {}
): AcademicRuleConfig {
  return {
    ...PROVISIONAL_ACADEMIC_CONFIG,
    version: overrides.version ?? PROVISIONAL_ACADEMIC_CONFIG.version,
    isProvisional:
      overrides.isProvisional ?? PROVISIONAL_ACADEMIC_CONFIG.isProvisional,
    attendance: {
      ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
      ...overrides.attendance,
      rounding: {
        ...PROVISIONAL_ACADEMIC_CONFIG.attendance.rounding,
        ...overrides.attendance?.rounding,
      },
    },
    assessments: {
      ...PROVISIONAL_ACADEMIC_CONFIG.assessments,
      ...overrides.assessments,
      rounding: {
        ...PROVISIONAL_ACADEMIC_CONFIG.assessments.rounding,
        ...overrides.assessments?.rounding,
      },
    },
    grades: {
      ...PROVISIONAL_ACADEMIC_CONFIG.grades,
      ...overrides.grades,
      gpaRounding: {
        ...PROVISIONAL_ACADEMIC_CONFIG.grades.gpaRounding,
        ...overrides.grades?.gpaRounding,
      },
    },
  };
}
