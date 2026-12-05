import { describe, expect, it } from "vitest";
import {
  AcademicValidationError,
  calculateAssessmentContribution,
  calculateRequiredAssessmentScore,
  calculateWeightedScore,
  validateAssessmentConfiguration,
  type AssessmentComponentConfig,
} from "@/lib/academics";

const SAMPLE_COMPONENTS: AssessmentComponentConfig[] = [
  { id: "cat1", label: "CAT-1", type: "CAT", maxMarks: 50, weightage: 15 },
  { id: "cat2", label: "CAT-2", type: "CAT", maxMarks: 50, weightage: 15 },
  { id: "da1", label: "DA-1", type: "DA", maxMarks: 10, weightage: 10 },
  { id: "quiz", label: "Quiz", type: "QUIZ", maxMarks: 20, weightage: 20 },
  { id: "fat", label: "FAT", type: "FAT", maxMarks: 100, weightage: 40 },
];

describe("Assessment Calculation Engine", () => {
  it("validates complete and incomplete assessment configurations", () => {
    const complete = validateAssessmentConfiguration(SAMPLE_COMPONENTS, 100);
    expect(complete.isValid).toBe(true);
    expect(complete.isComplete).toBe(true);
    expect(complete.totalWeightage).toBe(100);

    const incomplete = validateAssessmentConfiguration(
      SAMPLE_COMPONENTS.slice(0, 3),
      100
    );
    expect(incomplete.isValid).toBe(true);
    expect(incomplete.isComplete).toBe(false);
    expect(incomplete.totalWeightage).toBe(40);
  });

  it("distinguishes missing marks (null/undefined) from actual zero marks", () => {
    const zeroResult = calculateAssessmentContribution(SAMPLE_COMPONENTS[0], {
      componentId: "cat1",
      obtainedMarks: 0,
    });
    expect(zeroResult.status).toBe("scored");
    expect(zeroResult.contribution).toBe(0);
    expect(zeroResult.percentage).toBe(0);

    const missingResult = calculateAssessmentContribution(SAMPLE_COMPONENTS[1], {
      componentId: "cat2",
      obtainedMarks: null,
    });
    expect(missingResult.status).toBe("missing");
    expect(missingResult.contribution).toBeNull();
    expect(missingResult.percentage).toBeNull();

    const weighted = calculateWeightedScore(SAMPLE_COMPONENTS, [
      { componentId: "cat1", obtainedMarks: 0 },
      { componentId: "cat2", obtainedMarks: null },
      { componentId: "da1", obtainedMarks: 10 },
    ]);
    expect(weighted.scoredCount).toBe(2);
    expect(weighted.attemptedMaxWeightage).toBe(25); // 15 + 10 (cat2 excluded)
    expect(weighted.earnedWeightage).toBe(10);
    expect(weighted.normalizedPercentageOfAttempted).toBe(40); // 10 / 25
    expect(weighted.missingComponentIds).toEqual(["cat2", "quiz", "fat"]);
    expect(weighted.isComplete).toBe(false);
  });

  it("computes required assessment score and detects unachievable targets", () => {
    const entries = [
      { componentId: "cat1", obtainedMarks: 40 }, // 12
      { componentId: "cat2", obtainedMarks: 40 }, // 12
      { componentId: "da1", obtainedMarks: 9 }, // 9
      { componentId: "quiz", obtainedMarks: 15 }, // 15 -> total 48/60
    ];

    const target80 = calculateRequiredAssessmentScore(
      SAMPLE_COMPONENTS,
      entries,
      "fat",
      80
    );
    expect(target80.isAchievable).toBe(true);
    expect(target80.requiredContribution).toBe(32);
    expect(target80.requiredRawMarks).toBe(80);
    expect(target80.requiredPercentage).toBe(80);

    const impossible95 = calculateRequiredAssessmentScore(
      SAMPLE_COMPONENTS,
      entries,
      "fat",
      95
    );
    expect(impossible95.isAchievable).toBe(false);
    expect(impossible95.requiredRawMarks).toBe(117.5);
  });

  it("throws validation errors on invalid marks or duplicate components", () => {
    expect(() =>
      calculateWeightedScore(SAMPLE_COMPONENTS, [
        { componentId: "cat1", obtainedMarks: 55 },
      ])
    ).toThrow(AcademicValidationError);

    expect(() =>
      calculateWeightedScore(SAMPLE_COMPONENTS, [
        { componentId: "cat1", obtainedMarks: 30 },
        { componentId: "cat1", obtainedMarks: 35 },
      ])
    ).toThrow(AcademicValidationError);
  });
});
