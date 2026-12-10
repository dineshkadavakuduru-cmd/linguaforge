# Security review (Round 3, amended in Round 3.5)

In-process, source-level review of the trust boundaries that exist in this checkout, plus the
dependency triage in `docs/DEPENDENCY-RISK.md`. Date: 2026-12-08, amended 2026-12-10 after the
Firestore emulator suite was added.

## Scope and method

Read: `firestore.rules`, `lib/server/*`, `lib/firebase/*`, `lib/learner/*`, `components/providers/*`,
`app/api/*/route.ts`, `app/layout.tsx`, `next.config.mjs`, `.env.example`, and the built client bundle.
Grepped the tree for `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `fetch(`, secret
markers, and CORS headers. Ran the rules guard tests. Cross-checked the client persistence payload
against the rules that judge it.

**Round 3.5 addition:** the rules are now executed against the Firestore emulator
(`npm run test:rules`, 17 cases) with Java 25 and `firebase-tools` installed locally, so the claims
about `/users/{uid}` are observed behaviour rather than a reading of the rule text. The emulator found
one real bypass (F14) and disproved one assumption (`request.resource.size` does not exist in Firestore
rules), both corrected below.

**Still not done:** live-project and OS-isolated exploit validation. There is no Firebase project and
no service account, so the cloud write path is proven against the emulator only; the deployed
project's rules and index state remain a manual acceptance step in `docs/DEPLOY.md`.

## Findings

### F1 — Cloud sync was denied by the app's own rules (fixed)

**Severity:** high functional impact, no data exposure.

`components/providers/LearnerProvider.tsx` persisted with
`setDoc(doc(db, "users", uid), { learner, updatedAt }, { merge: true })`. `firestore.rules` requires
`request.resource.data.uid == uid` on both create and update. The payload never contained `uid`, so
every write was denied. The failure was swallowed by `.catch(() => setSyncing("error"))`, which is why
it could survive a smoke test: guest mode and localStorage kept working, and the UI only showed a
small sync indicator.

**Fix:** the payload now includes `uid: user.uid`. This keeps the stricter rule (a document cannot be
written under a mismatched uid) instead of relaxing it to match a buggy client. No migration is needed:
because creates were also denied, no production user document without `uid` exists.

**Why the rules test did not catch it:** `tests/rules.test.ts` guards the rule text, not the client
payload. The new E2E suites run without Firebase. This is recorded as an accepted verification gap.

**Round 3.5 — proven, and the "stricter rule" claim was wrong at first.** The uid field is now written
by `lib/learner/payload.ts` (`learnerDocPayload`), the same builder `LearnerProvider` uses, and the
emulator test writes that payload through the real client SDK: allowed. Removing `uid` is denied,
naming another user's uid is denied, and dropping `uid` from an update is denied. All four are
observed, not inferred.

The same suite also showed that the uid check had never been the only rule in play: the recursive
`match /{document=**}` under `/users/{uid}` allowed owner writes and, because `**` also matches the
parent document, it granted every write that F1 was supposed to guard. See F14.

### F2 — Authenticated POST bodies were unbounded (fixed)

**Severity:** medium (availability / memory).

Next route handlers have no default body cap. Both POST routes called `request.json()`, which buffers
the entire body before validation. Any signed-in account could post arbitrarily large JSON to exhaust
process memory, independently of the `zod@3` advisory.

**Fix:** `lib/server/body.ts` reads the body as a stream, aborts at 8 KB, and returns 413 before
`JSON.parse`. Used by `/api/flag` and `/api/llm/exercise`. Covered by `tests/api-guard.test.ts`
(normal body, declared length, chunked stream without `content-length`, malformed JSON).

### F3 — `/api/health` returned more than booleans (fixed)

**Severity:** low (information disclosure).

It returned a server timestamp and an `authMode` string. Nothing secret, but the documented contract is
booleans only, and a timestamp is a free signal for cache/probe tooling.

**Fix:** now `{ ok, cloudAuth, admin, llm, appleAuth }`, all booleans. No consumer used `authMode`
(verified by grep across the repo).

### F4 — Per-IP quotas trust a client-supplied header (accepted, documented)

`clientIp()` takes the first `x-forwarded-for` entry. On Vercel the platform overwrites the header, so
it is trustworthy there. Behind a naive proxy that appends, a caller could rotate the value and dodge
the per-IP bucket. The per-uid buckets (8/hour, 25/day) are the authoritative limit and cannot be
rotated without creating verified accounts. Accepted: this is a cost guard, not an access control.

### F5 — No App Check on the token-verified routes (accepted, documented)

A scripted client with a valid Firebase account can consume up to 25 LLM calls/day. That is the
designed ceiling, and the provider key should also carry its own spend limit (manual step in
`docs/DEPLOY.md`). Adding App Check needs reCAPTCHA keys and a Firebase project; deferred.

### F6 — `verifyIdToken` does not check revocation (accepted, documented)

`lib/server/auth.ts` calls `auth.verifyIdToken(token)` without `checkRevoked`, so a disabled or
deleted account's token stays usable until it expires (≤ 1 hour by default). Turning it on costs an
extra Auth round-trip per request. Accepted for a free deployment; revisit with App Check.

### F7 — Learner documents are unbounded in shape (partly fixed)

`sanitizeState` spreads the stored object over a fresh state, so a hand-crafted document can carry
unexpected fields or types. The document belongs to the writer, is rendered as React text (no HTML
injection), and Firestore caps a document at 1 MiB. Impact is a broken UI for that learner only.

**Round 3.5:** the rules now refuse a top-level shape other than `learner` + `uid` + `updatedAt`, and
refuse a `learner` that is not a map (`validLearnerWrite`). That is proven in the emulator, including
the case where an extra field is rejected. What remains is the *inside* of `learner`: rules cannot
express the TypeScript shape, so a map full of junk is still accepted. Byte size is also not metered —
`request.resource.size` is a Storage-rules property and does not exist here (the emulator reports
`Property size is undefined on object`), so the 1 MiB per-document limit is the ceiling. The emulator
does not enforce that limit, so it cannot be proven locally. Accepted, with the next state-version
bump as the place to add per-field checks.

### F8 — CORS / CSRF (verified, no issue)

No route sets `Access-Control-*` headers, so cross-origin reads are blocked by the browser. Both POST
routes authenticate with an `Authorization: Bearer` header and the app uses no auth cookies, so a
cross-site form post cannot carry credentials and a cross-site `fetch` would need a preflight the API
never grants. No CSRF token is required by design.

### F9 — XSS (verified, no issue)

One `dangerouslySetInnerHTML`, in `app/layout.tsx`, and it is a static literal that only adds a class
from `localStorage`. All exercise, catalog, and model-generated text renders as React children. No
`eval`, `new Function`, `document.write`, or `innerHTML` anywhere in the tree.

### F10 — SSRF (verified, no issue)

The only outbound `fetch` is to the hardcoded `https://openrouter.ai/api/v1/chat/completions`. The URL
is not derived from request input; the model name and prompt come from env and static curriculum. No
route proxies a caller-supplied URL. `next/image` is unused, so the image optimizer has no remote
patterns to target.

### F11 — Secrets in shipped output (verified, no issue)

Grepped `.next/static/**/*.js` for `OPENROUTER_API_KEY`, `FIREBASE_ADMIN_PRIVATE_KEY`, `PRIVATE KEY`,
`service_account`, `client_email`, and `AIza...`: none present. `git ls-files` contains only
`.env.example` (empty placeholders), no `.env*` or service-account JSON. The only public credential is
the Firebase web config, which is public by design and gated by rules plus authorized domains.

### F12 — Authorization model (verified)

- Learner state: client-owned, `users/{uid}` owner-only; no server route accepts a uid from the body.
- Flags: direct client writes denied; the Admin SDK route verifies the ID token and applies per-uid and
  per-IP quotas, so a flag cannot be spammed or forged for another uid.
- LLM: token verified before any work, language/skill validated against the static catalog, output
  re-validated with `zod`, and a choice exercise is rejected unless the answer is one of its options.
- Curriculum collections: public read, no client writes.

### F13 — Guest → account merge (verified)

`mergeStoredLearner(guestUid, targetUid)` merges the two local histories with `mergeStates` (unions
learned items and active days, keeps the newer card per skill, never subtracts XP) and writes the
result under the target uid. Because the local cache is updated on every state change, the anonymous
cloud document is mirrored locally, so a cloud-only guest history is not lost. The merge deliberately
does not copy the guest's uid onto the target document; identity stays the provider's uid.

### F14 — The recursive subcollection wildcard re-granted the parent document (fixed)

**Severity:** high if a user document had ever needed protection from its own owner; in practice a
policy bypass, not a data exposure. The owner was still the only principal who could write.

`firestore.rules` had:

```
match /users/{uid} {
  allow read, delete: if owner(uid);
  allow create: if owner(uid) && request.resource.data.uid == uid;
  allow update: if owner(uid) && request.resource.data.uid == uid;

  match /{document=**} {
    allow read, write: if owner(uid);
  }
}
```

A recursive wildcard matches the parent document too, and Firestore grants access when *any* matching
rule allows it. So `allow read, write: if owner(uid)` applied to `/users/{uid}` itself and every create
or update succeeded regardless of the uid field or payload shape. The intent of that block was future
subcollections; the effect was to make the checks above it decorative.

**Found by:** the emulator suite, on its first run — six payload tests that were expected to fail
succeeded. Reading the rules alone had missed it, which is exactly why F1's "proven by reading"
evidence was not good enough.

**Fix:** the wildcard is read-only (`allow read: if owner(uid); allow write: if false;`), so it can
never grant the parent document again. No subcollection writes exist in the app, so nothing legitimate
breaks. `tests/rules.test.ts` now greps that block and fails if a write permission reappears in it, and
`tests/rules-emulator.test.ts` asserts the payload shape, uid mismatch, extra-field and non-map cases
are denied.

## Residual risk statement

The Next 14 → 16 upgrade that blocked the previous statement is done (F-clear: the critical advisory is
patched), and production advisories are down to 8 moderate findings, all one unreachable `uuid` path in
`firebase-admin` (`docs/DEPENDENCY-RISK.md`). This checkout is still **not security-cleared for
production** for two reasons that did not change in this pass: there is no live Firebase project, so
the rules have never been deployed or exercised against real tokens, and no cloud credential exists to
test that path. What changed is that the rules are now executed rather than read, and the read-only
claim about client writes is backed by passing tests instead of intention.
