"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { ErrorState } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import {
  createCourseWithEnrolment,
  createSemester,
} from "@/lib/repositories/academics/repository";
import type { SemesterRecord } from "@/lib/repositories/academics/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface WorkspaceSetupBarProps {
  userId: string;
  semesters: SemesterRecord[];
  selectedSemesterId: string;
  onSelectSemester: (semesterId: string) => void;
  onUpdated: () => Promise<unknown>;
}

export function WorkspaceSetupBar({
  userId,
  semesters,
  selectedSemesterId,
  onSelectSemester,
  onUpdated,
}: WorkspaceSetupBarProps) {
  const [panel, setPanel] = React.useState<"semester" | "course" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [semName, setSemName] = React.useState("");
  const [courseCode, setCourseCode] = React.useState("");
  const [courseTitle, setCourseTitle] = React.useState("");
  const [credits, setCredits] = React.useState("4");
  const [slot, setSlot] = React.useState("");

  async function handleCreateSemester(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      const created = await createSemester(supabase, userId, {
        name: semName,
        isActive: true,
        isCompleted: false,
      });
      setSemName("");
      setPanel(null);
      await onUpdated();
      onSelectSemester(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create semester.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase is not configured.");
      await createCourseWithEnrolment(supabase, userId, {
        semesterId: selectedSemesterId,
        courseCode,
        title: courseTitle,
        credits: Number(credits),
        courseType: "theory",
        slot,
      });
      setCourseCode("");
      setCourseTitle("");
      setSlot("");
      setPanel(null);
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add course.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="semester-select"
            className="text-xs font-medium text-muted-foreground"
          >
            Semester:
          </label>
          <select
            id="semester-select"
            value={selectedSemesterId}
            onChange={(e) => onSelectSemester(e.target.value)}
            disabled={semesters.length === 0}
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {semesters.length === 0 ? (
              <option value="">No semesters yet</option>
            ) : (
              semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setPanel((prev) => (prev === "semester" ? null : "semester"))
            }
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>New Semester</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selectedSemesterId}
            onClick={() =>
              setPanel((prev) => (prev === "course" ? null : "course"))
            }
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Add Course</span>
          </Button>
        </div>
      </div>

      {error ? <ErrorState title="Action failed" message={error} /> : null}

      {panel === "semester" && (
        <form
          onSubmit={handleCreateSemester}
          className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1">
            <label
              htmlFor="new-sem-name"
              className="block text-xs font-medium text-foreground"
            >
              Semester Name
            </label>
            <input
              id="new-sem-name"
              type="text"
              required
              value={semName}
              onChange={(e) => setSemName(e.target.value)}
              placeholder="e.g. Fall Semester 2026-27"
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving..." : "Create Semester"}
          </Button>
        </form>
      )}

      {panel === "course" && (
        <form
          onSubmit={handleCreateCourse}
          className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-4"
        >
          <div className="space-y-1">
            <label
              htmlFor="new-course-code"
              className="block text-xs font-medium text-foreground"
            >
              Course Code
            </label>
            <input
              id="new-course-code"
              type="text"
              required
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="CSE3001"
              className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm uppercase text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <label
              htmlFor="new-course-title"
              className="block text-xs font-medium text-foreground"
            >
              Course Title
            </label>
            <input
              id="new-course-title"
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Software Engineering"
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label
                htmlFor="new-course-credits"
                className="block text-xs font-medium text-foreground"
              >
                Credits
              </label>
              <input
                id="new-course-credits"
                type="number"
                step="0.5"
                min="0"
                max="20"
                required
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-background px-2 font-mono text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="new-course-slot"
                className="block text-xs font-medium text-foreground"
              >
                Slot
              </label>
              <input
                id="new-course-slot"
                type="text"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                placeholder="A1+TA1"
                className="h-9 w-full rounded-lg border border-input bg-background px-2 font-mono text-sm uppercase text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
          <div className="flex justify-end sm:col-span-4">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Adding..." : "Save Course"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
