import * as React from "react";
import { cn } from "@/lib/utils";

export interface CampusLogoProps {
  collapsed?: boolean;
  className?: string;
}

export function CampusLogo({ collapsed = false, className }: CampusLogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-4.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3L4 7.5v9L12 21l8-4.5v-9L12 3z" />
          <path d="M12 12l8-4.5" />
          <path d="M12 12v9" />
          <path d="M12 12L4 7.5" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold tracking-tight text-foreground">
            CampusCC
          </span>
          <span className="truncate text-[10px] font-medium text-muted-foreground">
            VIT Chennai
          </span>
        </div>
      )}
    </div>
  );
}
