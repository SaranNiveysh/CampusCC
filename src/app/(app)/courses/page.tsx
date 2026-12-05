import { ModulePlaceholder } from "@/components/layout/module-placeholder";

export default function CoursesPage() {
  return (
    <ModulePlaceholder
      title="Courses"
      description="Registered courses, faculty metadata, credits, and module-by-module syllabus progress."
      plannedScope="This module will track syllabus completion per course and link directly to assignments and exam prep."
      targetMilestone="Planned · Sprint 5"
    />
  );
}
