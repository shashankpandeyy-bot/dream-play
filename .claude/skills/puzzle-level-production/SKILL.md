---
name: puzzle-level-production
description: Author, tune and validate Dream Play levels – obstacle layouts, pacing, difficulty, bosses and illusion beats. Use when creating a level file, changing level data, or balancing difficulty.
---

# Puzzle level production (Dream Play)

## Format

Levels are data in `src/data/levels/levelNN.ts`, typed `LevelDef` (`src/game/levels/LevelManager.ts`). Distance `d` is metres from the start; `x` is across the corridor (±3.4), `y` is height (0 to 4.7).

## Shape of a level (60–90 s)

1. **Teach (0–25%)** – one new idea, shown safely, crystals placed to reward noticing it.
2. **Test (25–65%)** – the idea under light pressure; mix with one earlier idea.
3. **Twist (65–90%)** – the illusion beat or a combination the player has not seen.
4. **Release (90–100%)** – an easy, beautiful run to the exit door.

Speed rises ~0.3 m/s per level within a world and resets a little at each new world.

## Authoring rules

- First obstacle no closer than 20 m (validator enforces it).
- Every pane that blocks the flight line has at least 1.6 s of warning at level speed (distance ≥ speed × 1.6 from the previous blocking pane).
- Crystals pay for the panes ahead: the player should be able to finish with ≥ 5 balls if they collect half the crystals.
- One boss per world, on the world's last level. Bosses read the player's aim bias (see `docs/02-game-design.md`).

## Workflow

1. Write the level file.
2. Add it to `ALL_LEVELS` in `tests/unit/levels.test.ts`; run `npm test`. The validator must return no problems.
3. Play it in the browser pane at desktop and the `mobile` preset.
4. Record the target time, the crystals available and the intended star thresholds in the level spec doc (`docs/05-level-01-spec.md` is the template).
