"use client";

import * as React from "react";
import {
  Award,
  Calculator,
  GraduationCap,
  Plus,
  Sparkles,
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
} from "@/components/design-system";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  calculateCGPA,
  calculateSemesterGPA,
  calculateWeightedScore,
  predictTargetMarks,
  projectSemesterGPA,
  simulateGradeOutcomes,
  type AssessmentComponentConfig,
  type AssessmentScoreEntry,
  type AssessmentType,
  type CourseCompletionStatus,
  type CourseGradeInput,
} from "@/lib/academics";
import {
  createAssessmentComponent,
  deleteAssessmentComponent,
  toAcademicRuleConfig,
  updateEnrolmentOutcome,
  upsertAssessmentMark,
} from "@/lib/repositories/academics/repository";
import type { CourseEnrolmentRecord } from "@/lib/repositories/academics/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAcademicWorkspace } from "./use-academic-workspace";
import { WorkspaceSetupBar } from "./workspace-setup-bar";

function toAssessmentConfigs(
  course: CourseEnrolmentRecord
): AssessmentComponentConfig[] {
  return course.assessments.map((a) => ({
    id: a.id,
    label: a.label,
    type: a.componentType,
    maxMarks: a.maxMarks,
    weightage: a.weightage,
  }));
}

function toAssessmentEntries(
  course: CourseEnrolmentRecord
): AssessmentScoreEntry[] {
  return course.assessments.map((a) => ({
    componentId: a.id,
    obtainedMarks: a.obtainedMarks,
  }));
}

function toCourseGradeInputs(
  enrolments: CourseEnrolmentRecord[]
): CourseGradeInput[] {
  return enrolments.map((e) => ({
    courseId: e.courseCode,
    credits: e.credits,
    status: e.status,
    score: e.finalScore,
    gradePoint: e.gradePoint,
    projectedScore: e.projectedScore,
  }));
}

