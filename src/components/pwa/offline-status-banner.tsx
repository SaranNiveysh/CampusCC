"use client";

import * as React from "react";
import { Download, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearAllScopedOfflineSnapshots } from "@/lib/offline/scoped-cache";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

export function OfflineStatusBanner() {
  const isOnline = React.useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  const [installPrompt, setInstallPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-fatal in unsupported/dev environments
      });
    }

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);

    const supabase = createSupabaseBrowserClient();
    const authSub = supabase?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        clearAllScopedOfflineSnapshots();
      }
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      authSub?.data.subscription.unsubscribe();
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  if (isOnline && !installPrompt) {
    return null;
  }

  return (
    <div className="space-y-2 px-4 pt-3 sm:px-6">
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-foreground"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 text-amber-500" />
            <span>
              <strong>Offline Mode:</strong> Showing cached read-only data
              where available. Writes are disabled until connectivity returns.
            </span>
          </div>
        </div>
      )}

      {installPrompt && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2 text-xs">
          <span className="text-foreground">
            Install <strong>CampusCC</strong> as a standalone app for quick
            access.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleInstall()}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Install App
          </Button>
        </div>
      )}
    </div>
  );
}
