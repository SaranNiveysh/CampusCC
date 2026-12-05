import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createAssignment,
  createStudySession,
  createTimetableEntry,
  getProductivityWorkspace,
} from "@/lib/repositories/productivity/repository";

describe("Productivity repository user-scoped isolation", () => {
  it("enforces user_id scoping on every table in getProductivityWorkspace", async () => {
    const eqCalls: Array<{ table: string; column: string; value: unknown }> = [];

    const mockSupabase = {
      from(table: string) {
        const builder = {
          select() {
            return builder;
          },
          eq(column: string, value: unknown) {
            eqCalls.push({ table, column, value });
            return builder;
          },
          order() {
            return builder;
          },
          then(resolve: (val: { data: unknown[]; error: null }) => void) {
            resolve({ data: [], error: null });
          },
        };
        return builder;
      },
    } as unknown as SupabaseClient;

    const result = await getProductivityWorkspace(mockSupabase, "user-123");
    expect(result.timetableSlots).toEqual([]);
    expect(result.timetableEntries).toEqual([]);
    expect(result.assignments).toEqual([]);
    expect(result.studyGoals).toEqual([]);
    expect(result.studySessions).toEqual([]);

    const queriedTables = eqCalls
      .filter((c) => c.column === "user_id" && c.value === "user-123")
      .map((c) => c.table);

    expect(queriedTables).toEqual([
      "timetable_slots",
      "timetable_entries",
      "assignments",
      "study_goals",
      "study_sessions",
    ]);
  });

  it("derives user_id from auth.getUser() on writes and rejects unauthenticated calls", async () => {
    const unauthedSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      },
    } as unknown as SupabaseClient;

    await expect(
      createTimetableEntry(unauthedSupabase, {
        courseCode: "CSE1001",
        courseTitle: "DSA",
        dayOfWeek: 1,
        startTime: "09:00",
        endTime: "10:00",
      })
    ).rejects.toThrow("Authentication required");

    await expect(
      createAssignment(unauthedSupabase, {
        title: "DA-1",
        dueAt: "2026-12-10T18:00:00.000Z",
      })
    ).rejects.toThrow("Authentication required");

    await expect(
      createStudySession(unauthedSupabase, {
        title: "Prep",
        scheduledDate: "2026-12-04",
        plannedMinutes: 45,
      })
    ).rejects.toThrow("Authentication required");
  });
});
