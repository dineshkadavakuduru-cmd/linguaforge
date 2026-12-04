"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, ShieldCheck } from "lucide-react";
import { GoogleMark, Wordmark } from "@/components/brand/Brand";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { useAuth, useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { toFriendlyAuthError, type FriendlyAuthError } from "@/lib/auth/errors";
import { cn } from "@/lib/utils";

export default function UpgradeClient() {
  const router = useRouter();
  const { loading, user } = useRequireAuth();
  const {
    isCloudConfigured,
    upgradeGuestWithGoogle,
    upgradeGuestWithEmail,
    secondUpgradeConflict,
    resolveConflictWithExisting,
    dismissConflict,
  } = useAuth();
  const { state, ready } = useLearner();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<null | "google" | "email" | "conflict">(null);
  const [error, setError] = useState<FriendlyAuthError | null>(null);
  const [merged, setMerged] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    if (!user.isAnonymous) router.replace("/dashboard");
  }, [loading, user, router]);

  if (loading || !ready) return <PageSkeleton label="Preparing your account link" />;

  if (!user) return null;

  const guest = user.isAnonymous;
  const skillsStarted = Object.keys(state.progress).length;

  async function withBusy(kind: "google" | "email", task: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await task();
      setMerged(true);
    } catch (caught) {
      setError(toFriendlyAuthError(caught));
    } finally {
      setBusy(null);
    }
  }

  async function handleGoogle() {
    await withBusy("google", upgradeGuestWithGoogle);
  }

  async function handleEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError({ code: "invalid-email", title: "Check the email", message: "Enter an email like you@example.com.", field: "email" });
      return;
    }
    if (password.length < 6) {
      setError({ code: "weak-password", title: "Longer password", message: "Use at least 6 characters.", field: "password" });
      return;
    }
    await withBusy("email", () => upgradeGuestWithEmail(email, password));
  }

  if (!guest) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
        <ShieldCheck className="h-10 w-10 text-correct" aria-hidden="true" />
        <h1 className="mt-4 font-display text-3xl font-semibold">This progress is already saved</h1>
        <p className="mt-2 text-sm leading-6 text-muted">You are signed in to a full account.</p>
        <Link href="/dashboard" className="btn btn-primary mt-6">Back to today</Link>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex h-16 max-w-page items-center justify-between px-4 sm:px-6 lg:px-8">
        <Wordmark />
        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <Link href="/dashboard" className="btn btn-ghost px-3">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Not now
          </Link>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto grid max-w-page gap-10 px-4 pb-20 pt-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-8 lg:pt-10">
        <section>
          <p className="eyebrow">Save your progress</p>
          <h1 className="display mt-3 text-4xl sm:text-5xl">Keep the work you have already done.</h1>
          <p className="mt-4 max-w-[48ch] text-[15px] leading-7 text-muted">
            You are learning as a guest. That works until the browser is cleared, a device changes, or
            someone else uses this profile. Linking an account is free and takes a moment.
          </p>

          <div className="mt-8 rounded-lg bg-surface p-5">
            <p className="text-sm font-bold">Going into this account</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div>
                <p className="text-xs text-muted">XP</p>
                <p className="tabular mt-0.5 font-display text-2xl font-semibold">{state.xp}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Skills</p>
                <p className="tabular mt-0.5 font-display text-2xl font-semibold">{skillsStarted}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Lessons</p>
                <p className="tabular mt-0.5 font-display text-2xl font-semibold">{state.lessonsCompleted}</p>
              </div>
            </div>
            <p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-muted">
              If the account already has a history, both are merged skill by skill, keeping the more
              recently reviewed card. Nothing is overwritten with zero.
            </p>
          </div>

          <ul className="mt-6 grid gap-2 text-sm leading-6">
            {[
              "Same learner state, now available on other devices",
              "Guest progress merges instead of being replaced",
              "No marketing email, no paywall, no card",
              "Export or delete your data at any time",
            ].map((item) => (
              <li key={item} className="flex gap-2.5">
                <Check className="mt-1 h-4 w-4 shrink-0 text-correct" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto w-full max-w-[460px]">
          <div className="rounded-lg bg-surface p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Link an account</h2>
            <p className="mt-1 text-sm leading-6 text-muted">Use Google, or create a password for this guest session.</p>

            {!isCloudConfigured ? (
              <div className="mt-5 rounded-sm bg-warning-soft p-3.5 text-sm leading-6">
                <p className="font-bold">Cloud accounts are not configured here.</p>
                <p className="mt-1 text-muted">
                  Your guest progress still works on this device. To enable accounts, the site owner adds
                  the six <code className="rounded-xs bg-surface px-1 text-xs">NEXT_PUBLIC_FIREBASE_*</code>{" "}
                  variables and turns on Anonymous and Email/Google providers in Firebase Console.
                </p>
                <Link href="/dashboard" className="btn btn-primary mt-3 h-10 px-4 text-sm">Keep learning locally</Link>
              </div>
            ) : (
              <>
                {isCloudConfigured ? (
                  <button
                    type="button"
                    onClick={handleGoogle}
                    disabled={busy !== null || Boolean(secondUpgradeConflict)}
                    className="btn btn-quiet mt-5 h-12 w-full border border-line text-base"
                  >
                    {busy === "google" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <GoogleMark />}
                    Link Google account
                  </button>
                ) : null}

                <div className="my-5 flex items-center gap-3 text-xs font-semibold text-muted">
                  <span className="h-px flex-1 bg-line" /> or use email <span className="h-px flex-1 bg-line" />
                </div>

                <form className="grid gap-4" onSubmit={handleEmail} noValidate>
                  <div>
                    <label htmlFor="upgrade-email" className="mb-1.5 block text-sm font-bold">Email</label>
                    <input
                      id="upgrade-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="field"
                      placeholder="you@example.com"
                      aria-invalid={error?.field === "email"}
                    />
                  </div>
                  <div>
                    <label htmlFor="upgrade-password" className="mb-1.5 block text-sm font-bold">Password</label>
                    <input
                      id="upgrade-password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="field"
                      placeholder="At least 6 characters"
                      aria-invalid={error?.field === "password"}
                    />
                  </div>
                  {error ? <p className="text-sm font-semibold text-wrong" role="alert">{error.message}</p> : null}
                  <button type="submit" disabled={busy !== null || Boolean(secondUpgradeConflict)} className="btn btn-primary h-12 w-full">
                    {busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    {busy === "email" ? "Linking…" : "Save this progress"}
                    {busy !== "email" ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
                  </button>
                </form>
              </>
            )}

            <p className="mt-5 text-center text-xs leading-5 text-muted">
              Already have an account?{" "}
              <Link href="/auth" className="font-bold text-accent-strong underline underline-offset-2">Sign in instead</Link>{" "}
              — signing in to an existing account also merges this guest history.
            </p>
          </div>
        </section>
      </main>

      {secondUpgradeConflict ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-labelledby="upgrade-conflict-title">
          <div className="w-full max-w-md rounded-lg bg-surface p-6 shadow-float">
            <h2 id="upgrade-conflict-title" className="font-display text-2xl font-semibold">That account already exists</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{secondUpgradeConflict.message}</p>
            <div className="mt-6 grid gap-2">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy === "conflict"}
                onClick={async () => {
                  setBusy("conflict");
                  try {
                    await resolveConflictWithExisting();
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === "conflict" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Sign in and merge
              </button>
              <button type="button" className="btn btn-ghost" onClick={dismissConflict} disabled={busy === "conflict"}>
                Keep this guest session
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {merged ? (
        <div className="fixed inset-x-0 bottom-4 z-50 mx-auto w-fit rounded-full bg-forest px-5 py-3 text-sm font-bold text-[#f4f1e8] shadow-float" role="status">
          Account linked. Taking you to your dashboard…
        </div>
      ) : null}
    </div>
  );
}
