# LinguaForge

A free, calm language school in the browser. Spanish, Japanese, French, and German at A1 — built
around retrieval practice, a real FSRS review schedule, and explanations instead of streak pressure.

No paywall. No hearts. No ads. Guest mode is the whole product; an account only makes progress portable.

---

## Run it

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. With no environment variables the app starts in **guest-only mode**:
"Continue as guest" creates a device-local learner, and lessons work fully offline after first load.
You never need Firebase or an API key to use or review the app.

To enable cloud accounts, copy the template and fill in the Firebase web config:

```bash
cp .env.example .env.local
# then paste the six NEXT_PUBLIC_FIREBASE_* values from Firebase Console
```

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Cloud accounts | Firebase web API key (public by design) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Cloud accounts | `your-project.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Cloud accounts | Firebase project id |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Cloud accounts | Storage bucket (unused today, kept for completeness) |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Cloud accounts | Sender id from the web app config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Cloud accounts | Web app id (`1:…:web:…`) |
| `NEXT_PUBLIC_ENABLE_APPLE_AUTH` | No (default `false`) | Shows Apple sign-in only when the provider is configured |
| `OPENROUTER_API_KEY` | No | Optional AI exercise enrichment; core lessons never call it |
| `OPENROUTER_MODEL` | No | Model id for the optional AI path |
| `FIREBASE_ADMIN_PROJECT_ID` | No | Enables server ID-token verification / flag storage |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | No | Service account email (flag storage only) |
| `FIREBASE_ADMIN_PRIVATE_KEY` | No | Service account key, with `\n` escapes |
| `NEXT_PUBLIC_APP_URL` | No | Canonical URL for metadata / OpenRouter headers |
| `ENFORCE_ENV_VALIDATION` | No | `1` makes local builds fail on missing Firebase config |

`npm run prebuild` prints the resolved mode (`guest only` or `cloud + guest`). Preview and production
deployments on Vercel refuse to build with an incomplete Firebase config unless
`ENFORCE_ENV_VALIDATION=0` is set intentionally.

### Firebase Console checklist (manual)

1. **Authentication → Sign-in method**
   - Enable **Email/Password** (for email accounts and password reset).
   - Enable **Google** and set a support email.
   - Enable **Anonymous** — required for cloud guest mode. Without it, guest mode only works in local
     mode and the app explains the missing toggle instead of showing an SDK error.
   - Apple: leave off unless `NEXT_PUBLIC_ENABLE_APPLE_AUTH=true` **and** the Apple provider is
     configured (paid Apple Developer account + Services ID).
2. **Authentication → Settings → Authorized domains**
   - Add the production domain and every preview domain you use. `localhost` is authorised by default.
3. **Firestore**
   - Create a database in production mode.
   - Deploy the included rules: `firebase deploy --only firestore:rules`.
   - The app stores one document per learner: `users/{uid}.learner`. Rules restrict it to its owner.
4. **Project settings → Your apps → Web app**
   - Copy the six config values into `.env.local` (and into the hosting provider).
5. **Optional: service account**
   - Create a service account with the **Cloud Datastore User** role if you want server-side flag
     storage. ID-token verification for the optional AI route only needs the project id.

No Firebase Analytics, no marketing pixels, no tracking.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` | Env validation + production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint CLI (flat config, `app`/`components`/`lib`) |
| `npm test` | Vitest unit + rules-guard suite |
| `npm run test:rules` | Firestore rules against the emulator (`firebase emulators:exec`; needs Java) |
| `npm run check` | Typecheck, lint, unit tests, and `content:check` in one pass |
| `npm run test:e2e` | Guest browser smoke (production server on 3002) |
| `npm run test:unit-e2e` | Six-question placement + correct-answer full-unit browser test |
| `npm run test:offline` | Warmed-lesson offline reload + missing speech fallback |
| `npm run content:generate` | Rebuild `content/curriculum/*.json`, the catalog, the demo and the review queue |
| `npm run content:check` | Fail on schema, duplicate, example, ordering or stale-frequency problems |
| `npm run content:review -- es` | Print one language's flagged items as a review checklist |
| `npm run content:crosscheck` | Optional LLM back-translation triage; skips without `OPENROUTER_API_KEY` |
| `npm run content:frequency` | Refresh the committed CC BY-SA corpus ranks (network; run rarely) |
| `npm run screenshots` | Playwright screenshots at 390 / 768 / 1440 |
| `npm run lighthouse:r3` | Mobile audits for home, auth and a guest lesson (3 runs recommended) |

The screenshot and Lighthouse scripts use a locally installed Chrome or Edge; they do not download a
browser. Both expect a production server on port 3002 (`npm run build && npm start -- -p 3002`).

---

## Adding or correcting content

1. Edit the language seed in `content/source/<lang>.txt`. Row types are documented at the top of each
   file; every unit is `U` then two `S` skills, and words must appear in a phrase in the same unit.
2. Run `npm run content:generate` (all languages) or `npm run content:generate -- es`. This rebuilds
   `content/curriculum/*.json`, `content/catalog.json`, the landing demo and `docs/REVIEW-QUEUE.md`.
   Do not hand-edit the generated JSON: `content:check` will reject drift.
