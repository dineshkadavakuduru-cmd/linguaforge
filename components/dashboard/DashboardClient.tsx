"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, BookOpen, CalendarDays, Check, Flame, RotateCcw, Snowflake, Target } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { GuestSaveBanner } from "@/components/app/GuestSaveBanner";
import { useAuth, useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { getPack } from "@/lib/content/packs";
import {
  addDays,
  computeStreak,
  dailyXp,
  progressKey,
  todayKey,
  type LearnerState,
} from "@/lib/learner/state";
import { cn } from "@/lib/utils";

function weekStrip(state: LearnerState) {
  const today = todayKey();
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index - 6);
    const active = state.activeDays.includes(date);
    return {
      date,
      active,
      label: new Date(`${date}T12:00:00`).toLocaleDateString("en", { weekday: "narrow" }),
    };
  });
}

export default function DashboardClient() {
  const router = useRouter();
  const { user } = useRequireAuth();
  const { state, ready, isGuest, dueSkills, newSkills, nextSkill, progressFor, freezeToday } = useLearner();
  const { isCloudConfigured } = useAuth();

  useEffect(() => {
    if (ready && user && !state.settings.onboardingComplete) router.replace("/onboarding");
  }, [ready, user, state.settings.onboardingComplete, router]);

  if (!ready || !user || !state.settings.onboardingComplete) {
    return <PageSkeleton label="Loading today's plan" />;
  }

  const streak = computeStreak(state.activeDays);
  const today = dailyXp(state);
  const goal = state.settings.dailyGoalXp;
  const goalPercent = Math.min(100, Math.round((today / goal) * 100));
  const nextPack = nextSkill ? getPack(nextSkill.lang) : undefined;
  const nextSkillTitle = nextSkill ? nextPack?.skills.find((skill) => skill.id === nextSkill.skillId)?.title ?? nextSkill.title : null;
  const lessonsToday = state.daily.date === todayKey() ? state.daily.answered : 0;
  const accuracy = state.daily.answered > 0 ? Math.round((state.daily.correct / state.daily.answered) * 100) : null;
  const week = weekStrip(state);

  return (
    <AppShell>
      {isGuest && (state.lessonsCompleted > 0 || streak >= 2) ? <GuestSaveBanner streak={streak} /> : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-muted">
            {new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="display mt-1 text-4xl sm:text-5xl">
            {today > 0 ? `Good work, ${state.settings.name}.` : `Ready, ${state.settings.name}?`}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-3">
            <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
            {streak} day streak
          </span>
          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-3 text-muted">
            <Snowflake className="h-4 w-4" aria-hidden="true" />
            {state.freezes} {state.freezes === 1 ? "freeze" : "freezes"}
          </span>
        </div>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <section className="rounded-lg bg-surface p-6 sm:p-8" aria-labelledby="continue-title">
          <p className="text-xs font-bold text-muted">{nextSkill?.isReview ? "Review next" : "Today's lesson"}</p>
          <h2 id="continue-title" className="mt-2 font-display text-3xl font-semibold leading-tight sm:text-4xl">
            {nextSkillTitle ?? "Choose a language to begin"}
          </h2>
          <p className="mt-2 text-[15px] leading-7 text-muted">
            {nextSkill?.isReview
              ? `This skill is due for review${nextSkill.overdueDays > 0 ? ` — ${nextSkill.overdueDays} day${nextSkill.overdueDays === 1 ? "" : "s"} overdue` : ""}. A short session will keep it fresh.`
              : nextSkill
                ? `A new ${nextPack?.name ?? ""} skill. Eight questions, real explanations, about four minutes.`
                : "Add a language in your profile to see a lesson here."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {nextSkill ? (
              <Link
                href={`/learn/${nextSkill.lang}/${nextSkill.skillId}${nextSkill.isReview ? "?mix=1" : ""}`}
                className="btn btn-primary h-12 px-6 text-base"
              >
                {nextSkill.isReview ? "Start review" : "Start lesson"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link href="/profile" className="btn btn-primary h-12 px-6 text-base">Choose a language</Link>
            )}
            <Link href="/review" className="btn btn-ghost h-11">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Review queue ({dueSkills.length})
            </Link>
          </div>

          <div className="mt-7 grid gap-4 border-t border-line pt-6 sm:grid-cols-3">
            <div>
              <p className="text-xs font-semibold text-muted">Answered today</p>
              <p className="tabular mt-1 font-display text-2xl font-semibold">{lessonsToday}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted">Accuracy today</p>
              <p className="tabular mt-1 font-display text-2xl font-semibold">{accuracy === null ? "—" : `${accuracy}%`}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted">Lessons finished</p>
              <p className="tabular mt-1 font-display text-2xl font-semibold">{state.lessonsCompleted}</p>
            </div>
          </div>
        </section>

        <section className="rounded-lg bg-elevated p-6" aria-labelledby="goal-title">
          <div className="flex items-center justify-between">
            <h2 id="goal-title" className="text-sm font-bold">Daily goal</h2>
            <Target className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>
          <p className="mt-4 font-display text-4xl font-semibold tabular">
            {today}
            <span className="ml-1 text-base font-medium text-muted">/ {goal} XP</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={today} aria-label={`Daily goal: ${today} of ${goal} XP`}>
            <div className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${goalPercent}%` }} />
          </div>
          <p className="mt-3 text-sm leading-6 text-muted">
            {goalPercent >= 100 ? "Goal met. Anything else today is a bonus, not a debt." : `${goal - today} XP to go — one reviewed skill is usually enough.`}
          </p>

          <div className="mt-6 border-t border-line pt-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">Last seven days</p>
              <CalendarDays className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-1.5">
              {week.map((day) => (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                  <span
                    className={cn("h-9 w-full rounded-xs", day.active ? "bg-forest" : "bg-surface")}
                    title={`${day.date}: ${day.active ? "practised" : "no practice"}`}
                  />
                  <span className={cn("text-[11px] font-semibold", day.date === todayKey() ? "text-ink" : "text-muted")}>{day.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-5 text-muted">
              {state.activeDays.length === 0
                ? "Finish a lesson to start the record."
                : `${state.activeDays.length} active day${state.activeDays.length === 1 ? "" : "s"} in total.`}
            </p>
            {state.freezes > 0 && streak > 0 ? (
              <button type="button" onClick={freezeToday} className="btn btn-quiet mt-3 h-10 w-full text-sm">
                <Snowflake className="h-4 w-4" aria-hidden="true" />
                Use a freeze if you need one
              </button>
            ) : null}
          </div>
        </section>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section aria-labelledby="languages-title">
          <div className="flex items-end justify-between gap-3">
            <h2 id="languages-title" className="font-display text-2xl font-semibold">Your courses</h2>
            <Link href={`/course/${state.settings.activeLanguages[0] ?? "es"}`} className="inline-flex min-h-9 items-center text-sm font-bold text-accent-strong hover:underline hover:underline-offset-4">
              Course path
            </Link>
          </div>
          <div className="mt-4 grid gap-3">
            {state.settings.activeLanguages.map((lang) => {
              const pack = getPack(lang);
              if (!pack) return null;
              const percent = Math.round(progressFor(lang) * 100);
              return (
                <article key={lang} className="flex items-center gap-4 rounded-lg bg-surface p-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-sm bg-elevated text-sm font-bold">{pack.code}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="truncate font-display text-xl font-semibold">{pack.name}</h3>
                      <span className="tabular shrink-0 text-xs font-semibold text-muted">{percent}% mastered</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
                      <div className="h-full rounded-full bg-forest" style={{ width: `${Math.max(2, percent)}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-muted">
                      {pack.skills.filter((skill) => state.progress[progressKey(lang, skill.id)]).length} of {pack.skills.length} skills started
                    </p>
                  </div>
                  <Link href={`/course/${lang}`} className="btn btn-ghost h-11 shrink-0 px-3" aria-label={`Open ${pack.name}`}>
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="next-up-title">
          <div className="flex items-end justify-between gap-3">
            <h2 id="next-up-title" className="font-display text-2xl font-semibold">Next up</h2>
            <Link href="/review" className="inline-flex min-h-9 items-center text-sm font-bold text-accent-strong hover:underline hover:underline-offset-4">All reviews</Link>
          </div>
          <div className="mt-4 grid gap-2">
            {dueSkills.slice(0, 3).map((item) => (
              <Link key={`${item.lang}-${item.skillId}`} href={`/learn/${item.lang}/${item.skillId}`} className="flex min-h-[68px] items-center gap-3 rounded-sm bg-surface px-4 py-3 transition-colors hover:bg-elevated">
                <span className={cn("grid h-8 w-8 place-items-center rounded-full", item.overdueDays > 1 ? "bg-wrong-soft text-wrong" : "bg-warning-soft text-warning")}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{item.title}</span>
                  <span className="block text-xs text-muted">
                    {getPack(item.lang)?.name} · {item.overdueDays === 0 ? "due today" : `${item.overdueDays}d overdue`}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              </Link>
            ))}
            {newSkills.slice(0, dueSkills.length > 0 ? 1 : 3).map((item) => (
              <Link key={`${item.lang}-${item.skillId}`} href={`/learn/${item.lang}/${item.skillId}`} className="flex min-h-[68px] items-center gap-3 rounded-sm bg-surface px-4 py-3 transition-colors hover:bg-elevated">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-forest-soft text-forest">
                  <Check className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{item.title}</span>
                  <span className="block text-xs text-muted">{getPack(item.lang)?.name} · new skill</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              </Link>
            ))}
            {dueSkills.length === 0 && newSkills.length === 0 ? (
              <p className="rounded-sm bg-surface px-4 py-5 text-sm leading-6 text-muted">
                Nothing is due. That is the point of spacing: rest is part of the schedule. A new skill
                will appear after your next review.
              </p>
            ) : null}
          </div>
          {isGuest && !isCloudConfigured ? (
            <p className="mt-4 rounded-sm bg-surface px-4 py-3 text-xs leading-5 text-muted">
              Local mode: progress lives in this browser only. Cloud sign-in is not configured on this
              deployment.
            </p>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
