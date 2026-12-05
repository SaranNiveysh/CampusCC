import type { SanitizedAiContext } from "./types";

/**
 * Deterministic, offline-capable local advisory responder.
 * Uses strictly the opted-in SanitizedAiContext and never fabricates missing data.
 */
export function generateLocalAdvisoryReply(
  prompt: string,
  context: SanitizedAiContext
): string {
  if (context.sharedScopes.length === 0) {
    return [
      "Local Advisory Mode: No academic context scopes are currently shared.",
      "Enable one or more opt-in toggles (Attendance, Marks & GPA, Deadlines, or Timetable & Study) if you want me to analyze your personal records.",
      `Your question ("${prompt.slice(0, 120)}") can be answered with specific numbers once the relevant scope is opted in.`,
    ].join("\n\n");
  }

  const sections: string[] = [];
  const lower = prompt.toLowerCase();

  if (context.attendanceSummary) {
    const atRisk = context.attendanceSummary.filter(
      (c) => c.riskLevel === "critical" || c.riskLevel === "warning"
    );
    if (context.attendanceSummary.length === 0) {
      sections.push(
        "**Attendance:** No courses with attendance records found in your active semester."
      );
    } else if (atRisk.length > 0) {
      sections.push(
        `**Attendance Alert:** ${atRisk.length} course(s) need attention: ${atRisk
          .map(
            (c) =>
              `${c.courseCode} (${c.percentage ?? 0}%, ${c.riskLevel}, OD: ${c.odUnits})`
          )
          .join("; ")}.`
      );
    } else {
      sections.push(
        `**Attendance:** All ${context.attendanceSummary.length} tracked course(s) are currently above your warning threshold.`
      );
    }
  }

  if (context.deadlinesSummary) {
    const overdue = context.deadlinesSummary.filter(
      (d) => d.bucket === "overdue"
    );
    const dueToday = context.deadlinesSummary.filter(
      (d) => d.bucket === "due_today"
    );
    if (context.deadlinesSummary.length === 0) {
      sections.push("**Deadlines:** You have no open assignments.");
    } else {
      sections.push(
        `**Deadlines:** ${context.deadlinesSummary.length} open task(s) (${overdue.length} overdue, ${dueToday.length} due today). Top item: "${context.deadlinesSummary[0].title}" (${context.deadlinesSummary[0].priority}).`
      );
    }
  }

  if (context.marksAndGpaSummary) {
    const { semesterGpa, courses } = context.marksAndGpaSummary;
    sections.push(
      `**Marks & GPA:** ${
        semesterGpa !== null
          ? `Current semester GPA is ${semesterGpa.toFixed(2)}.`
          : "No completed-course GPA calculated yet."
      } Evaluated assessment data available for ${
        courses.filter((c) => c.attemptedWeightage > 0).length
      } of ${courses.length} course(s).`
    );
  }

  if (context.timetableAndStudySummary) {
    const { weeklyClassHours, loggedStudyMinutes, plannedStudyMinutes } =
      context.timetableAndStudySummary;
    sections.push(
      `**Schedule & Study:** ${weeklyClassHours}h/week scheduled classes; ${loggedStudyMinutes}m logged out of ${plannedStudyMinutes}m planned study.`
    );
  }

  if (lower.includes("focus") || lower.includes("next") || lower.includes("plan")) {
    sections.push(
      "**Suggested Next Step:** Prioritize any overdue/due-today deadlines and critical attendance courses first, then schedule a 50-minute study block in Study Planner."
    );
  }

  return sections.join("\n\n");
}
