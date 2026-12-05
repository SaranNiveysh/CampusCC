import { z } from "zod";

export const semesterInputSchema = z.object({
  name: z.string().trim().min(2, "Semester name is required.").max(60),
  code: z.string().trim().max(24).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
  isCompleted: z.boolean().default(false),
});

export const courseEnrolmentInputSchema = z.object({
  semesterId: z.string().uuid("Select a valid semester."),
  courseCode: z
    .string()
    .trim()
    .min(2, "Course code is required.")
    .max(20)
    .transform((v) => v.toUpperCase()),
  title: z.string().trim().min(2, "Course title is required.").max(120),
  credits: z.coerce
    .number()
    .min(0, "Credits cannot be negative.")
    .max(20, "Credits must be 20 or less."),
  courseType: z
    .enum(["theory", "lab", "embedded", "project"])
    .default("theory"),
  slot: z.string().trim().max(30).optional().or(z.literal("")),
  faculty: z.string().trim().max(80).optional().or(z.literal("")),
  targetAttendancePercentage: z.coerce
    .number()
    .min(0)
    .max(100)
    .optional()
    .nullable(),
});

export const attendanceBaselineSchema = z
  .object({
    enrolmentId: z.string().uuid(),
    attendedUnits: z.coerce.number().int().min(0),
    conductedUnits: z.coerce.number().int().min(0),
    odUnits: z.coerce.number().int().min(0).default(0),
    unitDurationHours: z.coerce.number().positive().max(12).default(1),
  })
  .refine((d) => d.attendedUnits <= d.conductedUnits, {
    message: "Attended units cannot exceed conducted units.",
    path: ["attendedUnits"],
  });

export const attendanceSessionInputSchema = z.object({
  enrolmentId: z.string().uuid("Select a course."),
  sessionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  status: z.enum(["present", "absent", "od"]),
  units: z.coerce.number().int().min(1).max(20).default(1),
  durationHours: z.coerce.number().positive().max(12).default(1),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const assessmentComponentInputSchema = z.object({
  enrolmentId: z.string().uuid("Select a course."),
  label: z.string().trim().min(1, "Label is required.").max(60),
  componentType: z.enum([
    "CAT",
    "DA",
    "FAT",
    "ASSIGNMENT",
    "QUIZ",
    "CUSTOM",
  ]),
  maxMarks: z.coerce.number().positive("Max marks must be greater than 0."),
  weightage: z.coerce.number().min(0).max(100),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
});

export const assessmentMarkInputSchema = z.object({
  componentId: z.string().uuid(),
  obtainedMarks: z.number().min(0).nullable(),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const enrolmentOutcomeSchema = z.object({
  enrolmentId: z.string().uuid(),
  status: z.enum(["completed", "in_progress", "excluded", "repeated"]),
  finalScore: z.coerce.number().min(0).max(100).optional().nullable(),
  gradePoint: z.coerce.number().min(0).max(10).optional().nullable(),
  projectedScore: z.coerce.number().min(0).max(100).optional().nullable(),
});

export const academicConfigurationInputSchema = z.object({
  attendanceTargetPercentage: z.coerce.number().min(0).max(100),
  warningBufferPercentage: z.coerce.number().min(0).max(100),
  odPolicy: z.enum([
    "separate_uncounted",
    "count_as_attended",
    "count_as_excluded",
  ]),
  roundingMode: z.enum(["half-up", "half-even", "floor", "ceil", "none"]),
  roundingDecimals: z.coerce.number().int().min(0).max(4),
});
