# Round 2, Phase A — product audit

Date: 4 December 2026
Build: production (`next start`) at `http://localhost:3002`
Mode: guest only — no Firebase or LLM environment variables are configured
Method: real clicks, keystrokes and page reloads in Chromium through the in-app
browser. No unit-test doubles. Every "pass" below was observed in the running app;
anything inferred from code is marked as such.

## Result summary

| # | Feature | Before | After fixes |
|---|---------|--------|-------------|
| 1 | Logo intro | Pass | Pass |
| 2 | Live hero exercise | Pass | Pass |
| 3 | Listening / dictation (TTS) | Partial — audio plays, no visible fallback when the target voice is missing | Pass — fallback stated in the UI |
| 4 | Speaking | Fail — keyboard-only learner could not reveal or rate the phrase | Pass |
| 5 | Word-bank sentence building | Fail — no keyboard route to pick words | Pass |
| 6 | Matching | Fail — mouse/touch only | Pass |
| 7 | Review queue (FSRS) | Pass | Pass |
| 8 | Streak freeze | Pass | Pass |
| 9 | PWA install + offline lesson | Partial — installable, but a lesson opened by in-app navigation was not available offline | Offline reload passes; actual OS install remains manual |
| 10 | Guest → upgrade | Pass | Pass |

## Evidence and fixes

### 1. Logo intro — pass

- Fresh session: overlay renders for 1.3 s with the field mark, wordmark and a
  "Skip intro" button, then sets `sessionStorage["linguaforge.introSeen"] = "1"`.
  Captured live: overlay present, flag `null`; 1.6 s later overlay gone, flag `"1"`.
- Later visits in the same tab do not replay it. New browser tabs inherit the
  session flag, which is intended (once per session, not once per page load).
- No console errors.

### 2. Live hero exercise — pass

- Landing hero asks "How do you say 'Hello, how are you?' in Spanish?".
- Choosing `Hola, ¿cómo estás?` returns "Correct — that is exactly right." and
  disables the options.
- "Hear it" triggers `speechSynthesis` (`speaking: true` observed).
- "Try another" resets to a new deterministic question.

### 3. Listening — partial before, fixed

- Dictation plays the phrase and accepts typed input; answer checking and feedback
  work.
- The test machine has only `en-US` voices installed. Spanish, Japanese, French and
  German phrases were therefore read by the system voice. That is an acceptable
  fallback, but nothing told the learner.
- Fix: `lib/speech.ts#speak` now returns `native`, `fallback` or `null`, and the
  lesson `PlayButton` shows "No ES voice installed; using the system voice." It
  still plays. When the browser has no speech API at all, the button reads
  "Audio unavailable" and dictation prints the phrase instead of hiding it.
- `hasVoiceFor(locale)` re-checks on `voiceschanged`, so a package installed while
  the page is open is picked up.

### 4. Speaking — fail before, fixed

- Reproduced: after pressing Enter, focus sat on the page; only the mouse could
  press "I said it — show the phrase" and then "I got it".
