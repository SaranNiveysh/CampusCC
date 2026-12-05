import { describe, expect, it } from "vitest";
import {
  classifyAssignmentBucket,
  computeAssignmentStats,
  computeGoalProgress,
  computeWeeklyTimetableHours,
  detectTimetableClashes,
  parseTimeToMinutes,
  summarizeStudyTime,
  toLocalDateKey,
} from "@/lib/academics";
import {
  assignmentInputSchema,
  studyGoalInputSchema,
  studySessionInputSchema,
  timetableEntryInputSchema,
  timetableSlotInputSchema,
} from "@/lib/validations/productivity";

describe("Productivity Domain Calculations", () => {
  it("parses valid 24-hour times and rejects invalid times", () => {
    expect(parseTimeToMinutes("08:30")).toBe(510);
    expect(parseTimeToMinutes("14:05:00")).toBe(845);
    expect(parseTimeToMinutes("24:00")).toBeNull();
    expect(parseTimeToMinutes("invalid")).toBeNull();
  });

  it("detects overlapping timetable clashes on the same day without false positives on touching slots", () => {
    const clashes = detectTimetableClashes([
      {
        id: "1",
        courseCode: "CSE1001",
        courseTitle: "DSA",
        slotCode: "A1",
        dayOfWeek: 1,
        startTime: "09:00",
        endTime: "10:00",
        isFfcsDraft: false,
      },
      {
        id: "2",
        courseCode: "MAT1001",
        courseTitle: "Calculus",
        slotCode: "B1",
        dayOfWeek: 1,
        startTime: "10:00",
        endTime: "11:00",
        isFfcsDraft: false,
      },
      {
        id: "3",
        courseCode: "PHY1001",
        courseTitle: "Physics",
        slotCode: "C1",
        dayOfWeek: 1,
        startTime: "09:30",
        endTime: "10:30",
        isFfcsDraft: true,
      },
    ]);

    expect(clashes).toHaveLength(2);
    expect(clashes[0]).toMatchObject({
      dayOfWeek: 1,
      entryACourseCode: "CSE1001",
      entryBCourseCode: "PHY1001",
      overlapStartMinutes: 570,
      overlapEndMinutes: 600,
    });
    expect(clashes[1]).toMatchObject({
      dayOfWeek: 1,
      entryACourseCode: "PHY1001",
      entryBCourseCode: "MAT1001",
      overlapStartMinutes: 600,
      overlapEndMinutes: 630,
    });

    const withoutDrafts = detectTimetableClashes(
      [
        {
          id: "1",
          courseCode: "CSE1001",
          courseTitle: "DSA",
          slotCode: "A1",
          dayOfWeek: 1,
          startTime: "09:00",
          endTime: "10:00",
          isFfcsDraft: false,
        },
        {
          id: "3",
          courseCode: "PHY1001",
          courseTitle: "Physics",
          slotCode: "C1",
          dayOfWeek: 1,
          startTime: "09:30",
          endTime: "10:30",
          isFfcsDraft: true,
        },
      ],
      { includeFfcsDrafts: false }
    );
    expect(withoutDrafts).toHaveLength(0);
  });

  it("computes total weekly timetable hours accurately", () => {
    const hours = computeWeeklyTimetableHours([
      {
        id: "1",
        courseCode: "CSE1001",
        courseTitle: "DSA",
        slotCode: "A1",
        dayOfWeek: 1,
        startTime: "09:00",
        endTime: "10:30",
        isFfcsDraft: false,
      },
      {
        id: "2",
        courseCode: "CSE1001",
        courseTitle: "DSA",
        slotCode: "A1",
        dayOfWeek: 3,
        startTime: "09:00",
        endTime: "10:00",
        isFfcsDraft: false,
      },
    ]);
    expect(hours).toBe(2.5);
  });

  it("classifies assignments into completed, overdue, due_today, and upcoming", () => {
    const now = new Date(2026, 11, 4, 14, 0, 0); // Dec 4, 2026 14:00 local
    const todayLater = new Date(2026, 11, 4, 23, 59, 0).toISOString();
    const yesterday = new Date(2026, 11, 3, 18, 0, 0).toISOString();
    const nextWeek = new Date(2026, 11, 11, 12, 0, 0).toISOString();

    expect(toLocalDateKey(now)).toBe("2026-12-04");
    expect(
      classifyAssignmentBucket({ status: "completed", dueAt: yesterday }, now)
    ).toBe("completed");
    expect(
      classifyAssignmentBucket({ status: "pending", dueAt: yesterday }, now)
    ).toBe("overdue");
    expect(
      classifyAssignmentBucket({ status: "pending", dueAt: todayLater }, now)
    ).toBe("due_today");
    expect(
      classifyAssignmentBucket({ status: "in_progress", dueAt: nextWeek }, now)
    ).toBe("upcoming");

    const stats = computeAssignmentStats(
      [
        { id: "1", status: "completed", dueAt: yesterday, priority: "medium", enrolmentId: null },
        { id: "2", status: "pending", dueAt: yesterday, priority: "high", enrolmentId: null },
        { id: "3", status: "pending", dueAt: todayLater, priority: "urgent", enrolmentId: null },
        { id: "4", status: "in_progress", dueAt: nextWeek, priority: "low", enrolmentId: null },
      ],
      now
    );

    expect(stats).toEqual({
      total: 4,
      completed: 1,
      pending: 2,
      inProgress: 1,
      overdue: 1,
      dueToday: 1,
      upcoming: 1,
      completionRatePercentage: 25,
    });
  });

  it("computes study goal progress and study time summary without fabricating unlogged minutes", () => {
    const goal = {
      id: "g1",
      title: "DSA Revision",
      targetMinutes: 120,
      period: "weekly" as const,
      startDate: null,
      endDate: null,
      isCompleted: false,
    };
    const sessions = [
      {
        id: "s1",
        goalId: "g1",
        enrolmentId: null,
        scheduledDate: "2026-12-04",
        plannedMinutes: 60,
        actualMinutes: 75,
        status: "completed" as const,
      },
      {
        id: "s2",
        goalId: "g1",
        enrolmentId: null,
        scheduledDate: "2026-12-05",
        plannedMinutes: 60,
        actualMinutes: null,
        status: "planned" as const,
      },
      {
        id: "s3",
        goalId: "g1",
        enrolmentId: null,
        scheduledDate: "2026-12-06",
        plannedMinutes: 45,
        actualMinutes: null,
        status: "skipped" as const,
      },
    ];

    const progress = computeGoalProgress(goal, sessions);
    expect(progress).toEqual({
      goalId: "g1",
      loggedMinutes: 75,
      plannedMinutes: 120,
      targetMinutes: 120,
      progressPercentage: 62.5,
      isAchieved: false,
    });

    const summary = summarizeStudyTime(sessions);
    expect(summary).toEqual({
      totalPlannedMinutes: 120,
      totalActualMinutes: 75,
      completedSessions: 1,
      totalSessions: 3,
      completionRatePercentage: 33.3,
    });
  });
});

