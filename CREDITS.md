# Credits and licences

LinguaForge is an independent project. It is not affiliated with Duolingo or any other
language-learning company.

## Curriculum content

The course in `content/curriculum/` is compiled from original seed writing in
`content/source/`. No Tatoeba sentences, Wiktionary definitions, textbook pages or
other third-party corpus text were copied into this repository.

- Spanish, Japanese, French and German seeds: written for LinguaForge.
- Compilation: `scripts/content-generate.mjs` (deterministic, offline).
- Checks: `scripts/content-check.mjs` (schema, duplicates, examples, ranks).
- Review: every item is marked `needs-native-review` in JSON and listed in
  `docs/REVIEW-QUEUE.md`. A native speaker has not signed the course off yet.
- Original curriculum text in `content/source/` and `content/curriculum/` is made
  available under **Creative Commons Attribution 4.0 International (CC BY 4.0)**.
  Attribute “LinguaForge curriculum contributors”, link to this project's credits,
  and indicate changes. Licence: https://creativecommons.org/licenses/by/4.0/
  (legal code: https://creativecommons.org/licenses/by/4.0/legalcode).
  This grant covers curriculum text only, not third-party software or branding.

Because no third-party corpus text is included, there is no Tatoeba CC BY or
Wiktionary attribution obligation to satisfy for the current build. If a future
corpus import does use those sources, its attribution must be added here and on
`/credits` before the import is committed.

## Fonts

- Fraunces — SIL Open Font License 1.1.
- Manrope — SIL Open Font License 1.1.
- Loaded through `next/font/google`; the font files are served by the deployment and
  are not edited.

## Open-source software

The app is built with open-source packages, including:

| Package | Licence |
| --- | --- |
| Next.js, React, React DOM | MIT |
| Tailwind CSS, PostCSS, Autoprefixer | MIT |
| lucide-react icons | ISC |
| ts-fsrs | MIT |
| Firebase JS SDK | Apache-2.0 |
| Radix UI primitives | MIT |
| Motion (Framer Motion) | MIT |
| canvas-confetti | ISC |
| date-fns | MIT |

Full licence texts are available in each package under `node_modules/<package>/LICENSE`
when dependencies are installed.

## Data and privacy

Progress is stored in the browser (`localStorage`) and, when Firebase is configured,
in the signed-in user's own Firestore document. There are no advertising SDKs,
third-party analytics scripts, or tracking pixels in the app.

## Reporting a correction

If you are a native speaker and find a wrong translation, register or counter, open
an issue with the item id from `docs/REVIEW-QUEUE.md`. The source of truth is the
language file in `content/source/`; regenerate and re-check after editing it.
