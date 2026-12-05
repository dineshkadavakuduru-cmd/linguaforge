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
| `npm run lint` | Next.js ESLint |
| `npm test` | Vitest unit + rules-guard suite |
| `npm run check` | Typecheck, lint, and tests in one pass |
| `npm run test:e2e` | Guest browser smoke (production server on 3002) |
| `npm run test:unit-e2e` | Six-question placement + correct-answer full-unit browser test |
| `npm run test:offline` | Warmed-lesson offline reload + missing speech fallback |
| `npm run screenshots:r2` | Round 2 screenshots at 390/768/1440 |
| `npm run lighthouse:r2` | Mobile audits for home, auth, and a local guest lesson |
| `npm run screenshots` | Playwright screenshots at 390 / 768 / 1440 into `docs/after/` |

The screenshot script uses a locally installed Chrome or Edge; it does not download a browser.
`node scripts/capture-screenshots.mjs before http://localhost:3002` captures the baseline set.

---

## How it is built

```
app/                  routes (marketing, auth, onboarding, dashboard, lesson, review, profile, upgrade)
components/           brand, marketing, lesson, dashboard, review, profile, providers, ui
lib/content/          4 compiled courses (18 units each) + deterministic exercise assembly
lib/learner/          versioned learner state, FSRS application, localStorage persistence
lib/auth/             AppUser shape, friendly Firebase error mapping
lib/server/           token verification, in-memory rate limiting
firestore.rules       owner-only learner docs, read-only curriculum, write-only flags
tests/                content, scheduling, auth copy, rate limiter, rules guard
content/source/       authored course seeds (source of truth)
content/curriculum/   generated JSON read by the runtime
scripts/              content generate/check/review, screenshots, smoke
```

**Content is static and deterministic.** `buildSession()` assembles eight exercises from a compiled
course of 18 units and 306 items per language (1,224 total). The same seed always produces the same
session, which keeps SSR, offline use, and tests predictable. Authoring happens in `content/source/`;
`npm run content:generate` rebuilds the JSON and `npm run content:check` enforces schema, duplicates,
translations, examples and Japanese romanization. The only network path is the optional
`/api/llm/exercise` route, which requires a verified Firebase ID token and is limited per user and
per IP.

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
