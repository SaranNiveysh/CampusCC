import type { VtopConnector } from "./contracts";
import {
  computeAttendanceSyncDiff,
  type ExistingAttendanceSnapshot,
} from "./normalizer";
import type { SyncExecutionResult } from "./types";

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 150);
  const sleep = options.sleep ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && baseDelayMs > 0) {
        const delay = baseDelayMs * 2 ** (attempt - 1);
        await sleep(delay);
      }
    }
  }
  throw lastError;
}

export function buildSyncIdempotencyKey(
  source: string,
  payloadSignature: string
): string {
  // Deterministic lightweight FNV-1a hash so identical payloads map to the same key
  let hash = 0x811c9dc5;
  const input = `${source}:${payloadSignature}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${source}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export interface SyncOrchestratorDeps {
  existingAttendance: ExistingAttendanceSnapshot[];
  hasIdempotencyKey?: (key: string) => Promise<boolean>;
  retryOptions?: RetryOptions;
}

/**
 * Executes a safe, idempotent connector dry-run or import sync.
 * Never persists credentials or session tokens.
 */
export async function runConnectorSync(
  connector: VtopConnector,
  deps: SyncOrchestratorDeps
): Promise<SyncExecutionResult> {
  const availability = await connector.checkAvailability();
  if (!availability.supported) {
    return {
      runId: null,
      source: connector.kind,
      status: "unsupported",
      idempotencyKey: buildSyncIdempotencyKey(
        connector.kind,
        `unsupported-${Date.now()}`
      ),
      isDemoData: connector.kind === "demo",
      duplicateSkipped: false,
      diff: { createdCount: 0, updatedCount: 0, unchangedCount: 0, items: [] },
      errorCode: "VTOP_UNSUPPORTED_BOUNDARY",
      errorMessage: availability.reason,
    };
  }

  try {
    const [metadata, attendance] = await retryWithBackoff(
      () =>
        Promise.all([
          connector.getSyncMetadata(),
          connector.fetchAttendance(),
        ]),
      deps.retryOptions
    );

    const signature = JSON.stringify(
      attendance.map((a) => ({
        c: a.courseCode,
        a: a.attendedClasses,
        t: a.conductedClasses,
        o: a.odClasses,
        s: a.slot,
      }))
    );
    const idempotencyKey = buildSyncIdempotencyKey(connector.kind, signature);

    if (deps.hasIdempotencyKey && (await deps.hasIdempotencyKey(idempotencyKey))) {
      return {
        runId: null,
        source: connector.kind,
        status: "succeeded",
        idempotencyKey,
        isDemoData: metadata.isDemoData,
        duplicateSkipped: true,
        diff: {
          createdCount: 0,
          updatedCount: 0,
          unchangedCount: attendance.length,
          items: attendance.map((a) => ({
            courseCode: a.courseCode,
            action: "unchanged",
            changedFields: [],
          })),
        },
        errorCode: null,
        errorMessage: null,
      };
    }

    const diff = computeAttendanceSyncDiff(attendance, deps.existingAttendance);

    return {
      runId: null,
      source: connector.kind,
      status: "succeeded",
      idempotencyKey,
      isDemoData: metadata.isDemoData,
      duplicateSkipped: false,
      diff,
      errorCode: null,
      errorMessage: null,
    };
  } catch (error) {
    return {
      runId: null,
      source: connector.kind,
      status: "failed",
      idempotencyKey: buildSyncIdempotencyKey(
        connector.kind,
        `failed-${Date.now()}`
      ),
      isDemoData: connector.kind === "demo",
      duplicateSkipped: false,
      diff: { createdCount: 0, updatedCount: 0, unchangedCount: 0, items: [] },
      errorCode: error instanceof Error ? error.name : "SYNC_FAILED",
      errorMessage:
        error instanceof Error ? error.message : "Synchronization failed.",
    };
  }
}
