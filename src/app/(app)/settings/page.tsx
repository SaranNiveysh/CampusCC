import * as React from "react";
import {
  PageContainer,
  PageHeader,
  SectionHeader,
  ThemeToggle,
} from "@/components/design-system";
import { VtopSyncPanel } from "@/features/sync/vtop-sync-panel";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function SyncLoader() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return <VtopSyncPanel userId={user.id} />;
}

export default function SettingsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Settings & Privacy"
        description="Theme preferences, VTOP connector boundary, and synchronization history."
      />

      <section
        aria-labelledby="appearance-heading"
        className="space-y-4 rounded-xl border border-border bg-card p-5"
      >
        <SectionHeader
          title="Appearance"
          description="Choose Light, Dark, or System colour theme. Preferences persist automatically."
        />
        <ThemeToggle />
      </section>

      <React.Suspense fallback={null}>
        <SyncLoader />
      </React.Suspense>
    </PageContainer>
  );
}
