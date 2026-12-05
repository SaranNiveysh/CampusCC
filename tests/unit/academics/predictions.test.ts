import { describe, expect, it } from "vitest";
import {
  generateAcademicProjection,
  predictTargetMarks,
  simulateAttendanceScenarios,
  simulateGradeOutcomes,
  type AssessmentComponentConfig,
} from "@/lib/academics";

const COMPONENTS: AssessmentComponentConfig[] = [
  { id: "cat1", label: "CAT-1", type: "CAT", maxMarks: 50, weightage: 15 },
  { id: "cat2", label: "CAT-2", type: "CAT", maxMarks: 50, weightage: 15 },
  { id: "da1", label: "DA-1", type: "DA", maxMarks: 10, weightage: 30 },
  { id: "fat", label: "FAT", type: "FAT", maxMarks: 100, weightage: 40 },
];

describe("Prediction & Simulation Engine", () => {
  it("attaches assumptions, limitations, confidence, configVersion, and lastSyncedAt to target marks predictions", () => {
    const prediction = predictTargetMarks({
      components: COMPONENTS,
      entries: [
        { componentId: "cat1", obtainedMarks: 40 },
        { componentId: "cat2", obtainedMarks: 45 },
        { componentId: "da1", obtainedMarks: 9 },
      ],
      targetComponentId: "fat",
      targetWeightedTotal: 85,
      lastSyncedAt: "2026-12-04T09:30:00Z",
    });

    expect(prediction.result.isAchievable).toBe(true);
    expect(prediction.meta.isProjection).toBe(true);
    expect(prediction.meta.isGuaranteed).toBe(false);
    expect(prediction.meta.confidence).toBe("high");
    expect(prediction.meta.assumptions.length).toBeGreaterThan(0);
    expect(prediction.meta.limitations.length).toBeGreaterThan(0);
    expect(prediction.meta.configVersion).toBe("0.1.0-provisional");
    expect(prediction.meta.isProvisionalConfig).toBe(true);
    expect(prediction.meta.lastSyncedAt).toBe("2026-12-04T09:30:00Z");
  });

  it("simulates grade outcomes and attendance scenarios with full metadata", () => {
    const gradeSims = simulateGradeOutcomes(
      [
        {
          scenarioId: "expected",
          label: "Expected",
          courses: [
            { courseId: "CSE101", credits: 4, status: "in_progress", projectedScore: 88 },
          ],
        },
      ],
      undefined,
      "2026-12-04T09:30:00Z"
    );
    expect(gradeSims[0].projection.projectedGpa).toBe(9);
    expect(gradeSims[0].meta.isGuaranteed).toBe(false);
    expect(gradeSims[0].meta.lastSyncedAt).toBe("2026-12-04T09:30:00Z");

    const attSims = simulateAttendanceScenarios(
      { attendedUnits: 16, conductedUnits: 20 },
      [
        {
          scenarioId: "miss-2",
          label: "Miss next 2 classes",
          input: { additionalMissedUnits: 2 },
        },
      ]
    );
    expect(attSims[0].simulation.projected.percentage).toBe(72.73);
    expect(attSims[0].meta.assumptions.length).toBeGreaterThan(0);
  });

  it("generates unified academic projection", () => {
    const projection = generateAcademicProjection({
      attendance: { attendedUnits: 18, conductedUnits: 20, odUnits: 1 },
      assessments: {
        components: COMPONENTS,
        entries: [{ componentId: "cat1", obtainedMarks: 40 }],
      },
      courses: [
        { courseId: "CSE101", credits: 4, status: "completed", gradePoint: 9 },
      ],
      lastSyncedAt: null,
    });

    expect(projection.attendanceRisk?.riskLevel).toBe("healthy");
    expect(projection.weightedMarks?.missingComponentIds).toEqual([
      "cat2",
      "da1",
      "fat",
    ]);
    expect(projection.semesterGpaProjection?.projectedGpa).toBe(9);
    expect(projection.meta.isGuaranteed).toBe(false);
    expect(projection.meta.isProvisionalConfig).toBe(true);
  });
});
