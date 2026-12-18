# 01 · Architecture assessment of Dream Play v3

> **Superseded (Dec 18 2026):** this doc describes the earlier runner direction. The game is now an isometric puzzle and illusion game; see `02-game-design.md` and `CLAUDE.md`.

**Subject:** the hackathon build, `reference/dream-play-v3-single-file.html` (live as a Claude artifact).
**Date:** 18 Dec 2026.

## What v3 is

- One HTML file, 154,844 bytes, 1,341 lines (long lines), three inline scripts.
- three.js r128 loaded from cdnjs at runtime (`onerror` sets a failure flag).
- About 52 named functions and 37 top-level bindings. The engine is one object literal `E` holding renderer, camera, chunks, panes, gems, gates, orbs, shards, particles, Echo and the boss.
- Save data under `dreamplay3` in `localStorage`, wrapped in try/catch, with a version field.
- 20 levels in a positional array `LV` (`[name, world, isBoss]`), 4 bosses, 5 skins, 3 difficulties (Nap, Dream, Nightmare), star gates per world `[0, 6, 16, 28]`.
- Modes: story map, Echo rival, duel (human vs bot on a shared seed), endless.
- AI: a director that tunes speed and density from a player model (skill, accuracy, early/late throws), boss weak spots placed against the player's aim bias, Echo's skill tracked toward the player's.
- UI: DOM overlays built with `innerHTML` (27 uses), Baloo 2 and Nunito, big tactile buttons.

## What is good and carries over

| Area | Keep |
|---|---|
| Game design | Worlds, level list, bosses and their lines, difficulties, skins, daily chest, star gates. All move into `src/data`. |
| Feel numbers | Corridor half-width 3.4, ceiling 4.7, eye height 1.9, marble speed 52, gravity 6.5, FOV 60–80 by aspect. Already in `WORLD` and `fovForAspect`. |
| Robustness | Guarded storage, pause on hidden tab, DPR cap 1.6, vibration only after user activation. |
| AI ideas | Player model, director, aim-reading boss, Echo rubber-banding. These become pure, unit-tested modules. |

## Problems against the new standards

| # | Problem in v3 | Why it matters | Fix in the rebuild |
|---|---|---|---|
| 1 | Everything in one file and one engine object | Hard to change one system without breaking another; no tests possible | Modules per system, typed event bus, data files |
| 2 | three r128 from a CDN | Old API (pre-r155 lights, old colour management); fails offline; CDN blocked in some sandboxes | three r187 bundled by Vite |
| 3 | No types | Level and save shape errors only show at runtime | TypeScript strict; `LevelDef`, `SaveData` |
| 4 | No automated tests | Every fix was checked by hand in a browser | Vitest for logic, Playwright smoke for the shell |
| 5 | 154 `new THREE.*` sites, many per spawn | Garbage-collection hitches on phones | Shared geometry and materials, pools, instancing |
| 6 | Chunks streamed as distance grows | Memory grows with run length | Treadmill period of 48 m, repeated |
| 7 | One quality level | Low-end phones get desktop cost | Three tiers stepped by `PerformanceMonitor` |
| 8 | DOM built from strings (`innerHTML`) | Easy to break, hard to make accessible | React components with roles and labels |
| 9 | Level data is positional arrays | Unreadable, unvalidated | Named fields + `validateLevel` |
| 10 | Physics hand-rolled inline | Fine for marbles, fragile for new illusions | Keep simple ballistic code for marbles and shards; Rapier only where solid bodies interact (see 03) |

## Verdict

The design is worth keeping; the code is not worth incrementally refactoring. The rebuild ports data and tuning numbers, and re-implements each system as a module with tests. v3 stays live for the hackathon until the rebuild reaches feature parity.
