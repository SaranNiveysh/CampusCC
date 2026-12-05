import { describe, expect, it } from "vitest";
import { createAcademicConfig } from "@/lib/academics";
import { generateAcademicInsights } from "@/lib/academics/insights/calculations";
import {
  OFFLINE_CACHE_PREFIX,
  STALE_AFTER_MS,
  clearAllScopedOfflineSnapshots,
  clearScopedOfflineSnapshot,
  readScopedOfflineSnapshot,
  writeScopedOfflineSnapshot,
} from "@/lib/offline/scoped-cache";

describe("Smart Academic Insights", () => {
  it("marks insufficientData=true with explicit assumptions and configVersion when data is empty", () => {
    const ruleConfig = createAcademicConfig();
    const insights = generateAcademicInsights({
      enrolments: [],
      assignments: [],
      timetableEntries: [],
      studySessions: [],
      ruleConfig,
      now: new Date("2026-12-04T12:00:00.000Z"),
    });

    expect(insights).toHaveLength(3);
    for (const item of insights) {
      expect(item.insufficientData).toBe(true);
      expect(item.configVersion).toContain(`v${ruleConfig.version}`);
      expect(item.assumptions.length).toBeGreaterThan(10);
      expect(item.isProvisional).toBe(true);
    }
  });

  it("surfaces critical attendance and overdue assignment insights with freshness metadata", () => {
    const ruleConfig = createAcademicConfig();
    const insights = generateAcademicInsights({
      enrolments: [
        {
          id: "enr-1",
          semesterId: "sem-1",
          courseId: "c-1",
          courseCode: "CSE2001",
          title: "DSA",
          credits: 4,
          courseType: "theory",
          slot: "A1",
          faculty: null,
          status: "in_progress",
          finalScore: null,
          gradePoint: null,
          projectedScore: null,
          targetAttendancePercentage: 75,
          attendance: {
            attendedUnits: 10,
            conductedUnits: 20,
            odUnits: 1,
            unitDurationHours: 1,
            lastSyncedAt: "2026-12-04T10:00:00.000Z",
          },
          sessions: [],
          assessments: [],
        },
      ],
      assignments: [
        {
          id: "a-1",
          userId: "u-1",
          semesterId: "sem-1",
          enrolmentId: "enr-1",
          title: "DA-1",
          description: null,
          dueAt: "2026-12-01T10:00:00.000Z",
          priority: "high",
          status: "pending",
          completedAt: null,
          createdAt: "2026-11-28T00:00:00Z",
        },
      ],
      timetableEntries: [],
      studySessions: [],
      ruleConfig,
      now: new Date("2026-12-04T12:00:00.000Z"),
    });

    const att = insights.find((i) => i.category === "attendance");
    const workload = insights.find((i) => i.category === "workload");
    expect(att?.severity).toBe("critical");
    expect(att?.insufficientData).toBe(false);
    expect(att?.dataFreshness).toBe("2026-12-04T10:00:00.000Z");
    expect(workload?.severity).toBe("warning");
    expect(workload?.summary).toContain("1 open deadline(s)");
  });
});

describe("Scoped Offline Read Cache", () => {
  it("stores only non-sensitive summary snapshots and detects staleness", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    const written = writeScopedOfflineSnapshot(
      "user-abc",
      {
        configVersion: "v2026.1",
        courseCount: 5,
        openAssignmentCount: 2,
        weeklyClassHours: 18,
      },
      storage
    );
    expect(written).not.toBeNull();
    expect(store.has(`${OFFLINE_CACHE_PREFIX}user-abc`)).toBe(true);

    const fresh = readScopedOfflineSnapshot(
      "user-abc",
      new Date(written!.cachedAtIso).getTime() + 1000,
      storage
    );
    expect(fresh?.isStale).toBe(false);
    expect(fresh?.snapshot.courseCount).toBe(5);

    const stale = readScopedOfflineSnapshot(
      "user-abc",
      new Date(written!.cachedAtIso).getTime() + STALE_AFTER_MS + 1000,
      storage
    );
    expect(stale?.isStale).toBe(true);

    clearScopedOfflineSnapshot("user-abc", storage);
    expect(readScopedOfflineSnapshot("user-abc", Date.now(), storage)).toBeNull();
  });

  it("isolates snapshots per user and clears all snapshots on sign-out", () => {
    const store = new Map<string, string>();
    const storage = {
      get length() {
        return store.size;
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    writeScopedOfflineSnapshot(
      "user-a",
      { configVersion: "v1", courseCount: 3, openAssignmentCount: 1, weeklyClassHours: 10 },
      storage
    );
    writeScopedOfflineSnapshot(
      "user-b",
      { configVersion: "v1", courseCount: 6, openAssignmentCount: 4, weeklyClassHours: 22 },
      storage
    );

    expect(readScopedOfflineSnapshot("user-a", Date.now(), storage)?.snapshot.courseCount).toBe(3);
    expect(readScopedOfflineSnapshot("user-b", Date.now(), storage)?.snapshot.courseCount).toBe(6);

    clearAllScopedOfflineSnapshots(storage);
    expect(readScopedOfflineSnapshot("user-a", Date.now(), storage)).toBeNull();
    expect(readScopedOfflineSnapshot("user-b", Date.now(), storage)).toBeNull();
  });
});
