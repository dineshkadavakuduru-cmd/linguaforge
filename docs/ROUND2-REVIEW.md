# Round 2 source review and security triage

2026-12-05. Branch: `feat/linguaforge-overhaul`. Scope: curriculum, learner
state, course/progress UI, auth loading, reports, browser verification scripts.
Reviewed Phase B (`ee45391`) and closeout changes, not just screenshots.

## Coverage and limits

This is a **local source review and dependency triage, not a completed pentest**.
Both independent code-review agents failed because their provider quota was
exhausted. Review was performed in-session instead; no independent sign-off.
The security-audit skill requires an OS-enforced isolated exploit sandbox.
That capability is unavailable, so exploit validation and the full six-phase
audit are **incomplete**. No prior compatible coverage ledger was available.
No production accounts, paid endpoints, or deployed Firebase project were tested.

Inspected boundaries:

- Static seed files → generator → JSON validator → runtime adapter.
- Exercise answers → local learner state, FSRS and progress counters.
- Auth token → `requireUser` → optional LLM/report Admin routes.
- Authenticated browser → Firestore rules and own learner document.
- Service-worker warm messages → same-origin page cache.
- Lazy SDK imports → provider loading/error lifecycle.

## Findings addressed

| Finding | Evidence / change | Verification |
| --- | --- | --- |
| Vocabulary count inferred every item in a skill after one answer, even a wrong one | `learnerStats` now uses correctly answered `learnedItemIds` only | Regression failed with 8 instead of 0, then passed; repeated answers deduplicate; save/merge tested |
| Wrong attempts counted toward mastery and could unlock a unit | `applyAnswer` now weights successful answers by accuracy; FSRS scheduling unchanged | 20 wrong answers previously yielded .98 mastery; regression now requires 0 |
| Missing/throwing speech engine could crash startup | `canSpeak`, voice lookup and `speak` check capability/catch engine failures | Two regression tests; browser missing-API offline smoke |
| Lazy Firebase rejection could strand loading or escape background tasks | Catch initialization, cloud-load and debounced sync failures | Typecheck/lint/source review; live cloud remains unverified |
| Direct Firestore flag creation bypassed `/api/flag` quotas | Deny client reads/writes to `/flags`; Admin route remains the write boundary | Static regression red→green; deployment/emulator verification required |
| Test fabricated completion by writing mastery into storage | Removed from guest smoke; separate full-unit test answers 16 questions correctly | Full-unit E2E asserts 8 correct per skill and saved mastery; no progress injection |
| Repeated skill titles hid the unit context | Compose unit and skill title | Responsive captures and guest smoke |
| Mobile guest CTA extended outside the viewport | Responsive sign-in wrapper and shorter mobile label | Capture asserts every visible landing header control fits at 390/768/1440 |
| Content CLI accepted arbitrary/prototype property language names | Explicit es/ja/fr/de allowlists | Source review and content check |

## Remaining release blockers / owner validation

1. **Dependency advisories:** after non-major updates, `npm audit --omit=dev`
   reports 22 affected packages (14 moderate, 7 high, 1 critical). This is package
   advisory severity, **not proof of an exploitable app vulnerability**.
   `next@14.2.32` remains flagged critical. Firebase/Admin transitives, PostCSS,
   Undici, gRPC, UUID and Zod remain in the production dependency tree.
   npm's proposed fixes include major Next/Firebase/Admin/Zod changes.
   No `--force` migration was performed. Do not interpret passing tests as a
   security release clearance; approve a separate dependency-remediation project.
2. **Cloud rules:** deploy `firestore.rules`, then test two dummy identities in the
   emulator: own learner allowed, other user's denied, direct flags denied,
   authenticated report route still allowed. Static regex tests are not an emulator.
3. **Historical Firebase web key:** a key remains in historical commit `a3d3f24`
   on `origin/master`. It is public client configuration, not an Admin credential,
   but the owner should rotate/restrict it and verify authorized domains, rules,
   and quota controls. Its value is deliberately not repeated here.
4. **Infrastructure-dependent controls:** in-memory quotas reset/per-instance;
   forwarded-IP trust depends on the hosting proxy. Keep LLM enrichment off until
   shared quotas and provider spending limits are configured for a public rollout.
5. **Cloud sign-in/link/merge:** source-reviewed, not verified against Firebase.
   A real owner-controlled project is required for provider popups and sync.

## Spec conformance caveats

- Four languages each have 306 items / 18 units; all 1,224 await native review.
  There are 288 quizzable items per language; the other 18 are grammar notes.
- CEFR and vocabulary order are authored estimates. `frequencyRank` is currently
  contiguous introduction order, not independently measured corpus frequency.
  A licensed frequency source and native validation remain editorial work.
- Review mixing interleaves the due skill with the next sequential skill, which
  can already be seen; it is not a global unseen-item sampler.
- Course locks are path UI guidance, not access control: direct lesson URLs remain
  usable. There is no paid restriction or competitive reward to protect.
- “Review accuracy” currently includes all recorded practice answers; the Progress
  explanation says so. Separate review-only telemetry is not collected.
- Time counts elapsed time in completed lesson screens, not active attention.
- Actual OS PWA installation and audible native pronunciation remain manual.
- Optional D alternatives: retain the ink-stamp intro; deepen the existing
  constellation; add a quiet first-correct-answer stamp. Chosen: retain the existing
  intro/field. New animation is deferred until mobile performance is reliable.
