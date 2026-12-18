---
name: optical-illusion-design
description: Design and build Dream Play's perspective and mirror puzzles and Inception-style world bends (folding streets, impossible stairs, forced-perspective bridges). Use when adding or changing any illusion mechanic, the camera moments that reveal one, or a level that depends on one.
---

# Optical illusion design (Dream Play)

Dream Play is a forward-flying shatter game. Illusions are moments inside that flight, not a separate puzzle mode. A player must be able to read one in under two seconds at running speed.

## The three mechanics we use

1. **Perspective alignment** – two broken pieces of a path (a bridge, a doorway, a stair) only connect from one viewpoint. The camera eases into that viewpoint; the player completes the shape by shattering the pane that hides the missing piece, or by tilting (gyro/drag) within a small cone.
   - Detection: project both anchor points to screen space each frame (`Vector3.project(camera)`); aligned when the screen distance is below `ALIGN_TOLERANCE` (start at 0.035 of screen height) for 150 ms.
   - Reuse one scratch `Vector3` per anchor. No allocation in `useFrame`.
2. **Mirror rooms** – a pane is a mirror; the "real" exit is only visible in the reflection. Shatter the mirror pane whose reflection shows the door.
   - Do not use real-time reflection render targets on phones. Build the mirrored half as real geometry (scale `-1` on one axis under a group, flip `side` on materials) and hide the seam behind the frame.
3. **World bends** – the street folds up into a wall or ceiling (the hotel corridor rotates, the city folds over). The camera roll and the treadmill group rotate together; gameplay stays in corridor space.
   - Drive the bend from `runtime.distance`, never from wall-clock time, so a pause or a slow frame cannot desync it.

## Rules

- **Telegraph, then reveal.** Show the impossible shape 3–4 seconds before the player must act. Use a gold rim light (`palette.accent`) on interactive parts only.
- **One illusion per beat.** Never stack a bend on top of an alignment.
- **Fair failure.** If the player misses an alignment, the level does not end: the path assembles itself late and they lose crystals instead.
- **Readable on a 375 px wide screen.** Check every illusion at the `mobile` preset in the browser pane before calling it done.
- **Motion comfort.** Roll stays under 12°, bends last at least 1.2 s, and `prefers-reduced-motion` halves both.

## Where things go

- Mechanic logic: `src/game/systems/IllusionSystem.ts` (one system, data-driven).
- Level data: an `illusions` array on `LevelDef` (add a validator case in `LevelManager.validateLevel`).
- Visuals: components under `src/components/illusions/`.
- Tests: alignment math and the validator in `tests/unit/`.
