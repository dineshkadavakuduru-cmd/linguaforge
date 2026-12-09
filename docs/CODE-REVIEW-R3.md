# Round 3 code review

A fresh read of the branch against `master` (`git diff master...HEAD` plus the working tree), scored
on two axes: **standards** (does it follow this repo's conventions and the documented decisions?) and
**spec** (does it do what the Round 3 brief asked?). Date: 2026-12-08.

Method: in-process. The delegated reviewer subagents were unavailable at the provider quota, so this
is one reviewer reading the diff, the call sites, and the tests — not an independent review. It is
weaker evidence than a second pair of eyes and is described as such in `docs/DECISIONS.md`.

## Standards axis

Conventions checked: TypeScript strictness (no new `any`, no non-null assertions), route handlers keep
`runtime`/`dynamic` declarations, every new script is wired into `package.json`, comments explain
*why*, no `console.log` in client code, tests name behaviour rather than implementation.

| # | Finding | Status |
| --- | --- | --- |
| S1 | `scripts/landing-demo.ts` stopped collecting when the **global** exercise count hit a multiple of `PER_SKILL`. It happens to work at `PER_SKILL = 2`, but any change makes a skill contribute zero or extra questions, and the comment ("two per skill") would be false. | **fixed** — the loop counts `added` per skill |
| S2 | `content:check` compared only totals for the generated catalog. A catalog with 144 skills in the wrong order (or with stale titles) passed, which would silently change the learner's next-skill path because `getNewSkills` walks that list. | **fixed** — ids, titles, level and unit are compared per language in order, and each sample must match a real non-grammar item |
| S3 | The typed-answer input still carried `autoFocus`, but it now mounts `disabled` while auth resolves. A disabled input cannot take focus, so the first exercise silently lost keyboard focus. | **fixed** — refocus on unlock with `preventScroll`, so no layout shift |
| S4 | The lazy import in `LessonPlayer.restart()` had no rejection handler (`void import(...).then(...).finally(...)`), so a chunk-load failure during a deploy would surface as an unhandled rejection with no recovery path. | **fixed** — `.catch` keeps the summary and re-enables the button |
| S5 | `LessonPlayer` returns `null` (not a skeleton) when auth resolves without a user, briefly showing an empty main region before the provider redirects. | **accepted** — unchanged from Round 2 and invisible in practice; replacing it would flash a skeleton for ~0 ms and make the redirect look slower |
| S6 | Two components now know that the marketing demo is Spanish (`languageCatalogById.es`, `scripts/landing-demo.ts` hardcode `es`). | **accepted** — the demo is deliberately one language; the catalog makes widening it a data change, and `content:check` verifies the sample against the real curriculum |

## Spec axis

| Brief item | Evidence |
| --- | --- |
| A1 production-build mobile Lighthouse on `/`, traced before changing | `docs/after-r3/lighthouse-home-baseline.json` (70), analysis in `docs/VERIFICATION.md`; bottleneck was the shared 559 KB curriculum chunk |
| A2 design unchanged, three runs, medians | home 96 / 97 / 94 → median 96; `docs/after-r3/landing-*.png` at 390/768/1440 against Round 2 |
| A3 `/auth` and lesson do not regress | auth 94 / 97 / 97; lesson 84 / 92 / 93 in the Phase A pass, re-measured after the lesson split (see `VERIFICATION.md`) |
| B1 `npm audit --omit=dev`, per-advisory reachability and fixes | `docs/DEPENDENCY-RISK.md` (22 → 10 production advisories, each with a disposition) |
| B2 non-breaking fixes only, tested in batches | three same-major `overrides`; no forced majors; `npm run check`, build and E2E after each batch |
| B3 in-process security review | `docs/SECURITY-REVIEW.md` F1–F13, with the uncarried-out emulator/exploit work stated plainly |
| B4 code review of the branch | this file |
| C "Report a mistake" + beta notice | `components/lesson/ReportMistake.tsx` builds a prefilled GitHub issue from language, unit, skill, item id and the shown prompt/answer only — no API, no storage, no learner identifier. Rendered in the lesson footer (`Beta content · awaiting native review`) and in the summary. `npm run content:crosscheck` samples items, ranks model back-translation disagreements by severity and writes a marker-delimited section of `docs/REVIEW-QUEUE.md`; without a key it prints a skip line and exits 0. Docs and `/credits` say it reduces but does not replace native review. |
| C2 licensed frequency instead of editorial “frequency” | `frequencyRank` is gone. `courseOrder` (1..N) is the teaching sequence; `corpusRank` comes from FrequencyWords (OpenSubtitles 2018, CC BY-SA 4.0) via `scripts/content-frequency.mjs`, verified against `content/frequency/*.json` by `content:check`. es 285/306, fr 284/306, de 277/306 ranked; ja is null with a written reason. Licence recorded in `CREDITS.md` and on `/credits`. |
| D README, `DEPLOY.md`, CI, health booleans | README rewritten around run / deploy / add content with an architecture map; `docs/DEPLOY.md` covers both modes, every variable, Console + rules steps and a post-deploy checklist; `.github/workflows/ci.yml` runs `npm run check` and a production build with a client-bundle secret grep; `/api/health` returns booleans only, asserted by a test and shown above. A slim “Local mode” strip now appears in the app shell, and the duplicate dashboard paragraph was removed. |

## Findings added in the Phase C/D pass

| # | Finding | Status |
| --- | --- | --- |
| S7 | `REVIEW-QUEUE.md` is regenerated by `content:generate`, which would have deleted the expensive crosscheck section on the next content change. | **fixed** — the generator preserves the `crosscheck:start`/`end` block |
| S8 | The crosscheck's “every batch failed” guard divided by the batch size, so a partial failure could report success with a near-empty section. | **fixed** — counts attempted batches and exits 1 only when all failed |
| S9 | The dashboard showed a second “Local mode” paragraph while the new app-shell strip showed the same sentence. | **fixed** — paragraph removed, `useAuth` import dropped |
| S10 | `content:check` could pass a `corpusRank` that disagreed with the committed mapping, silently shipping two different orderings. | **fixed** — per-item equality against `content/frequency/<lang>.json`, plus a ≥85% coverage floor and a null-only assertion for Japanese |


## What this review does not cover

- No independent second reviewer (provider quota).
- No live Firebase project, so the client-payload fix in `SECURITY-REVIEW.md` F1 is proven by reading
  the rules against the payload, not by a successful cloud write.
- Performance numbers move with host load; only three-run medians are claimed.
