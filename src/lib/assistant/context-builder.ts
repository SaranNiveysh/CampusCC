import {
  calculateAttendancePercentage,
  calculateSemesterGPA,
  calculateWeightedScore,
  classifyAssignmentBucket,
  classifyAttendanceRisk,
  computeWeeklyTimetableHours,
  summarizeStudyTime,
  type CourseGradeInput,
} from "@/lib/academics";
import { toAcademicRuleConfig } from "@/lib/repositories/academics/repository";
import type { AcademicWorkspaceData } from "@/lib/repositories/academics/types";
import type { ProductivityWorkspaceData } from "@/lib/repositories/productivity/types";
import type {
  AiCitation,
  AiContextScope,
  AiOptInPreferences,
  SanitizedAiContext,
} from "./types";

/**
 * Builds a strictly opt-in, PII-free academic context from user-owned records.
 * Never includes emails, registration numbers, user IDs, or VTOP tokens/passwords.
 */
export function buildSanitizedAiContext(
  optIn: AiOptInPreferences,
  academic: AcademicWorkspaceData,
  productivity: ProductivityWorkspaceData,
  now: Date = new Date()
): SanitizedAiContext {
  const sharedScopes: AiContextScope[] = [];
  const citations: AiCitation[] = [];
  const ruleConfig = toAcademicRuleConfig(academic.configuration);

  const activeSemesterId =
    academic.semesters.find((s) => s.isActive)?.id ??
    academic.semesters[0]?.id ??
    "";
  const enrolments = academic.enrolments.filter(
    (e) => !activeSemesterId || e.semesterId === activeSemesterId
  );

  const context: SanitizedAiContext = {
    sharedScopes,
    citations,
  };

  if (optIn.shareAttendance) {
    sharedScopes.push("attendance");
    context.attendanceSummary = enrolments.map((course) => {
      const pct = calculateAttendancePercentage(
        {
          attendedUnits: course.attendance.attendedUnits,
          conductedUnits: course.attendance.conductedUnits,
          odUnits: course.attendance.odUnits,
        },
        ruleConfig.attendance
      );
      const risk = classifyAttendanceRisk(
        course.attendance,
        ruleConfig.attendance
      );
      citations.push({
        scope: "attendance",
        source: "attendance_records",
        label: `${course.courseCode} Attendance`,
        detail:
          pct.percentage !== null
            ? `${pct.percentage}% (${risk.riskLevel}, OD: ${course.attendance.odUnits})`
            : "No classes recorded",
      });
      return {
        courseCode: course.courseCode,
        percentage: pct.percentage,
        riskLevel: risk.riskLevel,
        odUnits: course.attendance.odUnits,
      };
    });
  }

  if (optIn.shareMarksAndGpa) {
    sharedScopes.push("marks_gpa");
    const gradeInputs: CourseGradeInput[] = enrolments.map((e) => ({
      courseId: e.courseCode,
      credits: e.credits,
      status: e.status,
      score: e.finalScore,
      gradePoint: e.gradePoint,
      projectedScore: e.projectedScore,
    }));
    const semGpa = calculateSemesterGPA(gradeInputs, {
      scale: ruleConfig.grades.scale,
      rounding: ruleConfig.grades.gpaRounding,
    });
    const courses = enrolments
      .filter((e) => e.assessments.length > 0)
      .map((e) => {
      const score = calculateWeightedScore(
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
      );
      return {
        courseCode: e.courseCode,
        earnedWeightage: score.earnedWeightage,
        attemptedWeightage: score.attemptedMaxWeightage,
      };
    });

    citations.push({
      scope: "marks_gpa",
      source: "assessment_marks & course_enrolments",
      label: "Semester GPA & Marks",
      detail:
        semGpa.gpa !== null
          ? `GPA ${semGpa.gpa.toFixed(2)} across ${semGpa.completedCourseCount} completed course(s)`
          : `${courses.length} enrolled course(s), no final GPA yet`,
    });

    context.marksAndGpaSummary = {
      semesterGpa: semGpa.gpa,
      courses,
    };
  }

  if (optIn.shareDeadlines) {
    sharedScopes.push("deadlines");
    const open = productivity.assignments.filter(
      (a) => a.status !== "completed"
    );
    context.deadlinesSummary = open.slice(0, 8).map((a) => {
      const bucket = classifyAssignmentBucket(a, now);
      citations.push({
        scope: "deadlines",
        source: "assignments",
        label: a.title,
        detail: `${bucket} · priority ${a.priority}`,
      });
      return {
        title: a.title,
        dueAt: a.dueAt,
        priority: a.priority,
        bucket,
      };
    });
  }

  if (optIn.shareTimetableAndStudy) {
    sharedScopes.push("timetable_study");
    const weeklyClassHours = computeWeeklyTimetableHours(
      productivity.timetableEntries.filter((e) => !e.isFfcsDraft)
    );
    const study = summarizeStudyTime(productivity.studySessions);
    citations.push({
      scope: "timetable_study",
      source: "timetable_entries & study_sessions",
      label: "Schedule & Study Time",
      detail: `${weeklyClassHours}h/wk classes · ${study.totalActualMinutes}m logged / ${study.totalPlannedMinutes}m planned`,
    });
    context.timetableAndStudySummary = {
      weeklyClassHours,
      loggedStudyMinutes: study.totalActualMinutes,
      plannedStudyMinutes: study.totalPlannedMinutes,
    };
  }

  return context;
}
