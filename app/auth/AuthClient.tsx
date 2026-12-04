"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from "lucide-react";
import { AppleMark, GoogleMark, Wordmark } from "@/components/brand/Brand";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { toFriendlyAuthError, type FriendlyAuthError } from "@/lib/auth/errors";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup" | "reset";

function FieldError({ error }: { error?: FriendlyAuthError | null }) {
  if (!error) return null;
  return (
    <p className="mt-1.5 text-sm font-semibold text-wrong" role="alert">
      {error.message}
    </p>
  );
}

export default function AuthClient() {
  const router = useRouter();
  const {
    user,
    loading,
    error: initError,
    retry,
    isCloudConfigured,
    appleEnabled,
    signIn,
    signUp,
    signInWithGoogle,
    signInWithApple,
    signInAsGuest,
    resetPassword,
    secondUpgradeConflict,
    resolveConflictWithExisting,
    dismissConflict,
  } = useAuth();
  const { state } = useLearner();

  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<null | "email" | "google" | "apple" | "guest" | "reset">(null);
  const [formError, setFormError] = useState<FriendlyAuthError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    router.replace(state.settings.onboardingComplete ? "/dashboard" : "/onboarding");
  }, [loading, user, router, state.settings.onboardingComplete]);

  function fail(error: unknown) {
    setFormError(toFriendlyAuthError(error));
  }

  function validate() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return { code: "invalid-email", title: "Check the email address", message: "Enter an email like you@example.com.", field: "email" as const };
    }
    if (mode !== "reset" && password.length < 6) {
      return { code: "weak-password", title: "Choose a longer password", message: "Use at least 6 characters.", field: "password" as const };
    }
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setNotice(null);

    const validation = validate();
    if (validation) {
      setFormError(validation);
      return;
    }

    setBusy(mode === "reset" ? "reset" : "email");
    try {
      if (mode === "reset") {
        await resetPassword(email);
        setNotice("Check your inbox. The reset link expires in an hour.");
        setMode("signin");
      } else if (mode === "signup") {
        await signUp(email, password, name);
        router.replace("/onboarding");
      } else {
        await signIn(email, password);
        router.replace("/onboarding");
      }
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function handleGoogle() {
    setBusy("google");
    setFormError(null);
    try {
      await signInWithGoogle();
      router.replace("/onboarding");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function handleApple() {
    setBusy("apple");
    setFormError(null);
    try {
      await signInWithApple();
      router.replace("/onboarding");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  async function handleGuest() {
    setBusy("guest");
    setFormError(null);
    try {
      await signInAsGuest();
      router.replace("/onboarding");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <PageSkeleton label="Checking your session" />;

  if (initError) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-page items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-lg bg-surface p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-warning" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-semibold">Sign-in needs a retry</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{initError}</p>
          <div className="mt-6 grid gap-2">
            <button type="button" className="btn btn-primary" onClick={retry}>Try again</button>
            <button type="button" className="btn btn-quiet" onClick={handleGuest} disabled={busy === "guest"}>
              {busy === "guest" ? "Starting…" : "Continue as guest instead"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex h-16 max-w-page items-center justify-between px-4 sm:px-6 lg:px-8">
        <Wordmark />
        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <Link href="/" className="btn btn-ghost px-3">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Home
          </Link>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto grid max-w-page gap-10 px-4 pb-20 pt-6 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16 lg:px-8 lg:pt-12">
        <section className="hidden lg:block" aria-hidden="true">
          <p className="eyebrow">A quiet place to practise</p>
          <h1 className="display mt-4 max-w-[14ch] text-5xl">
            Your progress should outlast your browser.
          </h1>
          <p className="mt-6 max-w-[46ch] text-[17px] leading-8 text-muted">
            An account is optional. It exists for one reason: keeping the sentences you have learned
            when you change devices. No feed, no notifications, no leagues.
          </p>
          <div className="mt-10 rounded-lg bg-surface p-5">
            <p className="text-sm font-bold text-muted">What the account does</p>
            <ul className="mt-3 grid gap-2.5 text-[15px] leading-6">
              {[
                "Syncs the same learner state the guest mode uses",
                "Merges guest history instead of replacing it",
                "Lets you sign in on a phone and a laptop",
                "Deletes cleanly, with an export first",
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[460px]">
          <div className="rounded-lg bg-surface p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl font-semibold leading-tight">
                  {!isCloudConfigured
                    ? "Start as a guest"
                    : mode === "signin"
                      ? "Welcome back"
                      : mode === "signup"
                        ? "Make it portable"
                        : "Reset your password"}
                </h2>
                <p className="mt-2 text-[15px] leading-6 text-muted">
                  {!isCloudConfigured
                    ? "Cloud accounts are off on this deployment. Your progress stays in this browser, and lessons work offline."
                    : mode === "signin"
                      ? "Sign in to pick up where you left off."
                      : mode === "signup"
                        ? "Create an account to move your progress between devices."
                        : "We will email you a link to set a new password."}
                </p>
              </div>
            </div>

            {!isCloudConfigured ? (
              <div className="mt-5 rounded-sm bg-warning-soft px-3.5 py-3 text-sm leading-6">
                <p className="font-bold">Cloud sign-in is not configured on this deployment.</p>
                <p className="mt-1 text-muted">
                  You can still learn right now as a guest. The site owner needs to add the
                  <code className="mx-1 rounded-xs bg-surface px-1 py-0.5 text-xs">NEXT_PUBLIC_FIREBASE_*</code>
                  variables from <code className="rounded-xs bg-surface px-1 py-0.5 text-xs">.env.example</code>.
                </p>
              </div>
            ) : null}

            {notice ? (
              <p className="mt-5 rounded-sm bg-correct-soft px-3.5 py-3 text-sm font-semibold text-correct" role="status">
                {notice}
              </p>
            ) : null}

            {isCloudConfigured ? (
              <>
                <form className="mt-6 grid gap-4" onSubmit={handleSubmit} noValidate>
              {mode === "signup" ? (
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-bold">Name <span className="font-normal text-muted">(optional)</span></label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="field"
                    placeholder="What should we call you?"
                  />
                </div>
              ) : null}

              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-bold">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={formError?.field === "email"}
                  aria-describedby={formError?.field === "email" ? "email-error" : undefined}
                  className="field"
                  placeholder="you@example.com"
                />
                <span id="email-error"><FieldError error={formError?.field === "email" ? formError : null} /></span>
              </div>

              {mode !== "reset" ? (
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="password" className="block text-sm font-bold">Password</label>
                    {mode === "signin" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("reset");
                          setFormError(null);
                        }}
                        className="text-xs font-bold text-accent-strong hover:underline hover:underline-offset-2"
                      >
                        Forgot password?
                      </button>
                    ) : null}
                  </div>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      aria-invalid={formError?.field === "password"}
                      aria-describedby={formError?.field === "password" ? "password-error" : "password-hint"}
                      className="field pr-12"
                      placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-sm text-muted hover:text-ink"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  <span id="password-error"><FieldError error={formError?.field === "password" ? formError : null} /></span>
                  {mode === "signup" && !formError ? (
                    <p id="password-hint" className="mt-1.5 text-xs text-muted">Six characters is the minimum; a short phrase is easier to remember.</p>
                  ) : null}
                </div>
              ) : null}

              {formError && !formError.field ? (
                <p className="rounded-sm bg-wrong-soft px-3.5 py-3 text-sm font-semibold text-wrong" role="alert">
                  {formError.message}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy !== null}
                className="btn btn-primary h-12 w-full text-base"
              >
                {busy === "email" || busy === "reset" ? (
                  <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Working…</>
                ) : mode === "signin" ? (
                  <>Sign in <ArrowRight className="h-4 w-4" aria-hidden="true" /></>
                ) : mode === "signup" ? (
                  <>Create account <ArrowRight className="h-4 w-4" aria-hidden="true" /></>
                ) : (
                  <>Send reset link</>
                )}
              </button>
            </form>

            {mode === "reset" ? (
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setFormError(null);
                }}
                className="btn btn-ghost mt-2 w-full"
              >
                Back to sign in
              </button>
            ) : null}
              </>
            ) : null}

            {isCloudConfigured ? (
              <div className="my-5 flex items-center gap-3 text-xs font-semibold text-muted">
                <span className="h-px flex-1 bg-line" />
                or
                <span className="h-px flex-1 bg-line" />
              </div>
            ) : null}

            <div className={cn("grid gap-2", !isCloudConfigured && "mt-5")}>
              {isCloudConfigured ? (
                <>
                  <button
                    type="button"
                    onClick={handleGoogle}
                    disabled={busy !== null}
                    className="btn btn-quiet h-12 w-full border border-line text-base"
                  >
                    {busy === "google" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <GoogleMark />}
                    Continue with Google
                  </button>
                  {appleEnabled ? (
                    <button
                      type="button"
                      onClick={handleApple}
                      disabled={busy !== null}
                      className="btn btn-quiet h-12 w-full border border-line text-base"
                    >
                      {busy === "apple" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <AppleMark />}
                      Continue with Apple
                    </button>
                  ) : null}
                </>
              ) : null}
              <button
                type="button"
                onClick={handleGuest}
                disabled={busy !== null}
                className={cn("btn h-12 w-full text-base", isCloudConfigured ? "btn-ghost" : "btn-primary")}
              >
                {busy === "guest" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
                Continue as guest
              </button>
            </div>

            {isCloudConfigured ? (
              <p className="mt-5 text-center text-sm text-muted">
                {mode === "signin" ? "New here?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === "signin" ? "signup" : "signin");
                    setFormError(null);
                  }}
                  className="font-bold text-accent-strong hover:underline hover:underline-offset-2"
                >
                  {mode === "signin" ? "Create an account" : "Sign in"}
                </button>
              </p>
            ) : null}
          </div>

          <p className="mt-4 text-center text-xs leading-5 text-muted">
            Guest progress is stored on this device. Linking an account later keeps both histories.
          </p>
        </section>
      </main>

      {secondUpgradeConflict ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-labelledby="conflict-title">
          <div className="w-full max-w-md rounded-lg bg-surface p-6 shadow-float">
            <h2 id="conflict-title" className="font-display text-2xl font-semibold">That account already exists</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{secondUpgradeConflict.message}</p>
            <div className="mt-6 grid gap-2">
              <button type="button" className="btn btn-primary" onClick={resolveConflictWithExisting}>
                Sign in and merge
              </button>
              <button type="button" className="btn btn-ghost" onClick={dismissConflict}>
                Keep using this guest session
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
