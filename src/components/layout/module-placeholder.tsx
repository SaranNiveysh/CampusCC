import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import {
  EmptyState,
  PageContainer,
  PageHeader,
  StatusBadge,
} from "@/components/design-system";
import { Button } from "@/components/ui/button";

export interface ModulePlaceholderProps {
  title: string;
  description: string;
  plannedScope: string;
  targetMilestone: string;
  extraContent?: React.ReactNode;
}

/**
 * Honest placeholder view for modules scheduled in upcoming milestones/sprints.
 * Displays zero fabricated academic records.
 */
export function ModulePlaceholder({
  title,
  description,
  plannedScope,
  targetMilestone,
  extraContent,
}: ModulePlaceholderProps) {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={<StatusBadge variant="info" label={targetMilestone} />}
      />

      <EmptyState
        icon={<Layers className="size-5" aria-hidden="true" />}
        title={`${title} module is not implemented yet`}
        description={plannedScope}
        action={
          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Button>
          </Link>
        }
      />

      {extraContent}
    </PageContainer>
  );
}
