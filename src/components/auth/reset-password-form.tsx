"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/lib/auth/schemas";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { AuthCard } from "./auth-card";

export function ResetPasswordForm({
  isSupabaseConfigured,
}: {
  isSupabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [updated, setUpdated] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordInput) {
    setServerError(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setServerError(
        "Authentication service is not configured in this environment."
      );
      return;
    }

    const { error } = await supabase.auth.updateUser({
      password: values.password,
    });

    if (error) {
      setServerError(
        "Your recovery session may have expired. Request a new password reset link."
      );
      return;
    }

    setUpdated(true);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthCard
      title="Set a new password"
      description="Choose a strong password for your CampusCC account."
      isSupabaseConfigured={isSupabaseConfigured}
      footer={
        <p>
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            Return to sign in
          </Link>
        </p>
      }
    >
      {updated ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-status-success-border bg-status-success-bg p-4 text-xs font-medium text-status-success"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Password updated. Redirecting to your workspace...</span>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          {serverError ? (
            <ErrorState title="Password update failed" message={serverError} />
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="reset-password"
              className="block text-xs font-medium text-foreground"
            >
              New password
            </label>
            <input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              placeholder="At least 8 characters"
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-xs text-status-critical">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-confirm"
              className="block text-xs font-medium text-foreground"
            >
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              placeholder="Re-enter password"
              {...register("confirmPassword")}
            />
            {errors.confirmPassword ? (
              <p className="text-xs text-status-critical">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="h-9 w-full"
            disabled={isSubmitting || !isSupabaseConfigured}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Update password</span>
            )}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
