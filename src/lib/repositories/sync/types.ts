import type { ConnectorKind, SyncRunStatus } from "@/connectors/vtop/types";

export interface SyncRunRecord {
  id: string;
  userId: string;
  source: ConnectorKind;
  status: SyncRunStatus;
  idempotencyKey: string;
  recordsProcessed: number;
  recordsCreated: number;
  recordsUpdated: number;
  errorCode: string | null;
  errorMessage: string | null;
  isDemoData: boolean;
  startedAt: string;
  finishedAt: string | null;
}

export interface CreateSyncRunInput {
  source: ConnectorKind;
  status: SyncRunStatus;
  idempotencyKey: string;
  recordsProcessed: number;
  recordsCreated: number;
  recordsUpdated: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  isDemoData?: boolean;
}
