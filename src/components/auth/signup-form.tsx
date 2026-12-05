"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import { signupSchema, type SignupInput } from "@/lib/auth/schemas";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { AuthCard } from "./auth-card";

export function SignupForm({
  isSupabaseConfigured,
}: {
  isSupabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: SignupInput) {
    setServerError(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setServerError(
        "Authentication service is not configured in this environment."
      );
      return;
    }

    const emailRedirectTo = `${window.location.origin}/auth/callback?next=/onboarding`;
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo,
        data: {
          full_name: values.fullName,
        },
      },
    });

    if (error) {
      setServerError(error.message);
      return;
    }

    if (data.session) {
      router.push("/onboarding");
      router.refresh();
      return;
    }

    setSubmitted(true);
  }

  return (
    <AuthCard
      title="Create your CampusCC account"
      description="Set up your personal VIT Chennai student command centre."
      isSupabaseConfigured={isSupabaseConfigured}
      footer={
        <p>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      {submitted ? (
        <div
          role="status"
          className="space-y-3 rounded-lg border border-status-success-border bg-status-success-bg p-4 text-xs text-status-success"
        >
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>Check your inbox</span>
          </div>
          <p className="text-foreground/85">
            If your email requires confirmation, follow the verification link to
            complete sign-up and continue to onboarding.
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          {serverError ? (
            <ErrorState title="Sign-up failed" message={serverError} />
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="signup-name"
              className="block text-xs font-medium text-foreground"
            >
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              aria-invalid={Boolean(errors.fullName)}
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              placeholder="Aarav Sharma"
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p className="text-xs text-status-critical">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-foreground"
            >
              Email address
            </label>
            <input
              id="signup-email"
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

          <div className="space-y-1.5">
            <label
              htmlFor="signup-password"
              className="block text-xs font-medium text-foreground"
            >
              Password
            </label>
            <input
              id="signup-password"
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
              htmlFor="signup-confirm"
              className="block text-xs font-medium text-foreground"
            >
              Confirm password
            </label>
            <input
              id="signup-confirm"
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
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create account</span>
            )}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
