"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  ClipboardList,
  Clock,
  FlaskConical,
  GraduationCap,
  ShieldAlert,
  ShieldCheck,
  Target,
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
import { Button } from "@/components/ui/button";
import {
  WEEKDAY_LABELS,
  calculateAttendancePercentage,
  calculateCGPA,
  calculateSemesterGPA,
  classifyAssignmentBucket,
  classifyAttendanceRisk,
  computeAssignmentStats,
  computeGoalProgress,
  computeWeeklyTimetableHours,
  summarizeStudyTime,
  toLocalDateKey,
  type CourseGradeInput,
} from "@/lib/academics";
import { generateAcademicInsights } from "@/lib/academics/insights/calculations";
import { writeScopedOfflineSnapshot } from "@/lib/offline/scoped-cache";
import { toAcademicRuleConfig } from "@/lib/repositories/academics/repository";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAcademicWorkspace } from "@/features/academics/use-academic-workspace";
import { WorkspaceSetupBar } from "@/features/academics/workspace-setup-bar";
import { useProductivityWorkspace } from "@/features/productivity/use-productivity-workspace";

export function DashboardWorkspace({ userId }: { userId: string }) {
  const { data, isLoading, error, refetch, invalidate } =
    useAcademicWorkspace(userId);
  const productivity = useProductivityWorkspace(userId);
  const [selectedSemesterId, setSelectedSemesterId] = React.useState("");

  const semesters = React.useMemo(
    () => data?.semesters ?? [],
    [data?.semesters]
  );
  const activeSemesterId =
    selectedSemesterId ||
    semesters.find((s) => s.isActive)?.id ||
    semesters[0]?.id ||
    "";

  const semesterEnrolments = React.useMemo(
    () =>
      (data?.enrolments ?? []).filter(
        (e) => e.semesterId === activeSemesterId
      ),
    [data?.enrolments, activeSemesterId]
  );

  React.useEffect(() => {
    if (!data) return;
    const ruleCfg = toAcademicRuleConfig(data.configuration);
    const openAssignments = (productivity.data?.assignments ?? []).filter(
      (a) => a.status !== "completed"
    ).length;
    const weeklyClassHours = computeWeeklyTimetableHours(
      (productivity.data?.timetableEntries ?? []).filter((e) => !e.isFfcsDraft)
    );
    writeScopedOfflineSnapshot(userId, {
      configVersion: `v${ruleCfg.version}`,
      courseCount: semesterEnrolments.length,
      openAssignmentCount: openAssignments,
      weeklyClassHours,
    });
  }, [
    userId,
    data,
    semesterEnrolments.length,
    productivity.data?.assignments,
    productivity.data?.timetableEntries,
  ]);

  if (isLoading) {
    return (
      <PageContainer>
        <LoadingSkeleton variant="page" count={3} />
      </PageContainer>
    );
  }

  if (error || !data) {
    return (
      <PageContainer>
        <ErrorState
          title="Unable to load your workspace"
          message={
            error instanceof Error
              ? error.message
              : "Failed to load academic records."
          }
          onRetry={() => void refetch()}
        />
      </PageContainer>
    );
  }

  const ruleConfig = toAcademicRuleConfig(data.configuration);

  const totals = semesterEnrolments.reduce(
    (acc, course) => {
      acc.attended += course.attendance.attendedUnits;
      acc.conducted += course.attendance.conductedUnits;
      acc.od += course.attendance.odUnits;
      return acc;
    },
    { attended: 0, conducted: 0, od: 0 }
  );

  const overallAtt = calculateAttendancePercentage(
    {
      attendedUnits: totals.attended,
      conductedUnits: totals.conducted,
      odUnits: totals.od,
    },
    ruleConfig.attendance
  );

  const atRiskCourses = semesterEnrolments
    .map((course) => ({
      course,
      risk: classifyAttendanceRisk(course.attendance, ruleConfig.attendance),
    }))
    .filter(
      ({ risk }) =>
        risk.riskLevel === "critical" || risk.riskLevel === "warning"
    );

  const toGradeInputs = (
    items: typeof semesterEnrolments
  ): CourseGradeInput[] =>
    items.map((e) => ({
      courseId: e.courseCode,
      credits: e.credits,
      status: e.status,
      score: e.finalScore,
      gradePoint: e.gradePoint,
      projectedScore: e.projectedScore,
    }));

  const semGpa = calculateSemesterGPA(toGradeInputs(semesterEnrolments), {
    scale: ruleConfig.grades.scale,
    rounding: ruleConfig.grades.gpaRounding,
  });

  const cgpa = calculateCGPA(
    semesters.map((s) => ({
      semesterId: s.id,
      courses: toGradeInputs(
        data.enrolments.filter((e) => e.semesterId === s.id)
      ),
    })),
    {
      scale: ruleConfig.grades.scale,
      rounding: ruleConfig.grades.gpaRounding,
    }
  );

  const upcomingAssessments = semesterEnrolments
    .flatMap((c) =>
      c.assessments
        .filter((a) => a.dueDate !== null || a.obtainedMarks === null)
        .map((a) => ({
          ...a,
          courseCode: c.courseCode,
        }))
    )
    .sort((a, b) =>
      (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31")
    )
    .slice(0, 5);

  const clientReady = Boolean(createSupabaseBrowserClient());

  const now = new Date();
  const todayIsoWeekday = now.getDay() === 0 ? 7 : now.getDay();
  const todayKey = toLocalDateKey(now);
  const todayLabel =
    WEEKDAY_LABELS.find((d) => d.day === todayIsoWeekday)?.full ?? "Today";

  const prodData = productivity.data;
  const todaysClasses = (prodData?.timetableEntries ?? []).filter(
    (e) => !e.isFfcsDraft && e.dayOfWeek === todayIsoWeekday
  );
  const assignments = prodData?.assignments ?? [];
  const assignmentStats = computeAssignmentStats(assignments, now);
  const actionableDeadlines = assignments
    .filter((a) => a.status !== "completed")
    .slice(0, 5);
  const studyGoals = prodData?.studyGoals ?? [];
  const studySessions = prodData?.studySessions ?? [];
  const todayStudy = summarizeStudyTime(
    studySessions.filter((s) => s.scheduledDate === todayKey)
  );

  const insights = generateAcademicInsights({
    enrolments: semesterEnrolments,
    assignments,
    timetableEntries: prodData?.timetableEntries ?? [],
    studySessions,
    ruleConfig,
    now,
  });

  return (
    <PageContainer className="space-y-7">
      <PageHeader
        title="Command Centre"
        description="Your personal VIT Chennai academic workspace backed by row-level secured records."
        badge={
          <StatusBadge
            variant={clientReady ? "success" : "info"}
            label={
              ruleConfig.isProvisional
                ? `Provisional Rules v${ruleConfig.version}`
                : "Verified Rules"
            }
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/attendance">
              <Button variant="outline" size="sm">
                <CalendarCheck2 className="size-3.5" aria-hidden="true" />
                <span>Attendance</span>
              </Button>
            </Link>
            <Link href="/academics">
              <Button size="sm">
                <GraduationCap className="size-3.5" aria-hidden="true" />
                <span>Marks &amp; GPA</span>
              </Button>
            </Link>
            <Link href="/demo">
              <Button variant="ghost" size="sm">
                <FlaskConical className="size-3.5" aria-hidden="true" />
                <span>Demo Preview</span>
              </Button>
            </Link>
          </div>
        }
      />

      <WorkspaceSetupBar
        userId={userId}
        semesters={semesters}
        selectedSemesterId={activeSemesterId}
        onSelectSemester={setSelectedSemesterId}
        onUpdated={invalidate}
      />

      <section aria-label="Academic overview" className="space-y-4">
        <SectionHeader
          title="Semester Overview"
          description="Live metrics computed from your own database records."
        />
        <ResponsiveContainer columns={3}>
          <MetricCard
            title="Overall Attendance"
            value={
              overallAtt.percentage !== null ? `${overallAtt.percentage}%` : "—"
            }
            subtitle={`${overallAtt.effectiveAttendedUnits} of ${overallAtt.effectiveConductedUnits} regular units · OD: ${totals.od}`}
            icon={<ShieldCheck className="size-4" />}
            status={
              overallAtt.percentage === null
                ? { variant: "info", label: "No Classes" }
                : overallAtt.percentage >=
                    data.configuration.attendanceTargetPercentage
                  ? { variant: "success", label: "On Target" }
                  : { variant: "critical", label: "Below Target" }
            }
          />

          <MetricCard
            title="Semester GPA / CGPA"
            value={semGpa.gpa !== null ? semGpa.gpa.toFixed(2) : "—"}
            unit={cgpa.cgpa !== null ? `CGPA ${cgpa.cgpa.toFixed(2)}` : "/ 10.0"}
            subtitle={`${semGpa.completedCourseCount} completed · ${semesterEnrolments.length} enrolled`}
            icon={<GraduationCap className="size-4" />}
            status={{
              variant: ruleConfig.isProvisional ? "warning" : "success",
              label: ruleConfig.isProvisional ? "Provisional Scale" : "Verified",
            }}
            prediction={{
              assumptions: `Grade scale: ${ruleConfig.grades.scale.label}.`,
              limitations:
                "Incomplete courses are excluded from GPA until marked completed.",
              lastSyncedAt: "User-entered records",
            }}
          />

          <MetricCard
            title="At-Risk Courses"
            value={atRiskCourses.length}
            unit={`of ${semesterEnrolments.length}`}
            subtitle={`Threshold: ${data.configuration.attendanceTargetPercentage}% (+${data.configuration.warningBufferPercentage}% buffer)`}
            icon={<ShieldAlert className="size-4" />}
            status={
              atRiskCourses.length > 0
                ? { variant: "critical", label: "Action Needed" }
                : { variant: "success", label: "All Clear" }
            }
          />
        </ResponsiveContainer>
      </section>

      <ResponsiveContainer columns={2}>
        <section aria-label="At-risk courses" className="space-y-3">
          <SectionHeader
            title="Attendance Risk Watch"
            actions={
              <Link
                href="/attendance"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Open Attendance</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            }
          />
          {atRiskCourses.length === 0 ? (
            <EmptyState
              title="No courses at attendance risk"
              description={
                semesterEnrolments.length === 0
                  ? "Add a semester and courses above to monitor attendance thresholds."
                  : "All enrolled courses are currently above your warning threshold."
              }
            />
          ) : (
            <div className="space-y-2.5">
              {atRiskCourses.map(({ course, risk }) => (
                <div
                  key={course.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-foreground">
                      {course.courseCode}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {risk.riskLevel === "critical" &&
                      risk.requiredRecoveryClasses !== null
                        ? `Attend next ${risk.requiredRecoveryClasses} unit(s) to reach ${risk.targetPercentage}%`
                        : `${risk.safeAbsences ?? 0} safe absence(s) left`}
                    </p>
                  </div>
                  <StatusBadge
                    variant={
                      risk.riskLevel === "critical" ? "critical" : "warning"
                    }
                    label={`${risk.currentPercentage ?? 0}%`}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-label="Pending assessments" className="space-y-3">
          <SectionHeader
            title="Upcoming & Pending Assessments"
            actions={
              <Link
                href="/academics"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Open Marks</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            }
          />
          {upcomingAssessments.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="size-5" aria-hidden="true" />}
              title="No pending assessments"
              description="Add CAT, DA, FAT, or custom assessment components inside Marks & GPA to track them here."
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingAssessments.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {item.courseCode} · {item.label}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Weight: {item.weightage}% · Max: {item.maxMarks}
                      {item.dueDate ? ` · Due: ${item.dueDate}` : ""}
                    </p>
                  </div>
                  <StatusBadge
                    variant={item.obtainedMarks === null ? "warning" : "info"}
                    label={
                      item.obtainedMarks === null
                        ? "Missing Marks"
                        : `${item.obtainedMarks}/${item.maxMarks}`
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </ResponsiveContainer>

      <ResponsiveContainer columns={3}>
        <section aria-label="Today's timetable" className="space-y-3">
          <SectionHeader
            title={`Today's Timetable (${todayLabel})`}
            actions={
              <Link
                href="/timetable"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Open Timetable</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            }
          />
          {todaysClasses.length === 0 ? (
            <EmptyState
              icon={<Clock className="size-5" aria-hidden="true" />}
              title="No classes scheduled today"
              description="Add your recurring weekly classes in Timetable to see today's schedule here."
            />
          ) : (
            <div className="space-y-2.5">
              {todaysClasses.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      <span className="font-mono text-primary">
                        {entry.courseCode}
                      </span>{" "}
                      · {entry.courseTitle}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {entry.startTime}–{entry.endTime}
                      {entry.room ? ` · ${entry.room}` : ""}
                    </p>
                  </div>
                  {entry.slotCode && (
                    <StatusBadge variant="info" label={entry.slotCode} />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-label="Upcoming deadlines" className="space-y-3">
          <SectionHeader
            title="Upcoming & Overdue Deadlines"
            actions={
              <Link
                href="/assignments"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>All ({assignmentStats.total})</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            }
          />
          {actionableDeadlines.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="size-5" aria-hidden="true" />}
              title="No open deadlines"
              description="Track Digital Assignments and lab submissions in Assignments."
            />
          ) : (
            <div className="space-y-2.5">
              {actionableDeadlines.map((item) => {
                const bucket = classifyAssignmentBucket(item, now);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {item.title}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        Due: {new Date(item.dueAt).toLocaleDateString()}
                      </p>
                    </div>
                    <StatusBadge
                      variant={
                        bucket === "overdue"
                          ? "critical"
                          : bucket === "due_today"
                            ? "warning"
                            : "info"
                      }
                      label={
                        bucket === "overdue"
                          ? "Overdue"
                          : bucket === "due_today"
                            ? "Due Today"
                            : item.priority
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section aria-label="Study goals and today's focus" className="space-y-3">
          <SectionHeader
            title="Study Goals & Today's Focus"
            actions={
              <Link
                href="/planner"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Open Planner</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            }
          />
          <div className="rounded-xl border border-border bg-card p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Today&apos;s Study Progress
            </p>
            <p className="mt-1 font-mono text-base font-semibold text-foreground">
              {todayStudy.totalActualMinutes}m logged ·{" "}
              {todayStudy.totalPlannedMinutes}m planned
            </p>
          </div>
          {studyGoals.length === 0 ? (
            <EmptyState
              icon={<Target className="size-5" aria-hidden="true" />}
              title="No active study goals"
              description="Set weekly study targets in Study Planner to track preparation progress."
            />
          ) : (
            <div className="space-y-2.5">
              {studyGoals.slice(0, 3).map((goal) => {
                const progress = computeGoalProgress(goal, studySessions);
                return (
                  <div
                    key={goal.id}
                    className="rounded-xl border border-border bg-card p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-foreground">
                        {goal.title}
                      </span>
                      <span className="font-mono text-primary">
                        {progress.progressPercentage}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${progress.progressPercentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </ResponsiveContainer>

      <section aria-label="Smart academic insights" className="space-y-3">
        <SectionHeader
          title="Smart Academic Insights"
          description="Transparent signals with explicit assumptions, rule version, and data freshness."
          actions={
            <Link
              href="/assistant"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Ask AI Assistant</span>
              <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          }
        />
        <ResponsiveContainer columns={3}>
          {insights.map((insight) => (
            <div
              key={insight.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge
                    variant={insight.severity}
                    label={
                      insight.insufficientData
                        ? "Insufficient Data"
                        : insight.category
                    }
                  />
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {insight.configVersion}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-foreground">
                  {insight.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {insight.summary}
                </p>
              </div>
              <div className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">
                <p>{insight.assumptions}</p>
                <p className="mt-0.5 font-mono text-[10px]">
                  Freshness: {insight.dataFreshness}
                </p>
              </div>
            </div>
          ))}
        </ResponsiveContainer>
      </section>
    </PageContainer>
  );
}