- Fix: `SpeakStage` now listens for Enter/Space to reveal and `1` / `2` to rate.
  The hints are visible ("Press Enter to reveal the phrase.", "Press 1 or 2 to rate
  how it felt."), and the buttons show `1` / `2` keycaps.

### 5. Word bank — fail before, fixed

- Reproduced: words could only be added by clicking. The footer claimed
  "Answer, then press Enter to check", but Enter was not wired.
- Fix: `1–9` adds the corresponding available word, Backspace removes the last one,
  Enter checks. The instruction line now says so and adapts as words run out.

### 6. Matching — fail before, fixed

- Reproduced: all eight tiles were plain buttons; no key handling.
- Fix: `A–D` selects a left-hand phrase, `1–4` selects its right-hand match; correct
  pairs stay locked, wrong pairs flash and count as missteps. The hint is visible.
- Mouse/touch behaviour is unchanged.

### 7. Review queue — pass

- Seeded a card one day overdue from a real lesson.
- `/review` showed "Due now 1", "1 day overdue · 96% mastery", and entry points to
  the skill.
- Completing the session moved the FSRS due date forward (to 6 Dec in the run) and
  increased reps. Nothing was gated by the streak.

### 8. Streak freeze — pass

- Set `freezes: 1` and a single active day. Dashboard showed "1 freeze" and a
  "Use a freeze if you need it" control.
- Clicking it consumed the freeze (1 → 0), added the previous day to `activeDays`,
  and the streak moved from 1 to 2 days.

### 9. PWA + offline lesson — partial before, fixed

- `manifest.webmanifest` loads with 3 icons; a service worker controls the page.
- Reproduced the gap: `/learn/es/greetings` was opened through an in-app link. The
  service worker only cached *navigation* responses, while Next.js client
  navigations fetch RSC payloads. With the server stopped, a reload showed the
  offline page ("This page has not been cached yet").
- Fix: `public/sw.js` v3 accepts a `{ type: "warm", url }` message and caches that
  page's HTML after a successful visit. `LessonPlayer` sends it on mount, so any
  lesson opened online can be reopened offline. `/dashboard` and `/review` are now
  precached too, and the offline copy explains the real behaviour instead of
  over-promising.
- Retested by stopping the production server and reloading `/learn/es/greetings`:
  the cached lesson rendered at "1 / 8" with no network. Cache `linguaforge-v3`
  contained `/learn/es/greetings`. No console errors.
- Server-stopped reload of a warmed lesson is part of the Phase A retest; see
  `docs/VERIFICATION.md`.

### 10. Guest → upgrade — pass

- Lesson summary shows "This lesson is saved on this device only." and "Save my
  progress", which opens `/upgrade`.
- With no Firebase config the page is explicit: "Cloud accounts are not configured
  here.", shows the guest's XP/skills/lessons, offers "Keep learning locally", and
  explains merge-on-sign-in for when cloud is enabled. No dead CTA, no fake price.
- "Not now" returns to the dashboard.

## False alarms and notes

- `Start free â€” no account` appeared once in the accessibility tree. The source
  bytes are a correct UTF-8 em dash; the string came from a stale production bundle
  built before the last content edit. A clean rebuild renders `—`. No source change
  was needed.
- The reversed typing exercise ("What does this mean in English?") used the target
  language placeholder. Fixed with `answerLanguage: "target" | "en"` on the
  exercise; English prompts now say "Type the English meaning".
- One lint warning (unstable `pairs` dependency in `MatchStage`) was fixed with
  `useMemo`; `npm run check` is clean.

## Out of scope for Phase A, carried forward

- Placement mini-test and unit map (Phase B/C).
- FSRS review mixing old and new items (Phase B).
- Progress screen with time spent and review accuracy (Phase C).
- Cinematic first-impression options (Phase D).
- Lighthouse and screenshot matrix for Round 2 (Phase E).

## Round 2 closeout — 2026-12-05

Implemented: 18-unit static courses, placement mini-test, path, mixed review,
progress, credits. Fixed whole-skill inferred vocabulary counts, failure-driven
mastery, missing speech API crashes, and direct flag-write quota bypass.

Fresh real-browser checks: guest smoke 10/10; placement 6/6 chooses unit 15;
full unit 16/16 correct; warmed static lesson reloads offline and accepts answers;
missing speech API displays “Audio unavailable” at dictation. Responsive captures
are in `after-r2/`.

Still open (not silently assumed): native review of all generated text; empirical
frequency ordering; live Firebase sign-in/upgrade/sync; OS PWA install; reliable 90+
mobile performance; dependency migration/security validation. See
`ROUND2-REVIEW.md` and the latest section of `VERIFICATION.md`.

## Round 3 closeout - 2026-12-09

Implemented: a content catalog so the landing page and learner state stop shipping all
four courses; the first lesson session is built on the server and the exercise engine
loads only on restart; request bodies capped at 8 KB; the Firestore payload now carries
the uid the rules require; `/api/health` booleans only; same-major dependency overrides
and a written advisory triage; per-exercise "Report a mistake" links; an optional
back-translation crosscheck; measured corpus ranks for es/fr/de; README, DEPLOY and a CI
workflow.

Still open: native review of all generated text (the crosscheck only ranks suspects);
live Firebase sign-in/sync/merge and the emulator exploit cases; Next 16 / Admin 14 /
Zod 4 migration; iOS audio and PWA install on real devices. Lighthouse numbers remain
host-sensitive on this Windows machine; three-run medians are in `VERIFICATION.md` and
the raw runs are in `docs/after-r3/`.
