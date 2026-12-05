import {
  calculateAttendancePercentage,
  calculateWeightedScore,
  classifyAttendanceRisk,
  computeAssignmentStats,
  computeWeeklyTimetableHours,
  summarizeStudyTime,
  type AcademicRuleConfig,
} from "@/lib/academics";
import type { CourseEnrolmentRecord } from "@/lib/repositories/academics/types";
import type {
  AssignmentRecord,
  StudySessionRecord,
  TimetableEntryRecord,
} from "@/lib/repositories/productivity/types";

export type InsightSeverity = "info" | "warning" | "critical" | "success";

export interface AcademicInsight {
  id: string;
  category: "attendance" | "marks" | "workload" | "study";
  severity: InsightSeverity;
  title: string;
  summary: string;
  assumptions: string;
  configVersion: string;
  isProvisional: boolean;
  dataFreshness: string;
  insufficientData: boolean;
}

export interface InsightsInput {
  enrolments: CourseEnrolmentRecord[];
  assignments: AssignmentRecord[];
  timetableEntries: TimetableEntryRecord[];
  studySessions: StudySessionRecord[];
  ruleConfig: AcademicRuleConfig;
  now?: Date;
}

export function generateAcademicInsights(
  input: InsightsInput
): AcademicInsight[] {
  const now = input.now ?? new Date();
  const { enrolments, assignments, timetableEntries, studySessions, ruleConfig } =
    input;
  const configVersion = `v${ruleConfig.version} (${ruleConfig.grades.scale.id})`;
  const insights: AcademicInsight[] = [];

  // 1. Attendance Risk & Recovery Insight
  const withConducted = enrolments.filter(
    (e) => e.attendance.conductedUnits > 0
  );
  const latestAttendanceSync = withConducted
    .map((e) => e.attendance.lastSyncedAt)
    .filter((v): v is string => Boolean(v))
    .sort()
    .at(-1);

  if (withConducted.length === 0) {
    insights.push({
      id: "insight-attendance-empty",
      category: "attendance",
      severity: "info",
      title: "Attendance Insights Awaiting Records",
      summary:
        "No conducted class units have been recorded yet for this semester.",
      assumptions: `Target: ${ruleConfig.attendance.targetPercentage}% (+${ruleConfig.attendance.warningBufferPercentage}% warning buffer), OD policy: ${ruleConfig.attendance.odPolicy}.`,
      configVersion,
      isProvisional: ruleConfig.isProvisional,
      dataFreshness: "No attendance records",
      insufficientData: true,
    });
  } else {
    const criticalCourses = withConducted
      .map((c) => ({
        c,
        risk: classifyAttendanceRisk(c.attendance, ruleConfig.attendance),
        pct: calculateAttendancePercentage(
          {
            attendedUnits: c.attendance.attendedUnits,
            conductedUnits: c.attendance.conductedUnits,
            odUnits: c.attendance.odUnits,
          },
          ruleConfig.attendance
        ),
      }))
      .filter((x) => x.risk.riskLevel === "critical");

    if (criticalCourses.length > 0) {
      const top = criticalCourses[0];
      insights.push({
        id: "insight-attendance-critical",
        category: "attendance",
        severity: "critical",
        title: `${criticalCourses.length} Course(s) Below ${ruleConfig.attendance.targetPercentage}% Attendance`,
        summary: `${top.c.courseCode} is at ${top.pct.percentage ?? 0}% and needs ${top.risk.requiredRecoveryClasses ?? 0} consecutive attended unit(s) to recover.`,
        assumptions: `Assumes ${ruleConfig.attendance.targetPercentage}% minimum with OD policy "${ruleConfig.attendance.odPolicy}". Not a guarantee of official VTOP status.`,
        configVersion,
        isProvisional: ruleConfig.isProvisional,
        dataFreshness: latestAttendanceSync ?? "User-entered records",
        insufficientData: false,
      });
    } else {
      insights.push({
        id: "insight-attendance-healthy",
        category: "attendance",
        severity: "success",
        title: "Attendance Above Target Threshold",
        summary: `All ${withConducted.length} tracked course(s) meet your ${ruleConfig.attendance.targetPercentage}% target.`,
        assumptions: `Target: ${ruleConfig.attendance.targetPercentage}%, OD policy: ${ruleConfig.attendance.odPolicy}.`,
        configVersion,
        isProvisional: ruleConfig.isProvisional,
        dataFreshness: latestAttendanceSync ?? "User-entered records",
        insufficientData: false,
      });
    }
  }

  // 2. Marks & Target Scenario Insight
  const scoredCourses = enrolments
    .filter((e) => e.assessments.length > 0)
    .map((e) => ({
      course: e,
      score: calculateWeightedScore(
        e.assessments.map((a) => ({
          id: a.id,
          label: a.label,
          type: a.componentType,
          maxMarks: a.maxMarks,
          weightage: a.weightage,
        })),
        e.assessments.map((a) => ({
          componentId: a.id,
          obtainedMarks: a.obtainedMarks,
        })),
        { rounding: ruleConfig.assessments.rounding }
      ),
    }))
    .filter((x) => x.score.attemptedMaxWeightage > 0);

  if (scoredCourses.length === 0) {
    insights.push({
      id: "insight-marks-empty",
      category: "marks",
      severity: "info",
      title: "Marks & Target Scenarios Pending",
      summary:
        "Add CAT, DA, or FAT marks in Academics to see weighted progress and remaining target scenarios.",
      assumptions: `Provisional grade scale: ${ruleConfig.grades.scale.label}.`,
      configVersion,
      isProvisional: ruleConfig.isProvisional,
      dataFreshness: "No scored assessments",
      insufficientData: true,
    });
  } else {
    const lowest = [...scoredCourses].sort(
      (a, b) =>
        (a.score.normalizedPercentageOfAttempted ?? 100) -
        (b.score.normalizedPercentageOfAttempted ?? 100)
    )[0];
    insights.push({
      id: "insight-marks-progress",
      category: "marks",
      severity:
        (lowest.score.normalizedPercentageOfAttempted ?? 100) < 60
          ? "warning"
          : "info",
      title: `Assessment Pace (${scoredCourses.length} Course(s) Evaluated)`,
      summary: `${lowest.course.courseCode} currently has ${lowest.score.earnedWeightage}/${lowest.score.attemptedMaxWeightage} weighted points (${lowest.score.normalizedPercentageOfAttempted ?? 0}% of attempted weightage).`,
      assumptions:
        "Missing/ungraded components are excluded from attempted weightage (never treated as zero).",
      configVersion,
      isProvisional: ruleConfig.isProvisional,
      dataFreshness: "User-entered marks",
      insufficientData: false,
    });
  }

  // 3. Workload & Deadline Signal
  const assignmentStats = computeAssignmentStats(assignments, now);
  const weeklyHours = computeWeeklyTimetableHours(
    timetableEntries.filter((e) => !e.isFfcsDraft)
  );
  const studySummary = summarizeStudyTime(studySessions);

  if (
    assignmentStats.total === 0 &&
    weeklyHours === 0 &&
    studySummary.totalSessions === 0
  ) {
    insights.push({
      id: "insight-workload-empty",
      category: "workload",
      severity: "info",
      title: "Workload Signals Awaiting Schedule & Tasks",
      summary:
        "Add classes in Timetable, tasks in Assignments, or sessions in Study Planner to surface workload signals.",
      assumptions: "Computed locally from your active timetable, assignments, and study sessions.",
      configVersion,
      isProvisional: ruleConfig.isProvisional,
      dataFreshness: "No productivity records",
      insufficientData: true,
    });
  } else {
    const openCount =
      assignmentStats.overdue +
      assignmentStats.dueToday +
      assignmentStats.upcoming;
    insights.push({
      id: "insight-workload-summary",
      category: "workload",
      severity: assignmentStats.overdue > 0 ? "warning" : "info",
      title:
        assignmentStats.overdue > 0
          ? `${assignmentStats.overdue} Overdue Assignment(s) Need Attention`
          : "Weekly Workload Balance",
      summary: `${weeklyHours}h/week scheduled classes · ${openCount} open deadline(s) (${assignmentStats.dueToday} due today) · ${studySummary.totalActualMinutes}m study logged.`,
      assumptions:
        "Overdue and due-today buckets use your local calendar day and timezone.",
      configVersion,
      isProvisional: ruleConfig.isProvisional,
      dataFreshness: now.toISOString(),
      insufficientData: false,
    });
  }

  return insights;
}
