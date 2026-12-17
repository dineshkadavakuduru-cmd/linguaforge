"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  Headphones,
  Layers,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand/Brand";
import { ForgeField } from "@/components/marketing/ForgeField";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { useAuth } from "@/components/providers/AuthProvider";
import type { Exercise } from "@/lib/content/exercises";
import { corpusSize, languageCatalog, languageCatalogById } from "@/lib/content/catalog";
import landingDemo from "@/content/landing-demo.json";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

const demoExercises = landingDemo.exercises as Exercise[];

const navLinks = [
  { href: "#method", label: "Method" },
  { href: "#languages", label: "Languages" },
  { href: "#free", label: "Free, forever" },
  { href: "#faq", label: "Questions" },
];

function LogoIntro() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem("linguaforge.introSeen") === "1";
    } catch {
      seen = false;
    }
    if (seen) return;
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      try {
        window.sessionStorage.setItem("linguaforge.introSeen", "1");
      } catch {
        /* Session storage is optional. */
      }
    }, 1300);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-canvas" role="presentation">
      <div className="flex flex-col items-center gap-4">
        <BrandMark className="h-14 w-14" />
        <p className="font-display text-2xl font-semibold tracking-tight">LinguaForge</p>
        <button
          type="button"
          onClick={() => {
            setVisible(false);
            try {
              window.sessionStorage.setItem("linguaforge.introSeen", "1");
            } catch {
              /* ignore */
            }
          }}
          className="btn btn-ghost text-sm"
        >
          Skip intro
        </button>
      </div>
    </div>
  );
}

