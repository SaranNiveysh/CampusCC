import {
  calculateRequiredAssessmentScore,
  calculateWeightedScore,
} from "../assessments/calculations";
import {
  classifyAttendanceRisk,
  simulateAttendance,
} from "../attendance/calculations";
import type { AttendanceRecord } from "../attendance/types";
import {
  PROVISIONAL_ACADEMIC_CONFIG,
  type AcademicRuleConfig,
} from "../config";
import { projectSemesterGPA } from "../grades/calculations";
import type { ConfidenceLevel, PredictionMetadata } from "../shared/types";
import type {
  AcademicProjection,
  AcademicProjectionInput,
  AttendanceScenarioResult,
  GradeOutcomeScenario,
  GradeOutcomeSimulation,
  NamedAttendanceScenario,
  TargetMarksPrediction,
  TargetMarksPredictionInput,
} from "./types";

function buildMeta(params: {
  config: AcademicRuleConfig;
  assumptions: string[];
  limitations: string[];
  confidence: ConfidenceLevel;
  confidenceReason: string;
  lastSyncedAt?: string | null;
}): PredictionMetadata {
  return {
    isProjection: true,
    isGuaranteed: false,
    assumptions: params.assumptions,
    limitations: params.limitations,
    confidence: params.confidence,
    confidenceReason: params.confidenceReason,
    configVersion: params.config.version,
    isProvisionalConfig: params.config.isProvisional,
    lastSyncedAt: params.lastSyncedAt ?? null,
  };
}

export function predictTargetMarks(
  input: TargetMarksPredictionInput,
  config: AcademicRuleConfig = PROVISIONAL_ACADEMIC_CONFIG
): TargetMarksPrediction {
  const result = calculateRequiredAssessmentScore(
    input.components,
    input.entries,
    input.targetComponentId,
    input.targetWeightedTotal,
    {
      expectedTotalWeightage: config.assessments.expectedTotalWeightage,
      rounding: config.assessments.rounding,
    }
  );

  const scoredOtherCount = input.entries.filter(
    (e) =>
      e.componentId !== input.targetComponentId &&
      e.obtainedMarks !== null &&
      e.obtainedMarks !== undefined
  ).length;
  const totalOtherCount = Math.max(0, input.components.length - 1);

  const confidence: ConfidenceLevel =
    scoredOtherCount === totalOtherCount
      ? "high"
      : scoredOtherCount > 0
        ? "medium"
        : "low";

  return {
    result,
    meta: buildMeta({
      config,
      assumptions: [
        `Target total weighted score: ${input.targetWeightedTotal} out of ${config.assessments.expectedTotalWeightage}.`,
        "Configured assessment weightages remain unchanged for the semester.",
      ],
      limitations: [
        "Missing assessment scores are not treated as zero; ungraded components reduce certainty.",
        ...(config.isProvisional
          ? [
              "Assessment configuration is provisional until official VIT Chennai course syllabus weightages are verified.",
            ]
          : []),
      ],
      confidence,
      confidenceReason: `${scoredOtherCount} of ${totalOtherCount} other assessment components have recorded marks.`,
      lastSyncedAt: input.lastSyncedAt,
    }),
  };
}

export function simulateGradeOutcomes(
  scenarios: GradeOutcomeScenario[],
  config: AcademicRuleConfig = PROVISIONAL_ACADEMIC_CONFIG,
  lastSyncedAt: string | null = null
): GradeOutcomeSimulation[] {
  return scenarios.map((scenario) => {
    const projection = projectSemesterGPA(scenario.courses, {
      scale: config.grades.scale,
      rounding: config.grades.gpaRounding,
    });

    const totalRelevantCredits =
      projection.completedCredits + projection.projectedAdditionalCredits;
    const confidence: ConfidenceLevel =
      projection.unprojectedCourseIds.length === 0 && totalRelevantCredits > 0
        ? config.grades.scale.isProvisional
          ? "medium"
          : "high"
        : "low";

    return {
      scenarioId: scenario.scenarioId,
      label: scenario.label,
      projection,
      meta: buildMeta({
        config,
        assumptions: [
          `Uses grade scale "${config.grades.scale.label}".`,
          `Rounding policy: ${config.grades.gpaRounding.mode} (${config.grades.gpaRounding.decimals} decimals).`,
        ],
        limitations: [
          "Relative grading boundaries at VIT Chennai depend on class cohort performance and may shift.",
          ...(projection.unprojectedCourseIds.length > 0
            ? [
                `${projection.unprojectedCourseIds.length} course(s) lack projected scores and are excluded from the denominator.`,
              ]
            : []),
        ],
        confidence,
        confidenceReason: config.grades.scale.isProvisional
          ? "Grade scale is provisional and cohort relative cutoffs are unknown."
          : "All courses have projected scores under a verified grade scale.",
        lastSyncedAt,
      }),
    };
  });
}

