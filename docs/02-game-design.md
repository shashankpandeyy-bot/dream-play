# Game design: Dream Play (puzzle and illusion direction, Dec 18 2026)

Earlier docs in this folder describe the runner direction. It was replaced on Dec 18 2026 by this design, at the owner's request.

## Fantasy

Mira is lost in layered dreams. Each dream is a small isometric diorama. The dream follows one rule: **if two paths look joined, they are joined.** She wakes by reaching the glowing door.

## Core loop

1. Look at the diorama.
2. Tap tiles to walk, or tap golden handles to change the world (rotate, slide, grow).
3. Find the view in which the path lines up, and walk through the impossible join.
4. Reach the door and earn stars, shards and XP.
5. The next dream is a little harder; the lobby shows missions, Dream Sense and the next unlock.

## Mechanics

| Mechanic | Taught in | Notes |
|---|---|---|
| Walk (tap a tile) | c1 | Breadth-first path; dots show where she can reach |
| Rotator (wheel) | c2 | Quarter turns about x, y or z |
| Illusion link | c3 | Tiles that line up on screen connect if both are visible |
| Two mechanisms together | c4 | Order matters |
| Lens (growing toy block) | t1 | Grows a block from 1 to 2 or 3 cells |
| Slider (lift) | t2 | Moves along steps |
| Double illusion | t3 | Climb in order to fall through the view |
| No illusions | t4 | `illusions:false`: real paths only |
| Drawbridge | r1 | A rotator about a horizontal axis |
| Pressure plate | r2–r4 | Stopping on a plate moves a linked mechanism |

Safety rules: a mechanism will not move if it would drop or crush a dreamer, or turn a bridge someone is standing on.

## Difficulty tiers

The player picks a tier before each story run. Each tier is its own pack of 12 dreams (4 per world), with its own stars and unlocks (`src/puzzle/tiers.ts`).

| Tier | Pack | Par range | Hints per dream | 3 stars | 2 stars | Echo (adaptive) |
| --- | --- | --- | --- | --- | --- | --- |
| Beginner | `levels.ts` | 1–14 | Unlimited | 0 hints, moves ≤ par + ⌊par/6⌋ | ≤ 1 hint, moves ≤ ⌈1.5·par⌉ + 1 | 0.45–0.98, follows Dream Sense |
| Intermediate | `levels-intermediate.ts` | about 8–20 | 2 | 0 hints, moves ≤ par | ≤ 1 hint, moves ≤ ⌈1.25·par⌉ + 1 | at least 0.8 |
| Pro | `levels-pro.ts` | about 16–30 | 0 | moves ≤ par | moves ≤ par + 2 | 1.0 |

## Modes

- **Story:** 12 levels in 3 worlds of 4. Stars: 3 for no hints and moves ≤ par + ⌊par/6⌋ (one spare move per six on long dreams); 2 for ≤1 hint and moves ≤ ⌈1.5·par⌉+1; otherwise 1. Clearing a level unlocks the next.
- **Duel vs Echo:** a shared board with two doors' worth of routes.
  - Each turn is a walk of ≤3 tiles, or one mechanism move.
  - A mechanism that just moved is locked for one turn.
  - 30 turns in all. The first to the door wins; otherwise the player closer by solver distance wins.
- **Friend Duel:** the same rules for two players passing one device.

## AI at every step

- **Solver:** finds par for every level, checks that each level is solvable in tests, and drives hints.
- **Lumi (hint guide):** offers help after `25 + 0.5 × Dream Sense` seconds idle. She talks more while Dream Sense is under 45. Her report after each dream covers moves vs par, illusions found and hints used.
- **Dream Sense (director):** a rating from 0 to 100, updated after every solve and duel. The weight of each update grows with level difficulty.
- **Echo (rival):** 2-ply minimax on distance difference, with a tempo bonus; at skill ≥ 0.85 it also checks its own follow-up (3 plies) when the board is small enough to stay instant. Noise and blunder rate scale with (1 − skill). Adaptive skill is `0.45 + Dream Sense / 160` (0.45–0.98); Sleepy is 0.3 and Lucid is 1. Each move carries a one-line "thought" shown to the player.

## Progression and retention

- XP levels, with a rank from Dream Sense: Sleepwalker, Daydreamer, Lucid Dreamer, Dream Architect.
- Shards: earned from first clears, star upgrades and missions; spent on cloak colours in the Wardrobe.
- Daily missions: three a day, chosen by a day seed, from a pool (clear dreams, earn stars, solve without hints, beat Echo, play duels, walk an illusion).

## UI language

The lobby borrows the structure of mobile action-game lobbies:

- The hero character stands centre stage on a 3D island.
- The top bar shows profile, currencies and settings.
- Info cards sit on the left, mode cards on the right, and nav buttons bottom-left.
- An oversized chamfered orange-gold PLAY button sits bottom-right.

Panels are dark teal glass with cut corners. Labels are condensed italic (Barlow Condensed) and body text is Nunito. Touch targets are at least 48 px, and reduced motion is respected.

## Next

- Online duels: the artifact `room` capability, or a small server for the app build.
- More worlds: mirror and gravity-flip mechanics, 8 levels per world.
- Level editor, with solver-checked par.
- Haptics and sound polish for the Capacitor build.
