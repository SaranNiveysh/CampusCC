"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { SectionHeader, StatusBadge } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import { LiveVtopBoundaryAdapter } from "@/connectors/vtop/adapters/live-vtop-boundary";
import { ManualVtopAdapter } from "@/connectors/vtop/adapters/manual-vtop-adapter";
import { MockVtopAdapter } from "@/connectors/vtop/adapters/mock-vtop-adapter";
import { runConnectorSync } from "@/connectors/vtop/sync-orchestrator";
import type { SyncExecutionResult } from "@/connectors/vtop/types";
import {
  getSyncRuns,
  hasSyncIdempotencyKey,
  recordSyncRun,
} from "@/lib/repositories/sync/repository";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAcademicWorkspace } from "@/features/academics/use-academic-workspace";

export function VtopSyncPanel({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const academic = useAcademicWorkspace(userId);
  const [lastResult, setLastResult] = React.useState<SyncExecutionResult | null>(
    null
  );
  const [manualJson, setManualJson] = React.useState("");
  const [showManualImport, setShowManualImport] = React.useState(false);
  const [isRunning, setIsRunning] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const syncHistory = useQuery({
    queryKey: ["sync-runs", userId],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase not configured.");
      return getSyncRuns(supabase, userId);
    },
    enabled: Boolean(userId),
  });

  const existingSnapshots = React.useMemo(
    () =>
      (academic.data?.enrolments ?? []).map((e) => ({
        courseCode: e.courseCode,
        attendedUnits: e.attendance.attendedUnits,
        conductedUnits: e.attendance.conductedUnits,
        odUnits: e.attendance.odUnits,
        slot: e.slot,
      })),
    [academic.data?.enrolments]
  );

  async function executeSync(mode: "demo" | "manual" | "vtop") {
    setErrorMsg(null);
    setIsRunning(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase client unavailable.");

      const adapter =
        mode === "demo"
          ? new MockVtopAdapter()
          : mode === "manual"
            ? new ManualVtopAdapter(JSON.parse(manualJson))
            : new LiveVtopBoundaryAdapter();

      const result = await runConnectorSync(adapter, {
        existingAttendance: existingSnapshots,
        hasIdempotencyKey: (key) => hasSyncIdempotencyKey(supabase, userId, key),
      });

      const saved = await recordSyncRun(supabase, {
        source: result.source,
        status: result.status,
        idempotencyKey: result.idempotencyKey,
        recordsProcessed:
          result.diff.createdCount +
          result.diff.updatedCount +
          result.diff.unchangedCount,
        recordsCreated: result.diff.createdCount,
        recordsUpdated: result.diff.updatedCount,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        isDemoData: result.isDemoData,
      });

      setLastResult({ ...result, runId: saved.id });
      await queryClient.invalidateQueries({ queryKey: ["sync-runs", userId] });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to run connector sync."
      );
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <section
      aria-labelledby="vtop-sync-heading"
      className="space-y-4 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeader
          title="VTOP Connector & Safe Synchronization"
          description="Isolated sync boundary with idempotent diffing. VTOP passwords and session tokens are never stored in Supabase."
        />
        <StatusBadge variant="warning" label="Live VTOP: Boundary Only" />
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-3.5 text-xs text-muted-foreground">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            <strong>Security Guarantee:</strong> CampusCC never bypasses
            CAPTCHAs, scrapes protected portal endpoints, or stores VTOP
            passwords in the cloud. Live VTOP sync remains disabled until an
            official, authorized integration method is configured.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isRunning}
          onClick={() => void executeSync("demo")}
        >
          <FlaskConical className="mr-1.5 h-4 w-4" />
          Run Simulated Fixture Dry-Run
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isRunning}
          onClick={() => setShowManualImport((prev) => !prev)}
        >
          <Upload className="mr-1.5 h-4 w-4" />
          Manual JSON Import
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isRunning}
          onClick={() => void executeSync("vtop")}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Check Live VTOP Boundary
        </Button>
      </div>

      {showManualImport && (
        <div className="space-y-2 rounded-lg border border-border bg-background p-3">
          <label className="block text-xs font-medium text-muted-foreground">
            Paste Validated Sync JSON ({"{ attendance: [...] }"})
          </label>
          <textarea
            rows={4}
            value={manualJson}
            onChange={(e) => setManualJson(e.target.value)}
            placeholder='{"attendance":[{"courseCode":"CSE2001","courseTitle":"DSA","slot":"A1","attendedClasses":12,"conductedClasses":15,"odClasses":0}]}'
            className="w-full rounded-md border border-border bg-card p-2 font-mono text-xs"
          />
          <Button
            type="button"
            size="sm"
            disabled={isRunning || manualJson.trim().length === 0}
            onClick={() => void executeSync("manual")}
          >
            Validate &amp; Dry-Run Import
          </Button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMsg}
        </div>
      )}

      {lastResult && (
        <div className="rounded-lg border border-border bg-muted/20 p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {lastResult.status === "succeeded" ? (
              <CheckCircle2 className="h-4 w-4 text-primary" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            )}
            <span className="font-semibold text-foreground">
              Last Sync ({lastResult.source}): {lastResult.status}
            </span>
            {lastResult.isDemoData && (
              <StatusBadge variant="info" label="Simulated Data" />
            )}
            {lastResult.duplicateSkipped && (
              <StatusBadge variant="info" label="Duplicate Skipped" />
            )}
          </div>
          {lastResult.errorMessage ? (
            <p className="mt-1 text-muted-foreground">
              {lastResult.errorMessage}
            </p>
          ) : (
            <p className="mt-1 font-mono text-muted-foreground">
              Created: {lastResult.diff.createdCount} · Updated:{" "}
              {lastResult.diff.updatedCount} · Unchanged:{" "}
              {lastResult.diff.unchangedCount} · Key:{" "}
              {lastResult.idempotencyKey}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Recent Sync History
        </h3>
        {syncHistory.isLoading ? (
          <p className="text-xs text-muted-foreground">Loading sync history…</p>
        ) : (syncHistory.data ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No sync runs recorded yet.
          </p>
        ) : (
          <div className="space-y-1.5">
            {(syncHistory.data ?? []).slice(0, 5).map((run) => (
              <div
                key={run.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-foreground">
                    {run.source}
                  </span>
                  <StatusBadge
                    variant={
                      run.status === "succeeded"
                        ? "success"
                        : run.status === "unsupported"
                          ? "warning"
                          : "critical"
                    }
                    label={run.status}
                  />
                  {run.isDemoData && (
                    <StatusBadge variant="info" label="Demo" />
                  )}
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {new Date(run.startedAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
