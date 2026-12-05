import { onboardingSchema, type OnboardingInput } from "./schemas";

export interface UserProfile {
  id: string;
  full_name: string | null;
  registration_number: string | null;
  campus: string;
  programme: string | null;
  current_semester: number | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface PermittedProfileUpdate {
  full_name: string;
  registration_number: string | null;
  campus: string;
  programme: string;
  current_semester: number;
  onboarding_completed: true;
}

/**
 * Validates and extracts only permitted profile fields for update.
 * Never accepts client-supplied `id`, `created_at`, or `updated_at`.
 */
export function toPermittedProfileUpdate(
  raw: OnboardingInput
): PermittedProfileUpdate {
  const parsed = onboardingSchema.parse(raw);
  return {
    full_name: parsed.fullName,
    registration_number:
      parsed.registrationNumber && parsed.registrationNumber.length > 0
        ? parsed.registrationNumber.toUpperCase()
        : null,
    campus: parsed.campus,
    programme: parsed.programme,
    current_semester: parsed.currentSemester,
    onboarding_completed: true,
  };
}
