import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getAcademicWorkspace,
  toAcademicRuleConfig,
  upsertAssessmentMark,
} from "@/lib/repositories/academics/repository";
import {
  assessmentMarkInputSchema,
  attendanceBaselineSchema,
  attendanceSessionInputSchema,
  courseEnrolmentInputSchema,
} from "@/lib/validations/academics";

describe("Academic repository validation & user-scoped isolation", () => {
  it("validates Zod schemas for attendance, courses, and marks", () => {
    expect(
      attendanceBaselineSchema.safeParse({
        enrolmentId: "11111111-1111-4111-8111-111111111111",
        attendedUnits: 12,
        conductedUnits: 10,
      }).success
    ).toBe(false);

    expect(
      attendanceSessionInputSchema.safeParse({
        enrolmentId: "11111111-1111-4111-8111-111111111111",
        sessionDate: "2026-12-04",
        status: "od",
        units: 2,
      }).success
    ).toBe(true);

    expect(
      courseEnrolmentInputSchema.safeParse({
        semesterId: "11111111-1111-4111-8111-111111111111",
        courseCode: "cse3001",
        title: "Software Engineering",
        credits: 4,
      }).success
    ).toBe(true);

    const missingMark = assessmentMarkInputSchema.parse({
      componentId: "11111111-1111-4111-8111-111111111111",
      obtainedMarks: null,
    });
    expect(missingMark.obtainedMarks).toBeNull();
  });

  it("enforces user_id scoping on every table in getAcademicWorkspace", async () => {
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
            return Promise.resolve({ data: [], error: null });
          },
          maybeSingle() {
            return Promise.resolve({ data: null, error: null });
          },
          then(resolve: (val: { data: unknown[]; error: null }) => void) {
            return Promise.resolve(resolve({ data: [], error: null }));
          },
        };
        return builder;
      },
    } as unknown as SupabaseClient;

    await getAcademicWorkspace(mockSupabase, "user-a-uuid");

    const tablesQueried = new Set(eqCalls.map((c) => c.table));
    expect(tablesQueried).toEqual(
      new Set([
        "semesters",
        "course_enrolments",
        "attendance_records",
        "attendance_sessions",
        "assessment_components",
        "assessment_marks",
        "academic_configurations",
      ])
    );
    expect(
      eqCalls.every((c) => c.column === "user_id" && c.value === "user-a-uuid")
    ).toBe(true);
  });

  it("preserves null (missing) vs 0 marks in upsertAssessmentMark", async () => {
    const upserts: unknown[] = [];
    const mockSupabase = {
      from() {
        return {
          upsert(payload: unknown) {
            upserts.push(payload);
            return Promise.resolve({ error: null });
          },
        };
      },
    } as unknown as SupabaseClient;

    await upsertAssessmentMark(mockSupabase, "user-a", {
      componentId: "11111111-1111-4111-8111-111111111111",
      obtainedMarks: null,
    });
    await upsertAssessmentMark(mockSupabase, "user-a", {
      componentId: "11111111-1111-4111-8111-111111111111",
      obtainedMarks: 0,
    });

    expect((upserts[0] as { obtained_marks: number | null }).obtained_marks).toBeNull();
    expect((upserts[1] as { obtained_marks: number | null }).obtained_marks).toBe(0);
  });

  it("maps AcademicConfigurationRecord to AcademicRuleConfig deterministically", () => {
    const cfg = toAcademicRuleConfig({
      attendanceTargetPercentage: 85,
      warningBufferPercentage: 5,
      odPolicy: "separate_uncounted",
      roundingMode: "half-even",
      roundingDecimals: 2,
      gradeScaleId: "provisional-10pt-v1",
      isProvisional: true,
    });

    expect(cfg.attendance.targetPercentage).toBe(85);
    expect(cfg.attendance.odPolicy).toBe("separate_uncounted");
    expect(cfg.grades.gpaRounding.mode).toBe("half-even");
    expect(cfg.isProvisional).toBe(true);
  });

  it("throws when Supabase returns an error", async () => {
    const mockErrorSupabase = {
      from() {
        const builder = {
          select: () => builder,
          eq: () => builder,
          order: () =>
            Promise.resolve({ data: null, error: { message: "RLS denied" } }),
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
          then: (resolve: (v: { data: unknown[]; error: null }) => void) =>
            Promise.resolve(resolve({ data: [], error: null })),
        };
        return builder;
      },
    } as unknown as SupabaseClient;

    await expect(
      getAcademicWorkspace(mockErrorSupabase, "user-a")
    ).rejects.toThrow("RLS denied");
  });
});

// Keep vi referenced cleanly
void vi;
