"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, BookOpen, CalendarDays, Check, Clock3, Flame, Target } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { GuestSaveBanner } from "@/components/app/GuestSaveBanner";
import { useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { getPack } from "@/lib/content/packs";
import { addDays, computeStreak, todayKey } from "@/lib/learner/state";
import { formatDuration, learnerStats, unitProgress } from "@/lib/learner/units";
import { cn } from "@/lib/utils";

function streakGrid(activeDays: string[]) {
  const today = todayKey();
  const set = new Set(activeDays);
  return Array.from({ length: 56 }, (_, index) => {
    const date = addDays(today, index - 55);
    return {
      date,
      active: set.has(date),
      today: date === today,
      label: new Date(`${date}T12:00:00`).toLocaleDateString("en", { weekday: "narrow" }),
    };
  });
}

export function ProgressClient() {
  const router = useRouter();
  const { user } = useRequireAuth();
  const { state, ready, isGuest } = useLearner();

  useEffect(() => {
    if (ready && user && !state.settings.onboardingComplete) router.replace("/onboarding");
  }, [ready, user, state.settings.onboardingComplete, router]);

  if (!ready || !user || !state.settings.onboardingComplete) {
    return <PageSkeleton label="Counting what you have learned" />;
  }

  const stats = learnerStats(state);
  const streak = computeStreak(state.activeDays);
  const days = streakGrid(state.activeDays);
  const courses = state.settings.activeLanguages.map((lang) => {
    const pack = getPack(lang);
    const units = pack ? unitProgress(state, lang) : [];
    const completed = units.filter((entry) => entry.status === "completed").length;
    const started = units.filter((entry) => entry.startedSkills > 0).length;
    return { pack, units, completed, started };
  });

  return (
    <AppShell>
      {isGuest ? <GuestSaveBanner /> : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Progress · stored on this device</p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">The honest numbers.</h1>
          <p className="mt-3 max-w-[60ch] text-[15px] leading-7 text-muted">
            Counted from your own answers, not from time on a page. Nothing here is sent to an
            advertisement or analytics service.
          </p>
        </div>
        <Link href="/course" className="btn btn-primary h-11 px-4">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Open the course path
        </Link>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Words learned", value: String(stats.wordsLearned), hint: "from completed exercises", icon: BookOpen },
          { label: "Review accuracy", value: stats.reviewAccuracy === null ? "—" : `${stats.reviewAccuracy}%`, hint: `${stats.reviewAttempts} answers`, icon: Target },
          { label: "Time spent", value: formatDuration(stats.timeSpentSeconds), hint: "inside lessons only", icon: Clock3 },
          { label: "Current streak", value: `${streak} day${streak === 1 ? "" : "s"}`, hint: `${state.activeDays.length} active days total`, icon: Flame },
        ].map((card) => (
          <article key={card.label} className="rounded-lg bg-surface p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-muted">{card.label}</p>
              <card.icon className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>
            <p className="tabular mt-2 font-display text-3xl font-semibold">{card.value}</p>
            <p className="mt-1 text-xs text-muted">{card.hint}</p>
          </article>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-lg bg-surface p-6" aria-labelledby="calendar-title">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="calendar-title" className="font-display text-2xl font-semibold">Streak calendar</h2>
              <p className="mt-1 text-sm text-muted">Eight weeks. A rest day costs nothing.</p>
            </div>
            <CalendarDays className="h-5 w-5 text-muted" aria-hidden="true" />
          </div>
          <div className="mt-5 grid grid-cols-7 gap-1.5" role="img" aria-label={`${days.filter((day) => day.active).length} active days in the last eight weeks`}>
            {days.map((day) => (
              <span
                key={day.date}
                title={`${day.date}: ${day.active ? "practised" : "no practice"}`}
                className={cn(
                  "aspect-square rounded-[3px]",
                  day.active ? "bg-forest" : "bg-elevated",
                  day.today && "ring-2 ring-accent ring-offset-1 ring-offset-surface",
                )}
              />
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[2px] bg-forest" aria-hidden="true" /> practised</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[2px] bg-elevated" aria-hidden="true" /> rest</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[2px] bg-elevated ring-2 ring-accent" aria-hidden="true" /> today</span>
          </div>
        </section>

        <section className="rounded-lg bg-elevated p-6" aria-labelledby="courses-title">
          <h2 id="courses-title" className="font-display text-2xl font-semibold">Courses</h2>
          <div className="mt-4 grid gap-3">
            {courses.map(({ pack, units, completed, started }) => {
              if (!pack) return null;
              const total = units.length;
              return (
                <div key={pack.id} className="rounded-sm bg-surface px-4 py-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-display text-lg font-semibold">{pack.name}</p>
                    <span className="tabular text-xs font-semibold text-muted">{completed}/{total} units</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
                    <div className="h-full rounded-full bg-forest" style={{ width: `${Math.round((completed / Math.max(1, total)) * 100)}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {started} of {total} units started · {stats.phrasesLearned > 0 ? `${stats.wordsLearned} words and ${stats.phrasesLearned} phrases met across active courses` : "No phrases met yet"}
                  </p>
                  <Link href={`/course/${pack.id}`} className="mt-3 inline-flex min-h-9 items-center text-sm font-bold text-accent-strong hover:underline hover:underline-offset-4">
                    Open path <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-lg bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">What counts</h2>
            <p className="mt-1 max-w-[70ch] text-sm leading-6 text-muted">
              “Words learned” counts unique vocabulary items you answered correctly, not whole skills or
              page views. Older saves without item history start at zero. Accuracy includes all practice
              answers. Time is measured inside completed lessons.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-muted">
            <Check className="h-4 w-4 text-correct" aria-hidden="true" />
            {Object.keys(state.progress).length} skills in the memory model
          </div>
        </div>
      </section>
    </AppShell>
  );
}
