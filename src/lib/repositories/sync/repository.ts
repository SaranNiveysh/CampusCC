import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreateSyncRunInput, SyncRunRecord } from "./types";

async function resolveAuthenticatedUserId(
  supabase: SupabaseClient
): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error("Authentication required to access sync history.");
  }
  return user.id;
}

function mapSyncRun(row: {
  id: string;
  user_id: string;
  source: SyncRunRecord["source"];
  status: SyncRunRecord["status"];
  idempotency_key: string;
  records_processed: number;
  records_created: number;
  records_updated: number;
  error_code: string | null;
  error_message: string | null;
  metadata: Record<string, unknown> | null;
  started_at: string;
  finished_at: string | null;
}): SyncRunRecord {
  return {
    id: row.id,
    userId: row.user_id,
    source: row.source,
    status: row.status,
    idempotencyKey: row.idempotency_key,
    recordsProcessed: row.records_processed,
    recordsCreated: row.records_created,
    recordsUpdated: row.records_updated,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    isDemoData: Boolean(row.metadata?.isDemoData),
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

export async function getSyncRuns(
  supabase: SupabaseClient,
  userId: string,
  limit = 15
): Promise<SyncRunRecord[]> {
  const { data, error } = await supabase
    .from("sync_runs")
    .select(
      "id, user_id, source, status, idempotency_key, records_processed, records_created, records_updated, error_code, error_message, metadata, started_at, finished_at"
    )
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapSyncRun);
}

export async function hasSyncIdempotencyKey(
  supabase: SupabaseClient,
  userId: string,
  idempotencyKey: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("sync_runs")
    .select("id")
    .eq("user_id", userId)
    .eq("idempotency_key", idempotencyKey)
    .limit(1);

  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export async function recordSyncRun(
  supabase: SupabaseClient,
  input: CreateSyncRunInput
): Promise<SyncRunRecord> {
  const userId = await resolveAuthenticatedUserId(supabase);
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from("sync_runs")
    .upsert(
      {
        user_id: userId,
        source: input.source,
        status: input.status,
        idempotency_key: input.idempotencyKey,
        records_processed: input.recordsProcessed,
        records_created: input.recordsCreated,
        records_updated: input.recordsUpdated,
        error_code: input.errorCode ?? null,
        error_message: input.errorMessage ?? null,
        metadata: { isDemoData: Boolean(input.isDemoData) },
        finished_at: nowIso,
      },
      { onConflict: "user_id,idempotency_key" }
    )
    .select(
      "id, user_id, source, status, idempotency_key, records_processed, records_created, records_updated, error_code, error_message, metadata, started_at, finished_at"
    )
    .single();

  if (error) throw new Error(error.message);
  return mapSyncRun(data);
}
