import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Full name must be 100 characters or fewer."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const onboardingSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer."),
  registrationNumber: z
    .string()
    .trim()
    .max(24, "Registration number must be 24 characters or fewer.")
    .regex(
      /^[A-Za-z0-9]*$/,
      "Registration number may only contain letters and numbers."
    )
    .optional()
    .or(z.literal("")),
  campus: z
    .string()
    .trim()
    .min(2, "Campus is required.")
    .max(60, "Campus must be 60 characters or fewer."),
  programme: z
    .string()
    .trim()
    .min(2, "Programme / degree is required.")
    .max(80, "Programme must be 80 characters or fewer."),
  currentSemester: z.coerce
    .number()
    .int("Semester must be a whole number.")
    .min(1, "Semester must be between 1 and 12.")
    .max(12, "Semester must be between 1 and 12."),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;

/**
 * Generic non-enumerating password reset response so attackers cannot infer
 * whether an email address has a CampusCC account.
 */
export const GENERIC_PASSWORD_RESET_MESSAGE =
  "If an account exists for that email address, a password reset link has been sent.";
