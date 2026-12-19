# Dream Play – project guide for Claude

Dream Play is a mobile-first isometric puzzle and illusion game. Mira is lost in a dream inside a dream. Paths that look joined on screen are joined, so the player turns wheels, slides levers and grows toy blocks until the impossible route to the door appears.

The game has:
- 36 story levels: three difficulty packs (Beginner, Intermediate, Pro) of 12, each across 3 worlds (Cloud Citadel, Toy Attic, Sunken Ruins). The player picks a difficulty before each story run.
- Turn-based duels against Echo (AI) or a friend on the same device.
- AI at every step: Lumi's solver-driven hints, the Dream Sense difficulty director, Echo's adaptive minimax and the post-dream report.

The original hackathon build, a single HTML runner, is kept at `reference/dream-play-v3-single-file.html`. Read it; don't edit it.

## Status

Playable build, Dec 18 2026. The owner chose the puzzle and illusion direction and approved building the game systems. The design is in `docs/02-game-design.md`. Docs 01 and 03–06 describe the old runner and are marked superseded.

## Stack

React 19 · TypeScript 7 · three r187 · @react-three/fiber 9 · drei 10 · Zustand 5 · Vite 8 · Vitest · Playwright · oxlint · Prettier.
- Rapier and postprocessing are installed but unused. Avoid Rapier: its WASM is a risk in the artifact CSP.
- Capacitor is planned for app-store builds and is not installed.

## Commands

```bash
npm run dev         # Vite dev server
npm run typecheck   # tsc -b
npm test            # Vitest unit tests (tests/unit)
npm run test:e2e    # Playwright smoke tests (tests/e2e)
npm run lint        # oxlint
npm run format      # prettier on src and tests
npm run build       # typecheck + production build to dist/
```

In the Claude desktop app, preview with `preview_start` name `dream-play-dev` (port 5173).

## Architecture rules

- **Puzzle logic is pure TypeScript in `src/puzzle/`, with no React or three.js.**
  - `rules.ts`: tiles, mechanisms, the illusion rule, safety checks.
  - `solver.ts`: BFS for par and hints; results are cached per level.
  - `duel.ts`: duel rules and Echo.
  - `levels.ts`: the Beginner pack, the duel arenas and the level-building helpers.
  - `levels-intermediate.ts`, `levels-pro.ts`: the Intermediate and Pro packs. `tiers.ts` ties the three packs together (`PACKS`, `TIERS`, `tierOfLevel`).
  - Stars, hints and Echo's strength depend on the tier: `starsFor` in `profile.ts`, `tierInfo(t).hints` in the store, `echoSkillFor(..., tier)` in `duel.ts`.
  - Every story level in every pack must pass `tests/unit/puzzle.test.ts`; each pack also has its own par-band test.
  - `tests/unit/puzzle.test.ts` checks: solvable, not one walk (except the tutorial), no overlapping tiles in any reachable state, every mechanism reachable by a handle or plate. `tests/unit/tiers.test.ts` checks every board is framed big enough to tap on a phone (`src/scene/bounds.ts`).
- **The illusion rule:**
  - The camera is orthographic and looks along (1,1,1).
  - Block p links to q when q = p + e + k(1,1,1), with k > 0 for e ∈ {+x,+z} and k < 0 for e ∈ {−x,−z}.
  - Both tiles must be visible (no solid cell in front along the view axis).
  - Never change the camera direction without changing this rule.
- **React renders menus and the HUD. three.js work happens in R3F `useFrame` with refs.** Mechanism and walk animation live in refs in `src/scene/Board.tsx`.
- **Zustand (`src/store/gameStore.ts`) holds screens, the current play and the profile.**
  - Every `set` copies the `play` object.
  - Timers must check identity on `play.story` or `play.duel`, never on `play` itself.
