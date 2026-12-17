# Round 2 closeout plan

Scope: finish the existing A/B/C implementation on `feat/linguaforge-overhaul`;
keep Next 14 / React 18, Field Notes, local-first storage, and no required keys.

- [x] Read decisions and prior verification; inspect dirty changes rather than replacing them.
- [x] Review stats and async loaders; regression-test item counting before fixing it.
- [x] Separate the low-accuracy guest smoke from a correct-answer full-unit E2E.
- [x] Apply non-major dependency fixes only; retain audit findings needing a migration.
- [x] Run check, production build, both E2Es and placement scoring in a real browser.
- [x] Recapture 390/768/1440 screenshots; run Lighthouse against the final build.
- [x] Record evidence, security limitations and manual steps.
- [x] Commit closeout.

Optional D: retain the existing lazy Three.js field and skippable intro rather than
adding another animation while performance is being verified.

Review focus: no whole-skill inferred vocabulary counts, no fabricated E2E mastery,
async loader rejection, offline warmed-lesson reload, and honest Lighthouse variability.
