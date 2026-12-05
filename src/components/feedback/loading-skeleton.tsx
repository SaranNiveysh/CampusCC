import * as React from "react";
import { cn } from "@/lib/utils";

export interface LoadingSkeletonProps {
  variant?: "card" | "list" | "table" | "page";
  count?: number;
  className?: string;
}

function SkeletonBar({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      aria-hidden="true"
    />
  );
}

/**
 * Structural loading skeletons matching CampusCC card, list, and table layouts.
 */
export function LoadingSkeleton({
  variant = "card",
  count = 3,
  className,
}: LoadingSkeletonProps) {
  if (variant === "list") {
    return (
      <div
        role="status"
        aria-label="Loading content"
        className={cn("space-y-3", className)}
      >
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4"
          >
            <div className="flex-1 space-y-2">
              <SkeletonBar className="h-4 w-1/3" />
              <SkeletonBar className="h-3 w-1/2" />
            </div>
            <SkeletonBar className="h-6 w-16 rounded-full" />
          </div>
        ))}
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (variant === "table") {
    return (
      <div
        role="status"
        aria-label="Loading table"
        className={cn(
          "overflow-hidden rounded-xl border border-border bg-card",
          className
        )}
      >
        <div className="border-b border-border bg-muted/40 px-4 py-3">
          <SkeletonBar className="h-4 w-1/4" />
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: count }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-4 py-3.5">
              <SkeletonBar className="h-4 w-20" />
              <SkeletonBar className="h-4 flex-1" />
              <SkeletonBar className="h-4 w-16" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (variant === "page") {
    return (
      <div
        role="status"
        aria-label="Loading page"
        className={cn("space-y-6", className)}
      >
        <div className="space-y-2 border-b border-border pb-5">
          <SkeletonBar className="h-7 w-48" />
          <SkeletonBar className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: count }).map((_, index) => (
            <div
              key={index}
              className="space-y-3 rounded-xl border border-border bg-card p-5"
            >
              <SkeletonBar className="h-4 w-28" />
              <SkeletonBar className="h-8 w-20" />
              <SkeletonBar className="h-3 w-40" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading card"
      className={cn(
        "space-y-3 rounded-xl border border-border bg-card p-5",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <SkeletonBar className="h-4 w-28" />
        <SkeletonBar className="h-5 w-16 rounded-full" />
      </div>
      <SkeletonBar className="h-8 w-24" />
      <SkeletonBar className="h-3 w-44" />
      <span className="sr-only">Loading...</span>
    </div>
  );
}
