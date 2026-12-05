import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarCheck2,
  ClipboardList,
  Clock,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Target,
} from "lucide-react";

export type NavSectionId = "core" | "planning" | "insights" | "system";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  section: NavSectionId;
  description: string;
  keywords: string[];
  mobilePrimary?: boolean;
  status: "active" | "placeholder";
}

export interface NavSection {
  id: NavSectionId;
  label: string;
}

export const NAV_SECTIONS: NavSection[] = [
  { id: "core", label: "Core" },
  { id: "planning", label: "Planning & Study" },
  { id: "insights", label: "Insights" },
  { id: "system", label: "System" },
];

export const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    section: "core",
    description: "Command centre overview, attendance risk, and deadlines",
    keywords: ["home", "overview", "summary", "command"],
    mobilePrimary: true,
    status: "active",
  },
  {
    id: "attendance",
    label: "Attendance",
    href: "/attendance",
    icon: CalendarCheck2,
    section: "core",
    description: "Subject-wise attendance, OD records, and bunk calculator",
    keywords: ["bunk", "od", "classes", "percentage", "75", "85"],
    mobilePrimary: true,
    status: "placeholder",
  },
  {
    id: "academics",
    label: "Academics",
    href: "/academics",
    icon: GraduationCap,
    section: "core",
    description: "CAT/DA/FAT marks, GPA, and CGPA tracking",
    keywords: ["marks", "grades", "gpa", "cgpa", "cat", "fat", "exams"],
    mobilePrimary: true,
    status: "placeholder",
  },
  {
    id: "timetable",
    label: "Timetable",
    href: "/timetable",
    icon: Clock,
    section: "core",
    description: "Daily and weekly class schedule, slots, and venues",
    keywords: ["schedule", "slots", "classes", "ffcs", "rooms"],
    mobilePrimary: true,
    status: "active",
  },
  {
    id: "courses",
    label: "Courses",
    href: "/courses",
    icon: BookOpen,
    section: "planning",
    description: "Registered courses, faculty details, and syllabus modules",
    keywords: ["syllabus", "subjects", "credits", "faculty"],
    status: "placeholder",
  },
  {
    id: "assignments",
    label: "Assignments",
    href: "/assignments",
    icon: ClipboardList,
    section: "planning",
    description: "Digital Assignments (DA), labs, and submission deadlines",
    keywords: ["da", "deadlines", "submissions", "tasks", "moodle"],
    status: "active",
  },
  {
    id: "planner",
    label: "Study Planner",
    href: "/planner",
    icon: Target,
    section: "planning",
    description: "Focused study blocks and exam preparation schedule",
    keywords: ["pomodoro", "focus", "exam prep", "revision"],
    status: "active",
  },
  {
    id: "analytics",
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    section: "insights",
    description: "Semester trends, credit breakdown, and projections",
    keywords: ["charts", "trends", "insights", "performance"],
    status: "active",
  },
  {
    id: "assistant",
    label: "AI Assistant",
    href: "/assistant",
    icon: Bot,
    section: "insights",
    description: "Opt-in academic assistant with local advisory mode and citations",
    keywords: ["ai", "assistant", "help", "advisory", "privacy"],
    status: "active",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: Settings,
    section: "system",
    description: "Theme, thresholds, privacy, and local encryption preferences",
    keywords: ["theme", "dark", "privacy", "security", "preferences"],
    status: "active",
  },
];

export const MOBILE_PRIMARY_ITEMS = NAV_ITEMS.filter(
  (item) => item.mobilePrimary
);

export const MOBILE_SECONDARY_ITEMS = NAV_ITEMS.filter(
  (item) => !item.mobilePrimary
);

export function getNavItemByPathname(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
}
