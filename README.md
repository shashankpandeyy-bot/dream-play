# Dream Play

Mira is lost in a dream inside a dream. Paths that **look** joined **are** joined: turn wheels, pull drawbridges, slide levers and grow toy blocks until the impossible route to the door appears.

An isometric puzzle and illusion game for phone and desktop, built with React, TypeScript, three.js and React Three Fiber.

**Play it:** https://dream-play-seven.vercel.app (works on phones; no install).

## What's in it

- **Dream Story (single player):** 12 dreams per difficulty across three worlds: Cloud Citadel, Toy Attic and Sunken Ruins. Pick a difficulty before you play:

  | Difficulty | Dreams | Hints | Three stars |
  | --- | --- | --- | --- |
  | Beginner | The first 12 dreams, from a one-tap tutorial up | Any time | No hints, near par |
  | Intermediate | 12 new dreams with patterns, decoys and ordered mechanisms | 2 per dream | No hints, exactly par |
  | Pro | 12 huge dreams where one wrong turn costs many moves | None | Exactly par |

  Echo, the duel rival, also plays sharper on Intermediate and flawlessly on Pro.
- **Duel vs Echo (human vs AI):** turn-based race to the door against an AI rival on a shared board.
- **Friend Duel (multiplayer):** the same duel for two people passing one device.
- **AI at every step:**
  - **Lumi** solves the dream alongside you. A hint names the next step and says how many dream states she searched.
  - **Dream Sense** (0–100) rates how you solve, against Echo's par, hints and time. It sets how soon Lumi offers help and how hard Echo plays.
  - **Echo** looks two moves ahead, three at full strength. Its strength adapts to your Dream Sense, or you can pick Sleepy or Lucid.
  - After every dream, Lumi writes a short report.
- **Lobby in the style of mobile action games:** XP level, stars and shards in the top bar, Dream Sense and daily missions down the side, mode cards, a big PLAY button, a Dream Map, a Wardrobe of cloak colours and How to play.

All characters, worlds and levels are original to this game.

## Run it

```bash
npm install
npm run dev
```

## Check it

```bash
npm run typecheck
npm test            # puzzle rules, solver, every level solvable, duels fair, saves
npm run lint
npm run build
npm run test:e2e    # Playwright, desktop and phone (run `npx playwright install chromium` once)
```

## How it's built

The puzzle model is plain TypeScript in `src/puzzle/`, with no rendering:

- `rules.ts`: tiles, mechanisms, and the illusion rule. The camera looks along (1,1,1), so two tiles that line up on screen are linked.
- `solver.ts`: a breadth-first search used for par, hints and tests.
- `duel.ts`: duel rules and Echo's minimax.
- `levels.ts`: the level data.

`src/game/profile.ts` holds the player profile, the Dream Sense director, missions and skins. `src/scene/` draws the board with R3F. `src/ui/` holds the React screens. See [`CLAUDE.md`](CLAUDE.md) for the architecture rules and [`docs/02-game-design.md`](docs/02-game-design.md) for the design.

The first hackathon build, a one-file Smash Hit-style runner, is kept at `reference/` for comparison.
