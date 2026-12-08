# Native review queue

Generated 2026-12-08 by `npm run content:generate`.

Every item in the static curriculum is marked `needs-native-review` in JSON. The
course was composed from authored seeds by a deterministic script (examples,
romanization, ranks, tags); no native speaker has checked it yet. Treat it as a
strong draft, not as a finished course.

| Language | Units | Items | Flagged |
| --- | ---: | ---: | ---: |
| es | 18 | 306 | 306 |
| ja | 18 | 306 | 306 |
| fr | 18 | 306 | 306 |
| de | 18 | 306 | 306 |
| **Total** | | | **1224** |

## How to review

1. Run `npm run content:review -- es` (or `ja`, `fr`, `de`) to print every flagged
   item with its translation, example and note as a checklist.
2. Work unit by unit. Check grammar, register, counters, gender and anything that
   sounds translated rather than said.
3. Edit `content/source/<lang>.txt` (the source of truth), then run
   `npm run content:generate -- <lang> && npm run content:check`.
4. When a unit is signed off, change its items to `reviewStatus: "reviewed"` in the
   generator by adding a per-unit override; until then the queue stays honest.

## What is already checked automatically

- unique ids and unique targets within a language
- every item has a translation, example sentence, audio text, difficulty and tags
- every Japanese item has romanization (generated from kana)
- every word is used by a phrase in the same unit
- 12–20 items per unit, at least 300 per language, CEFR order, contiguous ranks

## Licensing

No Tatoeba, Wiktionary or textbook text was copied. The seeds are original writing
for this project. See `CREDITS.md`.
