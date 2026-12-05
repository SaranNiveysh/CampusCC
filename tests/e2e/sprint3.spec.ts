import { test, expect } from "@playwright/test";

const SPRINT_3_ROUTES = [
  "/timetable",
  "/assignments",
  "/planner",
  "/analytics",
  "/dashboard",
];

test.describe("Sprint 3 Student Productivity Routes", () => {
  for (const route of SPRINT_3_ROUTES) {
    test(`protects or gracefully renders ${route} without horizontal overflow`, async ({
      page,
    }) => {
      await page.goto(route);

      const url = page.url();
      if (url.includes("/login")) {
        await expect(
          page.getByRole("heading", { name: "Sign in to CampusCC" })
        ).toBeVisible();
      } else {
        await expect(
          page.getByText(/Supabase not configured|Command Centre/i)
        ).toBeVisible();
      }

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
    });
  }
});
