# Decisions log

Newest first. Each entry records a decision made autonomously, with the reason and the alternative
that was rejected.

## 2026-12-08 — Round 3 Phase A: split the content catalog off the route bundle

**Decision:** Add `content/catalog.json` (generated) plus `lib/content/catalog.ts` containing only
language names, taglines, one real sample phrase per language, corpus size and skill ids/titles. The
landing page and `lib/learner/state.ts` use the catalog instead of `lib/content/packs.ts`, which still
imports all four compiled courses. Precompute eight deterministic landing exercises into
`content/landing-demo.json` from the real exercise engine instead of building them in the browser.

**Why:** The production baseline loaded a 559 KB raw / 67 KB transfer chunk of all four curricula on
every route. On `/` it was only needed for four sample phrases, a count, and one demo question, and
`LearnerProvider` pulled it through `lib/learner/state.ts` on every page. First-load JS on `/` fell
from 193 kB to 133 kB; mobile Lighthouse rose from a 70 baseline to 96–97 without a visual change.

**Honesty:** Corpus size (1,152 quizzable items) is still measured from the curriculum by
`content:generate`; `content:check` now fails if the catalog or demo drifts from the compiled course.
The demo is real curriculum content, not invented marketing data. Screenshots at 390/768/1440 are
pixel-comparable to Round 2.

