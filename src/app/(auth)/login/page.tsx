import * as React from "react";
import { LoginForm } from "@/components/auth/login-form";
import { LoadingSkeleton } from "@/components/design-system";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <React.Suspense fallback={<LoadingSkeleton variant="card" />}>
      <LoginForm isSupabaseConfigured={configured} />
    </React.Suspense>
  );
}
