# Deploying LinguaForge

Two supported shapes:

1. **Local mode** — no environment variables at all. Guest progress lives in the browser, lessons work
   offline, the header shows a "Local mode" strip, and every cloud surface explains that it is not
   configured. This is a complete product, not a demo.
2. **Cloud + guest** — a Firebase web config adds accounts, cross-device sync and the optional
   AI-enrichment route. Guest mode still works; nobody is forced to sign in.

Nothing here needs a paid service. Vercel's free tier and Firebase's free tier are enough; the only
optional paid dependency is an OpenRouter key for AI enrichment, which is off by default.

## 1. Build and run locally

```bash
npm ci
npm run build          # runs scripts/validate-env.mjs, then next build
npm start -- -p 3002   # production server used by the browser tests
```

`npm run prebuild` prints the resolved mode. With `ENFORCE_ENV_VALIDATION=1` (and on Vercel preview or
production builds) an incomplete Firebase config fails the build instead of silently falling back to
local mode. Set `ENFORCE_ENV_VALIDATION=0` only when you intend to ship local mode; on Vercel it has to
be scoped to the environment that should stay guest-only (e.g. Preview), never Production.

## 2. Environment toggles

| Variable | Local mode | Cloud + guest | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | unset | required | Public by design; restrict it to your domains/key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | unset | required | `your-project.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | unset | required | |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | unset | required | Unused today, kept because the web config expects it |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | unset | required | |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | unset | required | |
| `NEXT_PUBLIC_ENABLE_APPLE_AUTH` | unset | `true` only with an Apple provider | Otherwise the button is hidden |
| `FIREBASE_ADMIN_PROJECT_ID` | unset | required for "report a mistake" | Enables `/api/flag` and token checks |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | unset | required for `/api/flag` | Service account |
| `FIREBASE_ADMIN_PRIVATE_KEY` | unset | required for `/api/flag` | Keep the `\n` escapes |
| `OPENROUTER_API_KEY` | unset | optional | AI enrichment only; core lessons never call it |
| `OPENROUTER_MODEL` | unset | optional | Defaults to `google/gemini-flash-1.5` |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | your origin | Used for metadata and OpenRouter headers |
| `ENFORCE_ENV_VALIDATION` | `0` | `1` (Vercel default) | Fails the build on incomplete config |

Everything marked "optional" can be added later; nothing is required for a working lesson.

### Toggling cloud on after shipping local mode

Add the six `NEXT_PUBLIC_FIREBASE_*` values, then redeploy. Public variables are compiled in, so a
redeploy is required. Existing local learners keep working; the header strip disappears because
`isCloudConfigured` is now true, and "Save my progress" starts offering real account linking.

### Toggling the AI route

Add `OPENROUTER_API_KEY` (and optionally `OPENROUTER_MODEL`) and redeploy. Until then `/api/llm/exercise`
returns a friendly "not configured" message and the curriculum is unaffected. Set a spend limit on the
OpenRouter key: the app caps each account at 25 calls/day and each IP at 8/hour, but the provider limit
is the real backstop.

## 3. Firebase project setup (manual, one time)

1. Create a project, then add a **Web app** and copy the six config values.
2. **Authentication → Sign-in method**: enable Email/Password, Google (with support email) and
   Anonymous. Anonymous is what makes cloud guest mode possible; without it the app falls back to local
   mode for guests. Apple only if `NEXT_PUBLIC_ENABLE_APPLE_AUTH=true` and the paid Apple provider is
   configured.
3. **Authentication → Settings → Authorized domains**: add the production domain and every preview
   domain you actually use. `localhost` is authorised by default.
4. **Firestore**: create the database in production mode.
5. Deploy the rules from this repo (`linguaforge-15f7f` is already the default in `.firebaserc`):
   ```bash
   firebase login
   firebase deploy --only firestore:rules
   ```
   The rules allow a user to read/write only `users/{uid}` (with a matching `uid` field and the app's
   document shape), deny direct client writes to `/flags`, and make the curriculum read-only.
   `npm run test:rules` runs them against the emulator before you deploy; `tests/rules.test.ts` guards
   the text against a regression. Deploy is still a manual step.
6. **Service account** (only for "report a mistake" → `/api/flag`): create a service account with the
   Cloud Datastore User role, download the JSON, and set the three `FIREBASE_ADMIN_*` variables in the
   host. Do not commit the JSON. `/api/health` reports `admin: true` when all three are present.
7. Optional hardening: enable App Check (reCAPTCHA) before allowing public sign-ups. Not configured
   here; the quotas above are the current limit.

## 4. Vercel

1. Import `dineshkadavakuduru-cmd/linguaforge`.
2. Framework preset: Next.js. Build command `npm run build`. Output: default.
3. Add the environment variables from the table above to Production and Preview.
4. Deploy. Preview deployments get their own hostname; add each one to Firebase authorized domains
   (or use the same domain pattern) or sign-in will fail with `auth/unauthorized-domain`.
   Preview deployments are behind Vercel Authentication by default, so the browser suites in `scripts/`
   get a 302 unless you temporarily run `vercel project protection disable <project> --vercel-authentication`
   and restore `vercel project protection enable <project> --vercel-authentication --deployment-type standard`.
   For a guest-only preview set `ENFORCE_ENV_VALIDATION=0` in the Preview environment only.
5. Node runtime: the two POST routes declare `runtime = "nodejs"` because they use the Admin SDK and
   Firestore. Do not move them to Edge.

Any static host that can run Next 14 works. If you deploy somewhere else, keep the two API routes on a
Node runtime and copy the same environment variables.

## 5. Post-deploy checklist

- [ ] `GET /api/health` returns `{ ok: true, cloudAuth, admin, llm, appleAuth }` and **no** other fields
      (booleans only, never keys).
- [ ] Guest lesson: open `/`, choose a language, finish any unit; no console errors and the summary
      shows the next review date.
- [ ] Cloud sign-in: email and Google both work; the profile shows sync **On**; reload on a second
      browser and the history is there.
- [ ] Guest → account: finish a lesson as a guest, choose "Save my progress", link a new account, and
      confirm the history is kept, not reset.
- [ ] "Report a mistake": the link opens a GitHub issue prefilled with language, unit, item id and the
      shown text, and no account or device data.
- [ ] Firestore rules deployed: a signed-in user can read/write only their own document; direct client
      writes to `/flags` are denied.
- [ ] Deploy the rules **before** announcing accounts. The app used to be denied by its own rules; the
      fix is in `SECURITY-REVIEW.md` F1 and needs one real cloud write to prove.
- [ ] Optional: run `npm run content:crosscheck` with an OpenRouter key and skim the ranked
      disagreements. It is a reviewer aid, not a substitute for a native speaker.
- [ ] Rotate or restrict the historical Firebase web key that was committed on `origin/master`
      (`a3d3f24`). It is a public key, but it should still be domain-restricted.
- [ ] Lighthouse sanity check on the deployed URL (mobile, production build): `/` ≥ 90, `/auth` ≥ 90,
      `/learn/es/u01-core` ≥ 90 as a guest. Local medians are in `docs/VERIFICATION.md`; the host and the
      network will move them.

## 6. Rollback

The app is stateless. Roll back with the hosting provider's previous deployment; there is no database
migration in this round. Learner data is client-owned, so a rollback does not lose progress. If a rules
change caused an outage, redeploy the previous `firestore.rules` and re-run `npm run test`.

## 7. What is still manual

- Live Firebase sign-in, sync and guest→account merge on a real project. The project
  (`linguaforge-15f7f`) now exists and its rules are released, but no cloud path has been exercised yet,
  and the Admin SDK service account (`FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`) is not
  configured, so `/api/flag` is inert until it is.
- Firestore emulator exploit cases in `docs/SECURITY.md`.
- Native review of the curriculum (`docs/REVIEW-QUEUE.md`).
- PWA installation and iOS audio quirks on real devices.
- The Next 14 → 16 / Admin 14 / Zod 4 migrations in `docs/DEPENDENCY-RISK.md`. The remaining audit
  advisories are not reachable in this deployment's configuration, but they are not zero risk forever.