3. Run `npm run content:check`. It fails on duplicate targets, missing examples, broken romanization,
   non-contiguous `courseOrder`, or a `corpusRank` that disagrees with `content/frequency/`.
4. If you added words and want real corpus ranks, run `npm run content:frequency` (network) and commit
   the updated `content/frequency/*.json`. Ranks are CC BY-SA 4.0; see `CREDITS.md`.
5. Optional: `npm run content:crosscheck` samples items, asks a model to back-translate them and writes
   a ranked list of disagreements into `docs/REVIEW-QUEUE.md`. It needs `OPENROUTER_API_KEY`, is never
   run in CI, and **reduces but does not replace** native review. It cannot judge register, politeness
   or regional usage.
6. Every item starts as `needs-native-review`. Flip a unit to `reviewed` only after a native speaker has
   actually checked it.

In the app, every exercise footer links to a prefilled GitHub issue (language, unit, item id, shown
text). There is no backend for reports and no learner data in the link.

## Deploy

`docs/DEPLOY.md` covers the two modes (local-only vs cloud + guest), every environment variable, the
Firebase Console checklist, authorized domains, deploying `firestore.rules`, and the post-deploy
checklist. Short version: with no env vars the app is fully usable in local mode; add the six
`NEXT_PUBLIC_FIREBASE_*` values and the three `FIREBASE_ADMIN_*` values to enable accounts, sync and
content reports.

CI (`.github/workflows/ci.yml`) runs `npm run check`, the Firestore rules emulator suite, and a
production build on every pull request. The browser E2E suites need a local Chrome and a server on port
3002, so they are a pre-release step rather than a merge gate.

Evidence for performance, accessibility and the known gaps lives in `docs/VERIFICATION.md`,
`docs/CODE-REVIEW-R3.md`, `docs/SECURITY-REVIEW.md` and `docs/DEPENDENCY-RISK.md`.

---

## How it is built

```
app/                  routes (marketing, auth, onboarding, dashboard, lesson, review, profile, upgrade)
components/           brand, marketing, lesson, dashboard, review, profile, providers, ui, app shell
lib/content/          compiled courses, lightweight catalog, exercise assembly, grading, seeds
lib/learner/          versioned learner state, FSRS application, localStorage persistence
lib/auth/             AppUser shape, friendly Firebase error mapping
lib/server/           token verification, bounded body reader, in-memory rate limiting
firestore.rules       owner-only learner docs, read-only curriculum, no direct flag writes
tests/                content, scheduling, auth copy, body guard, rate limiter, rules guard
content/source/       authored course seeds (source of truth)
content/frequency/    committed corpus ranks (CC BY-SA 4.0) used by the generator
content/curriculum/   generated JSON read by the runtime
content/catalog.json  generated summary used by the landing page and learner state
scripts/              content generate/check/review/crosscheck/frequency, screenshots, smoke
```

**Content is static and deterministic.** `buildSession()` assembles eight exercises from a compiled
course of 18 units and 306 items per language (1,224 total). The same seed always produces the same
session, which keeps SSR, offline use, and tests predictable. The lesson route builds the first session
on the server, so the first question paints before the exercise engine is downloaded; the engine is
lazily imported only when the learner starts another round.

**Two ordering fields, two meanings.** `courseOrder` is the authored teaching sequence and claims
nothing about real-world frequency. `corpusRank` is measured from Hermit Dave's FrequencyWords lists
(OpenSubtitles 2018, CC BY-SA 4.0) for Spanish, French and German; Japanese keeps `null` because those
lists tokenise kanji while this course is written in spaced kana. See `CREDITS.md`.

**Content changes are a pipeline, not an edit to generated files.** See "Adding or correcting content"
above.

**Progress is client-authoritative.** XP, streaks, and FSRS cards live in a versioned `localStorage`
record and sync to `users/{uid}.learner` for cloud accounts. This keeps the free tier viable and makes
offline lessons real. It also means a determined learner can edit their own XP; for a no-leaderboard,
no-reward learning tool that is an accepted trade-off (see `docs/DECISIONS.md`).

**Guest → account upgrades merge.** `linkWithCredential` / `linkWithPopup` attaches credentials to the
anonymous user. If the account already exists, the app asks to sign in and merges both histories skill
by skill, keeping the more recently reviewed card. Nothing is reset to zero.

---

## Who it is for

Adults who want to actually speak, and who bounce off cartoon pressure and paywalls. The interface is
deliberately quiet: paper and ink, one correction-red accent, no confetti loops, no streaks-as-guilt.

Accessibility targets: WCAG AA in light and dark, 44px touch targets, 15px minimum body text, keyboard
lessons (`1–4` to answer, `Enter` to check and continue), visible focus, reduced-motion support, and
`aria-live` feedback.

## License / data

Content and code in this repository are provided for the owner of the deployment. Learner data is a
single JSON export available from **Settings → Export data**; deleting it is immediate and local.
