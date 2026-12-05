import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Info,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusVariant =
  | "success"
  | "warning"
  | "critical"
  | "info"
  | "demo";

const STATUS_STYLES: Record<
  StatusVariant,
  {
    container: string;
    icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  }
> = {
  success: {
    container:
      "bg-status-success-bg text-status-success border-status-success-border",
    icon: CheckCircle2,
  },
  warning: {
    container:
      "bg-status-warning-bg text-status-warning border-status-warning-border",
    icon: AlertTriangle,
  },
  critical: {
    container:
      "bg-status-critical-bg text-status-critical border-status-critical-border",
    icon: XCircle,
  },
  info: {
    container: "bg-status-info-bg text-status-info border-status-info-border",
    icon: Info,
  },
  demo: {
    container: "bg-status-demo-bg text-status-demo border-status-demo-border",
    icon: FlaskConical,
  },
};

export interface StatusBadgeProps {
  variant: StatusVariant;
  label: string;
  className?: string;
}

/**
 * Accessible academic status pill.
 * Always pairs a semantic icon with a text label so status is never
 * communicated by colour alone.
 */
export function StatusBadge({ variant, label, className }: StatusBadgeProps) {
  const { container, icon: Icon } = STATUS_STYLES[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        container,
        className
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden={true} />
      <span>{label}</span>
    </span>
  );
}
