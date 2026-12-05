"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer as RechartsResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CalendarCheck2,
  ClipboardList,
  Clock,
  GraduationCap,
  Info,
} from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  MetricCard,
  PageContainer,
  PageHeader,
  ResponsiveContainer,
  SectionHeader,
  StatusBadge,
} from "@/components/design-system";
import {
  calculateAttendancePercentage,
  calculateCGPA,
  calculateSemesterGPA,
  calculateWeightedScore,
  computeAssignmentStats,
  computeWeeklyTimetableHours,
  summarizeStudyTime,
  type CourseGradeInput,
} from "@/lib/academics";
import { toAcademicRuleConfig } from "@/lib/repositories/academics/repository";
import { useAcademicWorkspace } from "@/features/academics/use-academic-workspace";
import { useProductivityWorkspace } from "@/features/productivity/use-productivity-workspace";

function InsufficientDataCard({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
      <Info className="h-6 w-6 text-muted-foreground" />
      <p className="mt-2 text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{message}</p>
    </div>
  );
}

export function AnalyticsWorkspace({ userId }: { userId: string }) {
  const academic = useAcademicWorkspace(userId);
  const productivity = useProductivityWorkspace(userId);

  const now = React.useMemo(() => new Date(), []);

  if (academic.isLoading || productivity.isLoading) {
    return (
      <PageContainer>
        <LoadingSkeleton variant="page" count={3} />
      </PageContainer>
    );
  }

  if (
    academic.error ||
    productivity.error ||
    !academic.data ||
    !productivity.data
  ) {
    return (
      <PageContainer>
        <ErrorState
          title="Unable to load Academic Analytics"
          message={
            academic.error instanceof Error
              ? academic.error.message
              : productivity.error instanceof Error
                ? productivity.error.message
                : "Failed to load analytics data."
          }
          onRetry={() => {
            void academic.refetch();
            void productivity.refetch();
          }}
        />
      </PageContainer>
    );
  }

  const { semesters, enrolments, configuration } = academic.data;
  const { timetableEntries, assignments, studySessions } = productivity.data;
  const ruleConfig = toAcademicRuleConfig(configuration);

  // 1. Attendance by Course & Session Trend
  const attendanceByCourse = enrolments
    .filter((e) => e.attendance.conductedUnits > 0)
    .map((e) => {
      const result = calculateAttendancePercentage(
        {
          attendedUnits: e.attendance.attendedUnits,
          conductedUnits: e.attendance.conductedUnits,
          odUnits: e.attendance.odUnits,
        },
        ruleConfig.attendance
      );
      return {
        course: e.courseCode,
        percentage: result.percentage ?? 0,
        target: e.targetAttendancePercentage ?? ruleConfig.attendance.targetPercentage,
      };
    });

  // 2. Semester GPA Progression
  const semesterGpaData = semesters
    .map((sem) => {
      const semEnrolments = enrolments.filter((e) => e.semesterId === sem.id);
      const inputs: CourseGradeInput[] = semEnrolments.map((e) => ({
        courseId: e.courseCode,
        credits: e.credits,
        status: e.status,
        score: e.finalScore,
        gradePoint: e.gradePoint,
        projectedScore: e.projectedScore,
      }));
      const gpaResult = calculateSemesterGPA(inputs, {
        scale: ruleConfig.grades.scale,
        rounding: ruleConfig.grades.gpaRounding,
      });
      return {
        semester: sem.code ?? sem.name,
        gpa: gpaResult.gpa,
        credits: gpaResult.totalCreditsAttempted,
      };
    })
    .filter((row): row is { semester: string; gpa: number; credits: number } =>
      row.gpa !== null
    )
    .reverse();

  const cgpaResult = calculateCGPA(
    semesters.map((s) => ({
      semesterId: s.id,
      courses: enrolments
        .filter((e) => e.semesterId === s.id)
        .map((e) => ({
          courseId: e.courseCode,
          credits: e.credits,
          status: e.status,
          score: e.finalScore,
          gradePoint: e.gradePoint,
          projectedScore: e.projectedScore,
        })),
    })),
    {
      scale: ruleConfig.grades.scale,
      rounding: ruleConfig.grades.gpaRounding,
    }
  );

  // 3. Marks / Assessment Weighted Totals
  const courseMarksData = enrolments
    .filter((e) => e.assessments.length > 0)
    .map((e) => {
      const components = e.assessments.map((a) => ({
        id: a.id,
        label: a.label,
        type: a.componentType,
        maxMarks: a.maxMarks,
        weightage: a.weightage,
      }));
      const entries = e.assessments.map((a) => ({
        componentId: a.id,
        obtainedMarks: a.obtainedMarks,
      }));
      const summary = calculateWeightedScore(components, entries, {
        rounding: ruleConfig.assessments.rounding,
      });
      return {
        course: e.courseCode,
        weightedScore: summary.earnedWeightage,
        evaluatedWeightage: summary.attemptedMaxWeightage,
      };
    })
    .filter((row) => row.evaluatedWeightage > 0);

  // 4. Assignment Stats
  const assignmentStats = computeAssignmentStats(assignments, now);
  const assignmentChartData = [
    { category: "Completed", count: assignmentStats.completed },
    { category: "Upcoming", count: assignmentStats.upcoming + assignmentStats.dueToday },
    { category: "Overdue", count: assignmentStats.overdue },
  ];

  // 5. Study Time by Date (last 7 distinct dates)
  const studySummary = summarizeStudyTime(studySessions);
  const studyByDateMap = new Map<
    string,
    { date: string; planned: number; actual: number }
  >();
  for (const session of studySessions) {
    const existing = studyByDateMap.get(session.scheduledDate) ?? {
      date: session.scheduledDate,
      planned: 0,
      actual: 0,
    };
    if (session.status !== "skipped") {
      existing.planned += session.plannedMinutes;
    }
    if (session.status === "completed") {
      existing.actual += session.actualMinutes ?? session.plannedMinutes;
    }
    studyByDateMap.set(session.scheduledDate, existing);
  }
  const studyTrendData = Array.from(studyByDateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-10);

  // 6. Workload Insights
  const weeklyClassHours = computeWeeklyTimetableHours(
    timetableEntries.filter((e) => !e.isFfcsDraft)
  );
  const activeDeadlinesCount =
    assignmentStats.overdue + assignmentStats.dueToday + assignmentStats.upcoming;
  const totalStudyHours =
    Math.round((studySummary.totalActualMinutes / 60) * 10) / 10;

  return (
    <PageContainer>
      <PageHeader
        title="Academic Analytics"
        description="Real-time trends across attendance, marks, GPA, assignments, and study time."
        actions={<StatusBadge variant="info" label="Actual User Data Only" />}
      />

      <ResponsiveContainer columns={4}>
        <MetricCard
          title="Cumulative CGPA"
          value={cgpaResult.cgpa !== null ? cgpaResult.cgpa.toFixed(2) : "—"}
          subtitle={`${cgpaResult.totalCredits} counted credits`}
          icon={<GraduationCap className="size-4" />}
        />
        <MetricCard
          title="Assignment Completion"
          value={
            assignmentStats.completionRatePercentage !== null
              ? `${assignmentStats.completionRatePercentage}%`
              : "—"
          }
          subtitle={`${assignmentStats.completed}/${assignmentStats.total} completed`}
          icon={<ClipboardList className="size-4" />}
        />
        <MetricCard
          title="Logged Study Time"
          value={`${totalStudyHours}h`}
          subtitle={`${studySummary.completedSessions} completed sessions`}
          icon={<Clock className="size-4" />}
        />
        <MetricCard
          title="Weekly Class Load"
          value={`${weeklyClassHours}h`}
          subtitle={`${activeDeadlinesCount} open deadlines`}
          icon={<CalendarCheck2 className="size-4" />}
        />
      </ResponsiveContainer>

      {/* Workload Insight Banner */}
      <section className="rounded-xl border border-border bg-card p-5">
        <SectionHeader
          title="Workload Insights"
          description="Combined snapshot of class hours, open deadlines, and study pace."
        />
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Scheduled Weekly Classes
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-foreground">
              {weeklyClassHours} hrs/week
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Open Deadlines Pressure
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-foreground">
              {assignmentStats.overdue > 0
                ? `${assignmentStats.overdue} overdue · ${assignmentStats.dueToday + assignmentStats.upcoming} upcoming`
                : `${assignmentStats.dueToday + assignmentStats.upcoming} upcoming`}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Study Plan Adherence
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-foreground">
              {studySummary.completionRatePercentage !== null
                ? `${studySummary.completionRatePercentage}% (${studySummary.totalActualMinutes}/${studySummary.totalPlannedMinutes} min)`
                : "No study sessions logged"}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Chart 1: Attendance by Course */}
        <section
          role="region"
          aria-label="Course attendance percentage chart"
          className="rounded-xl border border-border bg-card p-5"
        >
          <SectionHeader
            title="Attendance by Course"
            description={`Effective attendance % compared against your ${ruleConfig.attendance.targetPercentage}% target.`}
          />
          <div className="mt-4">
            {attendanceByCourse.length === 0 ? (
              <InsufficientDataCard
                title="Insufficient attendance data"
                message="Record conducted classes in Attendance or Academics to view course-wise attendance trends."
              />
            ) : (
              <div className="h-64 w-full">
                <RechartsResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceByCourse}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="course" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} unit="%" />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="percentage"
                      name="Attendance %"
                      fill="var(--color-primary, #10b981)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="target"
                      name="Target %"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </RechartsResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* Chart 2: Semester GPA & Course Marks */}
        <section
          role="region"
          aria-label="GPA and marks progression chart"
          className="rounded-xl border border-border bg-card p-5"
        >
          <SectionHeader
            title="GPA & Marks Progression"
            description="Semester GPA trajectory and evaluated assessment scores."
          />
          <div className="mt-4">
            {semesterGpaData.length > 0 ? (
              <div className="h-64 w-full">
                <RechartsResponsiveContainer width="100%" height="100%">
                  <LineChart data={semesterGpaData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="semester" fontSize={12} />
                    <YAxis domain={[0, 10]} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="gpa"
                      name="Semester GPA"
                      stroke="var(--color-primary, #10b981)"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </RechartsResponsiveContainer>
              </div>
            ) : courseMarksData.length > 0 ? (
              <div className="h-64 w-full">
                <RechartsResponsiveContainer width="100%" height="100%">
                  <BarChart data={courseMarksData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="course" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="weightedScore"
                      name="Weighted Score"
                      fill="var(--color-primary, #10b981)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </RechartsResponsiveContainer>
              </div>
            ) : (
              <InsufficientDataCard
                title="Insufficient marks or GPA data"
                message="Enter final grades or assessment marks in Academics to visualize GPA and marks progression."
              />
            )}
          </div>
        </section>

        {/* Chart 3: Assignment Completion Breakdown */}
        <section
          role="region"
          aria-label="Assignment completion statistics chart"
          className="rounded-xl border border-border bg-card p-5"
        >
          <SectionHeader
            title="Assignment Completion"
            description="Distribution of completed, upcoming, and overdue tasks."
          />
          <div className="mt-4">
            {assignments.length === 0 ? (
              <InsufficientDataCard
                title="No assignments tracked yet"
                message="Create assignments in Assignments & Deadlines to track completion rates."
              />
            ) : (
              <div className="h-64 w-full">
                <RechartsResponsiveContainer width="100%" height="100%">
                  <BarChart data={assignmentChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="category" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Assignments"
                      fill="var(--color-primary, #10b981)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </RechartsResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* Chart 4: Study-Time Analytics */}
        <section
          role="region"
          aria-label="Study time planned versus actual chart"
          className="rounded-xl border border-border bg-card p-5"
        >
          <SectionHeader
            title="Study-Time Analytics"
            description="Planned vs actual logged study minutes across recent dates."
          />
          <div className="mt-4">
            {studyTrendData.length === 0 ? (
              <InsufficientDataCard
                title="No study sessions logged yet"
                message="Plan and complete study sessions in Study Planner to visualize your study hours."
              />
            ) : (
              <div className="h-64 w-full">
                <RechartsResponsiveContainer width="100%" height="100%">
                  <BarChart data={studyTrendData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="date" fontSize={11} />
                    <YAxis fontSize={12} unit="m" />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="planned"
                      name="Planned (min)"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="actual"
                      name="Logged (min)"
                      fill="var(--color-primary, #10b981)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </RechartsResponsiveContainer>
              </div>
            )}
          </div>
        </section>
      </div>

      {enrolments.length === 0 &&
        assignments.length === 0 &&
        studySessions.length === 0 && (
          <EmptyState
            title="Your analytics workspace is waiting for data"
            description="Once you add courses, attendance, assignments, or study sessions, real-time charts will appear here automatically."
            icon={<BarChart3 className="size-5" aria-hidden="true" />}
          />
        )}
    </PageContainer>
  );
}
