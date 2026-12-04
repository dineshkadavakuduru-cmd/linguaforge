"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertTriangle, Check, Cloud, CloudOff, Download, Flame, LogOut, Moon, Sun, Trash2, UserRound } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { useAuth, useRequireAuth } from "@/components/providers/AuthProvider";
import { useLearner } from "@/components/providers/LearnerProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { languageList } from "@/lib/content/packs";
import { computeStreak } from "@/lib/learner/state";
import { cn } from "@/lib/utils";

export default function ProfileClient() {
  const router = useRouter();
  const { user } = useRequireAuth();
  const { signOut, isCloudConfigured } = useAuth();
  const { state, ready, syncing, updateSettings, toggleLanguage, resetProgress } = useLearner();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (ready && state.settings.name && state.settings.name !== "Learner") setName(state.settings.name);
  }, [ready, state.settings.name]);

  useEffect(() => {
    if (ready && user && !state.settings.onboardingComplete) router.replace("/onboarding");
  }, [ready, user, state.settings.onboardingComplete, router]);

  if (!ready || !user || !state.settings.onboardingComplete) {
    return <PageSkeleton label="Loading your settings" />;
  }

  const streak = computeStreak(state.activeDays);
  const guest = user.isAnonymous;

  function saveName() {
    updateSettings({ name: name.trim().slice(0, 40) || "Learner" });
    setSavedNotice("Name saved.");
    setTimeout(() => setSavedNotice(null), 2000);
  }

  function exportProgress() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `linguaforge-progress-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSignOut() {
    const message = guest
      ? isCloudConfigured
        ? "You are signed in as an anonymous guest. Signing out detaches this device from that guest account, and a new guest sign-in gets a new ID. Export your progress first, or link an account to keep it. Sign out anyway?"
        : "You are practising locally. Signing out returns you to the home page; your progress stays on this device and continues when you choose guest mode again. Sign out?"
      : "Sign out of this account? Your progress is synced and will be here when you sign back in.";
    if (!window.confirm(message)) return;
    await signOut();
    router.push("/");
  }

  function handleReset() {
    if (!window.confirm("Reset all XP, streaks, and review history on this device? This cannot be undone. Export your progress first if you want a copy.")) return;
    resetProgress();
    setSavedNotice("Progress reset.");
  }

  return (
    <AppShell>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Your settings</p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">Profile and course</h1>
        </div>
        <p className="text-sm text-muted">
          {guest ? "Guest learner" : user.email ?? "Signed in"} ·{" "}
          {state.xp} XP · {streak} day streak
        </p>
      </div>

      {savedNotice ? (
        <p className="mt-4 rounded-sm bg-correct-soft px-4 py-2.5 text-sm font-semibold text-correct" role="status">{savedNotice}</p>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr]">
        <section className="rounded-lg bg-surface p-6" aria-labelledby="identity-title">
          <h2 id="identity-title" className="font-display text-2xl font-semibold">You</h2>
          <div className="mt-4 flex items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-elevated text-xl font-bold">
              {(state.settings.name || "L").slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-bold">{state.settings.name}</p>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                {guest ? <CloudOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Cloud className="h-3.5 w-3.5" aria-hidden="true" />}
                {guest ? "Local guest — this device only" : `Cloud account${syncing === "synced" ? " · synced" : syncing === "syncing" ? " · syncing" : ""}`}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="profile-name" className="mb-1.5 block text-sm font-bold">Display name</label>
            <div className="flex gap-2">
              <input
                id="profile-name"
                className="field"
                value={name}
                maxLength={40}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
              />
              <button type="button" onClick={saveName} className="btn btn-quiet shrink-0 border border-line px-4">Save</button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4">
            <div>
              <p className="text-xs text-muted">Total XP</p>
              <p className="tabular mt-0.5 font-display text-xl font-semibold">{state.xp}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Lessons</p>
              <p className="tabular mt-0.5 font-display text-xl font-semibold">{state.lessonsCompleted}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Freezes</p>
              <p className="tabular mt-0.5 font-display text-xl font-semibold">{state.freezes}</p>
            </div>
          </div>

          {guest ? (
            <div className="mt-5 rounded-sm bg-forest-soft p-4">
              <p className="flex items-center gap-2 text-sm font-bold"><UserRound className="h-4 w-4 text-forest" aria-hidden="true" />Make it portable</p>
              <p className="mt-1 text-sm leading-6 text-muted">
                Link an email or Google account and we merge this guest history into it, rather than
                replacing it.
              </p>
              <Link href="/upgrade" className="btn btn-primary mt-3 h-10 px-4 text-sm">Save my progress</Link>
            </div>
          ) : null}
        </section>

        <section className="rounded-lg bg-surface p-6" aria-labelledby="course-title">
          <h2 id="course-title" className="font-display text-2xl font-semibold">Course</h2>
          <p className="mt-1 text-sm text-muted">Languages you are learning and the pace you chose.</p>

          <fieldset className="mt-5">
            <legend className="text-sm font-bold">Languages</legend>
            <div className="mt-2 grid gap-2">
              {languageList.map((pack) => {
                const active = state.settings.activeLanguages.includes(pack.id);
                return (
                  <label
                    key={pack.id}
                    className={cn(
                      "flex min-h-[56px] cursor-pointer items-center gap-3 rounded-sm border px-3 py-2.5 transition-colors",
                      active ? "border-accent bg-canvas" : "border-line",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleLanguage(pack.id)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span className="flex-1 text-sm font-semibold">{pack.name} <span className="font-normal text-muted">· {pack.nativeName}</span></span>
                    <span className="text-xs text-muted">{pack.code}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="mt-5">
            <legend className="text-sm font-bold">Daily goal</legend>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {[20, 40, 60, 100].map((xp) => (
                <button
                  key={xp}
                  type="button"
                  onClick={() => updateSettings({ dailyGoalXp: xp })}
                  aria-pressed={state.settings.dailyGoalXp === xp}
                  className={cn(
                    "min-h-11 rounded-sm border text-sm font-bold transition-colors",
                    state.settings.dailyGoalXp === xp ? "border-accent bg-accent text-accent-ink" : "border-line bg-canvas hover:bg-elevated",
                  )}
                >
                  {xp} XP
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-5">
            <p className="text-sm font-bold">Theme</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="Colour theme">
              {(["light", "dark", "system"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTheme(option)}
                  aria-pressed={theme === option}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-sm border text-sm font-semibold capitalize transition-colors",
                    theme === option ? "border-accent bg-elevated" : "border-line bg-canvas hover:bg-elevated",
                  )}
                >
                  {option === "light" ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : option === "dark" ? <Moon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {option}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg bg-surface p-6" aria-labelledby="account-title">
          <h2 id="account-title" className="font-display text-2xl font-semibold">Account</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Type</dt>
              <dd className="font-semibold">{guest ? "Guest (no email)" : `Signed in · ${user.provider}`}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Cloud sync</dt>
              <dd className="font-semibold">
                {!isCloudConfigured ? "Off (local mode)" : guest ? "Available after upgrade" : syncing === "error" ? "Retrying" : "On"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">First lesson</dt>
              <dd className="font-semibold">{state.firstLessonAt ? new Date(state.firstLessonAt).toLocaleDateString() : "Not yet"}</dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={exportProgress} className="btn btn-quiet h-11 border border-line px-3 text-sm">
              <Download className="h-4 w-4" aria-hidden="true" />
              Export data
            </button>
            <button type="button" onClick={handleSignOut} className="btn btn-ghost h-11 px-3 text-sm">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
          {guest && isCloudConfigured ? (
            <p className="mt-3 text-xs leading-5 text-muted">
              Guest progress is tied to this browser&apos;s anonymous ID. Signing out can make it
              unreachable; save it first.
            </p>
          ) : null}
        </section>

        <section className="rounded-lg bg-surface p-6" aria-labelledby="data-title">
          <h2 id="data-title" className="flex items-center gap-2 font-display text-2xl font-semibold">
            <AlertTriangle className="h-5 w-5 text-warning" aria-hidden="true" />
            Your data
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Everything the app knows about your learning is one JSON object you can export. There is no
            analytics profile and no marketing pixel.
          </p>
          <ul className="mt-3 grid gap-1.5 text-sm text-muted">
            <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-correct" aria-hidden="true" /> Export any time, no support ticket</li>
            <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-correct" aria-hidden="true" /> Local-first: works without a connection</li>
            <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-correct" aria-hidden="true" /> Reset is immediate and complete</li>
          </ul>
          <div className="mt-5 border-t border-line pt-4">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
              {state.activeDays.length} active day{state.activeDays.length === 1 ? "" : "s"} recorded
            </div>
            <button type="button" onClick={handleReset} className="btn mt-3 h-11 border border-wrong/40 px-3 text-sm text-wrong hover:bg-wrong-soft">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Reset progress
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
