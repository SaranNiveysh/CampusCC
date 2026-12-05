import { PROVISIONAL_ACADEMIC_CONFIG } from "../config";
import { roundValue } from "../shared/rounding";
import { AcademicValidationError, type RoundingPolicy } from "../shared/types";
import {
  assertNonNegativeNumber,
  assertPositiveNumber,
} from "../shared/validation";
import type {
  AssessmentComponentConfig,
  AssessmentConfigValidationResult,
  AssessmentContributionResult,
  AssessmentScoreEntry,
  RequiredAssessmentScoreResult,
  WeightedScoreResult,
} from "./types";

export function validateAssessmentConfiguration(
  components: AssessmentComponentConfig[],
  expectedTotalWeightage: number = PROVISIONAL_ACADEMIC_CONFIG.assessments
    .expectedTotalWeightage
): AssessmentConfigValidationResult {
  assertPositiveNumber(expectedTotalWeightage, "expectedTotalWeightage");

  const errors: string[] = [];
  const seenIds = new Set<string>();
  let totalWeightage = 0;

  for (const component of components) {
    if (!component.id.trim()) {
      errors.push("Assessment component id must be a non-empty string.");
    } else if (seenIds.has(component.id)) {
      errors.push(`Duplicate assessment component id: ${component.id}.`);
    } else {
      seenIds.add(component.id);
    }

    if (!Number.isFinite(component.maxMarks) || component.maxMarks <= 0) {
      errors.push(
        `Component "${component.id}" maxMarks must be greater than 0.`
      );
    }

    if (!Number.isFinite(component.weightage) || component.weightage < 0) {
      errors.push(
        `Component "${component.id}" weightage must be non-negative.`
      );
    } else {
      totalWeightage += component.weightage;
    }
  }

  const roundedTotal = roundValue(totalWeightage, 4, "half-up");
  const isComplete = Math.abs(roundedTotal - expectedTotalWeightage) < 1e-6;

  if (components.length === 0) {
    errors.push("At least one assessment component is required.");
  }

  return {
    isValid: errors.length === 0,
    isComplete: errors.length === 0 && isComplete,
    totalWeightage: roundedTotal,
    expectedTotalWeightage,
    errors,
  };
}

export function calculateAssessmentContribution(
  component: AssessmentComponentConfig,
  entry: AssessmentScoreEntry | undefined,
  rounding: RoundingPolicy = PROVISIONAL_ACADEMIC_CONFIG.assessments.rounding
): AssessmentContributionResult {
  assertPositiveNumber(component.maxMarks, `${component.id}.maxMarks`);
  assertNonNegativeNumber(component.weightage, `${component.id}.weightage`);

  if (
    !entry ||
    entry.obtainedMarks === null ||
    entry.obtainedMarks === undefined
  ) {
    return {
      componentId: component.id,
      label: component.label,
      type: component.type,
      status: "missing",
      obtainedMarks: null,
      maxMarks: component.maxMarks,
      weightage: component.weightage,
      contribution: null,
      percentage: null,
    };
  }

  const obtained = assertNonNegativeNumber(
    entry.obtainedMarks,
    `${component.id}.obtainedMarks`
  );
  if (obtained > component.maxMarks) {
    throw new AcademicValidationError(
      "INVALID_RANGE",
      `obtainedMarks (${obtained}) for "${component.id}" cannot exceed maxMarks (${component.maxMarks}).`,
      `${component.id}.obtainedMarks`
    );
  }

  const rawRatio = obtained / component.maxMarks;
  const contribution = roundValue(
    rawRatio * component.weightage,
    rounding.decimals,
    rounding.mode
  );
  const percentage = roundValue(
    rawRatio * 100,
    rounding.decimals,
    rounding.mode
  );

  return {
    componentId: component.id,
    label: component.label,
    type: component.type,
    status: "scored",
    obtainedMarks: obtained,
    maxMarks: component.maxMarks,
    weightage: component.weightage,
    contribution,
    percentage,
  };
}

