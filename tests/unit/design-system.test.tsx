import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DemoBanner,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  MetricCard,
  PageContainer,
  PageHeader,
  ResponsiveContainer,
  SectionHeader,
  StatusBadge,
} from "@/components/design-system";

describe("CampusCC Design System components", () => {
  it("renders StatusBadge with both icon and text label (never colour alone)", () => {
    const html = renderToStaticMarkup(
      <StatusBadge variant="critical" label="Shortage Risk" />
    );
    expect(html).toContain("Shortage Risk");
    expect(html).toContain("<svg");
  });

  it("renders MetricCard with tabular-nums, DEMO DATA badge, and prediction transparency", () => {
    const html = renderToStaticMarkup(
      <MetricCard
        title="Predicted GPA"
        value="9.14"
        unit="/ 10.0"
        isDemo
        status={{ variant: "warning", label: "Estimate" }}
        prediction={{
          assumptions: "Draft 10-point scale",
          limitations: "Relative cutoffs may shift",
          lastSyncedAt: "2026-12-04 09:30 IST",
        }}
      />
    );
    expect(html).toContain("Predicted GPA");
    expect(html).toContain("9.14");
    expect(html).toContain("tabular-nums");
    expect(html).toContain("DEMO DATA");
    expect(html).toContain("Draft 10-point scale");
    expect(html).toContain("Relative cutoffs may shift");
    expect(html).toContain("2026-12-04 09:30 IST");
  });

  it("renders DemoBanner with explicit non-VTOP disclaimer", () => {
    const html = renderToStaticMarkup(
      <DemoBanner lastSnapshotLabel="2026-12-04" />
    );
    expect(html).toContain("DEMO DATA");
    expect(html).toContain("not live VTOP records");
    expect(html).toContain("2026-12-04");
  });

  it("renders PageHeader, SectionHeader, PageContainer, and ResponsiveContainer", () => {
    const html = renderToStaticMarkup(
      <PageContainer>
        <PageHeader title="Attendance" description="Track classes" />
        <ResponsiveContainer columns={2}>
          <SectionHeader title="Courses" />
        </ResponsiveContainer>
      </PageContainer>
    );
    expect(html).toContain("Attendance");
    expect(html).toContain("Track classes");
    expect(html).toContain("Courses");
    expect(html).toContain("grid-cols-1");
  });

  it("renders LoadingSkeleton, EmptyState, and accessible ErrorState", () => {
    const skeletonHtml = renderToStaticMarkup(
      <LoadingSkeleton variant="list" count={2} />
    );
    expect(skeletonHtml).toContain('role="status"');

    const emptyHtml = renderToStaticMarkup(
      <EmptyState title="No items" description="Nothing here yet." />
    );
    expect(emptyHtml).toContain("No items");

    const errorHtml = renderToStaticMarkup(
      <ErrorState message="Network timeout" onRetry={vi.fn()} />
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain("Network timeout");
    expect(errorHtml).toContain("Try again");
  });
});
