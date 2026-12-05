import { z } from "zod";

export type AiContextScope =
  | "attendance"
  | "marks_gpa"
  | "deadlines"
  | "timetable_study";

export interface AiOptInPreferences {
  shareAttendance: boolean;
  shareMarksAndGpa: boolean;
  shareDeadlines: boolean;
  shareTimetableAndStudy: boolean;
}

export const DEFAULT_AI_PREFERENCES: AiOptInPreferences = {
  shareAttendance: false,
  shareMarksAndGpa: false,
  shareDeadlines: false,
  shareTimetableAndStudy: false,
};

export interface AiCitation {
  scope: AiContextScope;
  source: string;
  label: string;
  detail: string;
}

export interface SanitizedAiContext {
  sharedScopes: AiContextScope[];
  citations: AiCitation[];
  attendanceSummary?: Array<{
    courseCode: string;
    percentage: number | null;
    riskLevel: string;
    odUnits: number;
  }>;
  marksAndGpaSummary?: {
    semesterGpa: number | null;
    courses: Array<{
      courseCode: string;
      earnedWeightage: number;
      attemptedWeightage: number;
    }>;
  };
  deadlinesSummary?: Array<{
    title: string;
    dueAt: string;
    priority: string;
    bucket: string;
  }>;
  timetableAndStudySummary?: {
    weeklyClassHours: number;
    loggedStudyMinutes: number;
    plannedStudyMinutes: number;
  };
}

export const aiOptInPreferencesSchema = z.object({
  shareAttendance: z.boolean(),
  shareMarksAndGpa: z.boolean(),
  shareDeadlines: z.boolean(),
  shareTimetableAndStudy: z.boolean(),
});

export const aiQueryRequestSchema = z.object({
  prompt: z.string().trim().min(1, "Enter a question.").max(2000),
  optIn: aiOptInPreferencesSchema,
  mode: z.enum(["local_advisory", "provider"]).default("local_advisory"),
});

export const aiQueryResponseSchema = z.object({
  answer: z.string(),
  mode: z.enum(["local_advisory", "provider"]),
  providerConfigured: z.boolean(),
  providerUnavailableReason: z.string().nullable(),
  sharedScopes: z.array(
    z.enum(["attendance", "marks_gpa", "deadlines", "timetable_study"])
  ),
  citations: z.array(
    z.object({
      scope: z.enum([
        "attendance",
        "marks_gpa",
        "deadlines",
        "timetable_study",
      ]),
      source: z.string(),
      label: z.string(),
      detail: z.string(),
    })
  ),
});

export type AiQueryRequest = z.infer<typeof aiQueryRequestSchema>;
export type AiQueryResponse = z.infer<typeof aiQueryResponseSchema>;
