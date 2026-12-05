"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Resolver } from "react-hook-form";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import { toPermittedProfileUpdate } from "@/lib/auth/profile";
import { onboardingSchema, type OnboardingInput } from "@/lib/auth/schemas";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface OnboardingFormProps {
  userId: string;
  initialValues?: Partial<OnboardingInput>;
}

export function OnboardingForm({ userId, initialValues }: OnboardingFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema) as Resolver<OnboardingInput>,
    defaultValues: {
      fullName: initialValues?.fullName ?? "",
      registrationNumber: initialValues?.registrationNumber ?? "",
      campus: initialValues?.campus ?? "VIT Chennai",
      programme: initialValues?.programme ?? "",
      currentSemester: initialValues?.currentSemester ?? 1,
    },
  });

  async function onSubmit(values: OnboardingInput) {
    setServerError(null);
    setSaved(false);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setServerError(
        "Supabase is not configured in this environment. Profile changes cannot be saved."
      );
      return;
    }

    const payload = toPermittedProfileUpdate(values);
    const { error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", userId);

    if (error) {
      setServerError("Unable to save profile details. Please try again.");
      return;
    }

    setSaved(true);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6"
      noValidate
    >
      {serverError ? (
        <ErrorState title="Could not save profile" message={serverError} />
      ) : null}

      {saved ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-status-success-border bg-status-success-bg p-3 text-xs font-medium text-status-success"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Profile saved. Redirecting to Dashboard...</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="onb-name"
            className="block text-xs font-medium text-foreground"
          >
            Full name
          </label>
          <input
            id="onb-name"
            type="text"
            className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            placeholder="Your full name"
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
            htmlFor="onb-reg"
            className="block text-xs font-medium text-foreground"
          >
            Registration number{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="onb-reg"
            type="text"
            className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm text-foreground uppercase outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            placeholder="e.g. 24BCE1000"
            {...register("registrationNumber")}
          />
          <p className="text-[11px] text-muted-foreground">
            Optional display metadata only; never used for authentication or
            student verification.
          </p>
          {errors.registrationNumber ? (
            <p className="text-xs text-status-critical">
              {errors.registrationNumber.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="onb-campus"
            className="block text-xs font-medium text-foreground"
          >
            Campus
          </label>
          <input
            id="onb-campus"
            type="text"
            className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            {...register("campus")}
          />
          {errors.campus ? (
            <p className="text-xs text-status-critical">
              {errors.campus.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="onb-programme"
            className="block text-xs font-medium text-foreground"
          >
            Programme / Degree
          </label>
          <input
            id="onb-programme"
            type="text"
            className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            placeholder="e.g. B.Tech Computer Science"
            {...register("programme")}
          />
          {errors.programme ? (
            <p className="text-xs text-status-critical">
              {errors.programme.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="onb-sem"
            className="block text-xs font-medium text-foreground"
          >
            Current semester
          </label>
          <input
            id="onb-sem"
            type="number"
            min={1}
            max={12}
            className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            {...register("currentSemester")}
          />
          {errors.currentSemester ? (
            <p className="text-xs text-status-critical">
              {errors.currentSemester.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Saving profile...</span>
            </>
          ) : (
            <span>Save &amp; continue</span>
          )}
        </Button>
      </div>
    </form>
  );
}
