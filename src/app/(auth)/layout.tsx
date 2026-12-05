import Link from "next/link";
import { CampusLogo } from "@/components/layout/campus-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b border-border px-4 sm:px-6">
        <Link
          href="/demo"
          aria-label="CampusCC Demo Mode"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CampusLogo />
        </Link>
        <ThemeToggle compact />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
