import { test, expect } from "@playwright/test";

test.describe("Sprint 4 Assistant, Settings & PWA Foundation", () => {
  test("serves valid PWA web manifest", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.short_name).toBe("CampusCC");
    expect(json.start_url).toBe("/dashboard");
    expect(json.display).toBe("standalone");
  });

  test("protects or gracefully renders /settings without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/settings");
    const url = page.url();
    if (url.includes("/login")) {
      await expect(
        page.getByRole("heading", { name: "Sign in to CampusCC" })
      ).toBeVisible();
    } else {
      await expect(
        page.getByRole("heading", { name: "Settings & Privacy" })
      ).toBeVisible();
    }
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test("protects or gracefully renders /assistant without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/assistant");
    const url = page.url();
    if (url.includes("/login")) {
      await expect(
        page.getByRole("heading", { name: "Sign in to CampusCC" })
      ).toBeVisible();
    } else {
      await expect(
        page.getByText(/Supabase not configured|AI Academic Assistant/i)
      ).toBeVisible();
    }
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
  });
});
