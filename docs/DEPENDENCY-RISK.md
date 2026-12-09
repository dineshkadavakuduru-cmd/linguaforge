# Dependency risk register (Round 3)

Measured on 2026-12-08 against `feat/linguaforge-overhaul`.

```
npm audit --omit=dev     # production graph only
npm outdated             # what a version bump would cost
```

Starting point before Round 3 changes:

```
22 vulnerabilities: 1 critical, 7 high, 14 moderate
```

After Round 3 non-breaking updates:

```
10 vulnerabilities: 1 critical, 1 high, 8 moderate
```

No `--force`, no major version was installed. Everything that remains needs a deliberately
scheduled migration, which the Round 3 brief forbids doing silently.

## What changed (all patch/minor, inside existing major lines)

| Package | From | To | Why |
| --- | --- | --- | --- |
| `next` | 14.2.32 | 14.2.35 | Last 14.2.x patch. Fixes the advisories that were patched inside 14.2. |
| `postcss` (project + the copy nested in `next`) | 8.5.28 / 8.4.31 | 8.5.34 | Override so Next's pinned copy uses the patched release. Build output is byte-identical in layout. |
| `undici` (bundled inside `firebase`) | 6.19.7 | 6.29.2 | Firebase pins an old `undici` exactly; the override moves within 6.x, which is the same API surface. |
| `@grpc/grpc-js` | 1.9.16 / 1.14.5 | 1.14.7 | Same major line, clears the malformed-HTTP/2 DoS advisory that reached `firebase-admin`. |
| `npm audit fix` | — | — | Applied the remaining in-range transitive patches it could make without a major. |

Verification after the batch: `npm run check` (typecheck, lint, 40 tests, content check), `npm run build`
(18 routes), `npm run test:e2e` (10/10), `npm run test:unit-e2e` (placement → 16/16 unit), and
`npm run test:offline` all pass. Two Firebase/Next-specific paths cannot be exercised here because no
Firebase project is configured: Firebase Auth token refresh (the `undici` override) and Firestore
`getDoc`/`setDoc` (the `@grpc/grpc-js` override). Both are same-major patches with stable APIs, but the
first run against a real project is the acceptance test. See `docs/DEPLOY.md`.

## Remaining advisories, with reachability

### `next@14.2.35` — critical (23 advisories rolled into one entry)

`npm audit` marks the whole `next` package critical because one of its advisories is critical. A fix
exists only in `next@16.5.1`, a two-major jump (React 18 → 19, App Router changes, middleware naming).
That is a stack migration and is out of scope for this round; it needs its own branch, its own
regression pass, and a decision in `DECISIONS.md`.

Reachability of each advisory class in *this* deployment:

| Advisory class | Reachable here? | Why |
| --- | --- | --- |
| Unauthenticated RCE, Windows-hosted self-server (`GHSA-p293-qw3h-jr36`) | No in production | Deployed on Vercel (Linux). Only a local Windows dev server is affected, and it is not internet-facing. |
| RCE in Image Optimization with AVIF (`GHSA-2xp9-vwfh-vxw4`) | No | `images.formats` is not configured; Next 14 defaults to WebP only. |
| RCE in Image Optimization with SVG (`GHSA-2464-fhr4-w9xw`) | No | `dangerouslyAllowSVG` is not enabled. |
| Image Optimizer SSRF / `remotePatterns` DoS | No | `next/image` is not imported anywhere and no `remotePatterns` are configured, so remote URLs are rejected. |
| SSRF in rewrites / rewrite smuggling | No | `next.config.mjs` defines no `rewrites`. |
| Middleware redirect cache poisoning, Pages Router i18n bypass | No | No middleware and no i18n routing. |
| Server Actions DoS / SSRF / payload advisories | No | The app has no `"use server"` actions. |
| CSP-nonce XSS, `beforeInteractive` XSS | No | No CSP nonce plumbing; no `next/script` `beforeInteractive`. |
| RSC cache-confusion / cache-poisoning | Partly | App Router streams RSC payloads. Impact is cache confusion/DoS, not data disclosure; Vercel's cache fronts the app. |
| Server Component DoS (`GHSA-q4gf-8mx6-v5v3`, `-8h8q`, `-m99w`) | Yes | Any public RSC endpoint can be hammered. Impact is availability, mitigated by hosting-level rate limits, not by app code. |

Net: the severe items are not exploitable in the intended deployment, but this is a judgement call
that expires. The concrete risk is availability, and the fix is a Next 16 migration.

**Plan (not done, needs approval):** branch `chore/next-16`, upgrade Next + React + `eslint-config-next`
together, replace removed APIs, rerun `npm run check`, the three E2E suites, Lighthouse medians, and
the screenshot set. Keep 14.2.35 patched in the meantime.

### `firebase-admin@12.7.0` — moderate (5 packages: `uuid`, `gaxios`, `google-gax`, `@google-cloud/firestore`, `@google-cloud/storage`)

`uuid@9/gaxios@6` are pulled in by `@google-cloud/*`; the advisory is a missing buffer bounds check in
`uuid` v3/v5/v6 when a caller supplies a `buf`. We never call `uuid` with a buffer — we call
`db.collection("flags").add()` and `auth.verifyIdToken()`. The affected path is not reached by this
code. The only fix is `firebase-admin@14` (major), which also changes the Firestore client major.

Decision: keep 12.7.0, document. Server-side only; not shipped to the browser.

### `zod@3.25.76` — high (`GHSA-mrhx-c7xc-m3w5`)

Memory exhaustion while validating oversized *constrained collections*. Our schemas bound every string
(`.max(220)`) and every array (`.max(4)`), and the only untrusted document is the request body, which is
now hard-capped at 8 KB before parsing (`lib/server/body.ts`). The model response is capped by
`max_tokens: 400`. With those two caps, the pathological input size is bounded well below the point
where the advisory matters.

The only fix is `zod@4` (major, different API surface). The API route is the sole consumer, and it is
tested at the boundary; a future PR can port it independently of the rest of the app.

## Dev-only findings

`npm audit` without `--omit=dev` also reports issues in `eslint`, `tsx`, `vitest`, and Lighthouse's
`puppeteer-core`/`chromium-bidi`. These never ship and never run in production. `eslint@10` and
`vitest@4` are majors tied to the lint/test migration, not to the app.

## Upgrade order when migration is approved

1. `zod@4` + `/api/llm/exercise` (self-contained, has tests).
2. `firebase@10 → 12` client SDK, then `firebase-admin@14` (needs a real project to verify).
3. `next@16` + `react@19` + `eslint-config-next@16` — last, because everything else should already be
   green before the framework moves.
