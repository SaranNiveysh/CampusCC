"use client";

import * as React from "react";
import {
  CalendarCheck2,
  FlaskConical,
  PlusCircle,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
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
  type StatusVariant,
} from "@/components/design-system";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  calculateAttendancePercentage,
  classifyAttendanceRisk,
  simulateAttendance,
  type AttendanceRiskLevel,
} from "@/lib/academics";
import {
  deleteAttendanceSession,
  deleteEnrolment,
  logAttendanceSession,
  toAcademicRuleConfig,
  updateAttendanceBaseline,
  upsertAcademicConfiguration,
} from "@/lib/repositories/academics/repository";
import type {
  AttendanceSessionRecord,
  CourseEnrolmentRecord,
} from "@/lib/repositories/academics/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAcademicWorkspace } from "@/features/academics/use-academic-workspace";
import { WorkspaceSetupBar } from "@/features/academics/workspace-setup-bar";

function riskToBadge(level: AttendanceRiskLevel): {
  variant: StatusVariant;
  label: string;
} {
  switch (level) {
    case "healthy":
      return { variant: "success", label: "Healthy" };
    case "warning":
      return { variant: "warning", label: "Near Threshold" };
    case "critical":
      return { variant: "critical", label: "Shortage Risk" };
    case "insufficient_data":
      return { variant: "info", label: "No Classes" };
  }
}

