# LinguaForge design brief

## The problem with the old look

It is the 2025 model default: near-black ground, violet accent, glowy beams, a card that looks like a
product screenshot but cannot be touched, tracked capitals for every label, and invented testimonials.
Nothing on the page could only belong to a language-learning tool.

## Three directions

### A. "Field Notes" — editorial travel journal (chosen)

A warm, paper-toned study desk. Fraunces (a variable serif with real personality) carries the
headlines; Manrope carries the interface. Ink is green-black, the accent is a single vermilion
"correction mark" used for the primary action and the score. Cards are flat paper panels separated by
tone, not borders or glow. The learner's own sentences are the hero image: a live exercise a visitor
can answer. Motion is a page-turn: short, spring-based, never a loop.

Why it wins: language learning is a craft of attention, not a dashboard. The correction-mark accent
is meaningful here — it is the colour of a teacher's pen. It avoids both the indigo-SaaS look and the
overused cream/terracotta wellness template by using a cooler chalk ground and a sharper red-orange.

### B. "Terminal Atlas" — technical, map-like

Monospace-heavy, grid-indexed, deep slate with a signal green. Strong for polyglot power users, but
it makes beginners feel tested, violates the "no monospace labels" rule, and reads as a developer tool.

### C. "Picture Book" — soft, playful, rounded

Big rounded cards, primary colours, illustrated mascots. Friendly, but it is Duolingo's territory and
would fail the "distinctive" brief. It also ages badly and makes adult learners feel talked down to.

## Direction chosen: A, Field Notes

Design principles:

1. **The sentence is the interface.** Type is the product. Nothing decorative competes with the
   prompt, the answer, or the feedback.
2. **One accent, earned.** Vermilion appears on the primary action, the current answer, and the
   streak mark. Everything else is ink, paper, and a muted sage.
3. **Flat and quiet.** No gradients, no glass, no glow. Depth is a tone step; the only shadows are on
   things that truly float (the mobile sheet, the intro overlay).
4. **Motion explains, never decorates.** 120–260 ms, spring only on direct manipulation. Number
   tick-ups on XP, a press state on every control, a single reveal per section.
5. **A real exercise, not a mock.** The landing hero is a working question. The same generator powers
   the app, so what visitors try is what they get.

## Tokens

| Role | Light | Dark |
| --- | --- | --- |
| Ground | `#F4F1E8` | `#141610` |
| Surface | `#FBF9F2` | `#1B1E17` |
| Elevated | `#EDE8DA` | `#23271D` |
| Ink | `#171A16` | `#F2EFE3` |
| Muted ink | `#565D52` | `#AEB3A2` |
| Accent (correction) | `#B8341B` | `#F0784F` |
| Accent ink | `#FFFFFF` | `#1A0D08` |
| Forest (secondary field) | `#234B3B` | `#8FC0A9` |
| Line | `#D8D2C2` | `#343A2C` |
| Correct | `#1F6B4A` | `#7FD3A8` |
| Incorrect | `#A62A1C` | `#FF9A82` |

Type: **Fraunces** (display, 500–600, optical size 72, tracking −0.03em) + **Manrope** (UI/body,
400–700). Both from Google Fonts through `next/font`, self-hosted at build time. No Inter.

Scale: 12 / 14 / 16 / 18 / 22 / 28 / 38 / 52 / 72 px, with fluid `clamp()` only for the hero and
page titles. Body never below 15px; long-form body 17–19px.

Spacing: 4px base, section rhythm 96/128/160px. Radius: 2px for inputs, 10px for panels, 999px for
actions. Elevation: `0 1px 0` tone edge, plus `0 18px 60px rgba(23,26,22,.08)` only for overlays.

Motion: fast 120ms, base 200ms, slow 320ms; `cubic-bezier(.2,.8,.2,1)`; spring `stiffness 420,
damping 30`; reduced motion removes travel and keeps opacity.

## Anti-slop checklist

- No indigo/violet, no purple-blue gradient, no aurora, no beams, no spotlight, no glass.
- No fake testimonials, fake user counts, fake press logos.
- No icon-topped feature card grid. The method is an annotated exercise sequence.
- No tracked uppercase eyebrow labels; labels are sentence case.
- No tiny gray body copy; the smallest body is 15px at 4.5:1 or better.
- No decorative 3D in lessons. The hero glyph is one lazy-loaded constellation, and mobile,
  reduced-motion, and low-power devices get a static drawing instead.
