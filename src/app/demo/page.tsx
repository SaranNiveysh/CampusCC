import Link from "next/link";
import { Calendar, GraduationCap, LogIn, ShieldCheck } from "lucide-react";
import {
  DemoBanner,
  MetricCard,
  PageContainer,
  PageHeader,
  ResponsiveContainer,
  SectionHeader,
  StatusBadge,
  ThemeToggle,
} from "@/components/design-system";
import { CampusLogo } from "@/components/layout/campus-logo";
import { Button } from "@/components/ui/button";

/**
 * Public, isolated Demo Mode route.
 * Never reads from or writes to authenticated student records in Supabase.
 */
export default function DemoModePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 sm:px-6">
        <CampusLogo />
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Link href="/login">
            <Button size="sm">
              <LogIn className="size-3.5" aria-hidden="true" />
              <span>Sign in</span>
            </Button>
          </Link>
        </div>
      </header>

      <PageContainer className="space-y-8 pb-12">
        <PageHeader
          title="CampusCC Demo Workspace"
          description="Isolated preview of the CampusCC Command Centre. Sign in to access your own protected workspace."
          badge={<StatusBadge variant="demo" label="DEMO DATA" />}
        />

        <DemoBanner lastSnapshotLabel="2026-12-04 09:30 IST (Demo Snapshot)">
          You are viewing isolated DEMO DATA. Demo records are never saved to a
          real student account and must not be confused with live VTOP records.
        </DemoBanner>

        <section aria-labelledby="demo-overview" className="space-y-4">
          <SectionHeader
            title="Sample Semester Snapshot"
            description="Deterministic academic calculations with transparent prediction metadata."
            meta={<StatusBadge variant="info" label="Provisional Config v0.1.0" />}
          />

          <ResponsiveContainer columns={3}>
            <MetricCard
              title="Overall Attendance (Demo)"
              value="86.4%"
              subtitle="72 of 83 regular units · OD tracked separately (2 units)"
              icon={<ShieldCheck className="size-4" />}
              status={{ variant: "success", label: "Healthy" }}
              isDemo
            />

            <MetricCard
              title="Projected Semester GPA (Demo)"
              value="9.14"
              unit="/ 10.0"
              subtitle="Based on 21.5 sample credits"
              icon={<GraduationCap className="size-4" />}
              status={{ variant: "warning", label: "Provisional Estimate" }}
              isDemo
              prediction={{
                assumptions:
                  "Uses provisional 10-point grade scale and sample internal marks.",
                limitations:
                  "Relative grading cutoffs shift after FAT; projection is not guaranteed.",
                lastSyncedAt: "2026-12-04 09:30 IST (Demo)",
              }}
            />

            <MetricCard
              title="Attendance Risk (Demo)"
              value="71.0%"
              subtitle="Sample course below 75% configurable threshold"
              icon={<Calendar className="size-4" />}
              status={{ variant: "critical", label: "Shortage Risk" }}
              isDemo
            />
          </ResponsiveContainer>
        </section>
      </PageContainer>
    </div>
  );
}
