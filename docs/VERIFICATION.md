# Verification

Run on 2026-12-04 against the production build (`next build` + `next start`) on
`http://localhost:3002`, Windows 11, Node 24, Chrome stable. No Firebase project or LLM key was
available in this environment, so the cloud paths were verified by code review and unit tests rather
than by a live account. Guest mode is the path that was exercised end to end.

## Automated checks

| Check | Command | Result |
| --- | --- | --- |
| Types | `npm run typecheck` | Pass, no output |
| Lint | `npm run lint` | Pass, no warnings |
| Unit tests | `npm test` | 5 files, 24 tests passed |
| Production build | `npm run build` | Pass, 15 routes prerendered |
| Guest flow | `node scripts/smoke.mjs http://localhost:3002` | 7/7 steps, 0 console errors |
| Screenshots | `node scripts/capture-screenshots.mjs after` | 30/30 captures HTTP 200, 0 console errors |

The smoke test drives a real browser through: landing live exercise → guest sign-in → three
onboarding steps → dashboard → a complete eight-question lesson (choice, typing, word bank, matching,
speaking) → review → profile, and asserts that the learner state persisted to `localStorage`.

### What the tests cover

- `tests/content.test.ts` — deterministic session ids/answers, eight exercises per skill for all 4
  languages, answer always present in choice options, word-bank coverage, Japanese romaji listening,
  accent/punctuation normalisation, stable landing demo.
- `tests/learner.test.ts` — versioned state, XP only for correct answers, FSRS due date in the future,
  streak arithmetic with a rest day, lesson bonus, due/new skill selection, guest→account merge,
  rejection of unknown schema versions and repair of bad fields.
- `tests/auth-errors.test.ts` — friendly copy for invalid key, wrong password, unauthorised domain;
  no raw SDK code or message leakage.
- `tests/rate-limit.test.ts` — per-identity buckets, window reset, retry-after.
- `tests/rules.test.ts` — static guard that Firestore rules stay owner-only and flags stay write-only.

## Lighthouse

Mobile preset, production server, Chrome headless. Reports are committed as
`docs/lighthouse-landing.json` and `docs/lighthouse-auth.json`.

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | **93** | **100** | **100** | **100** | 3.2 s | 0 | 30 ms |
| `/auth` | **92** | **100** | **100** | **100** | 3.3 s | 0 | 50 ms |

The largest remaining cost is the Fraunces display font and the Next.js runtime on throttled mobile.
The hero text is server-rendered, the Three.js accent is dynamically imported and falls back to a
static shape, and no layout shift was recorded.

## Colour contrast

Token pairs were measured with the WCAG relative-luminance formula in both themes. Every text pair
passes AA for normal text; the border token is decorative only.

| Pair | Light | Dark |
| --- | --- | --- |
| Ink on canvas | 15.55 | 15.83 |
| Muted on canvas | 6.03 | 8.48 |
| Muted on surface | 6.47 | 7.85 |
| Accent on canvas | 5.24 | 6.51 |
| Canvas on accent (primary button) | 5.92 | 6.79 |
| Correct on correct-soft | 5.49 | 8.44 |
| Wrong on wrong-soft | 5.67 | 7.81 |
| Warning on warning-soft | 6.03 | 8.37 |
| Forest on forest-soft | 8.11 | 7.28 |

The capture script also renders `/` and `/dashboard` in dark mode at all three widths
(`docs/after/dark-*.png`), which is how the one inverted panel and white-on-light feedback icons were
caught and fixed.

## Before / after

Screenshots at 390, 768, and 1440 are in `docs/before/` and `docs/after/`, plus six dark-theme spot
checks (`docs/after/dark-landing-*.png`, `docs/after/dark-dashboard-*.png`).

| Route | Before | After |
| --- | --- | --- |
| `/` | Dark gradient landing, generic indigo, no working demo | Paper/ink editorial landing with a live exercise |
| `/auth` | Redirect-only shell, raw Firebase errors | Guest-first auth with setup notice, friendly errors |
| `/onboarding` | **404** | Three-step language/level/goal flow |
| `/dashboard` | Redirected to `/auth` | Today view: review queue, daily goal, courses, next up |
| `/learn/es/greetings` | Redirect loop | Calm lesson player, six exercise types, keyboard support |
| `/review` | **404** | FSRS review queue with due/overdue counts |
| `/profile` | Redirected to `/auth` | Settings, languages, goal, theme, export/reset/sign-out |
| `/upgrade` | — | Guest→account link and merge flow |

