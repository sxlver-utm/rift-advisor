# UI work in Rift Advisor: how the skills combine

The UI skills in `.claude/skills/` come from two places:

- **`ui-taste`**: this app's own rules. It is the authority.
- **Emil Kowalski's skills** (from emilkowalski/skills, locked in `skills-lock.json`). They teach
  method and craft.

Use them together. When they disagree, `ui-taste` wins, every time.

## The stack the skills must translate to

The Emil skills often show React, Motion (framer-motion), Tailwind or Base UI. This app has none
of them: it is a zero-dependency Node server (`server.js`) serving plain `public/index.html`,
`public/app.js` (vanilla JS, no build step) and `public/styles.css` ("The Stage").

- Translate every example into CSS transitions and keyframes, or the Web Animations API
  (`el.animate()`) when it has to be interruptible from JS. Do not add a framework to get one effect.
- A Motion `AnimatePresence` exit becomes a class toggle plus a `transitionend` handler, or
  `el.animate(...).finished`. A spring becomes the matching `ui-taste` cubic-bezier.
- Add no runtime dependency unless the user agrees. `pick-ui-library` may recommend one, but the
  app's budget is about 100 MB of memory, so a native element (`<dialog>`, `popover`, `<details>`)
  or 30 lines of CSS usually wins.

## Where ui-taste overrides the Emil skills

| Emil skill advice | Rule here |
|---|---|
| Staggered entrances and hero reveals (`choreograph`) | Use only for state changes the user caused, plus the one entrance per champion (at most about 1.1 s). No stagger on scroll or on load beyond that. |
| Springs, overshoot, bounce, rubber-banding (`apple-design`, `gestures`) | Never use bounce or overshoot. Use the `ui-taste` curves and tokens (hover 150/120 ms, press 90 ms, panel 200/120 ms, indicator 240 ms). |
| Translucent materials and blur (`apple-design`) | Do not use `backdrop-filter`. Use solid surfaces from the existing system. |
| New durations or easings | Use the `ui-taste` tokens. Change them only by updating `ui-taste` itself. |
| `learn-taste` writes rules into DESIGN.md | Write them into `.claude/skills/ui-taste/SKILL.md`, in the right section, in the same voice. |
| Copy in examples | Follow `ui-taste` §4: EN by default with the RO toggle, a verb plus an object on buttons, no AI tells. |

Still apply Emil's method as written: whether to animate at all, which properties, interruptibility,
`transform`/`opacity` only, reduced motion, press feedback, and popover origin.

## The flow

1. **Unsure of the look** → `prototype` (keep the picker out of commits; promote one version and
   delete the rest).
2. **Build** → `animate` (one thing moves), `choreograph` (several), `gestures` (drag or swipe),
   `pick-ui-library` (only before adding a dependency). Use `emil-design-eng` and `apple-design`
   for the knowledge, and `animation-vocabulary` for naming an effect.
3. **Break it** → `break-ui`, `review-animations`, `interrupt-ui`, `fix-layout-shift`,
   `mobile-native` (the layout must hold down to 320 px), `animation-performance`. Then run the
   `ui-taste` review checklist.
4. **Upkeep** → `improve-animations` for bad motion, `find-animation-opportunities` for missing
   motion, `remove-animations` for too much. Check every proposal against `ui-taste` §2 before
   building it.
5. **End of session** → `learn-taste` folds the corrections into `ui-taste`.

`ask-emil` routes between these when it is unclear which one applies.

## Worst-case data for `break-ui` (League-specific)

Use real champion and data shapes:

- Long names: "Nunu & Willump", "Renata Glasc", "Aurelion Sol".
- Punctuation: "Kog'Maw", "Cho'Gath", "K'Sante", "Dr. Mundo".
- Riot IDs: a 16-character game name with a `#TAG`, and non-Latin names (Korean, Cyrillic).
- RO diacritics in every label: ă, â, î, ș, ț.
- Empty states: 0 games, no match history, the client closed, a patch with no data, an empty build.
- Numbers: a 100% or 0% win rate, a sample of 1 game, and a count of 6 or more digits.

## Running and verifying

- Start the app with `npm start` (from the repo root). It runs at http://localhost:5177.
- `npm run test:full` must stay green.
- Browser checks: use Claude in Chrome, or the Playwright tooling in `.claude/tools/` (a dev-only
  package that is not part of the app).
- Layout shift (the `fix-layout-shift` skill): Chrome is not installed, so use Edge.
  ```
  cd .claude/tools
  export CHROME_PATH="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
  node shifts.cjs run shifts.config.cjs before
  node shifts.cjs run shifts.config.cjs after
  node shifts.cjs compare before after
  ```
  The output goes to `.claude/tools/out/layout-shift/` (git-ignored). To cover clicks, add the
  champion and lineup flows to `shifts.config.cjs`.
- Look at a screenshot before calling any UI change done.
