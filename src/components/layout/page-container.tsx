import * as React from "react";
import { cn } from "@/lib/utils";

export interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Maximum width preset for the page content area. */
  size?: "default" | "narrow" | "wide";
}

const MAX_WIDTH_CLASS = {
  narrow: "max-w-4xl",
  default: "max-w-[1360px]",
  wide: "max-w-[1440px]",
} as const;

/**
 * Standardised page wrapper providing consistent horizontal margins,
 * sidebar-compatible min-w-0 flex sizing, and bottom mobile nav clearance.
 */
export function PageContainer({
  size = "default",
  className,
  children,
  ...props
}: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6 lg:px-8",
        MAX_WIDTH_CLASS[size],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
