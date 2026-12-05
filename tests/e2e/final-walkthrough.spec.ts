import { test, expect } from "@playwright/test";

const hasSupabaseEnv = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

test.describe("Final End-to-End Product Walkthrough", () => {
  test.skip(
    !hasSupabaseEnv,
    "Requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY for live auth walkthrough."
  );

  test("exercises full authenticated user journey across all Sprint 1-5 modules and cleans up cache on sign-out", async ({
    page,
  }) => {
    const runId = Date.now();
    const email = `walkthrough-${runId}@example.com`;
    const password = "Walkthrough!2026";

    // 1. Sign Up -> Onboarding or Dashboard
    await page.goto("/signup");
    await page.getByLabel("Full name").fill("Walkthrough Student");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    await page.getByRole("button", { name: /create account/i }).click();

    await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 15000 });

    if (page.url().includes("/onboarding")) {
      await page.getByLabel("Programme / Degree").fill("B.Tech CSE");
      await page.getByRole("button", { name: /save & continue/i }).click();
      await page.waitForURL(/\/dashboard/, { timeout: 15000 });
    }

    // 2. Dashboard
    await expect(
      page.getByRole("heading", { name: "Command Centre" })
    ).toBeVisible();

    // Create a semester from WorkspaceSetupBar if prompted
    const semNameInput = page.getByPlaceholder(/Fall 2026/i);
    if (await semNameInput.isVisible()) {
      await semNameInput.fill("Fall 2026");
      await page.getByRole("button", { name: /create semester/i }).click();
      await expect(page.getByText("Fall 2026")).toBeVisible({ timeout: 10000 });
    }

    // 3. Timetable & FFCS
    await page.goto("/timetable");
    await expect(
      page.getByRole("heading", { name: "Timetable & FFCS Planner" })
    ).toBeVisible();
    await page.getByRole("button", { name: /add class/i }).first().click();
    await page.getByPlaceholder("e.g. CSE2001").fill("CSE2001");
    await page
      .getByPlaceholder("e.g. Data Structures & Algorithms")
      .fill("Data Structures");
    await page.getByRole("button", { name: /^add class$/i }).last().click();
    await expect(page.getByText("CSE2001").first()).toBeVisible({
      timeout: 10000,
    });

    // 4. Assignments
    await page.goto("/assignments");
    await expect(
      page.getByRole("heading", { name: "Assignments & Deadlines" })
    ).toBeVisible();
    await page.getByRole("button", { name: /add assignment/i }).first().click();
    await page
      .getByPlaceholder("e.g. CSE2001 Digital Assignment 2")
      .fill("Walkthrough DA-1");
    await page.getByRole("button", { name: /create assignment/i }).click();
    await expect(page.getByText("Walkthrough DA-1").first()).toBeVisible({
      timeout: 10000,
    });

    // 5. Study Planner
    await page.goto("/planner");
    await expect(
      page.getByRole("heading", { name: "Study Planner" })
    ).toBeVisible();
    await page.getByRole("button", { name: /new goal/i }).click();
    await page
      .getByPlaceholder("e.g. CAT-2 Algorithms Prep")
      .fill("Walkthrough Goal");
    await page.getByRole("button", { name: /create goal/i }).click();
    await expect(page.getByText("Walkthrough Goal")).toBeVisible({
      timeout: 10000,
    });

    // 6. Analytics
    await page.goto("/analytics");
    await expect(
      page.getByRole("heading", { name: "Academic Analytics" })
    ).toBeVisible();
    await expect(page.getByText("Actual User Data Only")).toBeVisible();

    // 7. AI Assistant (opt-in default off -> toggle on -> ask -> citations)
    await page.goto("/assistant");
    await expect(
      page.getByRole("heading", { name: "AI Academic Assistant" })
    ).toBeVisible();
    const deadlinesCheckbox = page
      .locator("label")
      .filter({ hasText: "Share Assignments & Deadlines" })
      .locator('input[type="checkbox"]');
    await expect(deadlinesCheckbox).not.toBeChecked();
    await deadlinesCheckbox.check();
    await page
      .getByLabel("Ask CampusCC Assistant")
      .fill("What deadlines do I have?");
    await page.getByRole("button", { name: /ask assistant/i }).click();
    await expect(page.getByText("Walkthrough DA-1").first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText("Data Sources Cited")).toBeVisible();

    // 8. Settings & VTOP Connector Boundary
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Settings & Privacy" })
    ).toBeVisible();
    await page
      .getByRole("button", { name: /run simulated fixture dry-run/i })
      .click();
    await expect(page.getByText(/Last Sync \(demo\): succeeded/i)).toBeVisible({
      timeout: 10000,
    });
    await page
      .getByRole("button", { name: /check live vtop boundary/i })
      .click();
    await expect(
      page.getByText(/Last Sync \(vtop\): unsupported/i)
    ).toBeVisible({ timeout: 10000 });

    // 9. Dashboard offline snapshot + Sign Out cache cleanup
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Command Centre" })
    ).toBeVisible();
    const hasOfflineKeyBeforeSignout = await page.evaluate(() =>
      Object.keys(localStorage).some((k) =>
        k.startsWith("campuscc:offline-read:v1:")
      )
    );
    expect(hasOfflineKeyBeforeSignout).toBe(true);

    // Sign out (open Profile menu if Sign out is nested)
    const signOutBtn = page.getByRole("button", { name: /sign out/i });
    if (!(await signOutBtn.isVisible())) {
      await page.getByRole("button", { name: /profile menu/i }).click();
    }
    await signOutBtn.click();
    await page.waitForURL(/\/login/, { timeout: 15000 });

    const hasOfflineKeyAfterSignout = await page.evaluate(() =>
      Object.keys(localStorage).some((k) =>
        k.startsWith("campuscc:offline-read:v1:")
      )
    );
    expect(hasOfflineKeyAfterSignout).toBe(false);
  });
});
