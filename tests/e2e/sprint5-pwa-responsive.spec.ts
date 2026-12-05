import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
];

test.describe("Sprint 5 Responsive, Security Headers, A11y & PWA Validation", () => {
  test("serves HTTP security headers on pages and no-store on API/auth", async ({
    request,
  }) => {
    const pageRes = await request.get("/demo");
    expect(pageRes.status()).toBe(200);
    expect(pageRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(pageRes.headers()["x-frame-options"]).toBe("DENY");
    expect(pageRes.headers()["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin"
    );
    expect(pageRes.headers()["x-powered-by"]).toBeUndefined();

    const apiRes = await request.post("/api/assistant", {
      data: { prompt: "test", optIn: {} },
    });
    expect(apiRes.headers()["cache-control"]).toContain("no-store");
  });

  for (const vp of VIEWPORTS) {
    test(`renders /demo cleanly at ${vp.name} (${vp.width}x${vp.height}) with zero overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/demo");
      await expect(
        page.getByRole("heading", { name: "CampusCC Demo Workspace" })
      ).toBeVisible();

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
    });
  }

  test("registers service worker /sw.js and never caches /api/ or /auth/ routes", async ({
    page,
  }) => {
    await page.goto("/demo");
    const swRegistered = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      return Boolean(reg.active || reg.installing || reg.waiting);
    });
    expect(swRegistered).toBe(true);

    // Trigger /api/assistant (401/503) and verify it is NOT stored in CacheStorage
    await page.evaluate(async () => {
      try {
        await fetch("/api/assistant", { method: "POST" });
      } catch {
        // ignore
      }
    });

    const cachedUrls = await page.evaluate(async () => {
      const names = await caches.keys();
      const urls: string[] = [];
      for (const name of names) {
        const cache = await caches.open(name);
        const reqs = await cache.keys();
        for (const r of reqs) urls.push(r.url);
      }
      return urls;
    });

    for (const u of cachedUrls) {
      expect(u).not.toContain("/api/");
      expect(u).not.toContain("/auth/");
    }
  });

  test("supports keyboard navigation and reduced-motion media preference", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/demo");

    await page.keyboard.press("Tab");
    const activeTag = await page.evaluate(
      () => document.activeElement?.tagName ?? ""
    );
    expect(["A", "BUTTON", "INPUT"]).toContain(activeTag);
  });
});
