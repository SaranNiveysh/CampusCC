import { describe, expect, it, vi } from "vitest";
import { LiveVtopBoundaryAdapter } from "@/connectors/vtop/adapters/live-vtop-boundary";
import { ManualVtopAdapter } from "@/connectors/vtop/adapters/manual-vtop-adapter";
import { MockVtopAdapter } from "@/connectors/vtop/adapters/mock-vtop-adapter";
import {
  computeAttendanceSyncDiff,
  normalizeAttendanceBatch,
} from "@/connectors/vtop/normalizer";
import {
  buildSyncIdempotencyKey,
  retryWithBackoff,
  runConnectorSync,
} from "@/connectors/vtop/sync-orchestrator";

describe("VTOP Connector & Safe Synchronization", () => {
  it("normalizes attendance records and rejects invalid attended > conducted counts", () => {
    const valid = normalizeAttendanceBatch([
      {
        courseCode: "cse2001",
        courseTitle: "DSA",
        slot: "A1",
        courseType: "theory",
        attendedClasses: 10,
        conductedClasses: 12,
        odClasses: 1,
      },
    ]);
    expect(valid[0].courseCode).toBe("CSE2001");

    expect(() =>
      normalizeAttendanceBatch([
        {
          courseCode: "CSE2001",
          courseTitle: "DSA",
          attendedClasses: 15,
          conductedClasses: 10,
        },
      ])
    ).toThrow();
  });

  it("computes sync diffs accurately and detects unchanged duplicates", () => {
    const incoming = normalizeAttendanceBatch([
      {
        courseCode: "CSE2001",
        courseTitle: "DSA",
        slot: "A1",
        attendedClasses: 10,
        conductedClasses: 12,
        odClasses: 1,
      },
      {
        courseCode: "MAT2002",
        courseTitle: "Discrete Math",
        slot: "B1",
        attendedClasses: 8,
        conductedClasses: 10,
        odClasses: 0,
      },
    ]);

    const diff = computeAttendanceSyncDiff(incoming, [
      {
        courseCode: "CSE2001",
        attendedUnits: 10,
        conductedUnits: 12,
        odUnits: 1,
        slot: "A1",
      },
    ]);

    expect(diff.unchangedCount).toBe(1);
    expect(diff.createdCount).toBe(1);
    expect(diff.updatedCount).toBe(0);
  });

  it("enforces idempotency and skips duplicate sync payloads", async () => {
    const mockAdapter = new MockVtopAdapter();
    const first = await runConnectorSync(mockAdapter, {
      existingAttendance: [],
      hasIdempotencyKey: async () => false,
    });
    expect(first.status).toBe("succeeded");
    expect(first.isDemoData).toBe(true);
    expect(first.duplicateSkipped).toBe(false);
    expect(first.diff.createdCount).toBe(2);

    const second = await runConnectorSync(mockAdapter, {
      existingAttendance: [],
      hasIdempotencyKey: async (key) => key === first.idempotencyKey,
    });
    expect(second.status).toBe("succeeded");
    expect(second.duplicateSkipped).toBe(true);
    expect(second.diff.createdCount).toBe(0);
  });

  it("retries transient failures with exponential backoff", async () => {
    let attempts = 0;
    const sleep = vi.fn().mockResolvedValue(undefined);
    const result = await retryWithBackoff(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("Transient network error");
        return "ok";
      },
      { maxAttempts: 3, baseDelayMs: 10, sleep }
    );
    expect(result).toBe("ok");
    expect(attempts).toBe(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenNthCalledWith(1, 10);
    expect(sleep).toHaveBeenNthCalledWith(2, 20);
  });

  it("enforces secure live VTOP boundary without scraping or credential storage", async () => {
    const live = new LiveVtopBoundaryAdapter();
    const availability = await live.checkAvailability();
    expect(availability.supported).toBe(false);
    expect(availability.status).toBe("unsupported");

    const result = await runConnectorSync(live, { existingAttendance: [] });
    expect(result.status).toBe("unsupported");
    expect(result.errorCode).toBe("VTOP_UNSUPPORTED_BOUNDARY");
    await expect(live.fetchAttendance()).rejects.toThrow(/CAPTCHA|official/i);
  });

  it("validates manual JSON imports via ManualVtopAdapter", async () => {
    const manual = new ManualVtopAdapter({
      attendance: [
        {
          courseCode: "cse3001",
          courseTitle: "Software Engineering",
          slot: "C1",
          attendedClasses: 14,
          conductedClasses: 15,
          odClasses: 0,
        },
      ],
    });
    const rows = await manual.fetchAttendance();
    expect(rows).toHaveLength(1);
    expect(rows[0].courseCode).toBe("CSE3001");
    expect(buildSyncIdempotencyKey("manual", "abc")).toMatch(/^manual-[0-9a-f]{8}$/);
  });
});
