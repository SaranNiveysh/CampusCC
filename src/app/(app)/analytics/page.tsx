import * as React from "react";
import { redirect } from "next/navigation";
import {
  EmptyState,
  LoadingSkeleton,
  PageContainer,
} from "@/components/design-system";
import { AnalyticsWorkspace } from "@/features/analytics/analytics-workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function AnalyticsLoader() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <PageContainer>
        <EmptyState
          title="Supabase not configured"
          description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to access Academic Analytics."
        />
      </PageContainer>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/analytics");
  }

  return <AnalyticsWorkspace userId={user.id} />;
}

export default function AnalyticsPage() {
  return (
    <React.Suspense
      fallback={
        <PageContainer>
          <LoadingSkeleton variant="page" count={3} />
        </PageContainer>
      }
    >
      <AnalyticsLoader />
    </React.Suspense>
  );
}