export function calculateWeightedScore(
  components: AssessmentComponentConfig[],
  entries: AssessmentScoreEntry[],
  options: {
    expectedTotalWeightage?: number;
    rounding?: RoundingPolicy;
  } = {}
): WeightedScoreResult {
  const expectedTotalWeightage =
    options.expectedTotalWeightage ??
    PROVISIONAL_ACADEMIC_CONFIG.assessments.expectedTotalWeightage;
  const rounding =
    options.rounding ?? PROVISIONAL_ACADEMIC_CONFIG.assessments.rounding;

  const validation = validateAssessmentConfiguration(
    components,
    expectedTotalWeightage
  );
  if (!validation.isValid) {
    throw new AcademicValidationError(
      "INVALID_CONFIGURATION",
      validation.errors.join(" "),
      "components"
    );
  }

  const entryMap = new Map<string, AssessmentScoreEntry>();
  for (const entry of entries) {
    if (entryMap.has(entry.componentId)) {
      throw new AcademicValidationError(
        "DUPLICATE_IDENTIFIER",
        `Duplicate score entry for component "${entry.componentId}".`,
        "entries"
      );
    }
    entryMap.set(entry.componentId, entry);
  }

  const contributions: AssessmentContributionResult[] = [];
  const missingComponentIds: string[] = [];
  let rawEarned = 0;
  let attemptedMaxWeightage = 0;
  let scoredCount = 0;

  for (const component of components) {
    const result = calculateAssessmentContribution(
      component,
      entryMap.get(component.id),
      rounding
    );
    contributions.push(result);

    if (result.status === "missing") {
      missingComponentIds.push(component.id);
    } else {
      scoredCount += 1;
      attemptedMaxWeightage += component.weightage;
      rawEarned +=
        ((result.obtainedMarks ?? 0) / component.maxMarks) *
        component.weightage;
    }
  }

  const earnedWeightage = roundValue(rawEarned, rounding.decimals, rounding.mode);
  const roundedAttempted = roundValue(
    attemptedMaxWeightage,
    rounding.decimals,
    rounding.mode
  );
  const normalizedPercentageOfAttempted =
    attemptedMaxWeightage === 0
      ? null
      : roundValue(
          (rawEarned / attemptedMaxWeightage) * 100,
          rounding.decimals,
          rounding.mode
        );

  return {
    earnedWeightage,
    attemptedMaxWeightage: roundedAttempted,
    configuredTotalWeightage: validation.totalWeightage,
    normalizedPercentageOfAttempted,
    scoredCount,
    missingComponentIds,
    isComplete: validation.isComplete && missingComponentIds.length === 0,
    contributions,
  };
}

export function calculateRequiredAssessmentScore(
  components: AssessmentComponentConfig[],
  entries: AssessmentScoreEntry[],
  targetComponentId: string,
  targetWeightedTotal: number,
  options: {
    expectedTotalWeightage?: number;
    rounding?: RoundingPolicy;
  } = {}
): RequiredAssessmentScoreResult {
  assertNonNegativeNumber(targetWeightedTotal, "targetWeightedTotal");
  const rounding =
    options.rounding ?? PROVISIONAL_ACADEMIC_CONFIG.assessments.rounding;

  const targetComponent = components.find((c) => c.id === targetComponentId);
  if (!targetComponent) {
    throw new AcademicValidationError(
      "NOT_FOUND",
      `Target assessment component "${targetComponentId}" not found.`,
      "targetComponentId"
    );
  }

  // Exclude targetComponent from existing earned sum so we compute what is needed on it.
  const otherEntries = entries.filter(
    (e) => e.componentId !== targetComponentId
  );
  const currentOther = calculateWeightedScore(
    components,
    otherEntries,
    options
  );

  const rawOtherEarned = currentOther.contributions.reduce((sum, item) => {
    if (item.componentId === targetComponentId || item.status === "missing") {
      return sum;
    }
    return sum + ((item.obtainedMarks ?? 0) / item.maxMarks) * item.weightage;
  }, 0);

  const neededContribution = targetWeightedTotal - rawOtherEarned;
  if (neededContribution <= 0) {
    return {
      targetComponentId,
      targetWeightedTotal,
      requiredContribution: 0,
      requiredRawMarks: 0,
      requiredPercentage: 0,
      maxMarks: targetComponent.maxMarks,
      isAchievable: true,
      alreadyAchieved: true,
    };
  }

  if (targetComponent.weightage === 0) {
    return {
      targetComponentId,
      targetWeightedTotal,
      requiredContribution: roundValue(
        neededContribution,
        rounding.decimals,
        rounding.mode
      ),
      requiredRawMarks: targetComponent.maxMarks,
      requiredPercentage: 100,
      maxMarks: targetComponent.maxMarks,
      isAchievable: false,
      alreadyAchieved: false,
      reason: `Component "${targetComponentId}" has 0 weightage and cannot contribute marks.`,
    };
  }

  const rawRequiredMarks =
    (neededContribution / targetComponent.weightage) * targetComponent.maxMarks;
  const requiredRawMarks = roundValue(
    rawRequiredMarks,
    rounding.decimals,
    rounding.mode
  );
  const requiredPercentage = roundValue(
    (rawRequiredMarks / targetComponent.maxMarks) * 100,
    rounding.decimals,
    rounding.mode
  );
  const isAchievable = rawRequiredMarks <= targetComponent.maxMarks + 1e-9;

  return {
    targetComponentId,
    targetWeightedTotal,
    requiredContribution: roundValue(
      neededContribution,
      rounding.decimals,
      rounding.mode
    ),
    requiredRawMarks,
    requiredPercentage,
    maxMarks: targetComponent.maxMarks,
    isAchievable,
    alreadyAchieved: false,
    reason: isAchievable
      ? undefined
      : `Required marks (${requiredRawMarks}) exceed maximum marks (${targetComponent.maxMarks}).`,
  };
}
