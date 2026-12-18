# 05 · Level 1 spec – "First Shatter"

> **Superseded (Dec 18 2026):** this doc describes the earlier runner direction. The game is now an isometric puzzle and illusion game; see `02-game-design.md` and `CLAUDE.md`.

The first polished 60–90 second experience. Everything else waits until this level feels great.

| | |
|---|---|
| World | City at dusk |
| Length | 300 m |
| Speed | 11 m/s (Dream difficulty) → about 27 s of flight at base speed; with the opening card, the slow-motion tutorial beats and the door sequence, about 60–70 s |
| Starting marbles | 32 (Dream) |
| Teaches | Tap to throw; crystals give marbles; glass in your path costs marbles |
| Stars | 1 = reach the door · 2 = ≥ 22 marbles left · 3 = ≥ 28 marbles left and ≥ 70% accuracy |

## Beats

| Distance | Beat | What the player learns | Data |
|---|---|---|---|
| 0–20 m | Mira's cut-in card: "Wake me up." Camera starts moving. | Tone | – |
| 40–46 m | Three crystals across the lane, slow motion 0.4× until the first tap | **Tap to throw.** Hitting a crystal gives +3 | c1–c3 |
| 80 m | A gate: side panes, crystal above the gap | Glass at the sides is scenery; aim up | p1, p2, c4 |
| 120 m | High pane across the top | Glass breaks satisfyingly; aim isn't required to pass | p3 |
| 140–149 m | Crystal arc | Sweep across with several taps | c5–c8 |
| 185 / 200 m | Staggered panes left then right | First choice of which to break | p4, p5 |
| 230 m | **First blocking pane** (centre, full height) with 2 s of warning and a pulsing outline | Break it or lose 10 marbles | new `p9` (blocking) |
| 240 m | Frame of three panes around the exit of the street | Clean through the middle | p6–p8 |
| 270 m | Last crystal, then the door to layer 2 | Reward | c9 |
| 300 m | Door opens; street folds up behind (first hint of world bends) | Promise of what's next | door |

The current `src/data/levels/level01.ts` is the foundation layout (no blocking pane, no door) so the fly-through works before throwing exists. When the projectile system lands, add `p9` at 230 m and the door, and remove the slow-motion placeholder.

## Feel targets

- First tap to first shatter under 0.4 s.
- Shatter sound and a light haptic tick on every pane.
- A crash shakes the camera 180 ms and flashes the edges red; never a full-screen flash.

## Acceptance

- New players reach the door on the first or second try (5 testers).
- 60 fps at the `low` tier on a mid-range phone; draw calls ≤ 80 at `low`.
- No console errors at desktop and 375×812.
