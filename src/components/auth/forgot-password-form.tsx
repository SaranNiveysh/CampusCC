"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import {
  GENERIC_PASSWORD_RESET_MESSAGE,
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/auth/schemas";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { AuthCard } from "./auth-card";

export function ForgotPasswordForm({
  isSupabaseConfigured,
}: {
  isSupabaseConfigured: boolean;
}) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    setServerError(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setServerError(
        "Authentication service is not configured in this environment."
      );
      return;
    }

    const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
    await supabase.auth.resetPasswordForEmail(values.email, { redirectTo });
    // Always display generic non-enumerating confirmation regardless of whether
    // the email exists in auth.users.
    setSubmitted(true);
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your email address to receive a password recovery link."
      isSupabaseConfigured={isSupabaseConfigured}
      footer={
        <p>
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      }
    >
      {submitted ? (
        <div
          role="status"
          className="space-y-2 rounded-lg border border-status-success-border bg-status-success-bg p-4 text-xs text-status-success"
        >
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>Request received</span>
          </div>
          <p className="text-foreground/85">{GENERIC_PASSWORD_RESET_MESSAGE}</p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          {serverError ? (
            <ErrorState title="Unable to send reset link" message={serverError} />
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="forgot-email"
              className="block text-xs font-medium text-foreground"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              placeholder="you@vitstudent.ac.in"
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-xs text-status-critical">
                {errors.email.message}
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
                <span>Sending link...</span>
              </>
            ) : (
              <span>Send reset link</span>
            )}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
