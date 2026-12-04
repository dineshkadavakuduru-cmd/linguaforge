# Decisions log

Newest first. Each entry records a decision made autonomously, with the reason and the alternative
that was rejected.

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