export function simulateAttendanceScenarios(
  record: AttendanceRecord,
  scenarios: NamedAttendanceScenario[],
  config: AcademicRuleConfig = PROVISIONAL_ACADEMIC_CONFIG,
  lastSyncedAt: string | null = null
): AttendanceScenarioResult[] {
  return scenarios.map((scenario) => {
    const simulation = simulateAttendance(
      record,
      scenario.input,
      config.attendance
    );

    return {
      scenarioId: scenario.scenarioId,
      label: scenario.label,
      simulation,
      meta: buildMeta({
        config,
        assumptions: [
          `Attendance threshold: ${config.attendance.targetPercentage}%.`,
          `OD policy: "${config.attendance.odPolicy}".`,
        ],
        limitations: [
          "Assumes no unplanned class cancellations or schedule changes.",
          ...(config.attendance.odPolicy === "separate_uncounted"
            ? [
                "On-Duty (OD) units are tracked separately and not added to regular attendance.",
              ]
            : []),
        ],
        confidence: simulation.current.hasClasses ? "high" : "low",
        confidenceReason: simulation.current.hasClasses
          ? "Deterministic unit arithmetic based on current attendance counts."
          : "Zero conducted classes recorded so far.",
        lastSyncedAt,
      }),
    };
  });
}

export function generateAcademicProjection(
  input: AcademicProjectionInput,
  config: AcademicRuleConfig = PROVISIONAL_ACADEMIC_CONFIG
): AcademicProjection {
  const attendanceRisk = input.attendance
    ? classifyAttendanceRisk(input.attendance, config.attendance)
    : null;

  const weightedMarks = input.assessments
    ? calculateWeightedScore(
        input.assessments.components,
        input.assessments.entries,
        {
          expectedTotalWeightage: config.assessments.expectedTotalWeightage,
          rounding: config.assessments.rounding,
        }
      )
    : null;

  const semesterGpaProjection = input.courses
    ? projectSemesterGPA(input.courses, {
        scale: config.grades.scale,
        rounding: config.grades.gpaRounding,
      })
    : null;

  const hasMissingMarks =
    weightedMarks !== null && weightedMarks.missingComponentIds.length > 0;
  const confidence: ConfidenceLevel =
    config.isProvisional || hasMissingMarks ? "medium" : "high";

  return {
    attendanceRisk,
    weightedMarks,
    semesterGpaProjection,
    meta: buildMeta({
      config,
      assumptions: [
        `Attendance threshold: ${config.attendance.targetPercentage}% (OD policy: ${config.attendance.odPolicy}).`,
        `Grade scale: ${config.grades.scale.label}.`,
      ],
      limitations: [
        "Projections are estimates and never guaranteed outcomes.",
        ...(config.isProvisional
          ? [
              "Configuration contains provisional rules pending VIT Chennai policy verification.",
            ]
          : []),
        ...(hasMissingMarks
          ? ["One or more assessment marks are missing and excluded from totals."]
          : []),
      ],
      confidence,
      confidenceReason: config.isProvisional
        ? "Uses provisional academic rule configuration."
        : "Uses verified academic rule configuration.",
      lastSyncedAt: input.lastSyncedAt,
    }),
  };
}
