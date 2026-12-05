import * as React from "react";
import { redirect } from "next/navigation";
import {
  EmptyState,
  LoadingSkeleton,
  PageContainer,
} from "@/components/design-system";
import { AcademicsWorkspace } from "@/features/academics/academics-workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function AcademicsLoader() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <PageContainer>
        <EmptyState
          title="Supabase not configured"
          description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to use persistent marks and GPA tracking."
        />
      </PageContainer>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/academics");
  }

  return <AcademicsWorkspace userId={user.id} />;
}

export default function AcademicsPage() {
  return (
    <React.Suspense
      fallback={
        <PageContainer>
          <LoadingSkeleton variant="page" count={3} />
        </PageContainer>
      }
    >
      <AcademicsLoader />
    </React.Suspense>
  );
}