export function AttendanceWorkspace({ userId }: { userId: string }) {
  const { data, isLoading, error, refetch, invalidate } =
    useAcademicWorkspace(userId);

  const [selectedSemesterId, setSelectedSemesterId] = React.useState("");
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [savingConfig, setSavingConfig] = React.useState(false);

  // Quick session log state
  const [logCourseId, setLogCourseId] = React.useState("");
  const [logDate, setLogDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [logStatus, setLogStatus] = React.useState<"present" | "absent" | "od">(
    "present"
  );
  const [logUnits, setLogUnits] = React.useState("1");
  const [logNotes, setLogNotes] = React.useState("");
  const [logging, setLogging] = React.useState(false);

  // Baseline edit state
  const [editingBaselineId, setEditingBaselineId] = React.useState<
    string | null
  >(null);
  const [baseAttended, setBaseAttended] = React.useState("0");
  const [baseConducted, setBaseConducted] = React.useState("0");
  const [baseOd, setBaseOd] = React.useState("0");
  const [baseHours, setBaseHours] = React.useState("1");

  // Scenario simulator state
  const [simCourseId, setSimCourseId] = React.useState("");
  const [simAttend, setSimAttend] = React.useState(2);
  const [simMiss, setSimMiss] = React.useState(1);
  const [simOd, setSimOd] = React.useState(0);

  // Confirm delete dialog state
  const [confirmTarget, setConfirmTarget] = React.useState<
    | { type: "enrolment"; id: string; label: string }
    | { type: "session"; session: AttendanceSessionRecord }
    | null
  >(null);
  const [deleting, setDeleting] = React.useState(false);

  const semesters = React.useMemo(() => data?.semesters ?? [], [data?.semesters]);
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

  const activeLogCourseId = semesterEnrolments.some((e) => e.id === logCourseId)
    ? logCourseId
    : (semesterEnrolments[0]?.id ?? "");
  const activeSimCourseId = semesterEnrolments.some((e) => e.id === simCourseId)
    ? simCourseId
    : (semesterEnrolments[0]?.id ?? "");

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
          title="Unable to load attendance workspace"
          message={
            error instanceof Error
              ? error.message
              : "Failed to fetch academic records."
          }
          onRetry={() => void refetch()}
        />
      </PageContainer>
    );
  }

  const ruleConfig = toAcademicRuleConfig(data.configuration);

  async function handleThresholdChange(nextTarget: number) {
    if (!data) return;
    setActionError(null);
    setSavingConfig(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await upsertAcademicConfiguration(supabase, userId, {
        ...data.configuration,
        attendanceTargetPercentage: nextTarget,
      });
      await invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update threshold."
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleOdPolicyChange(
    odPolicy: "separate_uncounted" | "count_as_attended" | "count_as_excluded"
  ) {
    if (!data) return;
    setActionError(null);
    setSavingConfig(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await upsertAcademicConfiguration(supabase, userId, {
        ...data.configuration,
        odPolicy,
      });
      await invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update OD policy."
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleLogSession(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setLogging(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await logAttendanceSession(supabase, userId, {
        enrolmentId: activeLogCourseId,
        sessionDate: logDate,
        status: logStatus,
        units: Number(logUnits),
        durationHours: 1,
        notes: logNotes,
      });
      setLogNotes("");
      await invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to log attendance."
      );
    } finally {
      setLogging(false);
    }
  }

  function startEditBaseline(course: CourseEnrolmentRecord) {
    setEditingBaselineId(course.id);
    setBaseAttended(String(course.attendance.attendedUnits));
    setBaseConducted(String(course.attendance.conductedUnits));
    setBaseOd(String(course.attendance.odUnits));
    setBaseHours(String(course.attendance.unitDurationHours));
  }

  async function handleSaveBaseline(e: React.FormEvent, enrolmentId: string) {
    e.preventDefault();
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await updateAttendanceBaseline(supabase, userId, {
        enrolmentId,
        attendedUnits: Number(baseAttended),
        conductedUnits: Number(baseConducted),
        odUnits: Number(baseOd),
        unitDurationHours: Number(baseHours),
      });
      setEditingBaselineId(null);
      await invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update baseline counts."
      );
    }
  }

  async function handleConfirmDelete() {
    if (!confirmTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      if (confirmTarget.type === "enrolment") {
        await deleteEnrolment(supabase, userId, confirmTarget.id);
      } else {
        await deleteAttendanceSession(supabase, userId, confirmTarget.session);
      }
      setConfirmTarget(null);
      await invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  // Aggregate summary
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

  const atRiskCount = semesterEnrolments.filter((c) => {
    const r = classifyAttendanceRisk(c.attendance, ruleConfig.attendance);
    return r.riskLevel === "critical" || r.riskLevel === "warning";
  }).length;

  const allSessions = semesterEnrolments
    .flatMap((c) =>
      c.sessions.map((s) => ({
        ...s,
        courseCode: c.courseCode,
        courseTitle: c.title,
      }))
    )
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));

  const simCourse = semesterEnrolments.find((c) => c.id === activeSimCourseId);
  const simResult = simCourse
    ? simulateAttendance(
        simCourse.attendance,
        {
          additionalAttendedUnits: simAttend,
          additionalMissedUnits: simMiss,
          additionalOdUnits: simOd,
        },
        ruleConfig.attendance
      )
    : null;

  return (
    <PageContainer className="space-y-7">
      <PageHeader
        title="Attendance"
        description="Track regular classes, separate On-Duty (OD) records, safe absences, and recovery plans."
        badge={
          <StatusBadge
            variant="info"
            label={`Target: ${data.configuration.attendanceTargetPercentage}%`}
          />
        }
      />

      <WorkspaceSetupBar
        userId={userId}
        semesters={semesters}
        selectedSemesterId={activeSemesterId}
        onSelectSemester={setSelectedSemesterId}
        onUpdated={invalidate}
      />

      {actionError ? (
        <ErrorState title="Action error" message={actionError} />
      ) : null}

      {/* Configurable Rules Bar */}
      <section
        aria-label="Attendance policy configuration"
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-foreground">
            Threshold:
          </span>
          {[75, 85].map((preset) => (
            <Button
              key={preset}
              type="button"
              size="xs"
              variant={
                data.configuration.attendanceTargetPercentage === preset
                  ? "default"
                  : "outline"
              }
              disabled={savingConfig}
              onClick={() => void handleThresholdChange(preset)}
            >
              {preset}%
            </Button>
          ))}
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Custom:</span>
            <input
              type="number"
              min={0}
              max={100}
              aria-label="Custom attendance threshold percentage"
              defaultValue={data.configuration.attendanceTargetPercentage}
              onBlur={(e) => {
                const v = Number(e.target.value);
                if (
                  Number.isFinite(v) &&
                  v >= 0 &&
                  v <= 100 &&
                  v !== data.configuration.attendanceTargetPercentage
                ) {
                  void handleThresholdChange(v);
                }
              }}
              className="h-7 w-16 rounded-md border border-input bg-background px-2 font-mono text-xs text-foreground"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="od-policy-select"
            className="text-xs font-semibold text-foreground"
          >
            OD Treatment:
          </label>
          <select
            id="od-policy-select"
            value={data.configuration.odPolicy}
            disabled={savingConfig}
            onChange={(e) =>
              void handleOdPolicyChange(
                e.target.value as
                  | "separate_uncounted"
                  | "count_as_attended"
                  | "count_as_excluded"
              )
            }
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
          >
            <option value="separate_uncounted">
              Track Separately (Provisional Default)
            </option>
            <option value="count_as_attended">Count OD as Attended</option>
            <option value="count_as_excluded">
              Exclude OD from Conducted
            </option>
          </select>
        </div>
      </section>

      {/* Summary KPIs */}
      <ResponsiveContainer columns={3}>
        <MetricCard
          title="Overall Attendance"
          value={
            overallAtt.percentage !== null ? `${overallAtt.percentage}%` : "—"
          }
          subtitle={`${overallAtt.effectiveAttendedUnits} of ${overallAtt.effectiveConductedUnits} regular units`}
          icon={<CalendarCheck2 className="size-4" />}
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
          title="On-Duty (OD) Units"
          value={totals.od}
          unit="units"
          subtitle={`Policy: ${data.configuration.odPolicy.replaceAll("_", " ")}`}
          icon={<FlaskConical className="size-4" />}
          status={{ variant: "info", label: "Tracked Separately" }}
        />
        <MetricCard
          title="Courses at Risk"
          value={atRiskCount}
          unit={`of ${semesterEnrolments.length}`}
          subtitle={`Below ${data.configuration.attendanceTargetPercentage + data.configuration.warningBufferPercentage}% warning buffer`}
          icon={<ShieldAlert className="size-4" />}
          status={
            atRiskCount > 0
              ? { variant: "warning", label: "Needs Attention" }
              : { variant: "success", label: "All Clear" }
          }
        />
      </ResponsiveContainer>

      {semesterEnrolments.length === 0 ? (
        <EmptyState
          title="No courses in this semester"
          description="Create a semester and add your courses above to begin tracking attendance, safe absences, and OD records."
        />
      ) : (
        <>
          {/* Course-wise cards */}
          <section aria-labelledby="courses-att-heading" className="space-y-4">
            <SectionHeader
              title="Course-Wise Attendance"
              description="Safe absences and recovery classes computed via the deterministic attendance engine."
            />
            <ResponsiveContainer columns={2}>
              {semesterEnrolments.map((course) => {
                const risk = classifyAttendanceRisk(
                  course.attendance,
                  ruleConfig.attendance
                );
                const att = calculateAttendancePercentage(
                  course.attendance,
                  ruleConfig.attendance
                );
                const badge = riskToBadge(risk.riskLevel);
                const isEditing = editingBaselineId === course.id;

                return (
                  <article
                    key={course.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-card p-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-primary">
                            {course.courseCode}
                            {course.slot ? ` · ${course.slot}` : ""}
                          </p>
                          <h3 className="truncate text-sm font-semibold text-foreground">
                            {course.title}
                          </h3>
                        </div>
                        <StatusBadge
                          variant={badge.variant}
                          label={badge.label}
                        />
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                          {att.percentage !== null ? `${att.percentage}%` : "—"}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {att.effectiveAttendedUnits}/
                          {att.effectiveConductedUnits} units (
                          {att.effectiveAttendedHours}/
                          {att.effectiveConductedHours}h) · OD:{" "}
                          {course.attendance.odUnits}
                        </span>
                      </div>

                      <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                        {risk.riskLevel === "insufficient_data" ? (
                          <span>Log or enter baseline classes to calculate.</span>
                        ) : risk.riskLevel === "critical" ? (
                          <span className="font-medium text-status-critical">
                            {risk.requiredRecoveryClasses !== null
                              ? `Attend next ${risk.requiredRecoveryClasses} consecutive unit(s) to reach ${risk.targetPercentage}%.`
                              : "Recovery to target is mathematically impossible."}
                          </span>
                        ) : (
                          <span>
                            Safe absences remaining:{" "}
                            <strong className="font-mono text-foreground">
                              {risk.safeAbsences ?? 0}
                            </strong>{" "}
                            unit(s) at {risk.targetPercentage}% target.
                          </span>
                        )}
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={(e) => void handleSaveBaseline(e, course.id)}
                          className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-3 sm:grid-cols-4"
                        >
                          <label className="space-y-1 text-[11px]">
                            <span className="text-muted-foreground">
                              Attended
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={baseAttended}
                              onChange={(e) => setBaseAttended(e.target.value)}
                              className="h-8 w-full rounded border border-input bg-card px-2 font-mono text-xs"
                            />
                          </label>
                          <label className="space-y-1 text-[11px]">
                            <span className="text-muted-foreground">
                              Conducted
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={baseConducted}
                              onChange={(e) => setBaseConducted(e.target.value)}
                              className="h-8 w-full rounded border border-input bg-card px-2 font-mono text-xs"
                            />
                          </label>
                          <label className="space-y-1 text-[11px]">
                            <span className="text-muted-foreground">
                              OD Units
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={baseOd}
                              onChange={(e) => setBaseOd(e.target.value)}
                              className="h-8 w-full rounded border border-input bg-card px-2 font-mono text-xs"
                            />
                          </label>
                          <label className="space-y-1 text-[11px]">
                            <span className="text-muted-foreground">
                              Hrs/Unit
                            </span>
                            <input
                              type="number"
                              step="0.5"
                              min="0.5"
                              value={baseHours}
                              onChange={(e) => setBaseHours(e.target.value)}
                              className="h-8 w-full rounded border border-input bg-card px-2 font-mono text-xs"
                            />
                          </label>
                          <div className="col-span-2 flex justify-end gap-2 sm:col-span-4">
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() => setEditingBaselineId(null)}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" size="xs">
                              Save Counts
                            </Button>
                          </div>
                        </form>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          isEditing
                            ? setEditingBaselineId(null)
                            : startEditBaseline(course)
                        }
                      >
                        {isEditing ? "Close Editor" : "Edit Counts"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-label={`Remove ${course.courseCode}`}
                        onClick={() =>
                          setConfirmTarget({
                            type: "enrolment",
                            id: course.id,
                            label: `${course.courseCode} — ${course.title}`,
                          })
                        }
                        className="text-muted-foreground hover:text-status-critical"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </article>
                );
              })}
            </ResponsiveContainer>
          </section>

          {/* Manual Attendance Entry & Scenario Simulator */}
          <ResponsiveContainer columns={2}>
            <section
              aria-label="Manual attendance entry"
              className="space-y-4 rounded-xl border border-border bg-card p-5"
            >
              <SectionHeader
                title="Log Attendance Session"
                description="Record individual classes; OD is tracked separately."
              />
              <form onSubmit={handleLogSession} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-foreground">Course</span>
                    <select
                      value={activeLogCourseId}
                      onChange={(e) => setLogCourseId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      {semesterEnrolments.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.courseCode} — {c.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-foreground">Date</span>
                    <input
                      type="date"
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-foreground">Status</span>
                    <select
                      value={logStatus}
                      onChange={(e) =>
                        setLogStatus(
                          e.target.value as "present" | "absent" | "od"
                        )
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="present">Present</option>
                      <option value="absent">Absent</option>
                      <option value="od">On-Duty (OD)</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-foreground">Units</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={logUnits}
                      onChange={(e) => setLogUnits(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-xs"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-foreground">
                    Notes (optional)
                  </span>
                  <input
                    type="text"
                    value={logNotes}
                    onChange={(e) => setLogNotes(e.target.value)}
                    placeholder="e.g. Lab session / Hackathon OD"
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-xs"
                  />
                </label>
                <Button type="submit" size="sm" disabled={logging}>
                  <PlusCircle className="size-3.5" aria-hidden="true" />
                  <span>{logging ? "Logging..." : "Log Session"}</span>
                </Button>
              </form>
            </section>

            <section
              aria-label="Attendance scenario simulator"
              className="space-y-4 rounded-xl border border-border bg-card p-5"
            >
              <SectionHeader
                title="Attendance Scenario Simulator"
                description="What-if projection using your configured threshold and OD policy."
              />
              <div className="space-y-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-foreground">Course</span>
                  <select
                    value={activeSimCourseId}
                    onChange={(e) => setSimCourseId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                  >
                    {semesterEnrolments.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.courseCode} — {c.title}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 text-xs">
                    <span className="text-muted-foreground">+ Attend</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={simAttend}
                      onChange={(e) =>
                        setSimAttend(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-muted-foreground">+ Miss</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={simMiss}
                      onChange={(e) =>
                        setSimMiss(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-muted-foreground">+ OD</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={simOd}
                      onChange={(e) =>
                        setSimOd(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs"
                    />
                  </label>
                </div>

                {simResult ? (
                  <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Current:</span>
                      <span className="font-mono font-medium tabular-nums">
                        {simResult.current.percentage !== null
                          ? `${simResult.current.percentage}%`
                          : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-foreground">
                        Projected:
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-primary">
                        {simResult.projected.percentage !== null
                          ? `${simResult.projected.percentage}%`
                          : "—"}
                      </span>
                    </div>
                    <p className="pt-1 text-[11px] text-muted-foreground">
                      Projection only (Config v{ruleConfig.version}). OD policy:{" "}
                      {data.configuration.odPolicy}.
                    </p>
                  </div>
                ) : null}
              </div>
            </section>
          </ResponsiveContainer>

          {/* Attendance History */}
          <section aria-labelledby="history-heading" className="space-y-3">
            <SectionHeader
              title="Attendance History"
              description="Recent logged sessions for this semester."
            />
            {allSessions.length === 0 ? (
              <EmptyState
                title="No attendance sessions logged yet"
                description="Use the Log Attendance Session form above to record individual classes."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Course</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Units</th>
                      <th className="px-4 py-2.5 font-medium">Notes</th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {allSessions.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5 font-mono tabular-nums">
                          {s.sessionDate}
                        </td>
                        <td className="px-4 py-2.5 font-medium">
                          {s.courseCode}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge
                            variant={
                              s.status === "present"
                                ? "success"
                                : s.status === "absent"
                                  ? "critical"
                                  : "info"
                            }
                            label={
                              s.status === "present"
                                ? "Present"
                                : s.status === "absent"
                                  ? "Absent"
                                  : "OD"
                            }
                          />
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">
                          {s.units}
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground">
                          {s.notes ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label="Delete session"
                            onClick={() =>
                              setConfirmTarget({ type: "session", session: s })
                            }
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={confirmTarget !== null}
        title={
          confirmTarget?.type === "enrolment"
            ? "Remove course?"
            : "Delete attendance session?"
        }
        description={
          confirmTarget?.type === "enrolment"
            ? `This will remove ${confirmTarget.label} and all its attendance & assessment records for this semester.`
            : "This will remove the selected attendance entry and adjust your course totals."
        }
        isPending={deleting}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </PageContainer>
  );
}
