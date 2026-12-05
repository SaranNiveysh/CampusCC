import * as React from "react";
import { redirect } from "next/navigation";
import {
  EmptyState,
  LoadingSkeleton,
  PageContainer,
} from "@/components/design-system";
import { PlannerWorkspace } from "@/features/planner/planner-workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function PlannerLoader() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <PageContainer>
        <EmptyState
          title="Supabase not configured"
          description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to access Study Planner."
        />
      </PageContainer>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/planner");
  }

  return <PlannerWorkspace userId={user.id} />;
}

export default function PlannerPage() {
  return (
    <React.Suspense
      fallback={
        <PageContainer>
          <LoadingSkeleton variant="page" count={3} />
        </PageContainer>
      }
    >
      <PlannerLoader />
    </React.Suspense>
  );
}
