import { z } from "zod";
import { parseTimeToMinutes } from "@/lib/academics";

const timeStringSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Use HH:MM 24-hour format.");

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

const optionalUuidSchema = z
  .string()
  .uuid()
  .nullable()
  .optional()
  .transform((val) => val ?? null);

export const timetableSlotInputSchema = z
  .object({
    slotCode: z.string().trim().min(1, "Slot code is required.").max(32),
    label: optionalTrimmedString(80),
    dayOfWeek: z.coerce.number().int().min(1).max(7),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
  })
  .refine(
    (data) => {
      const start = parseTimeToMinutes(data.startTime);
      const end = parseTimeToMinutes(data.endTime);
      return start !== null && end !== null && end > start;
    },
    { message: "End time must be after start time.", path: ["endTime"] }
  );

export const timetableEntryInputSchema = z
  .object({
    semesterId: optionalUuidSchema,
    enrolmentId: optionalUuidSchema,
    courseCode: z.string().trim().min(1, "Course code is required.").max(32),
    courseTitle: z.string().trim().min(1, "Course title is required.").max(120),
    faculty: optionalTrimmedString(100),
    room: optionalTrimmedString(60),
    slotCode: optionalTrimmedString(32),
    dayOfWeek: z.coerce.number().int().min(1).max(7),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    entryType: z.enum(["lecture", "lab", "tutorial", "project"]).default("lecture"),
    isFfcsDraft: z.boolean().default(false),
    colorToken: optionalTrimmedString(32),
  })
  .refine(
    (data) => {
      const start = parseTimeToMinutes(data.startTime);
      const end = parseTimeToMinutes(data.endTime);
      return start !== null && end !== null && end > start;
    },
    { message: "End time must be after start time.", path: ["endTime"] }
  );

export const assignmentInputSchema = z.object({
  semesterId: optionalUuidSchema,
  enrolmentId: optionalUuidSchema,
  title: z.string().trim().min(1, "Assignment title is required.").max(160),
  description: optionalTrimmedString(2000),
  dueAt: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(new Date(val).getTime()), "Valid due date is required."),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  status: z.enum(["pending", "in_progress", "completed"]).default("pending"),
});

export const studyGoalInputSchema = z
  .object({
    semesterId: optionalUuidSchema,
    enrolmentId: optionalUuidSchema,
    title: z.string().trim().min(1, "Goal title is required.").max(160),
    targetMinutes: z.coerce
      .number()
      .int()
      .min(10, "Target must be at least 10 minutes.")
      .max(10080, "Target cannot exceed 10,080 minutes."),
    period: z.enum(["daily", "weekly", "custom"]).default("weekly"),
    startDate: optionalTrimmedString(20),
    endDate: optionalTrimmedString(20),
    isCompleted: z.boolean().default(false),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      return data.endDate >= data.startDate;
    },
    { message: "End date must be on or after start date.", path: ["endDate"] }
  );

export const studySessionInputSchema = z.object({
  semesterId: optionalUuidSchema,
  enrolmentId: optionalUuidSchema,
  goalId: optionalUuidSchema,
  title: z.string().trim().min(1, "Session title is required.").max(160),
  notes: optionalTrimmedString(2000),
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  plannedMinutes: z.coerce
    .number()
    .int()
    .min(5, "Planned duration must be at least 5 minutes.")
    .max(720, "Planned duration cannot exceed 720 minutes."),
  actualMinutes: z
    .preprocess(
      (val) => (val === "" || val === undefined || val === null ? null : val),
      z.coerce.number().int().min(0).max(720).nullable()
    )
    .optional()
    .transform((val) => val ?? null),
  status: z.enum(["planned", "in_progress", "completed", "skipped"]).default("planned"),
});

export type TimetableSlotInput = z.input<typeof timetableSlotInputSchema>;
export type TimetableEntryInput = z.input<typeof timetableEntryInputSchema>;
export type AssignmentInput = z.input<typeof assignmentInputSchema>;
export type StudyGoalInput = z.input<typeof studyGoalInputSchema>;
export type StudySessionInput = z.input<typeof studySessionInputSchema>;
