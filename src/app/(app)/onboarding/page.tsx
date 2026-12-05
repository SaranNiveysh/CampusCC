import * as React from "react";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import {
  EmptyState,
  LoadingSkeleton,
  PageContainer,
  PageHeader,
  StatusBadge,
} from "@/components/design-system";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function OnboardingContent() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <EmptyState
        title="Supabase not configured"
        description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to load and save your student profile."
      />
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/onboarding");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "full_name, registration_number, campus, programme, current_semester"
    )
    .eq("id", user.id)
    .maybeSingle();

  return (
    <OnboardingForm
      userId={user.id}
      initialValues={{
        fullName: profile?.full_name ?? "",
        registrationNumber: profile?.registration_number ?? "",
        campus: profile?.campus ?? "VIT Chennai",
        programme: profile?.programme ?? "",
        currentSemester: profile?.current_semester ?? 1,
      }}
    />
  );
}

export default function OnboardingPage() {
  return (
    <PageContainer size="narrow" className="space-y-6">
      <PageHeader
        title="Student Onboarding"
        description="Complete your CampusCC profile. Registration number is optional display metadata and is never used for authentication."
        badge={<StatusBadge variant="info" label="Profile Setup" />}
      />

      <React.Suspense fallback={<LoadingSkeleton variant="card" />}>
        <OnboardingContent />
      </React.Suspense>
    </PageContainer>
  );
}
