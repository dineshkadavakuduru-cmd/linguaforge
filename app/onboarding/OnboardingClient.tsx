"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { Wordmark } from "@/components/brand/Brand";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { useAuth, useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { buildSession, isAnswerCorrect, type Exercise } from "@/lib/content/exercises";
import { getPack, languageList, type LanguageId } from "@/lib/content/packs";
import type { LevelChoice } from "@/lib/learner/state";
import { cn } from "@/lib/utils";

const levels: Array<{ id: LevelChoice; title: string; body: string }> = [
  { id: "beginner", title: "Starting fresh", body: "No assumptions. We begin with greetings and the sounds of the language." },
  { id: "some", title: "I know a little", body: "You can order food and introduce yourself. We will test what sticks and fill gaps." },
  { id: "confident", title: "Rusty, not new", body: "You studied before. Reviews will come faster and explanations stay available." },
];

const goals = [
  { xp: 20, label: "A few minutes", detail: "One short session a day" },
  { xp: 40, label: "Steady", detail: "A lesson and a review" },
  { xp: 60, label: "Focused", detail: "Two sessions, most days" },
  { xp: 100, label: "Serious", detail: "Daily practice plus review" },
];

export default function OnboardingClient() {
  const router = useRouter();
  const { loading, user } = useRequireAuth();
  const { signInAsGuest } = useAuth();
  const { state, ready, updateSettings } = useLearner();
  const [step, setStep] = useState(0);
  const [languages, setLanguages] = useState<LanguageId[]>(["es"]);
  const [level, setLevel] = useState<LevelChoice>("beginner");
  const [goal, setGoal] = useState(40);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [guestStarting, setGuestStarting] = useState(false);
  const [placementUnit, setPlacementUnit] = useState<number | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [placementScore, setPlacementScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("lang");
    if (requested && languageList.some((pack) => pack.id === requested)) {
      setLanguages([requested as LanguageId]);
    }
  }, []);

  useEffect(() => {
    if (ready && state.settings.name && state.settings.name !== "Learner") setName(state.settings.name);
  }, [ready, state.settings.name]);

  const primary = useMemo(() => getPack(languages[0] ?? "es"), [languages]);
  const preview = primary?.skills[0]?.phrases[languages.length > 1 ? 1 : 0];

  // Six anchored questions from units 1, 3, 5, 8, 11 and 15. A correct answer is
  // evidence for a later starting unit; it is not a grade and never locks content.
  const placementSkills = useMemo(() => {
    const pack = getPack(languages[0] ?? "es");
    return [1, 3, 5, 8, 11, 15]
      .map((index) => pack?.units.find((unit) => unit.index === index)?.skills[0]?.id)
      .filter((id): id is string => Boolean(id));
  }, [languages]);
  const placementQuestions = useMemo(
    () =>
      placementSkills
        .map((id, index) => buildSession({ lang: languages[0] ?? "es", skillId: id, size: 1, seed: 4100 + index * 97 })[0])
        .filter((question): question is Exercise => Boolean(question)),
    [languages, placementSkills],
  );
  const testResultUnit = [1, 1, 3, 5, 8, 11, 15][Math.min(placementScore, 6)];
  const needsCheck = level !== "beginner";
  const steps = needsCheck ? ["Language", "Starting point", "Quick check", "Daily rhythm"] : ["Language", "Starting point", "Daily rhythm"];
  const rhythmStep = needsCheck ? 3 : 2;
  const startUnit = placementUnit ?? (level === "beginner" ? 1 : level === "some" ? 5 : 9);

  function resetPlacement() {
    setPlacementUnit(null);
    setQuestionIndex(0);
    setPlacementScore(0);
    setPicked(null);
  }

  if (loading || !ready) return <PageSkeleton label="Preparing your course" />;

  if (!user) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-3xl font-semibold">Choose how you want to start</h1>
        <p className="text-sm leading-6 text-muted">Guest mode needs no account. Your progress is kept on this device.</p>
        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={guestStarting}
          onClick={async () => {
            setGuestStarting(true);
            try {
              await signInAsGuest();
            } finally {
              setGuestStarting(false);
            }
          }}
        >
          {guestStarting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Continue as guest
        </button>
        <Link href="/auth" className="btn btn-ghost w-full">Sign in instead</Link>
      </div>
    );
  }

  function toggleLanguage(id: LanguageId) {
    setLanguages((current) => {
      if (current.includes(id)) {
        return current.length === 1 ? current : current.filter((item) => item !== id);
      }
      return [...current, id];
    });
    resetPlacement();
  }

  async function finish() {
    setSaving(true);
    updateSettings({
      name: name.trim() || "Learner",
      activeLanguages: languages,
      level,
      placementUnit: placementUnit ?? (level === "beginner" ? 1 : level === "some" ? 5 : 9),
      dailyGoalXp: goal,
      onboardingComplete: true,
    });
    router.push("/dashboard");
  }


  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex h-16 max-w-page items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Wordmark />
        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <Link href="/dashboard" className="btn btn-ghost px-3 text-sm">Skip</Link>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto grid max-w-page gap-10 px-4 pb-20 pt-4 sm:px-6 lg:grid-cols-[1fr_360px] lg:gap-16 lg:px-8 lg:pt-8">
        <section>
          <ol className="flex items-center gap-2" aria-label="Setup progress">
            {steps.map((label, index) => (
              <li key={label} className="flex flex-1 items-center gap-2">
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                    index < step && "bg-forest text-canvas",
                    index === step && "bg-accent text-accent-ink",
                    index > step && "bg-elevated text-muted",
                  )}
                  aria-current={index === step ? "step" : undefined}
                >
                  {index < step ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                </span>
                <span className={cn("hidden text-xs font-semibold sm:block", index === step ? "text-ink" : "text-muted")}>{label}</span>
                {index < steps.length - 1 ? <span className="h-px flex-1 bg-line" aria-hidden="true" /> : null}
              </li>
            ))}
          </ol>

          {state.settings.onboardingComplete ? (
            <p className="mt-6 rounded-sm bg-forest-soft px-4 py-3 text-sm text-ink">
              You are already set up. Finishing this again will update your course, not erase progress.
            </p>
          ) : null}

          {step === 0 ? (
            <div className="mt-8">
              <p className="eyebrow">Step one</p>
              <h1 className="display mt-2 text-4xl sm:text-5xl">What do you want to speak?</h1>
              <p className="mt-4 max-w-[54ch] text-[15px] leading-7 text-muted">
                Pick one to four. You can change this later, and a second language does not dilute the
                first — it gives you a separate review queue.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {languageList.map((pack) => {
                  const active = languages.includes(pack.id);
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => toggleLanguage(pack.id)}
                      aria-pressed={active}
                      className={cn(
                        "flex min-h-[104px] items-start gap-4 rounded-lg border p-4 text-left transition-colors",
                        active ? "border-accent bg-surface" : "border-line bg-surface/60 hover:border-ink/30",
                      )}
                    >
                      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-sm text-sm font-bold", active ? "bg-accent text-accent-ink" : "bg-elevated text-muted")}>
                        {pack.code}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display text-xl font-semibold leading-tight">{pack.name}</span>
                        <span className="block text-sm text-muted">{pack.nativeName}</span>
                        <span className="mt-1 block text-xs leading-5 text-muted">{pack.tagline}</span>
                      </span>
                      {active ? <Check className="ml-auto h-5 w-5 shrink-0 text-accent" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="mt-8">
              <p className="eyebrow">Step two</p>
              <h1 className="display mt-2 text-4xl sm:text-5xl">Where should we begin?</h1>
              <p className="mt-4 max-w-[54ch] text-[15px] leading-7 text-muted">
                This sets the first review interval, not a test. Everything remains available.
              </p>
              <div className="mt-8 grid gap-3" role="radiogroup" aria-label="Starting point">
                {levels.map((item) => {
                  const active = level === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setLevel(item.id);
                        if (item.id === "beginner") {
                          setPlacementUnit(1);
                          setQuestionIndex(0);
                          setPlacementScore(0);
                          setPicked(null);
                        } else {
                          resetPlacement();
                        }
                      }}
                      className={cn(
                        "flex min-h-[88px] items-start gap-4 rounded-lg border p-4 text-left transition-colors",
                        active ? "border-accent bg-surface" : "border-line bg-surface/60 hover:border-ink/30",
                      )}
                    >
                      <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border", active ? "border-accent" : "border-line")}>
                        {active ? <span className="h-2.5 w-2.5 rounded-full bg-accent" /> : null}
                      </span>
                      <span>
                        <span className="block text-base font-bold">{item.title}</span>
                        <span className="mt-1 block text-sm leading-6 text-muted">{item.body}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {step === 2 && needsCheck ? (
            <div className="mt-8">
              <p className="eyebrow">Step three</p>
              <h1 className="display mt-2 text-4xl sm:text-5xl">Six quick questions.</h1>
              <p className="mt-4 max-w-[54ch] text-[15px] leading-7 text-muted">
                No timer and no penalty. Each right answer is evidence for a later starting unit;
                a wrong one simply keeps the path earlier. You can change this later.
              </p>

              {placementQuestions.length === 0 || !placementQuestions[questionIndex] ? (
                <p className="mt-8 rounded-sm bg-elevated px-4 py-3 text-sm text-muted">
                  No placement questions are available for this course. We will start at unit{" "}
                  {level === "confident" ? 9 : 5}.
                </p>
              ) : (
                <div className="mt-8 rounded-lg bg-surface p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-bold text-muted">
                      Question {questionIndex + 1} of {placementQuestions.length}
                    </p>
                    <p className="text-xs font-semibold text-muted">{placementScore} right so far</p>
                  </div>
                  <p className="mt-3 font-display text-2xl font-semibold leading-snug">
                    {placementQuestions[questionIndex].prompt}
                  </p>
                  {placementQuestions[questionIndex].detail ? (
                    <p className="mt-1 text-sm text-muted">{placementQuestions[questionIndex].detail}</p>
                  ) : null}

                  <div className="mt-5 grid gap-2" role="group" aria-label="Answer options">
                    {(placementQuestions[questionIndex].options ?? []).map((option) => {
                      const answered = picked !== null;
                      const right = option === placementQuestions[questionIndex].answer;
                      const chosen = picked === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={answered}
                          aria-pressed={chosen}
                          onClick={() => {
                            setPicked(option);
                            if (isAnswerCorrect(placementQuestions[questionIndex], option)) {
                              setPlacementScore((value) => value + 1);
                            }
                          }}
                          className={cn(
                            "flex min-h-[52px] items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-[15px] transition-colors",
                            !answered && "border-line bg-canvas hover:border-ink/30",
                            answered && right && "border-correct bg-correct-soft text-correct",
                            answered && chosen && !right && "border-wrong bg-wrong-soft text-wrong",
                            answered && !right && !chosen && "border-line bg-canvas text-muted",
                          )}
                        >
                          <span>{option}</span>
                          {answered && right ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                        </button>
                      );
                    })}
                  </div>

                  {picked ? (
                    <div className="mt-4">
                      <p className="text-sm leading-6 text-muted">
                        {isAnswerCorrect(placementQuestions[questionIndex], picked)
                          ? "Correct. That unit is fair game."
                          : `Not quite — the answer is “${placementQuestions[questionIndex].answer}”.`}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (questionIndex + 1 >= placementQuestions.length) {
                              setPlacementUnit(testResultUnit);
                              setStep(rhythmStep);
                            } else {
                              setQuestionIndex((value) => value + 1);
                              setPicked(null);
                            }
                          }}
                          className="btn btn-primary"
                        >
                          {questionIndex + 1 >= placementQuestions.length
                            ? `Start at unit ${String(testResultUnit).padStart(2, "0")}`
                            : "Next question"}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <p className="text-xs text-muted">Answers are never sent anywhere.</p>
                      </div>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      setPlacementUnit(level === "confident" ? 9 : 5);
                      setStep(rhythmStep);
                    }}
                    className="mt-4 inline-flex min-h-9 items-center text-sm font-bold text-muted underline underline-offset-4 hover:text-ink"
                  >
                    Skip the check and start at unit {level === "confident" ? "09" : "05"}
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {step === rhythmStep ? (
            <div className="mt-8">
              <p className="eyebrow">Step {needsCheck ? "four" : "three"}</p>
              <h1 className="display mt-2 text-4xl sm:text-5xl">How much is realistic?</h1>
              <p className="mt-4 max-w-[54ch] text-[15px] leading-7 text-muted">
                Choose a goal you can meet on a bad week. Missing a day does not punish you here.
              </p>
              <div className="mt-8 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Daily XP goal">
                {goals.map((item) => {
                  const active = goal === item.xp;
                  return (
                    <button
                      key={item.xp}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setGoal(item.xp)}
                      className={cn(
                        "flex min-h-[76px] flex-col justify-center rounded-lg border p-4 text-left transition-colors",
                        active ? "border-accent bg-surface" : "border-line bg-surface/60 hover:border-ink/30",
                      )}
                    >
                      <span className="flex items-baseline gap-2">
                        <span className="font-display text-2xl font-semibold">{item.label}</span>
                        <span className="text-xs font-semibold text-muted">{item.xp} XP</span>
                      </span>
                      <span className="mt-1 text-sm text-muted">{item.detail}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 max-w-sm">
                <label htmlFor="learner-name" className="mb-1.5 block text-sm font-bold">What should we call you?</label>
                <input
                  id="learner-name"
                  className="field"
                  value={name}
                  maxLength={40}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Optional"
                  autoComplete="nickname"
                />
              </div>
            </div>
          ) : null}

          <div className="mt-10 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep((current) => Math.max(0, current - 1))}
              disabled={step === 0}
              className="btn btn-ghost"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
            {step < rhythmStep ? (
              <button type="button" onClick={() => setStep((current) => current + 1)} className="btn btn-primary">
                {step === 1 && needsCheck ? "Check my level" : "Continue"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button type="button" onClick={finish} disabled={saving} className="btn btn-primary px-6">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {saving ? "Building your course…" : "Start learning"}
                {!saving ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
              </button>
            )}
          </div>
        </section>

        <aside className="hidden lg:block">
          <div className="sticky top-8 rounded-lg bg-surface p-6">
            <p className="text-xs font-bold text-muted">Your first sentence</p>
            {preview ? (
              <>
                <p className="mt-4 font-display text-3xl font-semibold leading-tight">{preview.target}</p>
                <p className="mt-2 text-sm leading-6 text-muted">{preview.en}</p>
                <p className="mt-4 border-t border-line pt-4 text-sm leading-6 text-muted">{preview.note}</p>
              </>
            ) : null}
            <div className="mt-6 rounded-sm bg-canvas p-4 text-sm leading-6 text-muted">
              <p className="font-bold text-ink">{languages.length === 1 ? "One course" : `${languages.length} courses`}</p>
              <p className="mt-1">{languages.map((id) => getPack(id)?.name).filter(Boolean).join(", ")}</p>
              <p className="mt-3">{goal} XP a day · starts at unit {String(startUnit).padStart(2, "0")}</p>
            </div>
            <p className="mt-4 text-xs leading-5 text-muted">
              Everything is free. No card, no trial, no upsell at the end.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
