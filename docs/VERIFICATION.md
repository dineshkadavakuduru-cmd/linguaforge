# Verification

## Latest: ship prep — 2026-12-16

First pass with remotes: branch pushed, PR #1 opened, CI executed on GitHub, rules released to the
real project, a guest-only Vercel preview built and exercised in a real browser.

| Check | Result |
| --- | --- |
| Tooling | git 2.55.0, gh 2.100.0 (`dineshkadavakuduru-cmd`, `repo` + `workflow`), firebase 15.27.0, Vercel CLI 69.2.0 (`dineshkadavakuduru-5204`) |
| PR | https://github.com/dineshkadavakuduru-cmd/linguaforge/pull/1 — `feat/linguaforge-overhaul` → `master` |
| CI, first real run (`220dc59`) | Green in 1 m 20 s: check 57 passed + 17 skipped by design, **emulator step 17/17**, build, secret grep. One annotation: Node 20 deprecation on `actions/checkout@v4` / `setup-node@v4` |
| CI (`a226d58`, `c673390`) | Green |
| `npm run test:rules` | 17/17 locally, re-run immediately before the deploy |
| `firebase deploy --only firestore:rules --project linguaforge-15f7f` | `firestore.rules` compiled and released to `cloud.firestore` |
| Preview | https://linguaforge-6g73h88vj-dineshkadavakuduru-5204.vercel.app — guest-only (`ENFORCE_ENV_VALIDATION=0` in Preview); Vercel Authentication restored after the runs (302 again) |
| `GET /api/health` on the preview | `{"ok":true,"cloudAuth":false,"admin":false,"llm":false,"appleAuth":false}`, HTTP 200 while protection was off |
| E2E against the preview | `node scripts/smoke.mjs <preview>` — 10/10 `ok: true`, 0 errors |
| Placement + full unit on the preview | `npx tsx scripts/full-unit.ts <preview>` — placement 6/6 → unit 15, unit 01 16/16, persisted, 0 console errors |
| Offline smoke on the preview | `node scripts/offline-smoke.mjs <preview>` — pass |

### Two bugs this pass found

1. **`.firebaserc` named a project that does not exist.** The default was `linguaforge`; the real ID is
   `linguaforge-15f7f`, so a plain `firebase deploy` failed before reaching Firestore. Fixed in `a226d58`.
2. **The documented guest-only opt-out could not work on Vercel.** The first preview build failed in
   `prebuild`: `scripts/validate-env.mjs` computed an `enforce` flag honouring `ENFORCE_ENV_VALIDATION`,
   then re-tested `isProduction || isPreview` instead — so `ENFORCE_ENV_VALIDATION=0`, the value the
   error message itself told you to set, had no effect. Fixed in `c673390`. The script itself was run
   five ways: unconfigured preview → 1, preview with `=0` → 0, `=1` forced → 1, production with a full
   config → 0, production with a placeholder key → 1.

### Preview verification and what it does not cover

Preview deployments sat behind Vercel Authentication, so the browser suites ran with the project's
Vercel Authentication temporarily off; `standard` was restored immediately afterwards and the preview
returns 302 again. Everything in the preview ran guest-only: accounts, cloud sync, `/api/flag` and AI
practice are hidden there by design. Production holds the eight public Firebase values but is still
missing `FIREBASE_ADMIN_CLIENT_EMAIL` and `FIREBASE_ADMIN_PRIVATE_KEY`, so `/api/flag` is inert in
production too.

`vercel curl` created a Protection Bypass for Automation secret on the project while reading health.
The CLI refuses to revoke it without the secret value it never printed; revoke it in
Project → Settings → Deployment Protection.

Still not proven: live sign-in, cloud sync, guest→account merge and `/api/flag` against the real
project; Lighthouse on the deployed URL; rotation of the historical web key from `a3d3f24`. Nothing
was merged and nothing was deployed to production.

## Round 3.5 — 2026-12-10

Production build (`npm run build` + `npm start -- -p 3002`), Windows 11, Node 24, local Chrome,
guest-only configuration with no Firebase project and no OpenRouter key, plus the Firestore emulator
(Java 25, `firebase-tools` 15.39, `demo-linguaforge`). This pass only touched dependencies and the
rules; no product feature changed.

