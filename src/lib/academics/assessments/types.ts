export type AssessmentType =
  | "CAT"
  | "DA"
  | "FAT"
  | "ASSIGNMENT"
  | "QUIZ"
  | "CUSTOM";

export interface AssessmentComponentConfig {
  id: string;
  label: string;
  type: AssessmentType;
  maxMarks: number;
  weightage: number;
}

export interface AssessmentScoreEntry {
  componentId: string;
  /**
   * `null` or `undefined` represents a missing/ungraded mark (never treated as 0).
   * `0` represents an actual scored zero.
   */
  obtainedMarks: number | null | undefined;
}

export interface AssessmentConfigValidationResult {
  isValid: boolean;
  isComplete: boolean;
  totalWeightage: number;
  expectedTotalWeightage: number;
  errors: string[];
}

export interface AssessmentContributionResult {
  componentId: string;
  label: string;
  type: AssessmentType;
  status: "scored" | "missing";
  obtainedMarks: number | null;
  maxMarks: number;
  weightage: number;
  contribution: number | null;
  percentage: number | null;
}

export interface WeightedScoreResult {
  earnedWeightage: number;
  attemptedMaxWeightage: number;
  configuredTotalWeightage: number;
  normalizedPercentageOfAttempted: number | null;
  scoredCount: number;
  missingComponentIds: string[];
  isComplete: boolean;
  contributions: AssessmentContributionResult[];
}

export interface RequiredAssessmentScoreResult {
  targetComponentId: string;
  targetWeightedTotal: number;
  requiredContribution: number;
  requiredRawMarks: number;
  requiredPercentage: number;
  maxMarks: number;
  isAchievable: boolean;
  alreadyAchieved: boolean;
  reason?: string;
}
