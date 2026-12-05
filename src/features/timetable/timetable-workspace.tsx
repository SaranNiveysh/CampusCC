"use client";

import * as React from "react";
import {
  AlertTriangle,
  CalendarClock,
  Edit3,
  Layers,
  MapPin,
  Plus,
  Trash2,
  UserCheck,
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
  computeWeeklyTimetableHours,
  detectTimetableClashes,
  formatMinutesToTime,
  type TimetableEntryType,
} from "@/lib/academics";
import {
  createTimetableEntry,
  createTimetableSlot,
  deleteTimetableEntry,
  deleteTimetableSlot,
  updateTimetableEntry,
} from "@/lib/repositories/productivity/repository";
import type { TimetableEntryRecord } from "@/lib/repositories/productivity/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAcademicWorkspace } from "@/features/academics/use-academic-workspace";
import { useProductivityWorkspace } from "@/features/productivity/use-productivity-workspace";

type TimetableFilter = "all" | "active" | "ffcs_draft";

interface EntryFormState {
  id: string | null;
  semesterId: string;
  enrolmentId: string;
  courseCode: string;
  courseTitle: string;
  faculty: string;
  room: string;
  slotCode: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  entryType: TimetableEntryType;
  isFfcsDraft: boolean;
}

function createEmptyEntryForm(activeSemesterId: string): EntryFormState {
  return {
    id: null,
    semesterId: activeSemesterId,
    enrolmentId: "",
    courseCode: "",
    courseTitle: "",
    faculty: "",
    room: "",
    slotCode: "",
    dayOfWeek: 1,
    startTime: "09:00",
    endTime: "09:50",
    entryType: "lecture",
    isFfcsDraft: false,
  };
}

