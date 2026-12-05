import * as React from "react";
import { redirect } from "next/navigation";
import {
  EmptyState,
  LoadingSkeleton,
  PageContainer,
} from "@/components/design-system";
import { TimetableWorkspace } from "@/features/timetable/timetable-workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function TimetableLoader() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <PageContainer>
        <EmptyState
          title="Supabase not configured"
          description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to access your Timetable."
        />
      </PageContainer>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/timetable");
  }

  return <TimetableWorkspace userId={user.id} />;
}

export default function TimetablePage() {
  return (
    <React.Suspense
      fallback={
        <PageContainer>
          <LoadingSkeleton variant="page" count={3} />
        </PageContainer>
      }
    >
      <TimetableLoader />
    </React.Suspense>
  );
}
