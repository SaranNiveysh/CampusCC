import * as React from "react";
import { redirect } from "next/navigation";
import {
  EmptyState,
  LoadingSkeleton,
  PageContainer,
} from "@/components/design-system";
import { AssistantWorkspace } from "@/features/assistant/assistant-workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function AssistantLoader() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <PageContainer>
        <EmptyState
          title="Supabase not configured"
          description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to access the AI Assistant."
        />
      </PageContainer>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/assistant");
  }

  return <AssistantWorkspace userId={user.id} />;
}

export default function AssistantPage() {
  return (
    <React.Suspense
      fallback={
        <PageContainer>
          <LoadingSkeleton variant="page" count={3} />
        </PageContainer>
      }
    >
      <AssistantLoader />
    </React.Suspense>
  );
}
