import { z } from "zod";
import type {
  NormalizedAssessmentRecord,
  NormalizedAttendanceRecord,
  SyncDiffItem,
  SyncDiffResult,
} from "./types";

export const normalizedAttendanceSchema = z
  .object({
    courseCode: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .transform((v) => v.toUpperCase()),
    courseTitle: z.string().trim().min(1).max(160),
    slot: z.string().trim().max(32).default("TBA"),
    courseType: z.enum(["theory", "lab", "embedded"]).default("theory"),
    attendedClasses: z.coerce.number().int().min(0),
    conductedClasses: z.coerce.number().int().min(0),
    odClasses: z.coerce.number().int().min(0).default(0),
    lastUpdatedIso: z.string().datetime().optional(),
  })
  .refine((d) => d.attendedClasses <= d.conductedClasses, {
    message: "Attended classes cannot exceed conducted classes.",
  });

export const normalizedAssessmentSchema = z.object({
  courseCode: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .transform((v) => v.toUpperCase()),
  label: z.string().trim().min(1).max(80),
  componentType: z
    .enum(["CAT", "DA", "FAT", "ASSIGNMENT", "QUIZ", "CUSTOM"])
    .default("CUSTOM"),
  maxMarks: z.coerce.number().positive().max(1000),
  weightage: z.coerce.number().min(0).max(100),
  obtainedMarks: z.number().min(0).max(1000).nullable(),
});

export const manualImportPayloadSchema = z.object({
  attendance: z.array(normalizedAttendanceSchema).default([]),
  assessments: z.array(normalizedAssessmentSchema).default([]),
});

export function normalizeAttendanceBatch(
  raw: unknown[],
  fallbackIso = new Date().toISOString()
): NormalizedAttendanceRecord[] {
  return raw.map((item) => {
    const parsed = normalizedAttendanceSchema.parse(item);
    return {
      ...parsed,
      lastUpdatedIso: parsed.lastUpdatedIso ?? fallbackIso,
    };
  });
}

export function normalizeAssessmentBatch(
  raw: unknown[]
): NormalizedAssessmentRecord[] {
  return raw.map((item) => normalizedAssessmentSchema.parse(item));
}

export interface ExistingAttendanceSnapshot {
  courseCode: string;
  attendedUnits: number;
  conductedUnits: number;
  odUnits: number;
  slot: string | null;
}

/**
 * Pure diff engine comparing incoming normalized records against existing
 * user records to prevent duplicate writes and surface exact changes.
 */
export function computeAttendanceSyncDiff(
  incoming: NormalizedAttendanceRecord[],
  existing: ExistingAttendanceSnapshot[]
): SyncDiffResult {
  const existingByCode = new Map(
    existing.map((e) => [e.courseCode.trim().toUpperCase(), e])
  );

  let createdCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  const items: SyncDiffItem[] = [];

  for (const record of incoming) {
    const code = record.courseCode.trim().toUpperCase();
    const current = existingByCode.get(code);

    if (!current) {
      createdCount += 1;
      items.push({
        courseCode: code,
        action: "create",
        changedFields: ["courseCode", "attendedClasses", "conductedClasses"],
      });
      continue;
    }

    const changedFields: string[] = [];
    if (current.attendedUnits !== record.attendedClasses) {
      changedFields.push("attendedClasses");
    }
    if (current.conductedUnits !== record.conductedClasses) {
      changedFields.push("conductedClasses");
    }
    if (current.odUnits !== record.odClasses) {
      changedFields.push("odClasses");
    }
    if ((current.slot ?? "") !== record.slot) {
      changedFields.push("slot");
    }

    if (changedFields.length > 0) {
      updatedCount += 1;
      items.push({ courseCode: code, action: "update", changedFields });
    } else {
      unchangedCount += 1;
      items.push({ courseCode: code, action: "unchanged", changedFields: [] });
    }
  }

  return { createdCount, updatedCount, unchangedCount, items };
}
