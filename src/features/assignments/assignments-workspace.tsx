"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Plus,
  RotateCcw,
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
  classifyAssignmentBucket,
  computeAssignmentStats,
  type AssignmentPriority,
  type AssignmentStatus,
} from "@/lib/academics";
import {
  createAssignment,
  deleteAssignment,
  setAssignmentStatus,
  updateAssignment,
} from "@/lib/repositories/productivity/repository";
import type { AssignmentRecord } from "@/lib/repositories/productivity/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAcademicWorkspace } from "@/features/academics/use-academic-workspace";
import { useProductivityWorkspace } from "@/features/productivity/use-productivity-workspace";

type AssignmentTab = "all" | "upcoming" | "overdue" | "completed";

interface AssignmentFormState {
  id: string | null;
  semesterId: string;
  enrolmentId: string;
  title: string;
  description: string;
  dueLocal: string; // YYYY-MM-DDTHH:MM
  priority: AssignmentPriority;
  status: AssignmentStatus;
}

function toLocalDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function defaultDueLocal(): string {
  const next = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  next.setHours(23, 59, 0, 0);
  return toLocalDateTimeInput(next.toISOString());
}

const PRIORITY_BADGE: Record<
  AssignmentPriority,
  { label: string; variant: "info" | "warning" | "critical" }
> = {
  low: { label: "Low", variant: "info" },
  medium: { label: "Medium", variant: "info" },
  high: { label: "High", variant: "warning" },
  urgent: { label: "Urgent", variant: "critical" },
};

