"use client";

import * as React from "react";
import { AppHeader } from "./app-header";
import { CommandPalette } from "./command-palette";
import { DesktopSidebar } from "./desktop-sidebar";
import { MobileNav } from "./mobile-nav";
import { OfflineStatusBanner } from "@/components/pwa/offline-status-banner";

export interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onOpenCommandPalette={() => setCommandOpen(true)} />
        <OfflineStatusBanner />

        <main className="min-w-0 flex-1 pb-20 lg:pb-8">{children}</main>
      </div>

      <MobileNav />
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