function LiveExercise() {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [audioOff, setAudioOff] = useState(false);
  const exercise = demoExercises[round % demoExercises.length];

  if (!exercise) return null;
  const answered = picked !== null;
  const correct = answered && picked === exercise.answer;
  const unitLabel = (languageCatalogById.es.skills.find((skill) => skill.id === exercise.skillId)?.title ?? "First hellos").split(":")[0];

  return (
    <div className="relative rounded-lg bg-surface p-5 shadow-float sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">Spanish · {unitLabel}</p>
        <span className="rounded-full bg-elevated px-2.5 py-1 text-xs font-semibold text-muted">Live demo</span>
      </div>

      <p className="mt-5 font-display text-[1.55rem] font-semibold leading-tight sm:text-[1.75rem]">{exercise.prompt}</p>

      {exercise.options ? (
        <div className="mt-5 grid gap-2" role="group" aria-label="Answer choices">
          {exercise.options.map((option, index) => {
            const chosen = picked === option;
            const isRight = option === exercise.answer;
            return (
              <button
                key={option}
                type="button"
                disabled={answered}
                onClick={() => setPicked(option)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-sm border px-3 py-2.5 text-left text-[15px] font-medium transition-colors",
                  !answered && "border-line bg-canvas hover:border-ink/40",
                  answered && isRight && "border-correct bg-correct-soft text-ink",
                  answered && chosen && !isRight && "border-wrong bg-wrong-soft text-ink",
                  answered && !chosen && !isRight && "border-line bg-canvas opacity-60",
                )}
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-xs bg-elevated text-xs font-bold text-muted" aria-hidden="true">
                  {String.fromCharCode(65 + index)}
                </span>
                <span>{option}</span>
                {answered && isRight ? <Check className="ml-auto h-4 w-4 text-correct" aria-hidden="true" /> : null}
                {answered && chosen && !isRight ? <X className="ml-auto h-4 w-4 text-wrong" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Height is reserved so answering never moves the page. */}
      <div className="mt-4 min-h-[76px]" aria-live="polite">
        {answered ? (
          <div className="rounded-sm bg-elevated px-3 py-3">
            <p className={cn("text-sm font-bold", correct ? "text-correct" : "text-wrong")}>
              {correct ? "Correct — that is exactly right." : `Not quite. The answer is “${exercise.answer}”.`}
            </p>
            <p className="mt-1 text-sm leading-6 text-muted">{exercise.explanation}</p>
          </div>
        ) : (
          <p className="pt-1 text-sm leading-6 text-muted">
            Pick an answer. Feedback appears here, without moving the card.
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (!speak(exercise.audioText ?? exercise.answer, "es-ES")) setAudioOff(true);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm font-semibold text-muted hover:bg-elevated hover:text-ink disabled:opacity-60"
          disabled={audioOff}
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          {audioOff ? "Audio unavailable" : "Hear it"}
        </button>
        {answered ? (
          <button
            type="button"
            onClick={() => {
              setPicked(null);
              setRound((current) => current + 1);
            }}
            className="btn btn-ghost text-sm"
          >
            Try another <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <span className="text-xs text-muted">This is the real exercise engine.</span>
        )}
      </div>
    </div>
  );
}

const method = [
  {
    number: "01",
    title: "Recall first, review second",
    body: "Every item asks you to produce the language before it shows you anything. Guessing is part of the method; it is what makes the memory stick.",
    example: "“I am at home.” → you type “Estoy en casa.”",
  },
  {
    number: "02",
    title: "Review at the edge of forgetting",
    body: "Each skill carries a real FSRS memory model. A phrase you found easy comes back in days; one you struggled with comes back tomorrow.",
    example: "Easy answers space out. Shaky answers return sooner.",
  },
  {
    number: "03",
    title: "Correct the sentence, not the score",
    body: "After every answer you get the reason, not just a green tick: why ser instead of estar, why the particle changes, why the ending moves.",
    example: "Temporary state → estar → “Ella está cansada.”",
  },
];

const faqs = [
  {
    question: "Is LinguaForge really free?",
    answer:
      "Yes. There is no paid tier, no energy system, no ads, and no feature held back. The teaching content ships with the app, so answering a question costs nothing to run. Optional AI enrichment is the only metered feature, and the app works fully without it.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. Continue as a guest and start the first lesson in two clicks. Progress is stored on this device. When you want it to survive a new browser, link an email or Google account and your guest history merges into it.",
  },
  {
    question: "What happens to my guest progress?",
    answer:
      "It stays on this device under a local learner key. If you clear site data or uninstall the browser, it goes away. The save-progress prompt appears after your first lesson and again on day two, and linking an account keeps both histories.",
  },
  {
    question: "Which languages are available?",
    answer:
      "Spanish, Japanese, French, and German, from A1 into A2: 18 units each, 306 checked items per language, with a core vocabulary skill and a real-use skill in every unit. Every item is authored for this project with a short explanation rather than machine-translated filler.",
  },
  {
    question: "How is this different from Duolingo?",
    answer:
      "No cartoon pressure, no hearts, no leagues. The unit of progress is a sentence you can say, and the review schedule is a visible memory model rather than a daily streak target. It is quieter on purpose.",
  },
  {
    question: "Does it work offline?",
    answer:
      "Yes, once the app has loaded. Lessons and review are computed in your browser from the bundled corpus. Install it from the browser menu to keep it on your home screen. Cloud sync needs a connection; the device copy does not.",
  },
  {
    question: "Does it use AI?",
    answer:
      "The core curriculum does not. It is deterministic and reviewed by hand, which keeps answers correct and costs zero. If the site owner configures a server key, an optional AI path can draft extra practice, authenticated and rate limited; it never replaces the core lessons.",
  },
  {
    question: "Is it accessible?",
    answer:
      "It targets WCAG AA in both themes, uses 44px touch targets, keeps body text at 15px or larger, supports keyboard-only lessons (1–4 to answer, Enter to check and continue), and removes travel animation when you prefer reduced motion.",
  },
];

function LanguageCard({ id, name, nativeName, code, tagline, sample, romanization }: {
  id: string;
  name: string;
  nativeName: string;
  code: string;
  tagline: string;
  sample: string;
  romanization?: string;
}) {
  return (
    <article className="group flex flex-col rounded-lg bg-surface p-5 transition-transform duration-200 ease-out hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl font-semibold leading-none">{name}</h3>
          <p className="mt-1 text-sm text-muted">{nativeName}</p>
        </div>
        <span className="rounded-sm bg-elevated px-2 py-1 text-xs font-bold tracking-wide text-muted">{code}</span>
      </div>
      <p className="mt-4 text-[15px] leading-6 text-muted">{tagline}</p>
      <div className="mt-5 rounded-sm bg-canvas px-3 py-3">
        <p className="text-[17px] font-semibold leading-7">{sample}</p>
        {romanization ? <p className="mt-0.5 text-xs text-muted">{romanization}</p> : null}
      </div>
      <Link
        href={`/onboarding?lang=${id}`}
        className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent-strong hover:underline hover:underline-offset-4"
      >
        Start {name} <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

export default function LandingClient() {
  const router = useRouter();
  const { user, signInAsGuest } = useAuth();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function startLearning() {
    if (user) {
      router.push(user.isAnonymous ? "/onboarding" : "/dashboard");
      return;
    }
    setStarting(true);
    setStartError(null);
    try {
      await signInAsGuest();
      router.push("/onboarding");
    } catch {
      setStartError("Guest mode could not start in this browser. Sign in with email instead.");
      router.push("/auth");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="bg-canvas">
      <LogoIntro />

      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Wordmark />
          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-sm px-3 py-2 text-sm font-semibold text-muted transition-colors hover:bg-elevated hover:text-ink"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeToggle compact />
            <span className="hidden sm:block">
              <Link href="/auth" className="btn btn-ghost px-3">Sign in</Link>
            </span>
            <button type="button" aria-label={starting ? "Starting…" : "Continue as guest"} onClick={startLearning} disabled={starting} className="btn btn-primary px-3 sm:px-4">
              <span className="sm:hidden">{starting ? "Starting…" : "Start free"}</span>
              <span className="hidden sm:inline">{starting ? "Starting…" : "Continue as guest"}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="relative overflow-hidden border-b border-line">
          <div className="mx-auto grid max-w-page items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-8 lg:pb-24 lg:pt-20">
            <div>
              <p className="eyebrow">A free language school, in your browser</p>
              <h1 className="display mt-4 max-w-[15ch] text-[2.9rem] sm:text-[4rem] lg:text-[4.6rem]">
                Learn a language the way you actually remember it.
              </h1>
              <p className="mt-6 max-w-[52ch] text-[17px] leading-8 text-muted sm:text-lg">
                Short retrieval sessions, spaced review, and a lesson screen that gets out of the way.
                Spanish, Japanese, French, and German — with a real reason for every answer.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button type="button" onClick={startLearning} disabled={starting} className="btn btn-primary h-12 px-6 text-base">
                  {starting ? "Starting…" : "Start free — no account"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a href="#method" className="btn btn-ghost h-12 px-5 text-base">
                  See the method
                </a>
              </div>
              <p className="mt-4 text-sm leading-6 text-muted">
                No ads, no hearts, no streak guilt. Guest progress stays on this device.
              </p>
              {startError ? (
                <p className="mt-3 text-sm font-semibold text-wrong" role="alert">{startError}</p>
              ) : null}

              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
                <div>
                  <dt className="text-xs font-semibold text-muted">Authored phrases</dt>
                  <dd className="tabular mt-1 font-display text-2xl font-semibold">{corpusSize}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted">Languages</dt>
                  <dd className="tabular mt-1 font-display text-2xl font-semibold">{languageCatalog.length}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted">Price</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold">$0</dd>
                </div>
              </dl>
            </div>

            <div className="relative">
              <ForgeField className="pointer-events-none absolute -inset-10 hidden opacity-70 lg:block" />
              <div className="relative">
                <LiveExercise />
                <p className="mt-3 text-center text-xs leading-5 text-muted lg:text-left">
                  Answering here creates no account and saves nothing.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="languages" className="border-b border-line">
          <div className="mx-auto max-w-page px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow">Four languages, one method</p>
                <h2 className="display mt-3 max-w-[22ch] text-3xl sm:text-4xl">
                  Start with the sentences you will use this week.
                </h2>
              </div>
              <p className="max-w-[40ch] text-[15px] leading-7 text-muted">
                Each course opens with greetings, then the grammar that makes the greetings work. No
                alphabet grind before your first conversation.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {languageCatalog.map((pack) => (
                <LanguageCard
                  key={pack.id}
                  id={pack.id}
                  name={pack.name}
                  nativeName={pack.nativeName}
                  code={pack.code}
                  tagline={pack.tagline}
                  sample={pack.sample?.target ?? ""}
                  romanization={pack.sample?.romanization}
                />
              ))}
            </div>
          </div>
        </section>

        <section id="method" className="border-b border-line">
          <div className="mx-auto max-w-page px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
              <div className="lg:sticky lg:top-28 lg:self-start">
                <p className="eyebrow">The method</p>
                <h2 className="display mt-3 text-3xl sm:text-4xl">
                  Three habits, repeated until they are yours.
                </h2>
                <p className="mt-5 max-w-[44ch] text-[15px] leading-7 text-muted">
                  LinguaForge is built around retrieval practice and spaced repetition — the two
                  techniques with the strongest evidence behind them — and removes everything that
                  competes with them.
                </p>
                <div className="mt-8 flex flex-wrap gap-2">
                  {[
                    { icon: Layers, label: "Six exercise types" },
                    { icon: Clock3, label: "FSRS scheduling" },
                    { icon: Headphones, label: "Listening built in" },
                  ].map((item) => (
                    <span key={item.label} className="inline-flex items-center gap-2 rounded-full bg-elevated px-3 py-1.5 text-xs font-semibold text-muted">
                      <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>

              <ol className="m-0 list-none divide-y divide-line border-y border-line p-0">
                {method.map((step) => (
                  <li key={step.number} className="grid gap-4 py-8 sm:grid-cols-[3.5rem_1fr] sm:gap-6">
                    <span className="font-display text-2xl font-semibold text-accent tabular">{step.number}</span>
                    <div>
                      <h3 className="font-display text-2xl font-semibold leading-tight">{step.title}</h3>
                      <p className="mt-2 max-w-[54ch] text-[15px] leading-7 text-muted">{step.body}</p>
                      <p className="mt-3 inline-block rounded-sm bg-elevated px-3 py-2 text-sm font-medium text-ink">
                        {step.example}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="free" className="border-b border-line">
          <div className="mx-auto max-w-page px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="grid gap-10 rounded-xl bg-forest px-6 py-10 text-canvas dark:bg-forest-soft dark:text-ink sm:px-10 sm:py-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
              <div>
                <p className="text-sm font-bold text-canvas dark:text-muted">The promise</p>
                <h2 className="display mt-3 max-w-[18ch] text-3xl sm:text-[2.8rem]">
                  Free today. Free when you finish the course.
                </h2>
                <p className="mt-5 max-w-[52ch] text-[15px] leading-8 text-canvas dark:text-muted">
                  A language course is a long commitment. Putting a paywall or an energy meter in the
                  middle of it is a business model, not a teaching method. There is no paid tier here,
                  and there will not be one.
                </p>
                <button type="button" onClick={startLearning} disabled={starting} className="btn mt-8 h-12 bg-canvas px-6 text-base text-ink hover:bg-surface dark:border dark:border-forest/40">
                  {starting ? "Starting…" : "Create nothing, start learning"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ul className="m-0 grid list-none content-start gap-3 p-0">
                {[
                  "Every lesson and review, with no cap",
                  "All four languages, all skills",
                  "Offline practice after first load",
                  "No advertising, tracking pixels, or data sale",
                  "Progress export, so you are never locked in",
                  "The same lesson engine the demo uses",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[15px] leading-6">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-canvas dark:text-forest" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <p className="mx-auto mt-6 max-w-[70ch] text-center text-sm leading-6 text-muted">
              How it stays free: the curriculum is a static, hand-authored corpus, so practice costs
              nothing per answer. Optional AI enrichment is the only metered path, and it is off unless
              the site owner configures it.
            </p>
          </div>
        </section>

        <section id="faq">
          <div className="mx-auto max-w-page px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:gap-20">
              <div>
                <p className="eyebrow">Questions</p>
                <h2 className="display mt-3 text-3xl sm:text-4xl">The honest answers.</h2>
                <p className="mt-4 text-[15px] leading-7 text-muted">
                  Still unsure? The guest mode is the whole product. Try a lesson before deciding
                  anything.
                </p>
              </div>
              <div className="divide-y divide-line border-y border-line">
                {faqs.map((faq) => (
                  <details key={faq.question} className="group py-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[17px] font-semibold marker:content-none">
                      {faq.question}
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <p className="mt-3 max-w-[62ch] text-[15px] leading-7 text-muted">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-page gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_0.8fr_0.8fr] lg:px-8">
          <div>
            <Wordmark />
            <p className="mt-4 max-w-[38ch] text-sm leading-6 text-muted">
              A calm, free place to practise a language. Built with Next.js, a static phrase corpus,
              and no growth machinery.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {corpusSize} checked curriculum phrases
            </p>
          </div>
          <nav aria-label="Learn" className="text-sm">
            <p className="font-bold">Learn</p>
            <ul className="mt-3 grid gap-2 text-muted">
              {languageCatalog.map((pack) => (
                <li key={pack.id}>
                  <Link className="inline-flex min-h-8 items-center hover:text-ink" href={`/onboarding?lang=${pack.id}`}>
                    {pack.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Account" className="text-sm">
            <p className="font-bold">Your account</p>
            <ul className="mt-3 grid gap-2 text-muted">
              <li><Link className="inline-flex min-h-8 items-center hover:text-ink" href="/auth">Sign in</Link></li>
              <li><Link className="inline-flex min-h-8 items-center hover:text-ink" href="/dashboard">Today</Link></li>
              <li><Link className="inline-flex min-h-8 items-center hover:text-ink" href="/review">Review queue</Link></li>
              <li><Link className="inline-flex min-h-8 items-center hover:text-ink" href="/profile">Settings</Link></li>
            </ul>
          </nav>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-page flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} LinguaForge. No account required.</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link className="inline-flex min-h-8 items-center hover:text-ink" href="/credits">Credits &amp; licences</Link>
              <p>Made for people who want to actually speak.</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