export function TimetableWorkspace({ userId }: { userId: string }) {
  const academic = useAcademicWorkspace(userId);
  const productivity = useProductivityWorkspace(userId);

  const [filterMode, setFilterMode] = React.useState<TimetableFilter>("all");
  const [showSunday, setShowSunday] = React.useState(false);
  const [mobileDay, setMobileDay] = React.useState<number>(() => {
    const today = new Date().getDay(); // 0 = Sun .. 6 = Sat
    return today === 0 ? 7 : today;
  });

  const [entryFormOpen, setEntryFormOpen] = React.useState(false);
  const [slotFormOpen, setSlotFormOpen] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const activeSemesterId =
    academic.data?.semesters.find((s) => s.isActive)?.id ??
    academic.data?.semesters[0]?.id ??
    "";

  const [entryForm, setEntryForm] = React.useState<EntryFormState>(() =>
    createEmptyEntryForm("")
  );

  const [slotCode, setSlotCode] = React.useState("");
  const [slotLabel, setSlotLabel] = React.useState("");
  const [slotDay, setSlotDay] = React.useState(1);
  const [slotStart, setSlotStart] = React.useState("09:00");
  const [slotEnd, setSlotEnd] = React.useState("09:50");

  const allEntries = React.useMemo(
    () => productivity.data?.timetableEntries ?? [],
    [productivity.data?.timetableEntries]
  );
  const slots = React.useMemo(
    () => productivity.data?.timetableSlots ?? [],
    [productivity.data?.timetableSlots]
  );
  const enrolments = React.useMemo(
    () => academic.data?.enrolments ?? [],
    [academic.data?.enrolments]
  );

  const filteredEntries = React.useMemo(() => {
    if (filterMode === "active") {
      return allEntries.filter((e) => !e.isFfcsDraft);
    }
    if (filterMode === "ffcs_draft") {
      return allEntries.filter((e) => e.isFfcsDraft);
    }
    return allEntries;
  }, [allEntries, filterMode]);

  const clashes = React.useMemo(
    () => detectTimetableClashes(filteredEntries),
    [filteredEntries]
  );

  const clashingEntryIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const clash of clashes) {
      ids.add(clash.entryAId);
      ids.add(clash.entryBId);
    }
    return ids;
  }, [clashes]);

  const visibleDays = React.useMemo(
    () => WEEKDAY_LABELS.filter((d) => showSunday || d.day <= 6),
    [showSunday]
  );

  if (academic.isLoading || productivity.isLoading) {
    return (
      <PageContainer>
        <LoadingSkeleton variant="page" count={3} />
      </PageContainer>
    );
  }

  if (academic.error || productivity.error || !productivity.data) {
    const message =
      productivity.error instanceof Error
        ? productivity.error.message
        : academic.error instanceof Error
          ? academic.error.message
          : "Unable to load timetable data.";
    return (
      <PageContainer>
        <ErrorState
          title="Unable to load Timetable"
          message={message}
          onRetry={() => {
            void academic.refetch();
            void productivity.refetch();
          }}
        />
      </PageContainer>
    );
  }

  const activeCount = allEntries.filter((e) => !e.isFfcsDraft).length;
  const draftCount = allEntries.filter((e) => e.isFfcsDraft).length;
  const weeklyHours = computeWeeklyTimetableHours(
    allEntries.filter((e) => !e.isFfcsDraft)
  );

  function openCreateEntry(dayOfWeek = 1) {
    setActionError(null);
    setEntryForm({
      ...createEmptyEntryForm(activeSemesterId),
      dayOfWeek,
      isFfcsDraft: filterMode === "ffcs_draft",
    });
    setEntryFormOpen(true);
  }

  function openEditEntry(entry: TimetableEntryRecord) {
    setActionError(null);
    setEntryForm({
      id: entry.id,
      semesterId: entry.semesterId ?? activeSemesterId,
      enrolmentId: entry.enrolmentId ?? "",
      courseCode: entry.courseCode,
      courseTitle: entry.courseTitle,
      faculty: entry.faculty ?? "",
      room: entry.room ?? "",
      slotCode: entry.slotCode ?? "",
      dayOfWeek: entry.dayOfWeek,
      startTime: entry.startTime,
      endTime: entry.endTime,
      entryType: entry.entryType,
      isFfcsDraft: entry.isFfcsDraft,
    });
    setEntryFormOpen(true);
  }

  function handleSelectEnrolment(enrolmentId: string) {
    const found = enrolments.find((e) => e.id === enrolmentId);
    if (!found) {
      setEntryForm((prev) => ({ ...prev, enrolmentId: "" }));
      return;
    }
    setEntryForm((prev) => ({
      ...prev,
      enrolmentId: found.id,
      semesterId: found.semesterId,
      courseCode: found.courseCode,
      courseTitle: found.title,
      faculty: found.faculty ?? prev.faculty,
      slotCode: found.slot ?? prev.slotCode,
    }));
  }

  function handleApplySlotTemplate(slotId: string) {
    const found = slots.find((s) => s.id === slotId);
    if (!found) return;
    setEntryForm((prev) => ({
      ...prev,
      slotCode: found.slotCode,
      dayOfWeek: found.dayOfWeek,
      startTime: found.startTime,
      endTime: found.endTime,
    }));
  }

  async function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setIsSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      const payload = {
        semesterId: entryForm.semesterId || null,
        enrolmentId: entryForm.enrolmentId || null,
        courseCode: entryForm.courseCode,
        courseTitle: entryForm.courseTitle,
        faculty: entryForm.faculty,
        room: entryForm.room,
        slotCode: entryForm.slotCode,
        dayOfWeek: entryForm.dayOfWeek,
        startTime: entryForm.startTime,
        endTime: entryForm.endTime,
        entryType: entryForm.entryType,
        isFfcsDraft: entryForm.isFfcsDraft,
      };
      if (entryForm.id) {
        await updateTimetableEntry(supabase, entryForm.id, payload);
      } else {
        await createTimetableEntry(supabase, payload);
      }
      setEntryFormOpen(false);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save class schedule.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteEntry(entryId: string) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      await deleteTimetableEntry(supabase, entryId);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete class entry.");
    }
  }

  async function handleSaveSlot(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setIsSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      await createTimetableSlot(supabase, {
        slotCode,
        label: slotLabel,
        dayOfWeek: slotDay,
        startTime: slotStart,
        endTime: slotEnd,
      });
      setSlotCode("");
      setSlotLabel("");
      setSlotFormOpen(false);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save slot definition.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteSlot(slotId: string) {
    setActionError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");
      await deleteTimetableSlot(supabase, slotId);
      await productivity.invalidate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete slot definition.");
    }
  }

  function renderEntryCard(entry: TimetableEntryRecord) {
    const hasClash = clashingEntryIds.has(entry.id);
    return (
      <div
        key={entry.id}
        className={`rounded-xl border p-3 transition-colors ${
          hasClash
            ? "border-destructive/60 bg-destructive/5"
            : "border-border bg-card"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-semibold text-primary">
                {entry.courseCode}
              </span>
              {entry.slotCode && (
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  {entry.slotCode}
                </span>
              )}
              {entry.isFfcsDraft && (
                <StatusBadge variant="warning" label="FFCS Draft" />
              )}
              {hasClash && (
                <StatusBadge variant="critical" label="Clash" />
              )}
            </div>
            <p className="mt-1 truncate text-sm font-medium text-foreground">
              {entry.courseTitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => openEditEntry(entry)}
              aria-label={`Edit ${entry.courseCode}`}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleDeleteEntry(entry.id)}
              aria-label={`Delete ${entry.courseCode}`}
              className="rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="font-mono tabular-nums text-foreground">
            {entry.startTime} – {entry.endTime}
          </span>
          <span className="capitalize">{entry.entryType}</span>
          {entry.room && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {entry.room}
            </span>
          )}
          {entry.faculty && (
            <span className="inline-flex items-center gap-1">
              <UserCheck className="h-3 w-3" />
              {entry.faculty}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Timetable & FFCS Planner"
        description="Manage recurring weekly classes, configurable slot definitions, and clash-free FFCS drafts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSlotFormOpen((prev) => !prev)}
            >
              <Layers className="mr-1.5 h-4 w-4" />
              Configure Slots ({slots.length})
            </Button>
            <Button type="button" size="sm" onClick={() => openCreateEntry(1)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Class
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

      {/* Metrics */}
      <ResponsiveContainer columns={4}>
        <MetricCard
          title="Active Classes"
          value={String(activeCount)}
          subtitle="Recurring weekly sessions"
          icon={<CalendarClock className="size-4" />}
        />
        <MetricCard
          title="Weekly Hours"
          value={`${weeklyHours}h`}
          subtitle="Active timetable load"
          icon={<CalendarClock className="size-4" />}
        />
        <MetricCard
          title="FFCS Drafts"
          value={String(draftCount)}
          subtitle="Planned candidate slots"
          icon={<Layers className="size-4" />}
        />
        <MetricCard
          title="Schedule Clashes"
          value={String(clashes.length)}
          subtitle={clashes.length === 0 ? "Clash-free" : "Overlapping intervals"}
          icon={<AlertTriangle className="size-4" />}
          status={{
            variant: clashes.length > 0 ? "critical" : "success",
            label: clashes.length > 0 ? "Action Needed" : "All Clear",
          }}
        />
      </ResponsiveContainer>

      {/* Clash Detection Banner */}
      {clashes.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-destructive/50 bg-destructive/10 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            <div>
              <h2 className="text-sm font-semibold text-destructive">
                {clashes.length} Timetable{" "}
                {clashes.length === 1 ? "Clash" : "Clashes"} Detected
              </h2>
              <ul className="mt-1.5 space-y-1 text-xs text-foreground">
                {clashes.map((clash) => {
                  const dayLabel =
                    WEEKDAY_LABELS.find((d) => d.day === clash.dayOfWeek)?.full ??
                    `Day ${clash.dayOfWeek}`;
                  return (
                    <li key={`${clash.entryAId}-${clash.entryBId}`}>
                      <span className="font-medium">{dayLabel}:</span>{" "}
                      <span className="font-mono">{clash.entryACourseCode}</span>{" "}
                      overlaps with{" "}
                      <span className="font-mono">{clash.entryBCourseCode}</span>{" "}
                      ({formatMinutesToTime(clash.overlapStartMinutes)}–
                      {formatMinutesToTime(clash.overlapEndMinutes)})
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Configurable Slot Definitions Drawer/Card */}
      {slotFormOpen && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <SectionHeader
            title="Configurable Slot Definitions"
            description="Define your own slot codes and timings. CampusCC never hardcodes unverified VIT slot mappings."
          />
          <form
            onSubmit={handleSaveSlot}
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Slot Code
              </label>
              <input
                required
                value={slotCode}
                onChange={(e) => setSlotCode(e.target.value)}
                placeholder="e.g. A1"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Label (optional)
              </label>
              <input
                value={slotLabel}
                onChange={(e) => setSlotLabel(e.target.value)}
                placeholder="Morning theory"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Day
              </label>
              <select
                value={slotDay}
                onChange={(e) => setSlotDay(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                {WEEKDAY_LABELS.map((d) => (
                  <option key={d.day} value={d.day}>
                    {d.full}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Start Time
              </label>
              <input
                type="time"
                required
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                End Time
              </label>
              <input
                type="time"
                required
                value={slotEnd}
                onChange={(e) => setSlotEnd(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={isSaving} className="w-full">
                Save Slot
              </Button>
            </div>
          </form>

          {slots.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {slots.map((slot) => {
                const dayShort =
                  WEEKDAY_LABELS.find((d) => d.day === slot.dayOfWeek)?.short ??
                  "";
                return (
                  <div
                    key={slot.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono font-semibold text-foreground">
                      {slot.slotCode}
                    </span>
                    <span className="text-muted-foreground">
                      {dayShort} {slot.startTime}–{slot.endTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSlot(slot.id)}
                      aria-label={`Delete slot ${slot.slotCode}`}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Add / Edit Timetable Entry Form */}
      {entryFormOpen && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <SectionHeader
            title={entryForm.id ? "Edit Class Schedule" : "Add Class Schedule"}
            description="Link an enrolled course or enter a manual/FFCS candidate course."
          />
          <form onSubmit={handleSaveEntry} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {enrolments.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Link Enrolled Course (optional)
                  </label>
                  <select
                    value={entryForm.enrolmentId}
                    onChange={(e) => handleSelectEnrolment(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Manual / Custom Entry</option>
                    {enrolments.map((enr) => (
                      <option key={enr.id} value={enr.id}>
                        {enr.courseCode} — {enr.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {slots.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Apply Saved Slot (optional)
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => handleApplySlotTemplate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Choose configured slot…</option>
                    {slots.map((slot) => {
                      const dayShort =
                        WEEKDAY_LABELS.find((d) => d.day === slot.dayOfWeek)
                          ?.short ?? "";
                      return (
                        <option key={slot.id} value={slot.id}>
                          {slot.slotCode} ({dayShort} {slot.startTime}–
                          {slot.endTime})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Course Code *
                </label>
                <input
                  required
                  value={entryForm.courseCode}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      courseCode: e.target.value,
                    }))
                  }
                  placeholder="e.g. CSE2001"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Course Title *
                </label>
                <input
                  required
                  value={entryForm.courseTitle}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      courseTitle: e.target.value,
                    }))
                  }
                  placeholder="e.g. Data Structures & Algorithms"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Faculty
                </label>
                <input
                  value={entryForm.faculty}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      faculty: e.target.value,
                    }))
                  }
                  placeholder="Faculty name"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Room / Venue
                </label>
                <input
                  value={entryForm.room}
                  onChange={(e) =>
                    setEntryForm((prev) => ({ ...prev, room: e.target.value }))
                  }
                  placeholder="e.g. AB1-304"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Slot Code
                </label>
                <input
                  value={entryForm.slotCode}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      slotCode: e.target.value,
                    }))
                  }
                  placeholder="e.g. A1+TA1"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Day of Week *
                </label>
                <select
                  value={entryForm.dayOfWeek}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      dayOfWeek: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  {WEEKDAY_LABELS.map((d) => (
                    <option key={d.day} value={d.day}>
                      {d.full}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Type
                </label>
                <select
                  value={entryForm.entryType}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      entryType: e.target.value as TimetableEntryType,
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="lecture">Lecture</option>
                  <option value="lab">Lab</option>
                  <option value="tutorial">Tutorial</option>
                  <option value="project">Project</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Start Time *
                </label>
                <input
                  type="time"
                  required
                  value={entryForm.startTime}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      startTime: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  End Time *
                </label>
                <input
                  type="time"
                  required
                  value={entryForm.endTime}
                  onChange={(e) =>
                    setEntryForm((prev) => ({
                      ...prev,
                      endTime: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-end pb-1.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={entryForm.isFfcsDraft}
                    onChange={(e) =>
                      setEntryForm((prev) => ({
                        ...prev,
                        isFfcsDraft: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-border"
                  />
                  <span>Mark as FFCS Draft</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEntryFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : entryForm.id ? "Update Class" : "Add Class"}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Filter & View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
          {(
            [
              ["all", "All"],
              ["active", "Active"],
              ["ffcs_draft", "FFCS Drafts"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filterMode === mode
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="hidden items-center gap-2 text-xs text-muted-foreground md:inline-flex">
          <input
            type="checkbox"
            checked={showSunday}
            onChange={(e) => setShowSunday(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border"
          />
          Show Sunday
        </label>
      </div>

      {/* Empty State or Schedule Views */}
      {filteredEntries.length === 0 ? (
        <EmptyState
          title="No classes scheduled yet"
          description="Add your recurring weekly classes or create FFCS draft slots to check for timetable clashes."
          action={
            <Button type="button" onClick={() => openCreateEntry(1)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add First Class
            </Button>
          }
        />
      ) : (
        <>
          {/* Mobile Day-by-Day Agenda */}
          <div className="space-y-4 md:hidden">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {WEEKDAY_LABELS.map((day) => {
                const count = filteredEntries.filter(
                  (e) => e.dayOfWeek === day.day
                ).length;
                return (
                  <button
                    key={day.day}
                    type="button"
                    onClick={() => setMobileDay(day.day)}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      mobileDay === day.day
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    {day.short} {count > 0 ? `(${count})` : ""}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {filteredEntries.filter((e) => e.dayOfWeek === mobileDay).length ===
              0 ? (
                <EmptyState
                  title="No classes on this day"
                  description="Tap Add Class to schedule a session for this day."
                />
              ) : (
                filteredEntries
                  .filter((e) => e.dayOfWeek === mobileDay)
                  .map(renderEntryCard)
              )}
            </div>
          </div>

          {/* Desktop Weekly Grid */}
          <div className="hidden gap-3 md:grid md:grid-cols-3 lg:grid-cols-6">
            {visibleDays.map((day) => {
              const dayEntries = filteredEntries.filter(
                (e) => e.dayOfWeek === day.day
              );
              return (
                <div
                  key={day.day}
                  className="flex flex-col rounded-xl border border-border bg-card/60 p-3"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                    <span className="text-sm font-semibold text-foreground">
                      {day.full}
                    </span>
                    <button
                      type="button"
                      onClick={() => openCreateEntry(day.day)}
                      aria-label={`Add class on ${day.full}`}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {dayEntries.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted-foreground">
                        No classes
                      </p>
                    ) : (
                      dayEntries.map(renderEntryCard)
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </PageContainer>
  );
}
