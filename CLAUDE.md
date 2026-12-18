# Dream Play – project guide for Claude

Dream Play is a mobile-first 3D game. Mira is trapped in a dream inside a dream; the player flies forward through dream layers, throws marbles to shatter glass, collects crystals for more marbles, solves perspective and mirror illusions, and wakes her up. Four worlds (City, Hotel, Snow fortress, Limbo), 20 levels, a boss per world, an AI rival (Echo), a duel mode and endless mode.

This repository is the rebuild. The original hackathon build is a single HTML file kept at `reference/dream-play-v3-single-file.html` for porting: read it, don't edit it.

## Status

Foundation build 0.1: scene, camera, environment, quality tiers, saves, menu, HUD, pause, error handling. **Game systems (throwing, shattering, crashing, scoring, illusions, AI) are not built yet and wait for the owner's approval of the plan in `docs/`.** Don't start a major system without that approval.

## Stack

React 19 · TypeScript 7 · three r187 · @react-three/fiber 9 · drei 10 · @react-three/rapier 2 (installed, not yet used) · @react-three/postprocessing · Zustand 5 · Vite 8 · Vitest · Playwright · oxlint · Prettier. Capacitor is planned for app-store builds, not installed.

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

- **React renders menus and UI. three.js work happens in R3F `useFrame` with refs.**
- **Per-frame values go in `src/game/core/runtime.ts`.** The HUD reads them in its own rAF loop and writes to the DOM. Never call React `setState` or a Zustand setter every frame.
- **Zustand (`src/store`) is for low-frequency UI state only:** screen, quality tier, settings.
- **Systems talk through the typed event bus** (`src/game/core/EventBus.ts`). Add an event to `GameEvents` before emitting it.
- **Share geometry and materials** through `src/components/sharedAssets.ts`. Repeated scenery is an `InstancedMesh`.
- **No allocation inside `useFrame`.** Hoist scratch vectors and matrices.
- **The environment is a treadmill:** one 48 m period (`WORLD.environmentPeriod`) repeated; the group snaps by whole periods.
- **Quality tiers** (`src/game/systems/PerformanceManager.ts`) own every budget: DPR, shard and particle counts, scenery density, post-processing. Change budgets there.
- **Paused means `frameloop='never'`.** The game also pauses when the tab is hidden.
- **Storage can throw** (sandboxed frames, private mode). Only `SaveManager` touches `localStorage`.
- **Data, not code, for content:** worlds in `src/data/worlds.ts`, levels in `src/data/levels/`, validated by `validateLevel`.
- **No network at runtime** apart from Google Fonts: no CDN models or HDR files. Assets go in `public/`.
- TypeScript is strict with `erasableSyntaxOnly`: no `enum`, no constructor parameter properties, no namespaces.

## Folder map

```
src/app        shell, canvas, error handling      src/scenes      LevelScene, MainMenu
src/game/core  constants, event bus, runtime       src/components  3D building blocks + sharedAssets
src/game/player camera                             src/ui          HUD, pause menu, error card
src/game/levels level types + validator            src/store       Zustand UI store
src/game/systems save, performance (+ future systems)
src/data       worlds and levels                   src/styles      global.css (design tokens)
tests/unit     Vitest                              tests/e2e       Playwright
docs           design and planning docs            reference       v3 single-file build
```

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
