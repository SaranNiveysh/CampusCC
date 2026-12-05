import * as React from "react";
import Link from "next/link";
import { FlaskConical, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AuthCardProps {
  title: string;
  description: string;
  isSupabaseConfigured: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function AuthCard({
  title,
  description,
  isSupabaseConfigured,
  children,
  footer,
  className,
}: AuthCardProps) {
  return (
    <div
      className={cn(
        "w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xs sm:p-7",
        className
      )}
    >
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      {!isSupabaseConfigured && (
        <aside
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-status-info-border bg-status-info-bg p-3 text-xs text-status-info"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              Supabase environment not configured
            </p>
            <p className="text-muted-foreground">
              Set{" "}
              <code className="font-mono text-[11px]">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              and{" "}
              <code className="font-mono text-[11px]">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>{" "}
              in <code className="font-mono text-[11px]">.env.local</code> to
              enable live authentication, or explore Demo Mode below.
            </p>
          </div>
        </aside>
      )}

      <div className="mt-5">{children}</div>

      <div className="mt-5 border-t border-border pt-4">
        <Link
          href="/demo"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-status-demo-border bg-status-demo-bg px-3 py-2 text-xs font-medium text-status-demo transition-colors hover:opacity-90"
        >
          <FlaskConical className="size-3.5" aria-hidden="true" />
          <span>Explore Isolated Demo Mode (DEMO DATA)</span>
        </Link>
      </div>

      {footer ? (
        <div className="mt-4 text-center text-xs text-muted-foreground">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
