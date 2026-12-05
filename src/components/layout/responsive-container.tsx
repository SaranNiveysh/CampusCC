import * as React from "react";
import { cn } from "@/lib/utils";

export interface ResponsiveContainerProps
  extends React.HTMLAttributes<HTMLDivElement> {
  /** Responsive column layout preset. */
  columns?: 1 | 2 | 3 | 4;
}

const COLUMN_CLASSES = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
} as const;

/**
 * Adaptive grid container for cards, KPI metrics, and module widgets.
 * Prevents horizontal overflow across mobile, tablet, and desktop viewports.
 */
export function ResponsiveContainer({
  columns = 3,
  className,
  children,
  ...props
}: ResponsiveContainerProps) {
  return (
    <div
      className={cn(
        "grid min-w-0 gap-4 sm:gap-5",
        COLUMN_CLASSES[columns],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
