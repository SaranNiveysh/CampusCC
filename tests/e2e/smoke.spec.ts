import { test, expect } from "@playwright/test";

test.describe("Auth Protection, Demo Mode & Theme Infrastructure", () => {
  test("redirects unauthenticated users from protected routes to /login with safe next param", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
    await expect(
      page.getByRole("heading", { name: "Sign in to CampusCC" })
    ).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test("renders auth pages (/login, /signup, /forgot-password, /reset-password) cleanly", async ({
    page,
  }) => {
    await page.goto("/signup");
    await expect(
      page.getByRole("heading", { name: "Create your CampusCC account" })
    ).toBeVisible();

    await page.goto("/forgot-password");
    await expect(
      page.getByRole("heading", { name: "Reset your password" })
    ).toBeVisible();

    await page.goto("/reset-password");
    await expect(
      page.getByRole("heading", { name: "Set a new password" })
    ).toBeVisible();
  });

  test("renders isolated /demo workspace with DEMO DATA notice and zero horizontal overflow", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/demo");
    await expect(
      page.getByRole("heading", { name: "CampusCC Demo Workspace" })
    ).toBeVisible();
    await expect(
      page.getByRole("status", { name: "Demo data notice" })
    ).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    if (!isMobile) {
      await page.screenshot({
        path: "test-results/demo-desktop-light.png",
        fullPage: true,
      });
    } else {
      await page.screenshot({
        path: "test-results/demo-mobile-light.png",
        fullPage: true,
      });
    }
  });

  test("switches between Light, Dark, and System themes and persists selection", async ({
    page,
  }) => {
    await page.goto("/demo");

    const darkButton = page.getByRole("button", {
      name: "Switch to Dark theme",
    });
    const lightButton = page.getByRole("button", {
      name: "Switch to Light theme",
    });
    const systemButton = page.getByRole("button", {
      name: "Switch to System theme",
    });

    await darkButton.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(darkButton).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(darkButton).toHaveAttribute("aria-pressed", "true");

    await lightButton.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    await systemButton.click();
    await expect(systemButton).toHaveAttribute("aria-pressed", "true");
  });
});