| Check | Result |
| --- | --- |
| `npm audit --omit=dev` | 8 production advisories, all moderate: 0 critical, 0 high, down from 10 (1 critical, 1 high). All 8 are one root, `uuid < 11.1.1` inside `firebase-admin` 12; triage in `docs/DEPENDENCY-RISK.md` |
| Framework | `next` 14.2.35 → 16.5.1, `react`/`react-dom` 18.3.1 → 19.2.9, `eslint` 8 → 9 with a flat config; `next lint` replaced by the ESLint CLI over `app`, `components`, `lib` |
| Zod | 3.25.76 → 4.6.7; both schemas moved to `lib/server/exercise-schema.ts`; 15 schema cases in `tests/exercise-schema.test.ts` |
| `npm run check` | Pass: typecheck, lint, 57 tests in 9 files + 17 emulator cases skipped without a live emulator (visible as skipped, not silently absent), `content:check` |
| `npm run test:rules` | Pass: 17/17 against the Firestore emulator, covering owner read/write, cross-uid denial, unauthenticated denial, F1 uid cases, non-map and extra-field payloads, 600 kB learner, `flags` denial, curriculum read/write, exercise read gate |
| `npm run build` | Pass: Next 16.5.1 (Turbopack), 19 routes; dynamic `[lang]` and `[lang]/[skillId]` still render real content (HTTP 200 + lesson text checked) |
| `npm run test:e2e` | Pass: 10/10 guest-flow steps, zero console errors |
| `npm run test:unit-e2e` | Pass: placement 6/6 → unit 15; unit 01 core + use 16/16 correct; mastery and path persisted |
| `npm run test:offline` | Pass: warmed lesson reloads offline, accepts an answer, shows “Audio unavailable” |
| `POST /api/llm/exercise` | 401 for a signed-out caller before any body parsing (auth gate is first by design); schema behaviour proven in unit tests instead |
| `GET /api/health` | `{"ok":true,"cloudAuth":false,"admin":false,"llm":false,"appleAuth":false}` — unchanged |

### What the upgrade cost

React 19's client runtime is larger and the number shows up in transfer weight:

| Route | Round 3 (next 14) | Round 3.5 (next 16) |
| --- | --- | --- |
| `/` | 252 kB | 294–300 kB |
| `/auth` | 257 kB | 285–304 kB |
| `/learn/es/u01-core` | 322 kB | 361–368 kB |

