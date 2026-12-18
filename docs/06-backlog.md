# 06 · Prioritised backlog

> **Superseded (Dec 18 2026):** this doc describes the earlier runner direction. The game is now an isometric puzzle and illusion game; see `02-game-design.md` and `CLAUDE.md`.

**P0** = needed for the first playable level · **P1** = needed for World 1 · **P2** = needed for parity with v3 · **P3** = after launch.

| # | Pri | Item | Size | Depends on |
|---|---|---|---|---|
| 1 | P0 | InputSystem: tap → aim ray | S | – |
| 2 | P0 | ProjectileSystem: pooled marbles, v3 ballistics, aim assist | M | 1 |
| 3 | P0 | CollisionSystem: marble vs pane/crystal, camera vs blocking pane | M | 2 |
| 4 | P0 | ShatterSystem: pre-fractured cells, pooled shards | M | 3 |
| 5 | P0 | RunState + ScoreSystem: marbles, crash, stars, save | M | 3 |
| 6 | P0 | HUD marble counter, crash feedback, end-of-run card | S | 5 |
| 7 | P0 | AudioSystem: glass, crystal, crash, door (synthesised) | S | 3 |
| 8 | P0 | Level 1 final layout + door + Mira cut-in (spec 05) | S | 1–7 |
| 9 | P0 | Playwright smoke test at desktop and phone sizes | S | – |
| 10 | P1 | Difficulty select (Nap/Dream/Nightmare) with props | S | 5 |
| 11 | P1 | PlayerModel + Director (pure, unit-tested) | M | 5 |
| 12 | P1 | Dream map for World 1 with star gates | M | 5 |
| 13 | P1 | Levels 2–4 (Paris Folds, Mirror Street, Gravity Market) | M | 14 |
| 14 | P1 | IllusionSystem: perspective alignment + mirror panes | L | 3 |
| 15 | P1 | World bend (Paris fold) | M | 14 |
| 16 | P1 | Boss 1: The Architect, aim-reading gems | M | 11 |
| 17 | P2 | Hotel, Snow and Limbo worlds (palettes exist) | L | 13 |
| 18 | P2 | Bosses 2–4 | L | 16 |
| 19 | P2 | Echo rival | M | 11 |
| 20 | P2 | Duel (same device, shared seed) and vs-bot | M | 11 |
| 21 | P2 | Endless deeper dream | M | 17 |
| 22 | P2 | Shards, skins shop, daily chest | M | 5 |
| 23 | P2 | Rapier for boss armour and debris (lazy, CSP-tested) | M | 16 |
| 24 | P2 | Settings: sound, haptics, quality override, reduced motion | S | – |
| 25 | P3 | Capacitor iOS/Android builds, native haptics | M | 22 |
| 26 | P3 | Online duels | L | 20 |
| 27 | P3 | 3D Mira and bosses (Blender pipeline) | L | – |

## Definition of done (every item)

Typecheck, unit tests, lint and build pass; played in the browser pane at desktop and 375×812 with no console errors; performance budget for the active tier holds; docs updated if behaviour changed.
