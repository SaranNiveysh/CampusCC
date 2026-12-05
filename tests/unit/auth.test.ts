import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  GENERIC_PASSWORD_RESET_MESSAGE,
  forgotPasswordSchema,
  loginSchema,
  onboardingSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/auth/schemas";
import { sanitizeRedirectPath } from "@/lib/auth/redirect";
import { toPermittedProfileUpdate } from "@/lib/auth/profile";
import {
  isAuthRoute,
  isProtectedRoute,
  updateSession,
} from "@/lib/supabase/proxy";

const mockGetUser = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

describe("Auth validation & safe redirects", () => {
  it("validates login, signup, forgot-password, reset-password, and onboarding schemas", () => {
    expect(
      loginSchema.safeParse({ email: "a@vit.ac.in", password: "password123" })
        .success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "bad", password: "123" }).success
    ).toBe(false);

    expect(
      signupSchema.safeParse({
        fullName: "Aarav",
        email: "a@vit.ac.in",
        password: "password123",
        confirmPassword: "mismatch",
      }).success
    ).toBe(false);

    expect(
      forgotPasswordSchema.safeParse({ email: "a@vit.ac.in" }).success
    ).toBe(true);
    expect(GENERIC_PASSWORD_RESET_MESSAGE).toContain("If an account exists");

    expect(
      resetPasswordSchema.safeParse({
        password: "newpassword123",
        confirmPassword: "newpassword123",
      }).success
    ).toBe(true);

    expect(
      onboardingSchema.safeParse({
        fullName: "Aarav Sharma",
        registrationNumber: "24BCE1000",
        campus: "VIT Chennai",
        programme: "B.Tech CSE",
        currentSemester: 3,
      }).success
    ).toBe(true);

    expect(
      onboardingSchema.safeParse({
        fullName: "Aarav",
        registrationNumber: "BAD!@#",
        campus: "VIT Chennai",
        programme: "B.Tech CSE",
        currentSemester: 15,
      }).success
    ).toBe(false);
  });

  it("blocks open redirects in sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("/attendance?tab=od")).toBe(
      "/attendance?tab=od"
    );
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/dashboard\nSet-Cookie:x=1")).toBe(
      "/dashboard"
    );
    expect(sanitizeRedirectPath(null, "/login")).toBe("/login");
  });

  it("extracts only permitted profile fields and strips unauthorized keys", () => {
    const raw = {
      id: "attacker-uuid",
      created_at: "2020-01-01",
      fullName: "  Aarav Sharma  ",
      registrationNumber: "24bce1000",
      campus: "VIT Chennai",
      programme: "B.Tech CSE",
      currentSemester: 4,
    };

    const result = toPermittedProfileUpdate(raw);
    expect(result).toEqual({
      full_name: "Aarav Sharma",
      registration_number: "24BCE1000",
      campus: "VIT Chennai",
      programme: "B.Tech CSE",
      current_semester: 4,
      onboarding_completed: true,
    });
    expect("id" in result).toBe(false);
    expect("created_at" in result).toBe(false);
  });
});

describe("Protected route proxy & auth session handling (mocked Supabase)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
  });

  it("classifies protected and auth routes accurately", () => {
    expect(isProtectedRoute("/dashboard")).toBe(true);
    expect(isProtectedRoute("/attendance")).toBe(true);
    expect(isProtectedRoute("/settings")).toBe(true);
    expect(isProtectedRoute("/onboarding")).toBe(true);
    expect(isProtectedRoute("/demo")).toBe(false);
    expect(isProtectedRoute("/login")).toBe(false);

    expect(isAuthRoute("/login")).toBe(true);
    expect(isAuthRoute("/signup")).toBe(true);
    expect(isAuthRoute("/forgot-password")).toBe(true);
  });

  it("redirects unauthenticated users on protected routes to /login with safe next", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });

    const req = new NextRequest("http://localhost:3000/attendance?view=summary");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    const location = res.headers.get("location");
    expect(location).toBe(
      "http://localhost:3000/login?next=%2Fattendance%3Fview%3Dsummary"
    );
  });

  it("allows authenticated users on protected routes and redirects them away from /login", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-123", email: "student@vit.ac.in" } },
    });

    const dashReq = new NextRequest("http://localhost:3000/dashboard");
    const dashRes = await updateSession(dashReq);
    expect(dashRes.status).toBe(200);

    const loginReq = new NextRequest(
      "http://localhost:3000/login?next=//evil.com"
    );
    const loginRes = await updateSession(loginReq);
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get("location")).toBe(
      "http://localhost:3000/dashboard"
    );
  });
});
