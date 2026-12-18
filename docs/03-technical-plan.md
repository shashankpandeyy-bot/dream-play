# 03 · Technical plan

> **Superseded (Dec 18 2026):** this doc describes the earlier runner direction. The game is now an isometric puzzle and illusion game; see `02-game-design.md` and `CLAUDE.md`.

## Built in foundation 0.1

| Module | File | Tested |
|---|---|---|
| World constants | `src/game/core/constants.ts` | via camera tests |
| Typed event bus | `src/game/core/EventBus.ts` | yes |
| Per-frame runtime values | `src/game/core/runtime.ts` | – |
| Saves (storage may throw, migration) | `src/game/systems/SaveManager.ts` | yes |
| Quality tiers | `src/game/systems/PerformanceManager.ts` | yes |
| Level types + validator | `src/game/levels/LevelManager.ts` | yes |
| Camera pose and FOV | `src/game/player/CameraController.ts` | yes |
| Scene: sky, lights, environment, treadmill city, glass, crystals | `src/scenes/LevelScene.tsx`, `src/components/*` | in browser |
| Shell: menu, HUD, pause, error card, auto-pause | `src/app`, `src/ui`, `src/scenes/MainMenu.tsx` | in browser |

Measured on desktop (high tier, 1.6 DPR): about 53 draw calls per frame including bloom, 60 fps, no console errors. Pause stops rendering and the run clock.

## Next systems, in order (each needs approval)

1. **InputSystem** – pointer/touch to a world-space aim ray; one listener on the canvas; no React state.
2. **ProjectileSystem** – pooled marbles (instanced), ballistic motion with the v3 numbers (speed 52, gravity 6.5), aim assist from difficulty.
3. **CollisionSystem** – marbles vs panes and crystals (analytic: segment vs box, segment vs sphere); camera vs blocking panes → crash.
4. **ShatterSystem** – pre-fractured cells, pooled shards (see the `crystal-destruction` skill).
5. **ScoreSystem + RunState** – marbles, crystals, accuracy, stars; writes the save at the end of a run.
6. **AudioSystem** – Web Audio, synthesised glass and crystal sounds as in v3; unlocked on first gesture.
7. **Director + PlayerModel** – pure functions over run events; unit-tested.
8. **IllusionSystem** – alignment, mirrors, bends (see the `optical-illusion-design` skill).
9. **Boss, Echo, Duel, Endless** – ported from v3 behaviour onto the systems above.
10. **Map, shop, daily chest** – React screens over the save.

## Physics decision

Marbles, shards and particles use simple hand-written motion: it is cheaper and fully deterministic, which duels and tests need. **Rapier** is installed for the cases that need real bodies: boss armour pieces, falling debris in world bends and stacked props. It loads as WASM, so:

- It must be lazy-loaded (`<Physics>` only mounts in levels that need it) to keep the first load small.
- **Risk:** a strict Content-Security-Policy (for example inside a Claude artifact) can block WebAssembly compilation. Before relying on Rapier, test the production build inside the target host. If blocked, those features fall back to scripted animation.

## Deployment options

| Target | How | Notes |
|---|---|---|
| Web (any static host) | `npm run build` → `dist/` | `base: './'` keeps paths relative |
| Claude artifact | Publish `dist/` as a multi-file artifact | Check WASM and font loading in the sandbox first |
| iOS / Android | Capacitor wrapping `dist/` | Add `@capacitor/core`, `@capacitor/ios`, `@capacitor/android`; haptics plugin replaces `navigator.vibrate` |

## Testing

- **Unit (Vitest):** every pure module (save, director, player model, collision maths, scoring, level validation). Runs in Node.
- **E2E (Playwright):** smoke flow – menu → start → HUD → pause → resume – at desktop and phone sizes, failing on any console error.
- **Manual in the browser pane:** visuals, feel, performance numbers (see `gameplay-qa`).

## Risks

| Risk | Mitigation |
|---|---|
| Phones overheat or drop frames | Tiers, DPR caps, no shadows, measured budgets, auto step-down |
| WASM blocked by CSP | Rapier optional and lazy; scripted fallback |
| Illusions unreadable on small screens | Every illusion checked at 375 px; telegraph 3–4 s ahead |
| Scope (20 levels, 4 bosses, 4 modes) | Ship one polished 60–90 s level first (see 05), then world by world |
