"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  Target,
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
import { Button } from "@/components/ui/button";
import {
  computeGoalProgress,
  summarizeStudyTime,
  toLocalDateKey,
  type StudyGoalPeriod,
  type StudySessionStatus,
} from "@/lib/academics";
import {
  completeStudySession,
  createStudyGoal,
  createStudySession,
  deleteStudyGoal,
  deleteStudySession,
  updateStudyGoal,
  updateStudySession,
} from "@/lib/repositories/productivity/repository";
import type {
  StudyGoalRecord,
  StudySessionRecord,
} from "@/lib/repositories/productivity/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAcademicWorkspace } from "@/features/academics/use-academic-workspace";
import { useProductivityWorkspace } from "@/features/productivity/use-productivity-workspace";

type PlannerView = "daily" | "weekly" | "all";

export function PlannerWorkspace({ userId }: { userId: string }) {
  const academic = useAcademicWorkspace(userId);
  const productivity = useProductivityWorkspace(userId);

  const todayKey = React.useMemo(() => toLocalDateKey(new Date()), []);
  const [viewMode, setViewMode] = React.useState<PlannerView>("daily");
  const [selectedDate, setSelectedDate] = React.useState(todayKey);

  const [goalFormOpen, setGoalFormOpen] = React.useState(false);
  const [sessionFormOpen, setSessionFormOpen] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const activeSemesterId =
    academic.data?.semesters.find((s) => s.isActive)?.id ??
    academic.data?.semesters[0]?.id ??
    "";

  // Goal form state
  const [goalId, setGoalId] = React.useState<string | null>(null);
  const [goalTitle, setGoalTitle] = React.useState("");
  const [goalTargetMinutes, setGoalTargetMinutes] = React.useState("180");
  const [goalPeriod, setGoalPeriod] = React.useState<StudyGoalPeriod>("weekly");
  const [goalEnrolmentId, setGoalEnrolmentId] = React.useState("");

  // Session form state
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [sessionTitle, setSessionTitle] = React.useState("");
  const [sessionDate, setSessionDate] = React.useState(todayKey);
  const [sessionPlannedMinutes, setSessionPlannedMinutes] = React.useState("50");
  const [sessionActualMinutes, setSessionActualMinutes] = React.useState("");
  const [sessionStatus, setSessionStatus] =
    React.useState<StudySessionStatus>("planned");
  const [sessionEnrolmentId, setSessionEnrolmentId] = React.useState("");
  const [sessionGoalId, setSessionGoalId] = React.useState("");
  const [sessionNotes, setSessionNotes] = React.useState("");

  const goals = React.useMemo(
    () => productivity.data?.studyGoals ?? [],
    [productivity.data?.studyGoals]
  );
  const sessions = React.useMemo(
    () => productivity.data?.studySessions ?? [],
    [productivity.data?.studySessions]
  );
  const enrolments = React.useMemo(
    () => academic.data?.enrolments ?? [],
    [academic.data?.enrolments]
  );
  const courseMap = React.useMemo(
    () => new Map(enrolments.map((e) => [e.id, e])),
    [enrolments]
  );

  const visibleSessions = React.useMemo(() => {
    if (viewMode === "all") return sessions;
    if (viewMode === "daily") {
      return sessions.filter((s) => s.scheduledDate === selectedDate);
    }
    // Weekly: +/- 7-day window starting from selectedDate's Monday
    const anchor = new Date(`${selectedDate}T00:00:00`);
    const day = anchor.getDay(); // 0=Sun..6=Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    const monday = new Date(anchor);
    monday.setDate(anchor.getDate() + diffToMon);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const startKey = toLocalDateKey(monday);
    const endKey = toLocalDateKey(sunday);
    return sessions.filter(
      (s) => s.scheduledDate >= startKey && s.scheduledDate <= endKey
    );
  }, [sessions, viewMode, selectedDate]);

  if (academic.isLoading || productivity.isLoading) {
    return (
      <PageContainer>
        <LoadingSkeleton variant="page" count={3} />
      </PageContainer>
    );
  }

  if (academic.error || productivity.error || !productivity.data) {
    return (
      <PageContainer>
        <ErrorState
          title="Unable to load Study Planner"
          message={
            productivity.error instanceof Error
              ? productivity.error.message
              : "Failed to load study planner."
          }
          onRetry={() => {
            void academic.refetch();
            void productivity.refetch();
          }}
        />
      </PageContainer>
    );
  }

  const summary = summarizeStudyTime(sessions);
  const todaySummary = summarizeStudyTime(
    sessions.filter((s) => s.scheduledDate === todayKey)
  );

  function openCreateGoal() {
    setActionError(null);
    setGoalId(null);
    setGoalTitle("");
    setGoalTargetMinutes("180");
    setGoalPeriod("weekly");
    setGoalEnrolmentId("");
    setGoalFormOpen(true);
  }

  function openEditGoal(goal: StudyGoalRecord) {
    setActionError(null);
    setGoalId(goal.id);
    setGoalTitle(goal.title);
    setGoalTargetMinutes(String(goal.targetMinutes));
    setGoalPeriod(goal.period);
    setGoalEnrolmentId(goal.enrolmentId ?? "");
    setGoalFormOpen(true);
  }

  function openCreateSession() {
    setActionError(null);
    setSessionId(null);
    setSessionTitle("");
    setSessionDate(selectedDate);
    setSessionPlannedMinutes("50");
    setSessionActualMinutes("");
    setSessionStatus("planned");
    setSessionEnrolmentId("");
    setSessionGoalId("");
    setSessionNotes("");
    setSessionFormOpen(true);
  }

  function openEditSession(session: StudySessionRecord) {
    setActionError(null);
    setSessionId(session.id);
    setSessionTitle(session.title);
    setSessionDate(session.scheduledDate);
    setSessionPlannedMinutes(String(session.plannedMinutes));
    setSessionActualMinutes(
      session.actualMinutes === null ? "" : String(session.actualMinutes)
    );
    setSessionStatus(session.status);
    setSessionEnrolmentId(session.enrolmentId ?? "");
    setSessionGoalId(session.goalId ?? "");
    setSessionNotes(session.notes ?? "");
    setSessionFormOpen(true);
  }

  async function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setIsSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      const payload = {
        semesterId: activeSemesterId || null,
        enrolmentId: goalEnrolmentId || null,
        title: goalTitle,
        targetMinutes: Number(goalTargetMinutes),
        period: goalPeriod,
        isCompleted: false,
      };
      if (goalId) {
        await updateStudyGoal(supabase, goalId, payload);
      } else {
        await createStudyGoal(supabase, payload);
      }
      setGoalFormOpen(false);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save study goal.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteGoal(id: string) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      await deleteStudyGoal(supabase, id);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete goal.");
    }
  }

  async function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setIsSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      const payload = {
        semesterId: activeSemesterId || null,
        enrolmentId: sessionEnrolmentId || null,
        goalId: sessionGoalId || null,
        title: sessionTitle,
        notes: sessionNotes,
        scheduledDate: sessionDate,
        plannedMinutes: Number(sessionPlannedMinutes),
        actualMinutes:
          sessionActualMinutes.trim() === ""
            ? null
            : Number(sessionActualMinutes),
        status: sessionStatus,
      };
      if (sessionId) {
        await updateStudySession(supabase, sessionId, payload);
      } else {
        await createStudySession(supabase, payload);
      }
      setSessionFormOpen(false);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save study session.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCompleteSession(session: StudySessionRecord) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      const minutes = session.actualMinutes ?? session.plannedMinutes;
      await completeStudySession(supabase, session.id, minutes);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to complete session.");
    }
  }

  async function handleDeleteSession(id: string) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      await deleteStudySession(supabase, id);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete session.");
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Study Planner"
        description="Plan daily and weekly study blocks, link sessions to courses, and track study goal progress."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={openCreateGoal}>
              <Target className="mr-1.5 h-4 w-4" />
              New Goal
            </Button>
            <Button type="button" size="sm" onClick={openCreateSession}>
              <Plus className="mr-1.5 h-4 w-4" />
              Plan Session
            </Button>
          </div>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {actionError}
        </div>
      )}

      <ResponsiveContainer columns={4}>
        <MetricCard
          title="Today's Study"
          value={`${todaySummary.totalActualMinutes}m`}
          subtitle={`${todaySummary.totalPlannedMinutes}m planned today`}
          icon={<Clock className="size-4" />}
        />
        <MetricCard
          title="Total Logged"
          value={`${Math.round((summary.totalActualMinutes / 60) * 10) / 10}h`}
          subtitle={`${summary.completedSessions} of ${summary.totalSessions} sessions`}
          icon={<CheckCircle2 className="size-4" />}
        />
        <MetricCard
          title="Active Goals"
          value={String(goals.length)}
          subtitle="Course & weekly targets"
          icon={<Target className="size-4" />}
        />
        <MetricCard
          title="Completion Rate"
          value={
            summary.completionRatePercentage === null
              ? "—"
              : `${summary.completionRatePercentage}%`
          }
          subtitle="Completed vs planned"
          icon={<CheckCircle2 className="size-4" />}
        />
      </ResponsiveContainer>

      {/* Goal Form */}
      {goalFormOpen && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <SectionHeader
            title={goalId ? "Edit Study Goal" : "New Study Goal"}
            description="Set a target study duration and link sessions to track progress."
          />
          <form
            onSubmit={handleSaveGoal}
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Goal Title *
              </label>
              <input
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g. CAT-2 Algorithms Prep"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Target Minutes *
              </label>
              <input
                type="number"
                min={10}
                max={10080}
                required
                value={goalTargetMinutes}
                onChange={(e) => setGoalTargetMinutes(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Period
              </label>
              <select
                value={goalPeriod}
                onChange={(e) => setGoalPeriod(e.target.value as StudyGoalPeriod)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Course (optional)
              </label>
              <select
                value={goalEnrolmentId}
                onChange={(e) => setGoalEnrolmentId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">General</option>
                {enrolments.map((enr) => (
                  <option key={enr.id} value={enr.id}>
                    {enr.courseCode} — {enr.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setGoalFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : goalId ? "Update Goal" : "Create Goal"}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Session Form */}
      {sessionFormOpen && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <SectionHeader
            title={sessionId ? "Edit Study Session" : "Plan Study Session"}
            description="Schedule a focused study block and log actual duration upon completion."
          />
          <form onSubmit={handleSaveSession} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Session Title *
                </label>
                <input
                  required
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  placeholder="e.g. Solve Graph Traversal Practice Set"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Planned Minutes *
                </label>
                <input
                  type="number"
                  min={5}
                  max={720}
                  required
                  value={sessionPlannedMinutes}
                  onChange={(e) => setSessionPlannedMinutes(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Course (optional)
                </label>
                <select
                  value={sessionEnrolmentId}
                  onChange={(e) => setSessionEnrolmentId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">General</option>
                  {enrolments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.courseCode} — {enr.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Link Goal (optional)
                </label>
                <select
                  value={sessionGoalId}
                  onChange={(e) => setSessionGoalId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">No linked goal</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Status
                </label>
                <select
                  value={sessionStatus}
                  onChange={(e) =>
                    setSessionStatus(e.target.value as StudySessionStatus)
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="skipped">Skipped</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Actual Minutes (optional)
                </label>
                <input
                  type="number"
                  min={0}
                  max={720}
                  value={sessionActualMinutes}
                  onChange={(e) => setSessionActualMinutes(e.target.value)}
                  placeholder="Logged on finish"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Notes
                </label>
                <input
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="Topics, textbook chapters, or problems to cover"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSessionFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : sessionId ? "Update Session" : "Save Session"}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Study Goals Section */}
      <section className="space-y-3">
        <SectionHeader
          title="Study Goals"
          description="Progress updates automatically as linked study sessions are completed."
        />
        {goals.length === 0 ? (
          <EmptyState
            title="No study goals yet"
            description="Create a daily or weekly study goal to track your preparation hours."
            action={
              <Button type="button" variant="outline" onClick={openCreateGoal}>
                <Target className="mr-1.5 h-4 w-4" />
                Create First Goal
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {goals.map((goal) => {
              const progress = computeGoalProgress(goal, sessions);
              const course = goal.enrolmentId
                ? courseMap.get(goal.enrolmentId)
                : undefined;
              return (
                <div
                  key={goal.id}
                  className="rounded-xl border border-border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                          {goal.period}
                        </span>
                        {course && (
                          <span className="font-mono text-xs font-semibold text-primary">
                            {course.courseCode}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-foreground">
                        {goal.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditGoal(goal)}
                        aria-label={`Edit goal ${goal.title}`}
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteGoal(goal.id)}
                        aria-label={`Delete goal ${goal.title}`}
                        className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>
                        {progress.loggedMinutes} / {progress.targetMinutes} min
                      </span>
                      <span className="font-mono font-semibold text-foreground">
                        {progress.progressPercentage}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${progress.progressPercentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Study Sessions Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeader
            title="Study Sessions"
            description="Switch between daily, weekly, or all scheduled sessions."
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-border bg-card p-1">
              {(
                [
                  ["daily", "Daily"],
                  ["weekly", "Weekly"],
                  ["all", "All"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    viewMode === mode
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {viewMode !== "all" && (
              <input
                type="date"
                aria-label="Filter study date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
              />
            )}
          </div>
        </div>

        {visibleSessions.length === 0 ? (
          <EmptyState
            title="No study sessions in this view"
            description="Plan a focused study session for your courses or upcoming exams."
            action={
              <Button type="button" onClick={openCreateSession}>
                <Plus className="mr-1.5 h-4 w-4" />
                Plan Session
              </Button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {visibleSessions.map((session) => {
              const course = session.enrolmentId
                ? courseMap.get(session.enrolmentId)
                : undefined;
              return (
                <div
                  key={session.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {session.scheduledDate}
                      </span>
                      {course && (
                        <span className="font-mono text-xs font-semibold text-primary">
                          {course.courseCode}
                        </span>
                      )}
                      <StatusBadge
                        variant={
                          session.status === "completed"
                            ? "success"
                            : session.status === "in_progress"
                              ? "info"
                              : "warning"
                        }
                        label={session.status.replace("_", " ")}
                      />
                    </div>
                    <p className="text-sm font-semibold text-foreground">
                      {session.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Planned: {session.plannedMinutes} min
                      {session.actualMinutes !== null
                        ? ` · Logged: ${session.actualMinutes} min`
                        : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {session.status !== "completed" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleCompleteSession(session)}
                      >
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                        Complete
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditSession(session)}
                      aria-label={`Edit session ${session.title}`}
                      className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(session.id)}
                      aria-label={`Delete session ${session.title}`}
                      className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </PageContainer>
  );
}