export function AssignmentsWorkspace({ userId }: { userId: string }) {
  const academic = useAcademicWorkspace(userId);
  const productivity = useProductivityWorkspace(userId);

  const [tab, setTab] = React.useState<AssignmentTab>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const activeSemesterId =
    academic.data?.semesters.find((s) => s.isActive)?.id ??
    academic.data?.semesters[0]?.id ??
    "";

  const [form, setForm] = React.useState<AssignmentFormState>(() => ({
    id: null,
    semesterId: "",
    enrolmentId: "",
    title: "",
    description: "",
    dueLocal: defaultDueLocal(),
    priority: "medium",
    status: "pending",
  }));

  const assignments = React.useMemo(
    () => productivity.data?.assignments ?? [],
    [productivity.data?.assignments]
  );
  const enrolments = React.useMemo(
    () => academic.data?.enrolments ?? [],
    [academic.data?.enrolments]
  );
  const courseMap = React.useMemo(
    () => new Map(enrolments.map((e) => [e.id, e])),
    [enrolments]
  );

  const now = React.useMemo(() => new Date(), []);
  const stats = React.useMemo(
    () => computeAssignmentStats(assignments, now),
    [assignments, now]
  );

  const filteredAssignments = React.useMemo(() => {
    return assignments.filter((item) => {
      const bucket = classifyAssignmentBucket(item, now);
      if (tab === "all") return true;
      if (tab === "overdue") return bucket === "overdue";
      if (tab === "completed") return bucket === "completed";
      return bucket === "upcoming" || bucket === "due_today";
    });
  }, [assignments, tab, now]);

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
          title="Unable to load Assignments"
          message={
            productivity.error instanceof Error
              ? productivity.error.message
              : "Failed to load assignments."
          }
          onRetry={() => {
            void academic.refetch();
            void productivity.refetch();
          }}
        />
      </PageContainer>
    );
  }

  function openCreate() {
    setActionError(null);
    setForm({
      id: null,
      semesterId: activeSemesterId,
      enrolmentId: "",
      title: "",
      description: "",
      dueLocal: defaultDueLocal(),
      priority: "medium",
      status: "pending",
    });
    setFormOpen(true);
  }

  function openEdit(item: AssignmentRecord) {
    setActionError(null);
    setForm({
      id: item.id,
      semesterId: item.semesterId ?? activeSemesterId,
      enrolmentId: item.enrolmentId ?? "",
      title: item.title,
      description: item.description ?? "",
      dueLocal: toLocalDateTimeInput(item.dueAt),
      priority: item.priority,
      status: item.status,
    });
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setIsSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      const payload = {
        semesterId: form.semesterId || null,
        enrolmentId: form.enrolmentId || null,
        title: form.title,
        description: form.description,
        dueAt: new Date(form.dueLocal).toISOString(),
        priority: form.priority,
        status: form.status,
      };
      if (form.id) {
        await updateAssignment(supabase, form.id, payload);
      } else {
        await createAssignment(supabase, payload);
      }
      setFormOpen(false);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save assignment.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleComplete(item: AssignmentRecord) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      const nextStatus: AssignmentStatus =
        item.status === "completed" ? "pending" : "completed";
      await setAssignmentStatus(supabase, item.id, nextStatus);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update assignment.");
    }
  }

  async function handleDelete(assignmentId: string) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      await deleteAssignment(supabase, assignmentId);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete assignment.");
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Assignments & Deadlines"
        description="Track Digital Assignments (DA), lab submissions, and upcoming deadlines across your courses."
        actions={
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Assignment
          </Button>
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
          title="Total Tasks"
          value={String(stats.total)}
          subtitle={
            stats.completionRatePercentage === null
              ? "No tasks yet"
              : `${stats.completionRatePercentage}% completed`
          }
          icon={<ClipboardList className="size-4" />}
        />
        <MetricCard
          title="Upcoming"
          value={String(stats.upcoming + stats.dueToday)}
          subtitle={`${stats.dueToday} due today`}
          icon={<CalendarClock className="size-4" />}
        />
        <MetricCard
          title="Overdue"
          value={String(stats.overdue)}
          subtitle={stats.overdue > 0 ? "Needs attention" : "All caught up"}
          icon={<AlertCircle className="size-4" />}
          status={{
            variant: stats.overdue > 0 ? "critical" : "success",
            label: stats.overdue > 0 ? "Overdue" : "On Track",
          }}
        />
        <MetricCard
          title="Completed"
          value={String(stats.completed)}
          subtitle="Submitted / finished"
          icon={<CheckCircle2 className="size-4" />}
          status={{ variant: "success", label: "Done" }}
        />
      </ResponsiveContainer>

      {formOpen && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <SectionHeader
            title={form.id ? "Edit Assignment" : "New Assignment"}
            description="Link an enrolled course and set a due date and priority."
          />
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. CSE2001 Digital Assignment 2"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Course (optional)
                </label>
                <select
                  value={form.enrolmentId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, enrolmentId: e.target.value }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">General / Unlinked</option>
                  {enrolments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.courseCode} — {enr.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Due Date & Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.dueLocal}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, dueLocal: e.target.value }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Priority
                </label>
                <select
                  value={form.priority}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      priority: e.target.value as AssignmentPriority,
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      status: e.target.value as AssignmentStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Description / Notes
                </label>
                <input
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Submission portal, rubric notes, or deliverables"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : form.id ? "Save Changes" : "Create Assignment"}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-card p-1 w-fit">
        {(
          [
            ["all", `All (${stats.total})`],
            ["upcoming", `Upcoming (${stats.upcoming + stats.dueToday})`],
            ["overdue", `Overdue (${stats.overdue})`],
            ["completed", `Completed (${stats.completed})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filteredAssignments.length === 0 ? (
        <EmptyState
          title="No assignments in this view"
          description={
            assignments.length === 0
              ? "Add your upcoming DAs, lab records, or project milestones to track deadlines."
              : "Switch tabs or add a new assignment."
          }
          action={
            <Button type="button" onClick={openCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Assignment
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredAssignments.map((item) => {
            const bucket = classifyAssignmentBucket(item, now);
            const course = item.enrolmentId
              ? courseMap.get(item.enrolmentId)
              : undefined;
            const priorityMeta = PRIORITY_BADGE[item.priority];

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {course && (
                      <span className="font-mono text-xs font-semibold text-primary">
                        {course.courseCode}
                      </span>
                    )}
                    <StatusBadge
                      variant={priorityMeta.variant}
                      label={priorityMeta.label}
                    />
                    {bucket === "overdue" && (
                      <StatusBadge variant="critical" label="Overdue" />
                    )}
                    {bucket === "due_today" && (
                      <StatusBadge variant="warning" label="Due Today" />
                    )}
                    {bucket === "completed" && (
                      <StatusBadge variant="success" label="Completed" />
                    )}
                  </div>
                  <h3
                    className={`text-sm font-semibold ${
                      item.status === "completed"
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    }`}
                  >
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-muted-foreground">
                      {item.description}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Due:{" "}
                    <span className="font-mono text-foreground">
                      {new Date(item.dueAt).toLocaleString()}
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={item.status === "completed" ? "outline" : "default"}
                    onClick={() => void handleToggleComplete(item)}
                  >
                    {item.status === "completed" ? (
                      <>
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        Reopen
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                        Complete
                      </>
                    )}
                  </Button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Edit ${item.title}`}
                    className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    aria-label={`Delete ${item.title}`}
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
    </PageContainer>
  );
}
