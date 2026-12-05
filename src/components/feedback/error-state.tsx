import * as React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/**
 * Accessible error state panel with screen-reader alert semantics
 * and an optional recovery action.
 */
export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
  retryLabel = "Try again",
  className,
}: ErrorStateProps) {
  const titleId = React.useId();

  return (
    <div
      role="alert"
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col items-start justify-between gap-4 rounded-xl border border-status-critical-border bg-status-critical-bg p-4 sm:flex-row sm:items-center sm:p-5",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 size-5 shrink-0 text-status-critical"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h3
            id={titleId}
            className="text-sm font-semibold text-status-critical"
          >
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-foreground/85 sm:text-sm">
            {message}
          </p>
        </div>
      </div>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="shrink-0 border-status-critical-border bg-card text-foreground hover:bg-muted"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span>{retryLabel}</span>
        </Button>
      ) : null}
    </div>
  );
}
