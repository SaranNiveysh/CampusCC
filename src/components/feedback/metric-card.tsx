import * as React from "react";
import { Clock, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge, type StatusVariant } from "./status-badge";

export interface PredictionMeta {
  /** Key assumptions underlying the calculation (e.g., "Target: 75%, OD excluded"). */
  assumptions: string;
  /** Confidence or scope limitations (e.g., "Relative grading cutoffs may shift"). */
  limitations: string;
  /** Timestamp of the last data sync or demo snapshot. */
  lastSyncedAt: string;
}

export interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  status?: {
    variant: StatusVariant;
    label: string;
  };
  icon?: React.ReactNode;
  isDemo?: boolean;
  prediction?: PredictionMeta;
  className?: string;
}

/**
 * Reusable academic KPI card with tabular-numeral formatting,
 * accessible status indicators, optional DEMO DATA tag, and
 * transparent prediction metadata (assumptions, limitations, last sync).
 */
export function MetricCard({
  title,
  value,
  unit,
  subtitle,
  status,
  icon,
  isDemo = false,
  prediction,
  className,
}: MetricCardProps) {
  return (
    <article
      className={cn(
        "flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-4 text-card-foreground shadow-2xs sm:p-5",
        className
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {icon ? (
              <span className="text-muted-foreground" aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <h3 className="truncate text-sm font-medium text-muted-foreground">
              {title}
            </h3>
          </div>
          {isDemo ? (
            <span className="shrink-0 rounded border border-status-demo-border bg-status-demo-bg px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-status-demo uppercase">
              DEMO DATA
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
              {value}
            </span>
            {unit ? (
              <span className="font-mono text-xs font-medium text-muted-foreground">
                {unit}
              </span>
            ) : null}
          </div>
          {status ? (
            <StatusBadge variant={status.variant} label={status.label} />
          ) : null}
        </div>

        {subtitle ? (
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>

      {prediction ? (
        <div className="mt-4 space-y-1.5 border-t border-border/70 pt-3 text-[11px] leading-relaxed text-muted-foreground">
          <p className="flex items-start gap-1.5">
            <Info className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>
              <strong className="font-medium text-foreground/90">Assumptions:</strong>{" "}
              {prediction.assumptions}
            </span>
          </p>
          <p className="pl-4.5">
            <strong className="font-medium text-foreground/90">Limitations:</strong>{" "}
            {prediction.limitations}
          </p>
          <p className="flex items-center gap-1.5 pl-4.5 font-mono text-[10px]">
            <Clock className="size-3 shrink-0" aria-hidden="true" />
            <span>Last sync: {prediction.lastSyncedAt}</span>
          </p>
        </div>
      ) : null}
    </article>
  );
}
