"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, Check, Clock3, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { GuestSaveBanner } from "@/components/app/GuestSaveBanner";
import { useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { getPack } from "@/lib/content/packs";

export default function ReviewClient() {
  const router = useRouter();
  const { user } = useRequireAuth();
  const { state, ready, isGuest, dueSkills, newSkills } = useLearner();

  useEffect(() => {
    if (ready && user && !state.settings.onboardingComplete) router.replace("/onboarding");
  }, [ready, user, state.settings.onboardingComplete, router]);

  if (!ready || !user || !state.settings.onboardingComplete) {
    return <PageSkeleton label="Building your review queue" />;
  }

  const overdue = dueSkills.filter((item) => item.overdueDays > 0).length;
  const averageMastery = dueSkills.length
    ? Math.round((dueSkills.reduce((sum, item) => sum + item.mastery, 0) / dueSkills.length) * 100)
    : 0;

  return (
    <AppShell>
      {isGuest ? <GuestSaveBanner /> : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Spaced review</p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">The review queue</h1>
          <p className="mt-3 max-w-[58ch] text-[15px] leading-7 text-muted">
            These are the skills the FSRS model considers due. Nothing is here because of a streak.
            Nothing punishes you for being late.
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          <div className="rounded-sm bg-surface px-4 py-3">
            <p className="text-xs font-semibold text-muted">Due now</p>
            <p className="tabular mt-0.5 font-display text-2xl font-semibold">{dueSkills.length}</p>
          </div>
          <div className="rounded-sm bg-surface px-4 py-3">
            <p className="text-xs font-semibold text-muted">Overdue</p>
            <p className="tabular mt-0.5 font-display text-2xl font-semibold">{overdue}</p>
          </div>
        </div>
      </div>

      {dueSkills.length > 0 ? (
        <>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              Average mastery in this queue: <span className="font-bold text-ink">{averageMastery}%</span>
            </p>
            <Link href={`/learn/${dueSkills[0].lang}/${dueSkills[0].skillId}?mix=1`} className="btn btn-primary px-5">
              Review the most overdue <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <ul className="m-0 mt-4 grid list-none gap-2 p-0">
            {dueSkills.map((item) => {
              const pack = getPack(item.lang);
              return (
                <li key={`${item.lang}-${item.skillId}`}>
                  <Link
                    href={`/learn/${item.lang}/${item.skillId}`}
                    className="flex min-h-[84px] items-center gap-4 rounded-lg bg-surface px-4 py-4 transition-colors hover:bg-elevated sm:px-5"
                  >
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${item.overdueDays > 1 ? "bg-wrong-soft text-wrong" : "bg-warning-soft text-warning"}`}>
                      <RotateCcw className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-display text-xl font-semibold">{item.title}</span>
                        <span className="text-xs font-semibold text-muted">{pack?.name}</span>
                      </span>
                      <span className="mt-1 block text-sm text-muted">
                        {item.overdueDays === 0 ? "Due today" : `${item.overdueDays} day${item.overdueDays === 1 ? "" : "s"} overdue`} · {Math.round(item.mastery * 100)}% mastery
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-lg bg-surface p-6 sm:p-8">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-correct-soft">
              <Check className="h-5 w-5 text-correct" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-3xl font-semibold">Nothing is due</h2>
            <p className="mt-2 max-w-[52ch] text-[15px] leading-7 text-muted">
              Rest is part of the method. When a skill reaches its review date it will appear here —
              usually a day or two after the lesson, then further apart as it stabilises.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/dashboard" className="btn btn-primary">Back to today</Link>
              {newSkills[0] ? (
                <Link href={`/learn/${newSkills[0].lang}/${newSkills[0].skillId}`} className="btn btn-quiet border border-line">
                  Learn something new instead
                </Link>
              ) : null}
            </div>
          </section>

          <aside className="rounded-lg bg-elevated p-6">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Clock3 className="h-4 w-4 text-muted" aria-hidden="true" />
              How the queue fills
            </p>
            <ol className="m-0 mt-3 grid list-none gap-2 p-0 text-sm leading-6 text-muted">
              <li>1. Finish a lesson: the skill enters the schedule.</li>
              <li>2. Answer well: the next review moves further out.</li>
              <li>3. Answer shakily: it comes back sooner.</li>
              <li>4. Miss a day: nothing is lost; the queue simply waits.</li>
            </ol>
            <p className="mt-4 border-t border-line pt-4 text-xs leading-5 text-muted">
              {state.progress && Object.keys(state.progress).length > 0
                ? `${Object.keys(state.progress).length} skill${Object.keys(state.progress).length === 1 ? "" : "s"} are currently in your memory model.`
                : "No skills are scheduled yet. Start with one lesson."}
            </p>
          </aside>
        </div>
      )}

      {newSkills.length > 0 ? (
        <section className="mt-10" aria-labelledby="new-skills-title">
          <h2 id="new-skills-title" className="font-display text-2xl font-semibold">Not started yet</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {newSkills.map((item) => (
              <Link key={`${item.lang}-${item.skillId}`} href={`/learn/${item.lang}/${item.skillId}`} className="flex min-h-[64px] items-center justify-between gap-3 rounded-sm bg-surface px-4 py-3 hover:bg-elevated">
                <span>
                  <span className="block text-sm font-bold">{item.title}</span>
                  <span className="block text-xs text-muted">{getPack(item.lang)?.name} · new skill</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