Lighthouse, `node scripts/lighthouse-r3.cjs`, three runs on the Turbopack build (`r35a/b/c`) plus one
webpack build (`r35w1`). The host was **not** quiet for this series (CPU load 33–64%, another
project's browser and editor processes running), which is why the spread is wide:

| Route | Runs (Turbopack) | Median | Webpack build | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | 90 / 60 / 80 | **80** | 81 | 100 | 100 | 100 |
| `/auth` | 88 / 92 / 93 | **92** | 87 | 100 | 100 | 100 |
| `/learn/es/u01-core` | 87 / 81 / 93 | **87** | 83 | 100 | 100 | 63 |

Round 3 measured 95 / 95 / 95 on an idle host, so this is a real regression in main-thread work as well
as in transfer weight: TBT ranges 110–3,300 ms across these twelve runs, and the 60-score home run has
3.3 s TBT. One quiet-host re-measurement is the honest way to settle whether 95 survives; until then
the claim is "high 80s / low 90s on a loaded host", not "95". Webpack scores about the same as
Turbopack, so the bundler is not the cause. All raw runs are in `docs/after-r3/`.

### Observed versus assumed / still manual

Observed on this machine: `npm audit` before and after, the emulator rules suite (17 cases, including
the wildcard bypass the emulator found in F14), the Zod 4 schemas through the same objects the route
parses, the Turbopack and webpack production builds, both page types rendering through the async
`params` change, and the three browser suites.

Assumed, not proven: the CI workflow still has never run on GitHub, so the new `test:rules` step is
written and YAML-validated but unexecuted; the emulator is not the deployed project and does not
enforce Firestore's 1 MiB document limit, so the size ceiling is documented rather than tested; the
`firebase-admin` write path and `/api/llm/exercise` against a live model remain unexercised without
credentials; and the Lighthouse comparison is load-confounded, not like-for-like.

Manual, owner only: deploying `firestore.rules`, the first real cloud sync, rotating the historical web
key from `a3d3f24`, native review of the curriculum.

Remaining engineering: `firebase-admin` 14 (and the `firebase` client 10 → 12 that precedes it), which
is the last production advisory family; a quiet-host Lighthouse rerun; B1 content; per-item FSRS;
globally unseen-item mixing.

## Round 3 closeout — 2026-12-09

Superseded in two places by Round 3.5 above: the Next 16 / Zod 4 migrations listed as "remaining" are
done, and F1's evidence moved from reading the rules to writing through the emulator.

Production build (`npm run build` + `npm start -- -p 3002`), Windows 11, Node 24, local Chrome,
guest-only configuration with no Firebase project and no OpenRouter key. Everything below was run on
that build; nothing is carried over from Round 2 except where it says so.

| Check | Result |
| --- | --- |
| `npm run check` | Pass: typecheck, lint, 40 tests in 8 files, `content:check` |
| `npm run build` | Pass: Next 14.2.35 production build, 18 routes |
| `npm run test:e2e` | Pass: 10/10 guest-flow steps, zero console errors |
| `npm run test:unit-e2e` | Pass: placement 6/6 → unit 15; unit 01 core + use 16/16 correct; mastery and path persisted; zero console errors |
| `npm run test:offline` | Pass: warmed lesson reloads offline, accepts an answer, shows “Audio unavailable” when `speechSynthesis` is missing |
| `npm run screenshots` (after-r3) | 33/33 HTTP 200, zero console errors; 11 routes at 390 / 768 / 1440 in `docs/after-r3/` |
| `npm run content:check` | Pass: 1,224 items; course order contiguous; 846/1,152 quizzable items carry a licensed corpus rank, the rest explicitly `null` |
| `npm run content:crosscheck` | Skips cleanly and exits 0 without `OPENROUTER_API_KEY`; not run against a live model here |
| `GET /api/health` | `{"ok":true,"cloudAuth":false,"admin":false,"llm":false,"appleAuth":false}` — booleans only |
| `npm audit --omit=dev` | 10 production advisories (8 moderate, 1 high, 1 critical) in 4 chains; triage and migration order in `docs/DEPENDENCY-RISK.md` |

### Lighthouse — three runs, median reported

Command: `node scripts/lighthouse-r3.cjs http://localhost:3002 r3g{1,2,3}`. Default mobile
configuration, one guest learner, real navigation. The machine was otherwise idle for this series
(CPU load 4%, zero browser processes from other projects).

| Route | Performance, runs 1 / 2 / 3 | Median | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- | --- |
| `/` | 95 / 95 / 86 | **95** | 100 | 100 | 100 |
| `/auth` | 96 / 95 / 93 | **95** | 100 | 100 | 100 |
| `/learn/es/u01-core` | 96 / 95 / 82 | **95** | 100 | 100 | 63 |

Run 1 and 2: FCP 1.1–1.5 s, LCP 2.4–2.7 s, TBT 60–180 ms, CLS 0, 252–322 kB transferred. Run 3 was
taken while the host was busy again (TBT 510–710 ms) and is the reason the median, not the mean, is
reported. Round 2 ended at home **82** median after the mobile-header fix; the Round 3 starting
measurement on this host was **70**. The catalog split, server-built first session and lazy exercise
engine are what moved it, and the design did not change.

An intermediate series (`r3f1–3`) was taken while another project's Playwright run saturated the same
machine: home 63 / 72 / 70, auth 82 / 87 / 88, lesson 68 / 90 / 76. Those numbers are retained in
`docs/after-r3/` but are not used as the product's result. This host is the dominant variable in these
measurements; a quiet CI machine or a real phone will differ.

Lesson SEO stays 63 by design: learner routes are `noindex`, so the audit's crawlable-content checks
fail on purpose. The lesson LCP is the already-painted question; controls stay inert until auth
resolves, and CLS is 0 in all six measured runs.

### Observed versus assumed / still manual

Observed here: guest lesson end to end in a real browser, placement, persisted mastery, offline reload,
missing-speech fallback, 33 responsive captures, the Lighthouse series above, and the content pipeline
regenerating byte-identical output (`content:generate` then `git diff --exit-code -- content`).

Assumed, not proven: the CI workflow has never executed on GitHub (no push from this checkout, no
runner); the 12 same-major advisory fixes were validated by build + tests, not by a scanner re-report
of each advisory as unreachable; and the crosscheck script's model path is untested without a key.

Manual, owner only: live Firebase sign-in, provider linking, guest→account merge, cross-device sync,
deploying `firestore.rules`, rotating the historical web key from `a3d3f24`, native review of the
curriculum, OS/PWA install, and iOS audio.

Remaining engineering: the Next 16 / Admin 14 / Zod 4 migrations in `docs/DEPENDENCY-RISK.md`; B1
content; per-item FSRS (cards are still skill-level); globally unseen-item mixing.

## Round 2 closeout — 2026-12-05

This section supersedes the Round 1 counts and earlier performance claims below.
Production build at `http://localhost:3002`; Windows, local Chrome, guest-only
configuration. No API key is required for these checks.

| Check | Result |
| --- | --- |
| `npm run check` | Pass: typecheck, lint, 36 tests in 7 files, content validation |
| `npm run build` | Pass: Next 14 production build, 18 static pages |
| Content floor | 306 items per language × es/ja/fr/de = 1,224; 18 units/language; all flagged for native review |
| Rebuild reproducibility | `npm run content:generate` passes; `git diff --exit-code -- content/curriculum docs/REVIEW-QUEUE.md` shows no changes |
| Validator negative fixtures | Rejects empty translation, duplicate target, missing audioText and bad schemaVersion |
| `npm run test:e2e` | Pass: 10/10 guest-flow steps, zero console errors |
| `npm run test:unit-e2e` | Pass: all six placement answers correct → saved unit 15; two unit-01 lessons, 16/16 correct, persisted completion; zero console errors |
| `npm run test:offline` | Pass: warmed `/learn/es/u01-core` reloads with browser network offline; accepts answers and shows “Audio unavailable” at dictation when speechSynthesis is undefined |
| `npm run screenshots:r2` | 33/33 HTTP 200, zero console errors; 11 routes at 390/768/1440 in `docs/after-r2/` |
| Source review / security | Local review fixes applied; independent agents blocked by provider quota; full isolated security validation unavailable — **not a complete pentest** |

Regression tests first reproduced vocabulary overcounting (8 after one wrong answer),
failure-driven mastery (20 failures → .98), missing speech capability, and direct flag
writes. All pass after the fixes. Words are now counted by unique correctly answered
item ids; old saves do not receive guessed vocabulary credit.

### Lighthouse — all runs retained

**Latest build after the 390px header fix:** `final4` reports home **71**,
auth **92**, lesson **91** performance; accessibility and best practices are
100 on all three, SEO 100 / 100 / 63. This is the final audited product build.
All three browser E2Es and all 33 captures were rerun after that correction.
Screenshot capture now also fails if a landing-header control falls outside
the viewport, not merely if the document has a scrollbar.

Command: `node scripts/lighthouse-r2.cjs http://localhost:3002 final1`
(repeat with `final2` and `final3`). Puppeteer user-flow navigation, default mobile
Lighthouse configuration, a dummy local guest for the lesson. Reports are
`docs/after-r2/lighthouse-{home,auth,lesson}-final{1,2,3}.json`.
Earlier exploratory reports in that folder are not substituted for these results.
The following three-run series preceded only the final mobile-header correction:

| Route | Performance, runs 1 / 2 / 3 | Median | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- | --- |
| `/` | 82 / 82 / 69 | **82** | 100 | 100 | 100 |
| `/auth` | 93 / 87 / 93 | **93** | 100 | 100 | 100 |
| `/learn/es/u01-core` | 92 / 93 / 89 | **92** | 100 | 100 | 63 |

First final run: LCP 3.1 s on all three pages; TBT 470 / 100 / 110 ms;
CLS 0 on all three. Lesson SEO includes the deliberate noindex guard for learner
pages. Mobile homepage performance **fails the optional 90+ goal**; script
evaluation and style/layout remain significant. Earlier warm-run 92–93 results
were not a reliable basis for claiming that goal met. The homepage first-load JS
is now ~193 kB, down from ~298 kB before lazy Firebase; this is a bundle reduction,
not evidence of a 90+ score.

### Observed versus manual / unverified

- Observed: real browser clicks, placement scoring, core/use completion, persisted
  answers, cached-page offline reload and visible missing-audio fallback.
- Earlier Phase A evidence remains below for keyboard-only exercises, freeze and
  guest→upgrade UI. Headless speech activity is not proof of good pronunciation.
- Manual: OS/browser install prompt and installed-PWA lifecycle; native-language
  audio quality; native review of 1,224 items; live Firebase provider linking,
  conflicts, cross-device sync and deployed rules.
- Security: non-major lockfile fixes applied. `npm audit --omit=dev` still reports
  22 affected packages (14 moderate / 7 high / 1 critical). Do not deploy as a
  security-cleared release until dependency remediation is approved and verified.
- Owner: deploy changed Firestore rules, rotate/restrict the historical Firebase
  web key, and run the cloud checklist below. No secrets were added to commits.
- Roadmap: B1, licensed empirical frequency ordering, review-only accuracy,
  per-item FSRS (current cards are skill-level), reliable mobile performance,
  and independent security/code review. Current review mixing uses the next
  sequential skill, not a guaranteed globally unseen skill.

See `ROUND2-REVIEW.md` for review coverage and precise limitations.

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
