"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronRight, Search, User } from "lucide-react";
import { getNavItemByPathname } from "@/config/navigation";
import { clearAllScopedOfflineSnapshots } from "@/lib/offline/scoped-cache";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { CampusLogo } from "./campus-logo";
import { ThemeToggle } from "./theme-toggle";

export interface AppHeaderProps {
  onOpenCommandPalette: () => void;
}

export function AppHeader({ onOpenCommandPalette }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const currentItem = getNavItemByPathname(pathname);
  const pageTitle = currentItem?.label ?? "CampusCC";

  const [openMenu, setOpenMenu] = React.useState<
    "notifications" | "profile" | null
  >(null);

  const headerRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-xs lg:px-6"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Link
          href="/dashboard"
          aria-label="CampusCC Dashboard"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        >
          <CampusLogo collapsed />
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 text-sm"
        >
          <span className="hidden text-muted-foreground lg:inline">
            CampusCC
          </span>
          <ChevronRight
            className="hidden size-3.5 text-muted-foreground lg:inline"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-foreground">
            {pageTitle}
          </span>
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open command palette"
          className="inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-muted/50 px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring outline-none sm:w-48 sm:justify-between"
        >
          <span className="flex items-center gap-1.5">
            <Search className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Quick jump...</span>
          </span>
          <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-block">
            ⌘K
          </kbd>
        </button>

        <div className="hidden sm:block">
          <ThemeToggle compact />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) =>
                prev === "notifications" ? null : "notifications"
              )
            }
            aria-expanded={openMenu === "notifications"}
            aria-label="Notifications"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring outline-none"
          >
            <Bell className="size-4" aria-hidden="true" />
          </button>

          {openMenu === "notifications" && (
            <div
              role="dialog"
              aria-label="Notifications panel"
              className="absolute right-0 mt-2 w-72 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-md"
            >
              <p className="text-xs font-semibold text-foreground">
                Notifications
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                No unread notifications. Academic alerts will appear here once
                reminders are configured.
              </p>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === "profile" ? null : "profile"))
            }
            aria-expanded={openMenu === "profile"}
            aria-label="Profile menu"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring outline-none"
          >
            <User className="size-4" aria-hidden="true" />
          </button>

          {openMenu === "profile" && (
            <div
              role="dialog"
              aria-label="Profile menu panel"
              className="absolute right-0 mt-2 w-64 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-md"
            >
              <div className="border-b border-border pb-2">
                <p className="text-xs font-semibold text-foreground">
                  Student Account
                </p>
                <p className="text-[11px] text-muted-foreground">
                  VIT Chennai · VTOP not connected
                </p>
              </div>
              <div className="mt-2 space-y-1">
                <Link
                  href="/onboarding"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-md px-2 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Profile &amp; Onboarding
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setOpenMenu(null)}
                  className="block rounded-md px-2 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Settings &amp; Privacy
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    clearAllScopedOfflineSnapshots();
                    const supabase = createSupabaseBrowserClient();
                    if (supabase) {
                      await supabase.auth.signOut();
                    }
                    await fetch("/auth/signout", { method: "POST" }).catch(
                      () => {}
                    );
                    router.push("/login");
                    router.refresh();
                  }}
                  className="w-full rounded-md px-2 py-1.5 text-left text-xs font-medium text-status-critical hover:bg-muted"
                >
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
