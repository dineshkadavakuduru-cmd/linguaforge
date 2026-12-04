# LinguaForge audit — pre-overhaul baseline

Date: 2026-12-04

## Stack

| Layer | What is actually in the repo |
| --- | --- |
| Framework | Next.js 14.2 App Router, React 18.3, TypeScript 5.9 strict |
| Styling | Tailwind CSS 3.4 + CSS variables in `app/globals.css`, `motion` (Framer Motion) |
| Auth | Firebase Auth 10 (email/password, Google, Apple, no anonymous) |
| Data | Firestore via `firebase-admin` on the server, client SDK on `/profile` |
| Scheduling | `ts-fsrs` 4.7 |
| Generation | OpenRouter chat completions from a server route, cached in `exercises` |
| Other | Radix primitives, lucide icons, canvas-confetti, date-fns-tz |

## What works

- Landing, sign-in, dashboard, lesson, and profile routes exist and build.
- Email/password and Google/Apple sign-in code paths are implemented.
- FSRS scheduling math is present (`lib/srs`), with a streak transaction and a freeze column.
- Prompt construction, schema validation, exercise caching, and hand-authored Spanish/Japanese
  fallback exercises exist.
- The lesson session survives a refresh through `sessionStorage`.
- Protected routes use a deterministic loading → redirect state machine.

## What is broken

1. **Firebase config is disconnected.** There is no `.env.local`; `lib/firebase/client.ts` silently
   substitutes a fake config, so every auth attempt fails with the raw
   `auth/api-key-not-valid` string. Raw Firebase messages are printed in the UI.
2. **`.env.example` leaks real-looking project values and is both committed and git-ignored.**
   `.gitignore` lists `.env.example`, yet the file is tracked. The template is not a template.
3. **The app cannot function without Firebase Admin credentials.** `/api/profile`, `/api/check-in`,
   `/api/reviews`, and `/api/submit-answer` accept a `uid` from the request body or query string
   with **no ID-token verification**. This is an IDOR: any caller can read or mutate another
   learner's XP, streak, and SRS state. The admin SDK bypasses Firestore rules.
4. **No guest path.** Anonymous auth is not enabled in code or documented for the console.
5. **Exercise generation is not resilient.** With no `OPENROUTER_API_KEY` it falls back to three
   hard-coded exercises per skill and repeats them. Listening is a "simulation" that shows the text.
   There is no speaking, word bank, or matching exercise.
6. **Abuse protection is absent.** `/api/generate-exercise` is unauthenticated and can be called
   repeatedly to burn OpenRouter credits.
7. **Routing is shallow.** `/onboarding`, `/review`, and `/upgrade` do not exist. The dashboard reads
   four server endpoints that only work with admin credentials.
8. **Firestore rules use `uid_`-prefixed document IDs** for progress while the client writes with a
   different shape. Rules tests do not exist. `firebase.json` references a missing
   `firestore.indexes.json`.
9. **PWA/offline:** no manifest, no service worker, no offline route.
10. **Tests:** no test runner, no tests, no typecheck in CI.

## Visual audit (from `/docs/before`)

- Landing: near-black `#0a0a0f` with an indigo `#6c63ff` gradient button — the current default
  "AI SaaS" palette. Headline is 5–7 lines on mobile, body copy sits at 14px, and an animated
  background beam draws a stray diagonal across the hero. The hero card is a static picture of a
  question. Two chips say "Calm, focused sessions" / "Practice that adapts" and carry no proof.
  The "testimonials" are invented personas, even though a caption admits it.
- Sign-in: 420px card is vertically clipped on short laptop screens; `Sign in →` wraps to two lines
  inside the shimmer button; Google uses a globe rather than the Google mark; Apple is always shown;
  placeholder contrast is around 3.5:1; the focus ring is a thick violet outline; no forgot-password,
  inline validation, or guest action.
- App: dashboard and profile are dense single-line JSX, two type sizes (tracked uppercase labels and
  12px gray), white-on-near-black cards with 1px borders and heavy shadows.
- Accessibility: no `aria-live` for answer feedback (feedback is a `role=status` added after submit,
  so it is announced inconsistently), the MCQ answer buttons do not expose correctness, the mobile
  dock is icon-only, and several 36–40px controls miss the 44px touch target.

## Risks

| Risk | Severity | Mitigation in this overhaul |
| --- | --- | --- |
| Client-supplied `uid` on admin endpoints | Critical | Verify Firebase ID tokens; remove uid from request contracts |
| OpenRouter key burn / scraping | High | Server-only route, per-IP + per-uid sliding window and daily quota |
| Guest data loss on sign-out | High | Explicit warning, link-with-credential upgrade, local backup |
| Firebase not configured in preview | High | Documented setup, demo mode that still teaches, no fake keys |
| LLM content quality / hallucinated answer keys | Medium | Deterministic hand-authored corpus is the default; LLM is opt-in enrichment |
| Free-tier cost | Medium | Static content, cached LLM output, quotas, no server rendering per request |

## Quick wins

- Environment validation with named variables; friendly auth error map.
- Guest entry from nav and sign-in.
- Replace the indigo/black token set with an editorial paper/ink system and a real type scale.
- Replace the static hero mock with a live question.
- Real Google mark, nowrap buttons, 44px targets, inline errors, password reset.
- Delete the fake testimonial block; replace with the method and an honest FAQ.

## Baseline measurements

- `/` screenshot: ~168 KB full-page JPEG at 1440, 9 screens tall, hero occupies ~1 screen.
- Lighthouse/Core Web Vitals are not measured in this baseline (no production build yet); Phase 5
  records the after numbers.
- Routes returning 404 at baseline: `/onboarding`, `/review`.
- Routes redirecting to `/auth` at baseline: `/dashboard`, `/learn/*`, `/profile`.
