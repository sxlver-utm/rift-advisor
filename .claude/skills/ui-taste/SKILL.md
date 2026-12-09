---
name: ui-taste
description: >-
  Taste rules for Rift Advisor's UI: one visual system, restrained motion with exact timings,
  accessibility, and copy that does not read as AI-written. Use when building, restyling,
  polishing or reviewing any screen, component or UI text in this app, or when something looks
  generic, templated or "AI-made".
---

# UI taste (Rift Advisor)

Distilled from the parts of Leonxlnx/taste-skill that apply to an app UI. That skill targets
marketing websites, so its scripts, hooks, asset kit and page-dealing rules were dropped. These rules
work alongside the app's existing visual system ("The Stage", `public/styles.css`) and never
override it. Keep `npm run test:full` green.

## 1. One system

- One button pair (primary and secondary), one card style, one radius scale, one link look, one
  heading scale. Before adding a new variant, reuse the existing one.
- Boxes go at most two deep: no card inside a card inside a panel.
- Colour has fixed meanings: teal means adapted for you, blue and red are the teams, green and red
  are win rate. `--accent` comes from the champion. Never use colour as decoration that
  contradicts these meanings.
- Use no more than 2 font families (currently Big Shoulders Display and Figtree).
- Keep content edges equal: everything sits on the same left and right lines or on grid columns,
  with nothing hanging out to one side and no horizontal scroll at any width.
- Use real icons (Data Dragon, Riot assets), never drawn look-alikes.

## 2. Motion: three layers only

1. An entrance, once (here: once per champion). It lasts about 1.1 s at most and never hides text
   the user could already be reading.
2. The hover and press layer, described below.
3. State changes the user caused (a tab, a swap, opening a panel).

Nothing else moves: no ambient loops, nothing fading in on scroll, no parallax, no blinking, no
carousels, no timed rotation. Every change shows a state, a step or real data.

**The two set pieces** (asked for by the user, 2026-12-09; keep them, don't add more):
- *Champion intro*, once per champion: art and name lead together (the name rises out of a masked line),
  epithet and scores follow with shrinking gaps, the panels arrive as one beat, build items land as the
  drawn line reaches them. About 1.1 s, entrance curve, no overshoot.
- *Client import*: the enemy cards land lane by lane (top, jungle, mid, ADC, support) like the loading
  screen, each stamping down from 1.14x as a flash of the team colour burns off, gaps 110/95/80/65 ms.
  This is the one allowed stagger: it happens once per game, not on every visit.
- *Animated splash*: skins Riot made an animated splash for (Ultimate and a few others, 13 in all) play
  it in the banner like champion select. It fades in on its first real frame, pauses when the window is
  hidden or unfocused, and stays still under reduced motion. Still skins don't get fake motion (the user
  turned down a drifting banner on 2026-12-09).
- Anything that enters with a picture waits until the picture is decoded (capped at about 1.2 s), so it
  never animates in empty and then pops a second time.

**Tokens:** hover in 150ms, hover out 120ms, press 90ms, panel open 200ms, close 120ms, indicator
slide 240ms, image zoom 600ms in and 400ms out.
**Curves:** UI `cubic-bezier(.2,.8,.2,1)`, entrances `cubic-bezier(.22,1,.36,1)`, travel
`cubic-bezier(.65,0,.35,1)`, loops linear. Never use bounce or overshoot.
**Properties:** animate only transform and opacity (plus colour on hover). Never animate width,
height, top, left, margin, padding or max-height. Do not use backdrop-filter (perf rule).

| Part | Hover / press |
|---|---|
| Button | fill steps about 14% toward the ink and the button lifts 1px; press sinks it 1px below rest and scales it to .985 |
| Clickable card | lifts 2px and its border darkens one step; optional shadow on hover only (blur 24px, at most 10% ink) |
| Card that is not clickable | does nothing |
| Image in a clickable frame | scales to 1.02–1.03 inside `overflow:hidden`; the frame never grows, dims or gets an overlay |
| Arrow | moves 3px right and settles back |
| Link | one underline style that draws left to right |
| Menu or panel | fades in with a 6px drop and opens as one surface |
| Focus | a 2px ring 2px off the control, shown at once and never animated |
| Field focus | the border takes the action colour plus a 3px soft ring (140ms) |

Hover effects only for `(hover: hover) and (pointer: fine)`. Every hover control also works by
keyboard and tap. Nothing resizes or pushes its neighbours. No tilt, skew, glow, shine sweep,
magnetic buttons or cursor followers.

**Reduced motion:** colours still change, panels fade without travelling, a press becomes a deeper
tone, indicators jump to place, and entrances show the finished state.

## 3. Access

- Every control has a name; an icon-only button gets an `aria-label`.
- Images: `alt` that says what they show, or `alt=""` when decorative.
- Headings step down one level at a time. Do not use `tabindex` above 0.
- Focus is always visible and never hidden under a fixed bar.
- Toggles and menus expose their state (`aria-expanded`, `aria-pressed`, `aria-current`).
- Text contrast is at least 4.5:1, and focus rings and icons are at least 3:1 against their ground.
- Tap targets are at least 44px tall, except links inside running text. The layout works down to
  320px wide: nothing overlaps or runs off screen.

## 4. Copy (EN default, RO toggle)

UI text names things plainly: buttons are a verb plus an object ("Import lineup", "Copy build"),
and headings contain a noun. End on information, not a quip.

**Words that stand in for a fact.** Replace them with the fact: seamless, effortless, powerful,
robust, cutting-edge, next-level, game-changing, unlock, unleash, elevate, empower, supercharge,
harness, leverage, delve, realm, tapestry, meticulous, intricate, unparalleled, world-class. A word
that is literal in League (a champion's "realm", "empowered" as a buff state) stays.

**Stock lines:** "Unlock the power of", "Say goodbye to", "X made simple", "at your fingertips", "in
just a few clicks", "It's not just X, it's Y", "Ready to…?", "Look no further".

**Newer tells:**
- Invented specifics or round, unsourced figures ("3x better builds"). Show only real numbers from
  the data, with their unit.
- Strips of 3–4 big numbers over one-word labels. Put a number in the sentence or table it proves.
- Two-fragment headings ("Your champ. Your build.") and contrast frames ("not X but Y", "rather
  than", "instead of"). State the positive fact.
- Virtue words about the app itself: honest, simply, truly, genuinely, thoughtful, carefully.
- Process talk: "This section shows", "Below you'll find", "Here are 3 reasons".
- The same template on every panel (small label, claim heading, lede, three cards). Shape each
  panel from what the user needs there.
- Unwritten microcopy: a stock error under a polished screen. Write empty, loading and error states
  in the same voice ("No match history yet: play a game with the client open").

**Over-correction to avoid:** comma splices from banning dashes; everything in pairs from avoiding
threes; a drumbeat of fragments from "keep it short"; a joke in every panel.

**These are not tells:** plain "is" and "has", a list of three when there are three things, and
correct grammar.

## 5. Never

- Violet or lavender as a design colour (third-party logos keep their own colours).
- Invented stats, reviews or data shown as real.
- Fade-in-on-scroll, staggered reveals, scroll-jacking, random blinking.
- An effect that costs memory or CPU at rest (the app's budget is about 100 MB).

## Review checklist

Check one system, equal edges, motion in its three layers with the tokens above, reduced motion,
keyboard and focus, contrast, 44px taps, 320px width, and copy free of the words and lines in
section 4. Look at a screenshot before calling it done.