**Rejected:** Loading only `es.json` on the landing page (still ~50 KB and leaves three courses in the
shared graph), or removing the live demo (loses the product's strongest proof point).

## 2026-12-05 — Round 2 closeout: measured progress, not inferred achievement

**Decision:** Persist `learnedItemIds`, populated only by correctly answered exercise
items (matching records its tested pairs, never distractors). Count unique known word
and phrase ids on Progress. Old saves start with no item history rather than inferring
that all eight words were learned from one answer. Merge unions the item ids.

**Decision:** Unit mastery is an accuracy-weighted successful-answer score, separate
from the FSRS schedule. FSRS repetitions include failures; using repetitions as mastery
allowed 20 wrong answers to reach 98%. A regression test now requires zero mastery for
that case. FSRS still schedules each skill independently.

**Decision:** Handle missing/throwing Web Speech engines and rejected lazy Firebase
imports explicitly. Keep Firebase lazy and remove the unused MotionProvider; no
Firebase module is required for local guest practice.

**Decision:** Give the original curriculum text an explicit CC BY 4.0 grant in
`CREDITS.md` and `/credits`, as requested for openly reusable course material.
Every item remains `needs-native-review`; generated romaji and CEFR tags are not
native-speaker certification. The ranks are editorial introduction order, not
empirically measured corpus-frequency ranks.

**Rejected:** Whole-skill vocabulary estimates labelled as learned words; fabricated
mastery in an E2E; silently treating an SDK loading error as permanent loading.

## 2026-12-05 — Phase E scope and security limits

**Decision:** Keep the existing Field Notes intro and lazy Three.js field; defer the
optional new cinematic treatment. A failed `content-visibility` experiment was removed
because it blanked full-page captures. Do not present warm-run scores as guaranteed
90+ mobile performance; retain three final-build Lighthouse runs including low scores.

**Mobile closeout:** A 390px DOM measurement found the guest CTA ending at x=495.
The unlayered `.btn` display overrode `hidden` on the sign-in link. Put responsive
visibility on a wrapper and use “Start free” on mobile with the same accessible
“Continue as guest” name. Preserve the desktop wording and behavior.

**Decision:** Use the separate correct-answer full-unit browser test for completion,
and the existing low-accuracy guest smoke for recovery/flow. The full-unit test also
answers all six placement questions and checks the saved starting unit.

**Decision:** Apply non-major `npm audit fix` updates, not `--force`. Major Next,
Firebase and Zod migrations conflict with this task's no-stack-migration rule and
remain an explicit release blocker. Add Puppeteer Core as a dev-only dependency for
the reproducible Lighthouse user flow; no runtime service or key is added.

**Decision:** Deny direct client writes to `/flags`; reports must go through the
authenticated, quota-limited `/api/flag` Admin path. Previously Firestore writes could
bypass that route's quota. Owner must deploy the rules; local static tests are not a
live Firebase authorization test.

**Review limits:** Both delegated code reviewers failed at the provider quota.
Local source review replaces neither an independent review nor a full security audit.
The security skill's OS-isolated exploit sandbox is unavailable; no exploit testing
or complete-security-coverage claim is made. Details in `docs/ROUND2-REVIEW.md`.

## 2026-12-04 — Colour tokens expose RGB channels so opacity modifiers actually work

**Decision:** Every theme token is defined twice: `--ink-rgb: 23 26 22` for Tailwind and
`--ink: rgb(var(--ink-rgb))` for hand-written CSS. Tailwind maps `ink` to
`rgb(var(--ink-rgb) / <alpha-value>)`.

**Why:** With a plain `var(--ink)` colour, Tailwind cannot parse the value, so `bg-ink/40` and
`border-line/60` emitted no rule at all — modal backdrops, the translucent sticky header, and
unselected onboarding cards were silently transparent. Channel tokens make every opacity utility real
without hard-coding colours in components.

**Rejected:** Banning opacity modifiers (they are used for real layering and would silently regress
again), or replacing them with solid colours (loses the sticky-header and modal treatment).

## 2026-12-04 — Dark mode is a second theme, not a mechanical inversion

**Decision:** Dark mode ships its own token values, and the one deliberately inverted panel (the
free-forever promise on the landing page) switches to a dark green surface with light text via `dark:`
variants. Feedback icons use `text-canvas`, which is light on the dark light-theme fills and dark on
the light dark-theme fills.

**Why:** The first dark pass kept the promise panel light mint, which glowed on a near-black page, and
kept white icons on light green/orange feedback fills. Both were unreadable or hostile. Contrast is
now measured for every token pair in both themes (see `VERIFICATION.md`).

**Rejected:** A single token set with CSS filters (breaks hue and contrast), or no dark theme (the
brief requires both).

## 2026-12-04 — Canonical colour token is `canvas`, not `base`

**Decision:** The page-background token is `canvas` (`bg-canvas`). It was originally `base`, which
collided with Tailwind's built-in `text-base` font-size utility. Tailwind emitted `.text-base { color:
var(--bg) }` after `.text-[#…]`, so any element with `text-base` silently inherited the paper
background as its text colour.

**Why:** The collision was invisible in code review and produced white-on-white buttons. Renaming the
token removes the class of bug permanently. `text-base` now only means 1rem type.

**Rejected:** Banning `text-base` by convention (fragile), or ordering CSS to win the conflict
(depends on generated order).

## 2026-12-04 — Upgrade prompts appear after value, not on arrival

**Decision:** Guest→account prompts render on the dashboard only after at least one completed lesson
or a two-day streak, plus a persistent affordance in the lesson summary and Settings. The header never
nags a brand-new visitor to create an account.

**Why:** The mandate is free-first and guest-first. Asking for an account before the first lesson
signals a funnel; asking after the learner has something to lose is honest and matches the merge
behaviour.

**Rejected:** A permanent banner on every page (hostile), or no prompt at all (progress gets lost
when a browser is cleared).

## 2026-12-04 — Intro animation is session-scoped and skippable

**Decision:** The logo intro plays once per browser session for 1.3s, can be skipped with a button,
and is suppressed entirely once `linguaforge.introSeen` is set. Reduced-motion users get the same
static frame without any animated flourish.

**Why:** The brief asked for a skippable logo intro. Session scope keeps it a first-impression moment
instead of a recurring toll booth.

**Rejected:** Play on every navigation (annoying), or no intro (misses the brand brief).

## 2026-12-04 — Guest-first demo mode that never pretends to be cloud auth

**Decision:** The app has two auth modes. With valid `NEXT_PUBLIC_FIREBASE_*` values it uses real
Firebase Auth (email, Google, anonymous, optional Apple). Without them it runs a clearly labelled
local mode: "Continue as guest" creates a device-local learner, and cloud sign-in surfaces a setup
notice instead of a raw Firebase error. No placeholder API key is ever initialized.

**Why:** The deployment must be usable and reviewable before the owner pastes secrets, and it must
never show raw SDK text. Faking a cloud account would be dishonest.

**Rejected:** Hard-failing the whole app when env is missing (blocks design review), or continuing to
initialize Firebase with a fake key (the current bug).

## 2026-12-04 — Deterministic corpus is the default; LLM is enrichment, not the spine

**Decision:** Every language ships a hand-authored phrase corpus. Exercise assembly (choice,
translate, word bank, listening, speaking, matching) is deterministic and runs from that corpus. The
LLM route is optional, authenticated, rate limited, schema validated, and only replaces/extends a
generated exercise when `OPENROUTER_API_KEY` is set.

**Why:** The mandate is "best free language-learning site" and "free forever". Making every exercise
an LLM call creates variable cost, latency, outages, and hallucinated answer keys. A static corpus
works offline, costs zero, and is pedagogically stable. LLM enrichment still exists for novelty.

**Rejected:** Server-generated exercises for every question (cost + latency), or no LLM path at all
(loses the adaptive curriculum capability the repo already had).

## 2026-12-04 — Progress is client-authoritative with optional Firestore sync

**Decision:** The learner store lives in `localStorage` (versioned schema) and syncs to
`users/{uid}.learner` in Firestore when cloud auth is available. Lesson state, FSRS cards, XP, and
streaks are computed on the client; no server route is on the critical path.

**Why:** Removes the admin-SDK dependency that made the app non-functional without service-account
keys, enables offline PWA, and makes the free tier viable. Firestore rules still restrict documents
to their owner. The server-side FSRS scheduler remains for future server-authoritative modes but is
no longer required.

**Risk:** A determined client can edit its own XP. For a free, no-paywall learning tool with no
leaderboard or rewards, this is acceptable; the alternative (admin credentials and server calls for
every tap) is not. Logged in `ROADMAP.md` as "server verification for competitive features".

## 2026-12-04 — Remove the unauthenticated admin API surface

**Decision:** Delete `/api/check-in`, `/api/profile`, `/api/reviews`, `/api/submit-answer`,
`/api/exercise-history`, and `/api/generate-exercise` as used by the old client. Replace with
`/api/llm/exercise` (token-verified, quota-limited), `/api/flag` (rate limited), and `/api/health`.
Admin init becomes optional and lazy.

**Why:** Every deleted route trusted a `uid` from the request and then used the Admin SDK, which
bypasses Firestore rules. That is a critical IDOR. Removing the routes is safer than patching
unused code.

## 2026-12-04 — No migration away from Next.js or Tailwind

**Decision:** Keep Next 14 App Router, React 18, Tailwind 3, `motion`, and `ts-fsrs`. Add only
`three` (the requested hero accent), `vitest` (tests), and `playwright-core` (dev-only screenshots).
Remove unused visual demo components.

**Why:** Stack churn would consume the budget and risk the working build. `three` is justified by the
explicit hero requirement and is dynamically imported; screenshots need a real browser.

## 2026-12-04 — Light theme is the default; dark is a real second theme

**Decision:** The editorially designed theme is light (paper + ink). Dark mode maps every token and
is available in the app header and profile. The marketing page follows the chosen theme.

**Why:** The old app was dark-only and looked like every AI tool. A paper-first identity is the
distinctive move; dark remains complete for night learners.

## 2026-12-05 — Phase B: a checked, static 18-unit course per language

**Decision:** Replace the 96-phrase demo corpus with four compiled courses of 18 units each
(10 A1 + 8 A2, 17 items per unit, 306 per language, 1,224 total). Source of truth is the
hand-authored TSV-ish seed files in `content/source/*.txt`; `scripts/content-generate.mjs`
compiles them deterministically to `content/curriculum/*.json`; `scripts/content-check.mjs`
fails the build on schema, duplicate, missing-translation, missing-example, romanization and
rank problems. The runtime imports JSON only — no network, no API key, no generation at request
time.

**Why:** A months-long course needs a stable, reviewable corpus that can be rebuilt identically
on any machine. Keeping authoring, compilation and validation as separate committed steps means
a content edit is visible in review and verifiable in CI without credentials.

**Layout:** Each unit has two skills. `uXX-core` holds 8 words plus the one grammar note;
`uXX-use` holds 6 phrases plus 2 dialogue lines. Grammar notes are taught on the unit card but
excluded from quiz phrases. Words are chosen so they appear in a same-unit phrase, which makes
every example sentence real rather than illustrative.

**Licensing:** No external corpus was copied. Everything is original seed writing, so there is
no Tatoeba/Wiktionary attribution obligation; `CREDITS.md` and `/credits` say so plainly and
commit to adding attribution before any future corpus import.

**Review honesty:** Every generated item is marked `needs-native-review` and listed in
`docs/REVIEW-QUEUE.md` with a per-language count. Nothing claims native sign-off yet.

## 2026-12-05 — Phase B/C: placement, unit path, review mixing, progress

**Decision:** Placement is a six-question diagnostic drawn from units 1/3/5/8/11/15. The score
maps to a starting unit (1, 3, 5, 8, 11 or 15) and is stored as `settings.placementUnit`. Units
before the placement point are shown as "earlier — open for review", never as completed. The
unit path lives at `/course/[lang]` with four honest states: completed, current, earlier, locked.

**Decision:** Reviews can mix the due skill with the next unseen skill via `?mix=1`. Each
exercise keeps its own `skillId`, so FSRS schedules both skills independently; the dashboard and
review queue link reviews with mixing on, and the course path links new lessons without it.

**Decision:** Progress (`/progress`) counts only things the learner actually produced: unique
words/phrases in skills with attempts, review accuracy from `correct/attempts`, an eight-week
streak calendar, and time spent measured inside lesson screens (`timeSpentSeconds`). All of it is
local (or the learner's own Firestore document); there are no analytics or ad SDKs.

**Migration:** Demo-era skill ids (`greetings`, `ser-estar`, `present-verbs`, `numbers`, and the
ja/fr/de equivalents) are remapped to `uXX-core`/`uXX-use` on load in `sanitizeState`, keeping
the stronger entry when two old skills collide. Existing learners keep their FSRS cards.

**Why:** The previous app could only ever offer four short skills per language, so the "course"
ran out immediately. Placement plus a visible path gives a learner a real next step for months,
while the honest locked/earlier/current states avoid pretending progress that did not happen.