export function AcademicsWorkspace({ userId }: { userId: string }) {
  const { data, isLoading, error, refetch, invalidate } =
    useAcademicWorkspace(userId);

  const [selectedSemesterId, setSelectedSemesterId] = React.useState("");
  const [actionError, setActionError] = React.useState<string | null>(null);

  // Add component form state
  const [addingForEnrolmentId, setAddingForEnrolmentId] = React.useState<
    string | null
  >(null);
  const [compLabel, setCompLabel] = React.useState("");
  const [compType, setCompType] = React.useState<AssessmentType>("CAT");
  const [compMax, setCompMax] = React.useState("50");
  const [compWeight, setCompWeight] = React.useState("15");
  const [compDue, setCompDue] = React.useState("");

  // Target score calculator state
  const [targetCourseId, setTargetCourseId] = React.useState("");
  const [targetComponentId, setTargetComponentId] = React.useState("");
  const [targetTotal, setTargetTotal] = React.useState("80");

  // Grade scenario simulator state
  const [scenarioBoost, setScenarioBoost] = React.useState(0);

  // Confirm delete component
  const [deleteCompTarget, setDeleteCompTarget] = React.useState<{
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = React.useState(false);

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

  const activeTargetCourseId = semesterEnrolments.some(
    (e) => e.id === targetCourseId
  )
    ? targetCourseId
    : (semesterEnrolments[0]?.id ?? "");
  const targetCourse = semesterEnrolments.find(
    (e) => e.id === activeTargetCourseId
  );
  const activeTargetComponentId =
    targetCourse &&
    targetCourse.assessments.some((a) => a.id === targetComponentId)
      ? targetComponentId
      : (targetCourse?.assessments[0]?.id ?? "");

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
          title="Unable to load academics workspace"
          message={
            error instanceof Error
              ? error.message
              : "Failed to fetch assessment records."
          }
          onRetry={() => void refetch()}
        />
      </PageContainer>
    );
  }

  const ruleConfig = toAcademicRuleConfig(data.configuration);
  const currentCourseInputs = toCourseGradeInputs(semesterEnrolments);
  const semGpa = calculateSemesterGPA(currentCourseInputs, {
    scale: ruleConfig.grades.scale,
    rounding: ruleConfig.grades.gpaRounding,
  });
  const projSemGpa = projectSemesterGPA(currentCourseInputs, {
    scale: ruleConfig.grades.scale,
    rounding: ruleConfig.grades.gpaRounding,
  });

  const historicalInputs = semesters.map((sem) => ({
    semesterId: sem.id,
    courses: toCourseGradeInputs(
      data.enrolments.filter((e) => e.semesterId === sem.id)
    ),
  }));
  const cgpa = calculateCGPA(historicalInputs, {
    scale: ruleConfig.grades.scale,
    rounding: ruleConfig.grades.gpaRounding,
  });

  async function handleAddComponent(e: React.FormEvent, enrolmentId: string) {
    e.preventDefault();
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await createAssessmentComponent(supabase, userId, {
        enrolmentId,
        label: compLabel,
        componentType: compType,
        maxMarks: Number(compMax),
        weightage: Number(compWeight),
        dueDate: compDue,
      });
      setCompLabel("");
      setCompDue("");
      setAddingForEnrolmentId(null);
      await invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to add assessment."
      );
    }
  }

  async function handleSaveMark(
    componentId: string,
    rawValue: string,
    maxMarks: number
  ) {
    setActionError(null);
    const trimmed = rawValue.trim();
    const obtainedMarks = trimmed === "" ? null : Number(trimmed);
    if (
      obtainedMarks !== null &&
      (!Number.isFinite(obtainedMarks) ||
        obtainedMarks < 0 ||
        obtainedMarks > maxMarks)
    ) {
      setActionError(
        `Obtained marks must be between 0 and ${maxMarks} (or blank for missing).`
      );
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await upsertAssessmentMark(supabase, userId, {
        componentId,
        obtainedMarks,
      });
      await invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to save mark."
      );
    }
  }

  async function handleUpdateOutcome(
    course: CourseEnrolmentRecord,
    patch: {
      status?: CourseCompletionStatus;
      gradePoint?: number | null;
      projectedScore?: number | null;
    }
  ) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await updateEnrolmentOutcome(supabase, userId, {
        enrolmentId: course.id,
        status: patch.status ?? course.status,
        finalScore: course.finalScore,
        gradePoint:
          patch.gradePoint !== undefined ? patch.gradePoint : course.gradePoint,
        projectedScore:
          patch.projectedScore !== undefined
            ? patch.projectedScore
            : course.projectedScore,
      });
      await invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update course status."
      );
    }
  }

  async function handleConfirmDeleteComponent() {
    if (!deleteCompTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await deleteAssessmentComponent(supabase, userId, deleteCompTarget.id);
      setDeleteCompTarget(null);
      await invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  // Target score prediction
  let targetPrediction = null;
  if (
    targetCourse &&
    activeTargetComponentId &&
    targetCourse.assessments.some((a) => a.id === activeTargetComponentId)
  ) {
    try {
      targetPrediction = predictTargetMarks(
        {
          components: toAssessmentConfigs(targetCourse),
          entries: toAssessmentEntries(targetCourse),
          targetComponentId: activeTargetComponentId,
          targetWeightedTotal: Number(targetTotal) || 0,
        },
        ruleConfig
      );
    } catch {
      targetPrediction = null;
    }
  }

  // Grade scenario simulation
  const simulatedCourses: CourseGradeInput[] = currentCourseInputs.map((c) => {
    if (c.status !== "in_progress") return c;
    const base = c.projectedScore ?? 75;
    return {
      ...c,
      projectedScore: Math.min(100, Math.max(0, base + scenarioBoost)),
    };
  });
  const [gradeSim] = simulateGradeOutcomes(
    [
      {
        scenarioId: "custom",
        label: "Adjusted Scenario",
        courses: simulatedCourses,
      },
    ],
    ruleConfig
  );

  return (
    <PageContainer className="space-y-7">
      <PageHeader
        title="Academics, Marks & GPA"
        description="Configure course assessments, enter marks, compute semester GPA/CGPA, and run target-score projections."
        badge={
          <StatusBadge
            variant="warning"
            label={
              ruleConfig.isProvisional
                ? `Provisional Rules v${ruleConfig.version}`
                : `Verified v${ruleConfig.version}`
            }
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

      {/* GPA & CGPA KPIs */}
      <ResponsiveContainer columns={3}>
        <MetricCard
          title="Semester GPA"
          value={semGpa.gpa !== null ? semGpa.gpa.toFixed(2) : "—"}
          unit="/ 10.0"
          subtitle={`${semGpa.completedCourseCount} completed · ${semGpa.totalCreditsAttempted} credits`}
          icon={<GraduationCap className="size-4" />}
          status={{
            variant: semGpa.isCompleteSemester ? "success" : "info",
            label: semGpa.isCompleteSemester ? "Completed" : "In Progress",
          }}
        />
        <MetricCard
          title="Cumulative CGPA"
          value={cgpa.cgpa !== null ? cgpa.cgpa.toFixed(2) : "—"}
          unit="/ 10.0"
          subtitle={`Across ${cgpa.semesterCount} semester(s) · ${cgpa.totalCredits} total credits`}
          icon={<Award className="size-4" />}
          status={{
            variant: cgpa.isProvisional ? "warning" : "success",
            label: cgpa.isProvisional ? "Provisional Scale" : "Verified",
          }}
        />
        <MetricCard
          title="Projected Semester GPA"
          value={
            projSemGpa.projectedGpa !== null
              ? projSemGpa.projectedGpa.toFixed(2)
              : "—"
          }
          unit="/ 10.0"
          subtitle={`Includes ${projSemGpa.projectedAdditionalCredits} in-progress credits`}
          icon={<Sparkles className="size-4" />}
          status={{ variant: "warning", label: "Projection" }}
          prediction={{
            assumptions: `Uses ${ruleConfig.grades.scale.label} and your entered projected scores.`,
            limitations:
              "Relative grading cutoffs at VIT Chennai depend on cohort performance and are not guaranteed.",
            lastSyncedAt: "User-entered records",
          }}
        />
      </ResponsiveContainer>

      {semesterEnrolments.length === 0 ? (
        <EmptyState
          title="No courses in this semester"
          description="Add courses above to configure CAT, DA, FAT, or custom assessment components and track GPA."
        />
      ) : (
        <>
          {/* Course-wise Assessment Cards */}
          <section aria-label="Course assessments" className="space-y-4">
            <SectionHeader
              title="Course Assessments & Marks"
              description="Blank marks are treated as missing (never 0). Weightages are user-configured."
            />

            <div className="space-y-4">
              {semesterEnrolments.map((course) => {
                const configs = toAssessmentConfigs(course);
                const entries = toAssessmentEntries(course);
                const weighted =
                  configs.length > 0
                    ? calculateWeightedScore(configs, entries, {
                        expectedTotalWeightage:
                          ruleConfig.assessments.expectedTotalWeightage,
                        rounding: ruleConfig.assessments.rounding,
                      })
                    : null;
                const isAdding = addingForEnrolmentId === course.id;

                return (
                  <article
                    key={course.id}
                    className="space-y-4 rounded-xl border border-border bg-card p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-mono text-xs font-semibold text-primary">
                          {course.courseCode} · {course.credits} credits
                        </p>
                        <h3 className="text-base font-semibold text-foreground">
                          {course.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {weighted ? (
                          <StatusBadge
                            variant={weighted.isComplete ? "success" : "info"}
                            label={`Weighted: ${weighted.earnedWeightage} / ${weighted.attemptedMaxWeightage} (of ${weighted.configuredTotalWeightage})`}
                          />
                        ) : (
                          <StatusBadge
                            variant="info"
                            label="No Components Configured"
                          />
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            setAddingForEnrolmentId(isAdding ? null : course.id)
                          }
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                          <span>Add Component</span>
                        </Button>
                      </div>
                    </div>

                    {/* Course completion status & GPA inputs */}
                    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/40 px-3 py-2 text-xs">
                      <label className="flex items-center gap-1.5">
                        <span className="text-muted-foreground">Status:</span>
                        <select
                          value={course.status}
                          onChange={(e) =>
                            void handleUpdateOutcome(course, {
                              status: e.target.value as CourseCompletionStatus,
                            })
                          }
                          className="h-7 rounded border border-input bg-background px-2 text-xs"
                        >
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="excluded">Excluded</option>
                          <option value="repeated">Repeated</option>
                        </select>
                      </label>

                      {course.status === "completed" ? (
                        <label className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">
                            Grade Point (0-10):
                          </span>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max="10"
                            defaultValue={course.gradePoint ?? ""}
                            onBlur={(e) => {
                              const v =
                                e.target.value.trim() === ""
                                  ? null
                                  : Number(e.target.value);
                              if (v !== course.gradePoint) {
                                void handleUpdateOutcome(course, {
                                  gradePoint: v,
                                });
                              }
                            }}
                            className="h-7 w-16 rounded border border-input bg-background px-2 font-mono text-xs"
                          />
                        </label>
                      ) : course.status === "in_progress" ? (
                        <label className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">
                            Projected Score %:
                          </span>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            defaultValue={course.projectedScore ?? ""}
                            placeholder="e.g. 85"
                            onBlur={(e) => {
                              const v =
                                e.target.value.trim() === ""
                                  ? null
                                  : Number(e.target.value);
                              if (v !== course.projectedScore) {
                                void handleUpdateOutcome(course, {
                                  projectedScore: v,
                                });
                              }
                            }}
                            className="h-7 w-20 rounded border border-input bg-background px-2 font-mono text-xs"
                          />
                        </label>
                      ) : null}
                    </div>

                    {isAdding && (
                      <form
                        onSubmit={(e) => void handleAddComponent(e, course.id)}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-background p-3 sm:grid-cols-5"
                      >
                        <input
                          type="text"
                          required
                          placeholder="Label (e.g. CAT-1)"
                          value={compLabel}
                          onChange={(e) => setCompLabel(e.target.value)}
                          className="h-8 rounded border border-input bg-card px-2 text-xs sm:col-span-2"
                        />
                        <select
                          value={compType}
                          onChange={(e) =>
                            setCompType(e.target.value as AssessmentType)
                          }
                          className="h-8 rounded border border-input bg-card px-2 text-xs"
                        >
                          <option value="CAT">CAT</option>
                          <option value="DA">DA</option>
                          <option value="FAT">FAT</option>
                          <option value="ASSIGNMENT">Assignment</option>
                          <option value="QUIZ">Quiz</option>
                          <option value="CUSTOM">Custom</option>
                        </select>
                        <input
                          type="number"
                          step="0.5"
                          min="1"
                          required
                          placeholder="Max Marks"
                          value={compMax}
                          onChange={(e) => setCompMax(e.target.value)}
                          className="h-8 rounded border border-input bg-card px-2 font-mono text-xs"
                        />
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          required
                          placeholder="Weight %"
                          value={compWeight}
                          onChange={(e) => setCompWeight(e.target.value)}
                          className="h-8 rounded border border-input bg-card px-2 font-mono text-xs"
                        />
                        <div className="flex items-center justify-between gap-2 sm:col-span-5">
                          <input
                            type="date"
                            aria-label="Optional due date"
                            value={compDue}
                            onChange={(e) => setCompDue(e.target.value)}
                            className="h-8 rounded border border-input bg-card px-2 font-mono text-xs"
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() => setAddingForEnrolmentId(null)}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" size="xs">
                              Save Component
                            </Button>
                          </div>
                        </div>
                      </form>
                    )}

                    {course.assessments.length > 0 && (
                      <div className="overflow-x-auto rounded-lg border border-border">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                            <tr>
                              <th className="px-3 py-2 font-medium">
                                Component
                              </th>
                              <th className="px-3 py-2 font-medium">Type</th>
                              <th className="px-3 py-2 font-medium">
                                Weightage
                              </th>
                              <th className="px-3 py-2 font-medium">
                                Obtained / Max
                              </th>
                              <th className="px-3 py-2 font-medium">
                                Contribution
                              </th>
                              <th className="px-3 py-2 text-right font-medium">
                                Action
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {course.assessments.map((comp) => {
                              const contrib = weighted?.contributions.find(
                                (c) => c.componentId === comp.id
                              );
                              return (
                                <tr key={comp.id}>
                                  <td className="px-3 py-2 font-medium">
                                    {comp.label}
                                  </td>
                                  <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                                    {comp.componentType}
                                  </td>
                                  <td className="px-3 py-2 font-mono tabular-nums">
                                    {comp.weightage}%
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        max={comp.maxMarks}
                                        aria-label={`Marks for ${comp.label}`}
                                        defaultValue={
                                          comp.obtainedMarks !== null
                                            ? comp.obtainedMarks
                                            : ""
                                        }
                                        placeholder="Missing"
                                        onBlur={(e) =>
                                          void handleSaveMark(
                                            comp.id,
                                            e.target.value,
                                            comp.maxMarks
                                          )
                                        }
                                        className="h-7 w-20 rounded border border-input bg-background px-2 font-mono text-xs tabular-nums"
                                      />
                                      <span className="font-mono text-muted-foreground">
                                        / {comp.maxMarks}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2 font-mono tabular-nums">
                                    {contrib?.status === "scored" &&
                                    contrib.contribution !== null
                                      ? `${contrib.contribution} / ${comp.weightage}`
                                      : "Missing"}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-xs"
                                      aria-label={`Delete ${comp.label}`}
                                      onClick={() =>
                                        setDeleteCompTarget({
                                          id: comp.id,
                                          label: comp.label,
                                        })
                                      }
                                    >
                                      <Trash2
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Target Score Calculator & Grade Scenario Simulator */}
          <ResponsiveContainer columns={2}>
            <section
              aria-label="Target score calculator"
              className="space-y-4 rounded-xl border border-border bg-card p-5"
            >
              <SectionHeader
                title="Target Score Calculator"
                description="Find the exact score required on a remaining assessment."
              />
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Course</span>
                    <select
                      value={activeTargetCourseId}
                      onChange={(e) => setTargetCourseId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      {semesterEnrolments.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.courseCode}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Target Component</span>
                    <select
                      value={activeTargetComponentId}
                      onChange={(e) => setTargetComponentId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      {(targetCourse?.assessments ?? []).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Target Weighted Total</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={targetTotal}
                      onChange={(e) => setTargetTotal(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs"
                    />
                  </label>
                </div>

                {targetPrediction ? (
                  <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Calculator className="size-3.5" aria-hidden="true" />
                        <span>Required Score:</span>
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-primary">
                        {targetPrediction.result.requiredRawMarks} /{" "}
                        {targetPrediction.result.maxMarks} (
                        {targetPrediction.result.requiredPercentage}%)
                      </span>
                    </div>
                    <StatusBadge
                      variant={
                        targetPrediction.result.isAchievable
                          ? "success"
                          : "critical"
                      }
                      label={
                        targetPrediction.result.alreadyAchieved
                          ? "Already Achieved"
                          : targetPrediction.result.isAchievable
                            ? "Achievable"
                            : "Exceeds Max Marks"
                      }
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {targetPrediction.meta.limitations[0]} (Config v
                      {targetPrediction.meta.configVersion})
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Add at least one assessment component to calculate target
                    marks.
                  </p>
                )}
              </div>
            </section>

            <section
              aria-label="Grade scenario simulator"
              className="space-y-4 rounded-xl border border-border bg-card p-5"
            >
              <SectionHeader
                title="Grade Scenario Simulator"
                description="Shift projected scores for in-progress courses to preview GPA sensitivity."
              />
              <div className="space-y-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-medium">
                    Score Adjustment ({scenarioBoost >= 0 ? "+" : ""}
                    {scenarioBoost} pts)
                  </span>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={1}
                    value={scenarioBoost}
                    onChange={(e) => setScenarioBoost(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </label>

                <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Simulated Semester GPA:
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-primary">
                      {gradeSim.projection.projectedGpa !== null
                        ? gradeSim.projection.projectedGpa.toFixed(2)
                        : "—"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {gradeSim.meta.assumptions[0]}{" "}
                    {gradeSim.meta.limitations[0]}
                  </p>
                </div>
              </div>
            </section>
          </ResponsiveContainer>
        </>
      )}

      <ConfirmDialog
        open={deleteCompTarget !== null}
        title="Delete assessment component?"
        description={`This will remove "${deleteCompTarget?.label ?? ""}" and any recorded marks for it.`}
        isPending={deleting}
        onCancel={() => setDeleteCompTarget(null)}
        onConfirm={() => void handleConfirmDeleteComponent()}
      />
    </PageContainer>
  );
}