describe("Productivity Zod Schemas", () => {
  it("rejects timetable slot or entry where endTime <= startTime", () => {
    expect(
      timetableSlotInputSchema.safeParse({
        slotCode: "A1",
        dayOfWeek: 1,
        startTime: "10:00",
        endTime: "09:00",
      }).success
    ).toBe(false);

    expect(
      timetableEntryInputSchema.safeParse({
        courseCode: "CSE1001",
        courseTitle: "DSA",
        dayOfWeek: 1,
        startTime: "10:00",
        endTime: "10:00",
      }).success
    ).toBe(false);
  });

  it("validates assignments, study goals, and study sessions", () => {
    expect(
      assignmentInputSchema.safeParse({
        title: "DA-1",
        dueAt: "2026-12-10T18:00:00.000Z",
        priority: "high",
      }).success
    ).toBe(true);

    expect(
      studyGoalInputSchema.safeParse({
        title: "Exam Prep",
        targetMinutes: 180,
        period: "weekly",
        startDate: "2026-12-01",
        endDate: "2026-11-30",
      }).success
    ).toBe(false);

    expect(
      studySessionInputSchema.safeParse({
        title: "Trees Practice",
        scheduledDate: "2026-12-04",
        plannedMinutes: 45,
        status: "planned",
      }).success
    ).toBe(true);
  });
});
