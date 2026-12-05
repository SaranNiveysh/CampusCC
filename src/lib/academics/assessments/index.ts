export type {
  AssessmentComponentConfig,
  AssessmentConfigValidationResult,
  AssessmentContributionResult,
  AssessmentScoreEntry,
  AssessmentType,
  RequiredAssessmentScoreResult,
  WeightedScoreResult,
} from "./types";
export {
  calculateAssessmentContribution,
  calculateRequiredAssessmentScore,
  calculateWeightedScore,
  validateAssessmentConfiguration,
} from "./calculations";
