import { describe, expect, it } from "vitest";
import { buildSanitizedAiContext } from "@/lib/assistant/context-builder";
import { generateLocalAdvisoryReply } from "@/lib/assistant/local-advisory";
import {
  DEFAULT_AI_PREFERENCES,
  aiQueryRequestSchema,
} from "@/lib/assistant/types";
import type { AcademicWorkspaceData } from "@/lib/repositories/academics/types";
import type { ProductivityWorkspaceData } from "@/lib/repositories/productivity/types";

const mockAcademic: AcademicWorkspaceData = {
  semesters: [
    {
      id: "sem-1",
      userId: "secret-user-uuid",
      name: "Fall 2026",
      code: "FALL26",
      isActive: true,
      isCompleted: false,
      createdAt: "2026-12-01T00:00:00Z",
    },
  ],
  enrolments: [
    {
      id: "enr-1",
      semesterId: "sem-1",
      courseId: "c-1",
      courseCode: "CSE2001",
      title: "Data Structures",
      credits: 4,
      courseType: "theory",
      slot: "A1",
      faculty: "Dr. Rao",
      status: "in_progress",
      finalScore: null,
      gradePoint: null,
      projectedScore: null,
      targetAttendancePercentage: 75,
      attendance: {
        attendedUnits: 10,
        conductedUnits: 20,
        odUnits: 2,
        unitDurationHours: 1,
        lastSyncedAt: null,
      },
      sessions: [],
      assessments: [],
    },
  ],
  configuration: {
    attendanceTargetPercentage: 75,
    warningBufferPercentage: 5,
    odPolicy: "separate_uncounted",
    roundingMode: "half-up",
    roundingDecimals: 2,
    gradeScaleId: "provisional-10pt-v1",
    isProvisional: true,
  },
};

const mockProductivity: ProductivityWorkspaceData = {
  timetableSlots: [],
  timetableEntries: [],
  assignments: [
    {
      id: "a-1",
      userId: "secret-user-uuid",
      semesterId: "sem-1",
      enrolmentId: "enr-1",
      title: "DA-1 Graph Lab",
      description: null,
      dueAt: "2026-12-01T12:00:00.000Z",
      priority: "urgent",
      status: "pending",
      completedAt: null,
      createdAt: "2026-11-28T00:00:00Z",
    },
  ],
  studyGoals: [],
  studySessions: [],
};

describe("CampusCC AI Assistant Privacy & Local Advisory", () => {
  it("shares zero context and zero citations when all opt-in flags are default false", () => {
    const ctx = buildSanitizedAiContext(
      DEFAULT_AI_PREFERENCES,
      mockAcademic,
      mockProductivity,
      new Date("2026-12-04T12:00:00.000Z")
    );

    expect(ctx.sharedScopes).toEqual([]);
    expect(ctx.citations).toEqual([]);
    expect(ctx.attendanceSummary).toBeUndefined();
    expect(ctx.deadlinesSummary).toBeUndefined();

    const reply = generateLocalAdvisoryReply("What is my attendance?", ctx);
    expect(reply).toContain("No academic context scopes are currently shared");
  });

  it("includes only opted-in scopes with citations and strips user IDs", () => {
    const ctx = buildSanitizedAiContext(
      {
        ...DEFAULT_AI_PREFERENCES,
        shareAttendance: true,
        shareDeadlines: true,
      },
      mockAcademic,
      mockProductivity,
      new Date("2026-12-04T12:00:00.000Z")
    );

    expect(ctx.sharedScopes).toEqual(["attendance", "deadlines"]);
    expect(ctx.marksAndGpaSummary).toBeUndefined();
    expect(ctx.timetableAndStudySummary).toBeUndefined();
    expect(JSON.stringify(ctx)).not.toContain("secret-user-uuid");
    expect(ctx.citations.length).toBe(2);

    const reply = generateLocalAdvisoryReply("What should I focus on next?", ctx);
    expect(reply).toContain("CSE2001");
    expect(reply).toContain("DA-1 Graph Lab");
  });

  it("validates assistant request payloads with Zod", () => {
    expect(
      aiQueryRequestSchema.safeParse({
        prompt: "",
        optIn: DEFAULT_AI_PREFERENCES,
      }).success
    ).toBe(false);

    expect(
      aiQueryRequestSchema.safeParse({
        prompt: "How is my attendance?",
        optIn: DEFAULT_AI_PREFERENCES,
      }).success
    ).toBe(true);
  });
});