- **Per-frame flags go in `src/game/core/runtime.ts`.** Never call `setState` every frame.
- **Share geometry and materials** through `src/scene/assets.ts`. Anything a component creates itself (materials in `useMemo`, canvas textures) is disposed in an effect cleanup.
- **The illusion needs flat, position-free shading.** No shadow maps, point lights or depth fog on the board; block shading depends only on each block's own orientation. Background particles sit behind or in front of the whole board, never between blocks.
- **Gold means "tap me" in 3D, and nothing else.** Every gameplay signal (handles, hint, reach dots, plates, Echo) keeps a dark or light edge so it reads at 3:1 in every world (see `docs/ai/ui-audit.md`).
- **Modals go through `src/ui/dialog.tsx`** (focus trap, inert background, Escape pops only the top layer). Screen-reader announcements go through the one `Announcer` live region.
- **Paused means `frameloop='never'`; otherwise it is always `'demand'`.** `FrameDriver` in `Stage.tsx` keeps frames at the display rate while anything moves (`runtime.animating`, a store change, a tap) and at the tier's `idleFps` when the board only breathes. To keep the loop running, call `invalidate()` inside `useFrame`; invalidating from a separate rAF only gets every other frame. The game also pauses when the tab is hidden.
- **Storage can throw** (the artifact sandbox, private mode). Only `SaveManager` touches `localStorage`.
  - `saves` is created at the end of `profile.ts`, because migration reads `SKINS`.
- **No network at runtime** apart from Google Fonts. Sound is synthesised in `src/game/audio.ts`.
- TypeScript is strict with `erasableSyntaxOnly`: no `enum`, no constructor parameter properties, no namespaces.

## Folder map

```
src/puzzle     rules, solver, duel + Echo, levels    src/scene   Stage (camera), Board, Dreamer, Props, assets,
src/game       profile + director, audio, core/                 Atmosphere + look + backdrop (per-world light, sky),
src/store      gameStore (screens, play, actions)               fxPool (pooled particles), motion (reduced motion)
src/app        App, GameShell, error handling       src/ui      Lobby, Play (HUD, Results), dialog (modal focus),
tests/unit     Vitest                                           Announcer (live region), format (star copy), art
tests/e2e      Playwright (desktop + phone)         docs/ai     art brief, UI audit, before/after screenshots
docs           design docs                          reference   v3 single-file build
```

## Publishing

- **Vercel (public):** https://dream-play-seven.vercel.app. The Vercel project `dream-play` is connected to the GitHub repo: a push to `main` deploys production, and a pull request gets a preview link. `vercel.json` sets the build and long-lived caching for `assets/`. To deploy by hand: `npx vercel deploy --prod`.
- **GitHub Actions** (`.github/workflows/ci.yml`) runs typecheck, unit tests, lint, build and the Playwright smoke test on every pull request and push to `main`.
- **Claude artifact:** `npm run build`, then publish every file in `dist/` with `publish_files`.
- The puzzle build is the artifact "Dream Play", slug `b6a511de-0271-4fee-9172-4439c61b6afc`.
- The old hackathon artifact (slug `3e146724-…`) stays untouched.

## Done means

Follow the `gameplay-qa` skill: typecheck, tests, lint and build pass; the change is played in the browser pane at desktop and the 375×812 mobile preset with no console errors; screenshots and any performance numbers are shared. Say plainly what was not checked.

## Project skills (`.claude/skills`)

- `optical-illusion-design` – perspective, mirror and world-bend mechanics
- `crystal-destruction` – shattering, shards, pickups, haptics
- `premium-3d-art-direction` – palettes, lighting, materials, UI look
- `mobile-game-optimization` – budgets and how to measure them
- `puzzle-level-production` – level format, pacing, validation
- `gameplay-qa` – the verification checklist
- `r3f-performance`, `touch-input-handling`, `threejs-particles` – reviewed third-party reference skills (MIT, Nice-Wolf Studio). Their sample code has bugs for this stack; each starts with a note on what to ignore. Two others from that repo (`mobile/performance`, `r3f-mobile-patterns`) were rejected: one doesn't parse, the other breaks most of the rules above.

Plugins from two marketplaces are enabled in `.claude/settings.json`: `game-skills` (Xyloforge) and `router`, `web-engines`, `disciplines`, `genres` (awesome-gamedev-agent-skills). Some of their skills suggest running their own Python scripts: read a script before running it.

## Conventions

- Commit messages: short imperative subject; end with the co-author line the session provides.
- Keep the live hackathon artifact and `reference/` untouched.
- Plain, friendly UI copy. Big touch targets (≥ 48 px). Respect `prefers-reduced-motion`.
