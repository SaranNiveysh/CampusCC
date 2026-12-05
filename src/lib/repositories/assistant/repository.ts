import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_AI_PREFERENCES,
  type AiCitation,
  type AiContextScope,
  type AiOptInPreferences,
} from "@/lib/assistant/types";

export interface AiMessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: "local_advisory" | "provider";
  citations: AiCitation[];
  sharedScopes: AiContextScope[];
  createdAt: string;
}

export async function getAiPreferences(
  supabase: SupabaseClient,
  userId: string
): Promise<AiOptInPreferences> {
  const { data, error } = await supabase
    .from("ai_preferences")
    .select(
      "share_attendance, share_marks_gpa, share_deadlines, share_timetable_study"
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return DEFAULT_AI_PREFERENCES;

  return {
    shareAttendance: data.share_attendance,
    shareMarksAndGpa: data.share_marks_gpa,
    shareDeadlines: data.share_deadlines,
    shareTimetableAndStudy: data.share_timetable_study,
  };
}

export async function saveAiPreferences(
  supabase: SupabaseClient,
  prefs: AiOptInPreferences
): Promise<AiOptInPreferences> {
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) throw new Error("Authentication required.");

  const { data, error } = await supabase
    .from("ai_preferences")
    .upsert(
      {
        user_id: user.id,
        share_attendance: prefs.shareAttendance,
        share_marks_gpa: prefs.shareMarksAndGpa,
        share_deadlines: prefs.shareDeadlines,
        share_timetable_study: prefs.shareTimetableAndStudy,
      },
      { onConflict: "user_id" }
    )
    .select(
      "share_attendance, share_marks_gpa, share_deadlines, share_timetable_study"
    )
    .single();

  if (error) throw new Error(error.message);
  return {
    shareAttendance: data.share_attendance,
    shareMarksAndGpa: data.share_marks_gpa,
    shareDeadlines: data.share_deadlines,
    shareTimetableAndStudy: data.share_timetable_study,
  };
}

export async function getAiMessages(
  supabase: SupabaseClient,
  userId: string,
  limit = 30
): Promise<AiMessageRecord[]> {
  const { data, error } = await supabase
    .from("ai_messages")
    .select("id, role, content, mode, citations, shared_scopes, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    mode: row.mode,
    citations: Array.isArray(row.citations) ? (row.citations as AiCitation[]) : [],
    sharedScopes: Array.isArray(row.shared_scopes)
      ? (row.shared_scopes as AiContextScope[])
      : [],
    createdAt: row.created_at,
  }));
}

export async function appendAiMessage(
  supabase: SupabaseClient,
  input: Omit<AiMessageRecord, "id" | "createdAt">
): Promise<AiMessageRecord> {
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) throw new Error("Authentication required.");

  const { data, error } = await supabase
    .from("ai_messages")
    .insert({
      user_id: user.id,
      role: input.role,
      content: input.content,
      mode: input.mode,
      citations: input.citations,
      shared_scopes: input.sharedScopes,
    })
    .select("id, role, content, mode, citations, shared_scopes, created_at")
    .single();

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    role: data.role,
    content: data.content,
    mode: data.mode,
    citations: Array.isArray(data.citations) ? (data.citations as AiCitation[]) : [],
    sharedScopes: Array.isArray(data.shared_scopes)
      ? (data.shared_scopes as AiContextScope[])
      : [],
    createdAt: data.created_at,
  };
}
