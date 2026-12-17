"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronLeft, RotateCcw, Sparkles, X } from "lucide-react";
import { useAuth, useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton, ErrorState } from "@/components/ui/PageSkeleton";
import type { Exercise } from "@/lib/content/exercises";
import { seedFor } from "@/lib/content/seed";
import { progressKey, type LearnerState } from "@/lib/learner/state";
import { ExerciseStage } from "@/components/lesson/ExerciseStage";
import { ReportMistake } from "@/components/lesson/ReportMistake";
import { cn } from "@/lib/utils";

interface LessonPlayerProps {
  lang: string;
  skillId: string;
  skillTitle: string;
  languageName: string;
  speechLocale: string;
  summary: string;
  mix?: boolean;
  /** Built on the server so the first question paints before the engine loads. */
  initialExercises: Exercise[];
}

function dueLabel(state: LearnerState, lang: string, skillId: string) {
  const progress = state.progress[progressKey(lang, skillId)];
  if (!progress) return "Tomorrow, as a first review.";
  const due = new Date(progress.card.due);
  const days = Math.max(0, Math.round((due.getTime() - Date.now()) / 86_400_000));
  if (days <= 0) return "Later today, after a short break.";
  if (days === 1) return "Tomorrow.";
  return `In ${days} days.`;
}

