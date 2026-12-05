"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, BookOpen, Check, Lock, Route, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { GuestSaveBanner } from "@/components/app/GuestSaveBanner";
import { useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { getPack } from "@/lib/content/packs";
import { learnerStats, unitProgress, type UnitProgressView } from "@/lib/learner/units";
import { cn } from "@/lib/utils";

const labels: Record<UnitProgressView["status"], string> = {
  completed: "Completed",
  current: "You are here",
  locked: "Locked",
  review: "Earlier — open for review",
};

export function CourseClient({ lang }: { lang: string }) {
  const router = useRouter();
  const { user } = useRequireAuth();
  const { state, ready } = useLearner();

  useEffect(() => {
    if (ready && user && !state.settings.onboardingComplete) router.replace("/onboarding");
  }, [ready, user, state.settings.onboardingComplete, router]);

  const pack = getPack(lang);
  if (!ready || !user || !pack) return <PageSkeleton label="Drawing the course path" />;
  if (!state.settings.onboardingComplete) return <PageSkeleton label="Drawing the course path" />;

  const units = unitProgress(state, pack.id);
  const stats = learnerStats(state);
  const placed = state.settings.level !== "beginner";

  return (
    <AppShell>
      <GuestSaveBanner />

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Course path · {pack.nativeName}</p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">{pack.name}, in order.</h1>
          <p className="mt-3 max-w-[62ch] text-[15px] leading-7 text-muted">
            {units.length} units, A1 to A2, each with a core vocabulary skill and a real-use skill.
            A unit opens when the one before it is finished — or when your placement put you further in.
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          <div className="rounded-sm bg-surface px-4 py-3">
            <p className="text-xs font-semibold text-muted">Units done</p>
            <p className="tabular mt-0.5 font-display text-2xl font-semibold">{stats.unitsCompleted}</p>
          </div>
          <div className="rounded-sm bg-surface px-4 py-3">
            <p className="text-xs font-semibold text-muted">Words met</p>
            <p className="tabular mt-0.5 font-display text-2xl font-semibold">{stats.wordsLearned}</p>
          </div>
        </div>
      </div>

      {placed ? (
        <p className="mt-6 rounded-sm bg-elevated px-4 py-3 text-sm leading-6 text-muted">
          Your placement opened unit {units.find((entry) => entry.status === "current")?.unit.index ?? 1}.
          Everything before it stays open, marked as earlier, and is never counted as finished unless you do it.
        </p>
      ) : null}

      <ol className="m-0 mt-8 grid list-none gap-4 p-0">
        {units.map((entry) => {
          const { unit, status, mastery } = entry;
          const nextSkill =
            unit.skills.find(
              (skill) => (state.progress[`${pack.id}/${skill.id}`]?.mastery ?? 0) < 0.75,
            ) ?? unit.skills[0];
          const body = (
            <>
              <div className="flex items-start gap-4">
                <span
                  className={cn(
                    "grid h-12 w-12 shrink-0 place-items-center rounded-sm font-display text-lg font-semibold",
                    status === "completed" && "bg-forest text-canvas",
                    status === "current" && "bg-accent text-accent-ink",
                    status === "review" && "bg-elevated text-ink",
                    status === "locked" && "bg-surface text-muted",
                  )}
                  aria-hidden="true"
                >
                  {status === "completed" ? (
                    <Check className="h-5 w-5" />
                  ) : status === "locked" ? (
                    <Lock className="h-5 w-5" />
                  ) : (
                    String(unit.index).padStart(2, "0")
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="eyebrow text-[11px]">{unit.cefr} · Unit {String(unit.index).padStart(2, "0")}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-bold",
                        status === "completed" && "bg-forest-soft text-forest",
                        status === "current" && "bg-accent-soft text-accent-strong",
                        status === "review" && "bg-elevated text-muted",
                        status === "locked" && "bg-surface text-muted",
                      )}
                    >
                      {labels[status]}
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-semibold leading-tight">{unit.title}</h2>
                  <p className="mt-1 max-w-[64ch] text-sm leading-6 text-muted">{unit.summary}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span>{unit.itemCount} items</span>
                    <span>{unit.skills.length} skills</span>
                    <span className="tabular">{Math.round(mastery * 100)}% mastery</span>
                  </div>
                  <div className="mt-2 h-1.5 max-w-sm overflow-hidden rounded-full bg-elevated">
                    <div
                      className={cn("h-full rounded-full", status === "completed" ? "bg-forest" : "bg-accent")}
                      style={{ width: `${Math.max(2, Math.round(mastery * 100))}%` }}
                    />
                  </div>

                  {unit.grammar ? (
                    <p className="mt-3 border-l-2 border-line pl-3 text-xs leading-5 text-muted">
                      <span className="font-bold text-ink">Grammar note: </span>
                      {unit.grammar.target} — {unit.grammar.note}
                    </p>
                  ) : null}
                </div>
              </div>
            </>
          );

          return (
            <li key={unit.id}>
              {status === "locked" ? (
                <div className="rounded-lg bg-surface/60 p-5 opacity-80 sm:p-6" aria-disabled="true">
                  {body}
                  <p className="mt-4 text-xs font-semibold text-muted">
                    Finish unit {String(unit.index - 1).padStart(2, "0")} to open this one.
                  </p>
                </div>
              ) : (
                <div className={cn("rounded-lg p-5 sm:p-6", status === "current" ? "bg-surface ring-1 ring-accent/40" : "bg-surface")}>
                  {body}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link
                      href={`/learn/${pack.id}/${nextSkill.id}`}
                      className={cn("btn h-11 px-4", status === "current" ? "btn-primary" : "btn-quiet border border-line")}
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      {status === "completed" ? "Practise again" : `Start ${nextSkill.title}`}
                    </Link>
                    {status === "current" ? (
                      <Link href="/review" className="btn btn-ghost h-11 px-4">
                        <Route className="h-4 w-4" aria-hidden="true" />
                        Review due skills
                      </Link>
                    ) : null}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <section className="mt-10 rounded-lg bg-elevated p-6">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
          How the path moves
        </p>
        <p className="mt-2 max-w-[68ch] text-sm leading-6 text-muted">
          Each unit has two skills. Finish both to about 75% mastery and the next unit opens.
          Reviews keep earlier units alive on their own schedule; the path never deletes what you learned.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/dashboard" className="btn btn-primary h-11 px-4">
            Back to today <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/progress" className="btn btn-quiet h-11 px-4 border border-line">
            See progress
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
