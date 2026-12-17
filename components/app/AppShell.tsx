"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, LayoutDashboard, RotateCcw, Route, UserRound } from "lucide-react";
import { Wordmark } from "@/components/brand/Brand";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { computeStreak } from "@/lib/learner/state";
import { cn } from "@/lib/utils";

const links = [
  { href: "/dashboard", label: "Today", icon: LayoutDashboard },
  { href: "/course", label: "Course", icon: Route, prefix: true },
  { href: "/review", label: "Review", icon: RotateCcw },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isCloudConfigured } = useAuth();
  const { state } = useLearner();
  const streak = computeStreak(state.activeDays);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/95">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Wordmark href="/dashboard" />
          <nav aria-label="App" className="hidden items-center gap-1 md:flex">
            {links.map((link) => {
              const active = link.prefix
                ? pathname.startsWith(link.href)
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-sm px-3 text-sm font-semibold transition-colors",
                    active ? "bg-elevated text-ink" : "text-muted hover:bg-elevated hover:text-ink",
                  )}
                >
                  <link.icon className="h-4 w-4" aria-hidden="true" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-1">
            <Link href="/review" className="mr-1 hidden min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-ink sm:flex" aria-label={`${streak} day streak`}>
              <Flame className="h-[18px] w-[18px] text-accent" aria-hidden="true" />
              <span className="tabular">{streak}</span>
            </Link>
            <ThemeToggle />
            <Link href="/profile" className="ml-1 grid h-11 w-11 place-items-center rounded-full bg-elevated text-sm font-bold text-ink" aria-label="Open profile">
              {(user?.displayName || "L").slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </div>
        {!isCloudConfigured ? (
          <p
            className="border-t border-line bg-elevated/60 px-4 py-1.5 text-center text-[11px] font-semibold leading-5 text-muted sm:px-6 lg:px-8"
            role="status"
          >
            Local mode: progress stays in this browser. Cloud sync is not configured on this
            deployment.
          </p>
        ) : null}
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-page px-4 pb-28 pt-8 sm:px-6 md:pt-10 lg:px-8 lg:pb-16">
        {children}
      </main>

      <nav aria-label="App, mobile" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {links.map((link) => {
            const active = link.prefix
              ? pathname.startsWith(link.href)
              : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
                  active ? "text-accent" : "text-muted",
                )}
              >
                <link.icon className="h-5 w-5" aria-hidden="true" />
                {link.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