## Round 2 — Phase A audit (2026-12-04)

Production build, guest mode, real clicks and keystrokes in Chromium. Full findings and
reproduction notes are in `docs/GAPS.md`.

| Feature | Result after fixes | Evidence |
| --- | --- | --- |
| Logo intro | Pass | Overlay present with `sessionStorage` flag `null`; gone 1.6 s later with flag `"1"` |
| Live hero exercise | Pass | Correct option selected, feedback shown, options disabled, "Hear it" speaks |
| Listening / dictation | Pass | Audio plays; "No ES voice installed; using the system voice." shown honestly |
| Speaking | Pass | Enter reveals, `1` rates "I got it", feedback shown — no mouse used |
| Word bank | Pass | `1` `1` built "Buenas tardes.", Enter checked, correct |
| Matching | Pass | `A` `1` `B` `2` `C` `3` `D` `4` matched all pairs, Enter continued |
| Review queue (FSRS) | Pass | Due card 1 day overdue; due date and reps moved after review |
| Streak freeze | Pass | Freeze 1 → 0, previous day added, streak 1 → 2 |
| Offline lesson | Pass | Server stopped, `/learn/es/greetings` reloaded from cache at "1 / 8" |
| Guest → upgrade | Pass | Summary → `/upgrade`, honest unconfigured-cloud copy, "Keep learning locally" |

A complete eight-question lesson was finished using only the keyboard (number keys, letters,
Enter, Backspace and typed answers). Zero console errors were recorded during the run.

## Manual verification still required (owner)

These need a real Firebase project and cannot be proven in this checkout.

1. **Firebase Console → Authentication → Sign-in method**
   - Enable Email/Password.
   - Enable Google (support email).
   - Enable Anonymous (required for cloud guest mode).
   - Leave Apple off unless you also set `NEXT_PUBLIC_ENABLE_APPLE_AUTH=true` and configure the
     Apple provider (paid Apple Developer account + Services ID).
2. **Authentication → Settings → Authorized domains** — add the production domain and every preview
   domain. `localhost` is authorised by default.
3. **Firestore** — create the database and deploy rules: `firebase deploy --only firestore:rules`.
4. **Project settings → Your apps → Web app** — copy the six values into `.env.local` and the host:
   `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`,
   `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`,
   `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`.
5. **Exercise the cloud path manually**
   - Guest → complete one lesson → `/upgrade` → link email/Google.
   - Confirm `users/{uid}.learner` appears and a second device sees the same XP.
   - Sign in to an existing account from a guest; confirm the merge dialog and that neither history is
     reset to zero.
   - Try reading another uid's document from the client; expect permission denied.
6. **Optional AI enrichment** — set `OPENROUTER_API_KEY` (and optionally `OPENROUTER_MODEL`). Confirm
   `POST /api/llm/exercise` returns 401 without a token, 429 after 8 requests in an hour, and a valid
   exercise with one. The core lessons never call this route.

## Known limitations

- Cloud auth, Firestore sync, and the LLM route are protected and unit-tested but were not executed
  against a live project here. The app deliberately runs in labelled guest-only mode instead of
  initialising fake credentials.
- The rate limiter is in process memory; it resets on redeploy and is per instance. This is documented
  in `docs/SECURITY.md` with the multi-instance migration path.
- Learner state is client-authoritative by design. There is no leaderboard or reward, so editing your
  own XP gains nothing; see `docs/DECISIONS.md`.
- `docs/before/` captures the broken state, including the 404s for `/onboarding` and `/review`.

## Reproduce

```bash
npm install
npm run check                 # types, lint, 24 tests
npm run build                 # env validation + production build
npm run start -- -p 3002      # serve the build
node scripts/smoke.mjs http://localhost:3002
node scripts/capture-screenshots.mjs after http://localhost:3002
npx lighthouse http://localhost:3002 --chrome-flags="--headless=new --no-sandbox" \
  --only-categories=performance,accessibility,best-practices,seo
```
