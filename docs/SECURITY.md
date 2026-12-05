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
| `/api/llm/exercise` | Bearer ID token verified server-side, 8/hour + 25/day per uid, 20/hour per IP |
| `/api/health` | Non-secret booleans only |
| Client secrets | None; only public Firebase web config is exposed |

## Rate limiting

`lib/server/rate-limit.ts` is a fixed-window limiter in process memory. It is sufficient for a
single-instance free deployment and the only metered resource (optional LLM calls). On a multi-instance
deployment, move the same interface to a shared KV store; the call sites do not change.

Limits:

- AI exercise: 8 per hour and 25 per day per authenticated uid, 20 per hour per IP.
- Reporting: 10 per hour per uid, 30 per hour per IP.

## Firestore rules

- `users/{uid}`: owner-only read/delete; create/update require `request.resource.data.uid == uid`.
  Subcollections inherit the owner check.
- `languageConfigs`, `skillGraph`, `configs`: public read, no writes.
- `exercises`: signed-in read, no writes.
- `flags`: no direct client reads or writes. `/api/flag` verifies the reporter's token,
  applies quotas, and writes with the Admin SDK.

`tests/rules.test.ts` is a static guard that fails if a future edit loosens these invariants. For a
deeper check, run the Firebase emulator and the documented manual cases:

1. As user A, reading `users/B` is denied.
2. As user A, writing `users/A` succeeds; writing `users/B` is denied.
3. Unauthenticated writes to any collection are denied.
4. Directly creating `flags/{id}`, even with your own uid, is denied.
5. Authenticated `/api/flag` still works when Admin storage is configured.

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

## Round 2 release status

See `ROUND2-REVIEW.md`: source review and dependency triage completed locally, but
independent review/exploit validation was blocked. Non-major dependency updates were
applied; 22 production packages remain flagged by npm audit, including Next 14.
Major-version remediation needs separate approval under the no-migration rule.
This checkout is not a security-cleared production release.
