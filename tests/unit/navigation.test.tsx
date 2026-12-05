import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  MOBILE_PRIMARY_ITEMS,
  MOBILE_SECONDARY_ITEMS,
  NAV_ITEMS,
  getNavItemByPathname,
} from "@/config/navigation";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ModulePlaceholder } from "@/components/layout/module-placeholder";

vi.mock("next/navigation", () => ({
  usePathname: () => "/attendance",
  useRouter: () => ({ push: vi.fn() }),
}));

describe("Navigation configuration & shell components", () => {
  it("defines all 10 centralized routes with unique IDs and hrefs", () => {
    expect(NAV_ITEMS).toHaveLength(10);
    const ids = new Set(NAV_ITEMS.map((i) => i.id));
    const hrefs = new Set(NAV_ITEMS.map((i) => i.href));
    expect(ids.size).toBe(10);
    expect(hrefs.size).toBe(10);
    expect(MOBILE_PRIMARY_ITEMS).toHaveLength(4);
    expect(MOBILE_SECONDARY_ITEMS).toHaveLength(6);
  });

  it("matches active routes via getNavItemByPathname", () => {
    expect(getNavItemByPathname("/dashboard")?.id).toBe("dashboard");
    expect(getNavItemByPathname("/attendance")?.id).toBe("attendance");
    expect(getNavItemByPathname("/planner/week")?.id).toBe("planner");
  });

  it("renders DesktopSidebar with active route aria-current='page' and collapse button", () => {
    const expandedHtml = renderToStaticMarkup(
      <DesktopSidebar collapsed={false} onToggleCollapse={vi.fn()} />
    );
    expect(expandedHtml).toContain("CampusCC");
    expect(expandedHtml).toContain('aria-current="page"');
    expect(expandedHtml).toContain("Collapse sidebar");

    const collapsedHtml = renderToStaticMarkup(
      <DesktopSidebar collapsed={true} onToggleCollapse={vi.fn()} />
    );
    expect(collapsedHtml).toContain("Expand sidebar");
  });

  it("renders MobileNav with 4 primary destinations and More button", () => {
    const html = renderToStaticMarkup(<MobileNav />);
    expect(html).toContain("Dashboard");
    expect(html).toContain("Attendance");
    expect(html).toContain("Academics");
    expect(html).toContain("Timetable");
    expect(html).toContain("More");
    expect(html).toContain('aria-current="page"');
  });

  it("renders ModulePlaceholder honestly without fabricated academic data", () => {
    const html = renderToStaticMarkup(
      <ModulePlaceholder
        title="Courses"
        description="Registered courses"
        plannedScope="Coming in Sprint 5"
        targetMilestone="Planned · Sprint 5"
      />
    );
    expect(html).toContain("Courses module is not implemented yet");
    expect(html).toContain("Planned · Sprint 5");
    expect(html).toContain("Back to Dashboard");
  });
});
