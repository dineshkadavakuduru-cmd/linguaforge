# Dependency risk register (Round 3.5)

Measured on 2026-12-09 against `feat/linguaforge-overhaul`.

```
npm audit --omit=dev     # production graph only
npm outdated             # what a version bump would cost
```

Starting point before Round 3:

```
22 vulnerabilities: 1 critical, 7 high, 14 moderate
```

After Round 3 (patch/minor only):

```
10 vulnerabilities: 1 critical, 1 high, 8 moderate
```

After Round 3.5 (the two majors the advisories actually needed):

```
8 vulnerabilities: 0 critical, 0 high, 8 moderate
```

The critical and the high are gone. The remaining eight are one root cause inside
`firebase-admin`, described below, and they are not reachable by this code.

## What Round 3.5 changed

| Package | From | To | Why |
| --- | --- | --- | --- |
| `next` | 14.2.35 | 16.5.1 | The critical (`GHSA-p293-qw3h-jr36`) is patched only on 15.5.24+ / 16.3.3+. Reaching a patched 14 is not possible: the 14.2 line is no longer patched. |
| `react`, `react-dom` | 18.3.1 | 19.2.9 | Required by Next 16's App Router. |
| `eslint` | 8.57.1 | 9.39.5 | `eslint-config-next@16` requires ESLint ≥ 9. |
| `eslint-config-next` | 14.2.35 | 16.5.1 | Ships the flat config and the Next 16 rule set. |
| `zod` | 3.25.76 | 4.6.7 | `GHSA-mrhx-c7xc-m3w5` is patched in 4.6.6+; the registry's 4.6.7 is the current 4.x. |

### Why the Next major was taken instead of staying on 14.2.35

Round 3 recorded the advisory text and concluded the critical was not exploitable
in the intended deployment. That reading still holds:

- `GHSA-p293-qw3h-jr36` (CVE-2026-75604) is an unauthenticated RCE in a
  **self-hosted, Windows-hosted** Next server. Vercel runs Linux, so the deployed
  shape is not affected.
- `GHSA-2xp9-vwfh-vxw4` (AVIF/libheif) and `GHSA-2464-fhr4-w9xw` (SVG) need
  `images.formats`/`dangerouslyAllowSVG` or `next/image` at all; none is used.

Two facts still made the upgrade the right call rather than a deferral:

1. The local production server (`npm run build && npm start`) runs on Windows.
   It is not internet-facing today, but it is the same binary the deploy story
   tells people to run, and "the file is only unsafe on the OS every contributor
   uses" is not a property worth keeping.
2. `14.2.35` was the last patch the 14 line received. Every future advisory for
   this framework would have had no fix available at all.

The regression cost is real and is recorded in the commit and in
`docs/VERIFICATION.md`: transfer weight rises from 252 kB to about 300 kB
(home) because React 19's client runtime is larger, and Turbopack's default
build is used. No application features changed.

### Why Zod's high was taken

`GHSA-mrhx-c7xc-m3w5` is memory exhaustion while validating a very large array
against a bounded schema. Two caps already sat in front of it: the request body
is limited to 8 KB (`lib/server/body.ts`) and the model reply to
`max_tokens: 400`. So the advisory was already unreachable in this deployment.

It was still taken because it is a one-file migration: `/api/llm/exercise` was
the only consumer of Zod in the app. The two schemas moved to
`lib/server/exercise-schema.ts` so a test can exercise the same objects the route
parses — the route sits behind `requireUser`, so a local curl cannot reach the
parse step. `tests/exercise-schema.test.ts` (15 cases) proves the Zod 4 bump on
the real schemas: valid shape accepted, wrong-length language, missing skill,
49-character skill id, unknown `kind`, and unknown keys stripped rather than
forwarded into the prompt. The 8 KB cap is proven in the same file to reject an
oversized body before the schema runs.

## Remaining advisories, with reachability

### `firebase-admin@12.7.0` chain — 8 moderate, one root

`@google-cloud/firestore`, `@google-cloud/storage`, `firebase-admin`, `gaxios`,
`google-gax`, `retry-request`, `teeny-request`, and `uuid` all resolve to a single
finding: `uuid < 11.1.1` has a missing buffer bounds check in v3/v5/v6 when a
caller supplies a `buf`. The other seven entries are the path that pulls `uuid`
in.

This code never calls `uuid` with a buffer. The server uses `auth.verifyIdToken()`
and `db.collection("flags").add()`, and neither passes a buffer to `uuid`. The
affected path is server-side only and is not shipped to the browser.

The only fix is `firebase-admin@14`. That is now the next migration in line:
Admin 14 changes the Firestore client major, and the Firestore paths
(`getDoc`/`setDoc`, `verifyIdToken`) cannot be exercised without a real project.
Doing it blind would trade a documented, unreachable moderate for an unverified
break in the two functions the app depends on. Decision: keep 12.7.0 until a
Firebase project is available for the acceptance test written in
`docs/DEPLOY.md`.

### Nothing else

`npm audit --omit=dev` reports no other production advisory. `next`, `react`,
`eslint-config-next` and `zod` are clean.

## Dev-only findings

`npm audit` without `--omit=dev` still reports issues in `tsx`, `vitest`,
Lighthouse's `puppeteer-core`/`chromium-bidi`, and their `esbuild`/`vite` copies.
These never ship and never run in production. `vitest@4` is the major that would
clear them, and it is tied to the test-runner migration, not to the app.

One dev-time consequence of the ESLint 9 move: `eslint-config-next@16` pulls
`react-hooks` v6, whose `set-state-in-effect` rule fires on eleven existing
mount-time effects that read `localStorage` and then call `setState` to avoid a
hydration mismatch. The rule is disabled by name in `eslint.config.mjs`, with the
reason next to it. Every other v6 rule is active, and the new
`react-hooks/refs` rule did find a real (unused) ref-in-render in
`LearnerProvider`, which is deleted.

## Upgrade order from here

1. `firebase@10 → 12` client SDK, then `firebase-admin@14` — both need a real
   project, which is the blocker that has not moved since Round 3.
2. `vitest@4` + `tsx` — dev-only, clears the remaining dev findings.
3. Re-run the audit after each: the expectation is 0 production advisories after
   step 1, if `uuid` resolves to 11.1.1+ there.
