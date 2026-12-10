# Security notes

## What changed and why

The pre-overhaul app had five server routes that accepted a `uid` from the request body or query
string and then used the Firebase Admin SDK. The Admin SDK bypasses Firestore rules, so any caller
could read or write another learner's XP, streak, and review state by guessing a uid. That is a
critical IDOR, and it made the app dependent on service-account credentials it did not have.

All five routes were removed. The app now has:

| Surface | Protection |
| --- | --- |
| Learner state | Client-owned; Firestore rules allow `users/{uid}` only for `request.auth.uid == uid` |
| Curriculum | Read-only; no client writes to `languageConfigs`, `skillGraph`, `configs`, `exercises` |
| Flags | Client writes denied; authenticated, rate-limited Admin route only |
| `/api/llm/exercise` | Bearer ID token verified server-side, 8/hour + 25/day per uid, 20/hour per IP, 8 KB body cap |
| `/api/flag` | Bearer ID token, 10/hour per uid, 30/hour per IP, 8 KB body cap |
| `/api/health` | Non-secret booleans only |
| Client secrets | None; only public Firebase web config is exposed |

## Rate limiting

`lib/server/rate-limit.ts` is a fixed-window limiter in process memory. It is sufficient for a
single-instance free deployment and the only metered resource (optional LLM calls). On a multi-instance
deployment, move the same interface to a shared KV store; the call sites do not change.

Limits:

- AI exercise: 8 per hour and 25 per day per authenticated uid, 20 per hour per IP.
- Reporting: 10 per hour per uid, 30 per hour per IP.

Per-IP keys come from the first `x-forwarded-for` hop, which the hosting platform sets. They are a cost
guard, not an access control; the per-uid buckets are authoritative. Authentication happens before any
body is read, and `lib/server/body.ts` aborts a POST body above 8 KB (413) without buffering it.

## Request bodies

Route handlers have no default body limit, so both POST routes read the body as a stream and stop at
8 KB. This bounds memory use and keeps the `zod@3` collection-validation advisory out of reach; see
`docs/DEPENDENCY-RISK.md`.

## Firestore rules

- `users/{uid}`: owner-only read/delete; create/update require `request.resource.data.uid == uid`.
  The client writes that field explicitly (`LearnerProvider`). Subcollections inherit the owner check.
  Round 3 found that the client payload was missing `uid`, so cloud writes were being denied; the
  payload was fixed rather than the rule.
- `languageConfigs`, `skillGraph`, `configs`: public read, no writes.
- `exercises`: signed-in read, no writes.
- `flags`: no direct client reads or writes. `/api/flag` verifies the reporter's token,
  applies quotas, and writes with the Admin SDK.

`tests/rules.test.ts` is a static guard that fails if a future edit loosens these invariants, and
`npm run test:rules` executes them against the Firestore emulator (17 cases; needs a JVM and
`firebase-tools`, both installed here). The cases it covers, plus the manual steps an emulator cannot:

1. As user A, reading `users/B` is denied. *(automated)*
2. As user A, writing `users/A` succeeds; writing `users/B` is denied. *(automated, through the same
   payload builder the client uses)*
3. A write to `users/A` without a matching `uid` field is denied. *(automated)*
4. Unauthenticated writes to any collection are denied. *(automated)*
5. Directly creating `flags/{id}`, even with your own uid, is denied. *(automated)*
6. Authenticated `/api/flag` still works when Admin storage is configured. *(manual: needs a project
   and a service account)*

## Guest data

A guest learner is local (no Firebase) or an anonymous Firebase user (cloud configured). Signing out
of an anonymous account detaches the device and a new guest gets a new uid, so the UI warns and points
to export or account linking first. Demo-mode guest data remains under the same local key, so signing
back in as a guest restores it.

## Auth error handling

`lib/auth/errors.ts` maps Firebase codes to plain-language copy and never renders the raw SDK message
or code. Unknown failures fall back to a generic message that still offers guest mode. Tests assert that
raw codes do not leak.

## Sensitive configuration

- `.env.local` is ignored and never committed. `.env.example` contains empty placeholders only.
- Apple sign-in is behind `NEXT_PUBLIC_ENABLE_APPLE_AUTH`, default `false`.
- The Firebase web API key is public by design; security depends on Firebase rules and authorised
  domains, not on hiding it.
- Optional server keys (`OPENROUTER_API_KEY`, admin service account) exist only in the host's
  environment and are never sent to the browser.

## Known accepted risks

- A learner can edit their own local XP. There is no leaderboard, currency, or reward, so this cannot
  be exchanged for anything. See `DECISIONS.md`.
- The in-memory limiter resets on redeploy and is per instance.
- Client-side AI exercise validation checks structure and that the answer is one of the options, not
  pedagogical correctness. AI enrichment is optional and off by default; the hand-authored corpus is
  the curriculum.
- ID tokens are verified without `checkRevoked`, so a disabled account's token can work until it
  expires (≤ 1 hour). Turning it on adds an Auth round-trip per request.
- The per-IP bucket trusts `x-forwarded-for`; the per-uid buckets are the real limit.
- Learner documents are not schema-clamped beyond `sanitizeState`; impact is limited to the writer's
  own UI, and Firestore caps a document at 1 MiB.

## Round 3.5 release status

Dependency triage and the in-process security review are in `docs/DEPENDENCY-RISK.md` and
`docs/SECURITY-REVIEW.md`. `next@16`, `react@19` and `zod@4` are taken, so the production graph is down
to 8 moderate advisories, all one `uuid` path inside `firebase-admin@12` that this code does not reach.
The critical and high findings are closed.

The Firestore rules now run against the emulator (`npm run test:rules`, 17 cases) instead of being
argued from the rule text, and that suite found a real bypass: a recursive `{document=**}` wildcard was
re-granting writes to `/users/{uid}`, so the uid check was not authoritative (F14 in
`docs/SECURITY-REVIEW.md`). It is fixed and guarded.

Live exploit validation is still not possible (no Firebase project, no service account), so this
checkout is not a security-cleared production release. The remaining blockers are deployment and
`firebase-admin@14`, not the framework.