export function LessonPlayer({ lang, skillId, skillTitle, languageName, speechLocale, summary, mix = false, initialExercises }: LessonPlayerProps) {
  const { loading, user, error, retry } = useRequireAuth();
  const { isCloudConfigured } = useAuth();
  const { state, ready, recordAnswer, finishLesson } = useLearner();
  const [round, setRound] = useState(0);
  const [exercises, setExercises] = useState<Exercise[]>(initialExercises);
  const [restarting, setRestarting] = useState(false);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; given: string } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [done, setDone] = useState(false);
  const startedAt = useRef(0);
  const lessonStartedAt = useRef(0);
  // The question is static content, so it paints before auth and learner state resolve.
  // Answers stay locked until both are ready, so nothing is recorded against a blank state.
  const blocked = loading || !ready;

  useEffect(() => {
    startedAt.current = performance.now();
  }, [index, round]);

  useEffect(() => {
    lessonStartedAt.current = performance.now();
  }, []);

  // Keep the lesson page in the service-worker cache so a later visit can open it
  // without a network. Only the page shell is cached; answers never leave the device.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !navigator.onLine) return;
    navigator.serviceWorker.ready
      .then((registration) => {
        const worker = registration.active ?? navigator.serviceWorker.controller;
        worker?.postMessage({ type: "warm", url: window.location.href });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!feedback) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Enter" || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      advance();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedback, index]);

  if (error) {
    return (
      <ErrorState
        title="We could not start the lesson"
        message="Your sign-in did not finish. Retry, or go back to the dashboard and try again."
        action={
          <button type="button" onClick={retry} className="btn btn-primary">
            Try again
          </button>
        }
      />
    );
  }
  if (restarting) return <PageSkeleton label="Shuffling a fresh set" />;
  if (!user && !loading) return null;
  if (exercises.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold">This lesson does not exist yet</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Pick another skill from your dashboard.</p>
        <Link href="/dashboard" className="btn btn-primary mt-6">Back to today</Link>
      </div>
    );
  }

  const current = exercises[Math.min(index, exercises.length - 1)];
  const progress = ((index + (done ? 1 : 0)) / exercises.length) * 100;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  function handleAnswer(correct: boolean, given: string) {
    if (blocked || feedback) return;
    const elapsed = performance.now() - startedAt.current;
    recordAnswer(current, correct, elapsed);
    setFeedback({ correct, given });
    setAnsweredCount((value) => value + 1);
    if (correct) setCorrectCount((value) => value + 1);
  }

  function advance() {
    if (index + 1 >= exercises.length) {
      finishLesson((performance.now() - lessonStartedAt.current) / 1000);
      setDone(true);
      return;
    }
    setIndex((value) => value + 1);
    setFeedback(null);
  }

  function restart() {
    const nextRound = round + 1;
    const seed = seedFor(`${lang}:${skillId}`) + nextRound * 7919;
    setRestarting(true);
    // The exercise engine is only needed again here, so it stays out of the first load.
    void import("@/lib/content/exercises")
      .then(({ buildMixedSession, buildSession }) => {
        setExercises(
          mix
            ? buildMixedSession({ lang, skillId, size: 8, seed })
            : buildSession({ lang, skillId, size: 8, seed }),
        );
        setRound(nextRound);
        setIndex(0);
        setFeedback(null);
        setCorrectCount(0);
        setAnsweredCount(0);
        setDone(false);
        startedAt.current = performance.now();
        lessonStartedAt.current = performance.now();
      })
      .catch(() => {
        // Keep the summary on failure; the restart button becomes usable again.
      })
      .finally(() => setRestarting(false));
  }

  if (done) {
    return (
      <div className="min-h-dvh bg-canvas">
        <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-12 sm:px-6">
          <div className="rounded-lg bg-surface p-7 sm:p-10">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-correct-soft">
              <Check className="h-6 w-6 text-correct" aria-hidden="true" />
            </span>
            <h1 className="display mt-5 text-4xl">
              {accuracy >= 90 ? "That was clean." : accuracy >= 70 ? "Session complete." : "Session complete — and useful."}
            </h1>
            <p className="mt-3 text-[15px] leading-7 text-muted">
              {skillTitle} in {languageName}. Every answer has already changed when you will see this
              material again.
            </p>

            <div className="mt-7 grid grid-cols-3 gap-3 border-y border-line py-5">
              <div>
                <p className="text-xs font-semibold text-muted">Correct</p>
                <p className="tabular mt-1 font-display text-2xl font-semibold">{correctCount}/{exercises.length}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-muted">Accuracy</p>
                <p className="tabular mt-1 font-display text-2xl font-semibold">{accuracy}%</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-muted">XP earned</p>
                <p className="tabular mt-1 font-display text-2xl font-semibold">{correctCount * 10 + 20}</p>
              </div>
            </div>

            <div className="mt-5 rounded-sm bg-elevated px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                Next review: {dueLabel(state, lang, skillId)}
              </p>
              <p className="mt-1 text-sm leading-6 text-muted">{summary}</p>
            </div>

            {user?.isAnonymous ? (
              <div className="mt-5 rounded-sm bg-forest-soft px-4 py-3">
                <p className="text-sm font-bold">This lesson is saved on this device only.</p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  {isCloudConfigured
                    ? "Link an account and we merge this history into it. That takes one tap and keeps both."
                    : "Cloud accounts are not configured here, so local is the honest mode. Export your data from settings if you want a copy."}
                </p>
                <Link href="/upgrade" className="mt-2 inline-flex min-h-9 items-center text-sm font-bold text-accent-strong underline underline-offset-4">
                  Save my progress
                </Link>
              </div>
            ) : null}

            <div className="mt-7 grid gap-2 sm:grid-cols-2">
              <Link href="/dashboard" className="btn btn-primary h-12">
                Back to today <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button type="button" onClick={restart} className="btn btn-quiet h-12 border border-line">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Practise once more
              </button>
            </div>

            <footer className="mt-6 border-t border-line pt-4">
              <p className="text-xs leading-5 text-muted">
                Beta content: this course is generated from authored seeds and is still being checked by
                native speakers.
              </p>
              <div className="mt-2">
                <ReportMistake
                  lang={lang}
                  languageName={languageName}
                  skillId={skillId}
                  exercise={exercises[index] ?? exercises[0]}
                />
              </div>
            </footer>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <Link href="/dashboard" aria-label="Leave the lesson" className="grid h-11 w-11 shrink-0 place-items-center rounded-sm text-muted hover:bg-elevated hover:text-ink">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-sm font-bold">{skillTitle} · {languageName}</p>
              <p className="tabular shrink-0 text-xs font-semibold text-muted">{Math.min(index + 1, exercises.length)} / {exercises.length}</p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated" role="progressbar" aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={index} aria-label="Lesson progress">
              <div className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${Math.max(4, progress)}%` }} />
            </div>
          </div>
          <span className="tabular hidden min-w-12 text-right text-xs font-semibold text-muted sm:block" aria-label="Correct answers">
            {correctCount}/{answeredCount}
          </span>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <ExerciseStage key={current.id} exercise={current} locale={speechLocale} locked={feedback !== null} disabled={blocked} onAnswer={handleAnswer} />

        <div className="mt-8 min-h-[116px]" aria-live="polite">
          {feedback ? (
            <div className={cn("rounded-lg px-4 py-4 sm:px-5", feedback.correct ? "bg-correct-soft" : "bg-wrong-soft")} role="status">
              <div className="flex items-start gap-3">
                <span className={cn("mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full", feedback.correct ? "bg-correct text-canvas" : "bg-wrong text-canvas")}>
                  {feedback.correct ? <Check className="h-4 w-4" aria-hidden="true" /> : <X className="h-4 w-4" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-base font-bold", feedback.correct ? "text-correct" : "text-wrong")}>
                    {feedback.correct ? "Correct." : "Not quite."}
                  </p>
                  {!feedback.correct ? (
                    <p className="mt-0.5 text-sm leading-6 text-ink">
                      Answer: <span className="font-semibold">{current.answer}</span>
                    </p>
                  ) : null}
                  <p className="mt-1 text-sm leading-6 text-muted">{current.explanation}</p>
                </div>
                <button type="button" onClick={advance} className="btn btn-primary hidden shrink-0 px-4 sm:inline-flex">
                  Continue <span className="text-xs font-medium opacity-80">Enter</span>
                </button>
              </div>
              <button type="button" onClick={advance} className="btn btn-primary mt-3 w-full sm:hidden">
                Continue
              </button>
            </div>
          ) : (
            <p className="pt-2 text-center text-xs text-muted">
              Answer, then press <kbd className="rounded-xs border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px]">Enter</kbd> to check. Feedback never moves the page.
            </p>
          )}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4">
          <p className="text-xs leading-5 text-muted">Beta content · awaiting native review</p>
          <ReportMistake lang={lang} languageName={languageName} skillId={skillId} exercise={current} />
        </div>
      </footer>
    </div>
  );
}
