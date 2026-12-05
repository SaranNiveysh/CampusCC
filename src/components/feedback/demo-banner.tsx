import * as React from "react";
import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DemoBannerProps {
  lastSnapshotLabel?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Unmistakable banner displayed whenever fictional demo data is active,
 * ensuring demo records are never confused with live VTOP records.
 */
export function DemoBanner({
  lastSnapshotLabel,
  className,
  children,
}: DemoBannerProps) {
  return (
    <aside
      role="status"
      aria-label="Demo data notice"
      className={cn(
        "flex flex-col gap-2 rounded-xl border border-status-demo-border bg-status-demo-bg px-4 py-3 text-xs text-status-demo sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <FlaskConical className="mt-0.5 size-4 shrink-0 sm:mt-0" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-semibold tracking-wide uppercase">
            DEMO DATA — Fictional VIT Chennai Preview
          </p>
          <p className="text-foreground/80">
            {children ??
              "Values shown here are simulated for development and testing. They are not live VTOP records."}
          </p>
        </div>
      </div>
      {lastSnapshotLabel ? (
        <span className="shrink-0 font-mono text-[11px] font-medium text-foreground/75">
          Snapshot: {lastSnapshotLabel}
        </span>
      ) : null}
    </aside>
  );
}
