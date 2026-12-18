import type { LevelDef } from '../../game/levels/LevelManager';

/**
 * Level 1, "First Shatter". Foundation layout: crystals on the flight line and glass
 * framing the corridor, so the fly-through works before the projectile system exists.
 * The playable version (tutorial beats, blocking panes, door) is specified in
 * docs/05-level-01-spec.md and replaces this once throwing is implemented.
 */
export const level01: LevelDef = {
  id: 'level-01',
  name: 'First Shatter',
  world: 'city',
  length: 300,
  speed: 11,
  obstacles: [
    { id: 'c1', kind: 'crystal', d: 40, x: -1.6, y: 2.6 },
    { id: 'c2', kind: 'crystal', d: 43, x: 0, y: 2.6 },
    { id: 'c3', kind: 'crystal', d: 46, x: 1.6, y: 2.6 },
    { id: 'p1', kind: 'pane', d: 80, x: -2.35, y: 2.35, w: 2.1, h: 4.7 },
    { id: 'p2', kind: 'pane', d: 80, x: 2.35, y: 2.35, w: 2.1, h: 4.7 },
    { id: 'c4', kind: 'crystal', d: 80, x: 0, y: 3.9 },
    { id: 'p3', kind: 'pane', d: 120, x: 0, y: 4.05, w: 6.8, h: 1.3 },
    { id: 'c5', kind: 'crystal', d: 140, x: -2.2, y: 1.4 },
    { id: 'c6', kind: 'crystal', d: 143, x: -0.8, y: 2.4 },
    { id: 'c7', kind: 'crystal', d: 146, x: 0.8, y: 3.0 },
    { id: 'c8', kind: 'crystal', d: 149, x: 2.2, y: 2.4 },
    { id: 'p4', kind: 'pane', d: 185, x: -2.1, y: 2.35, w: 2.6, h: 4.7 },
    { id: 'p5', kind: 'pane', d: 200, x: 2.1, y: 2.35, w: 2.6, h: 4.7 },
    { id: 'p6', kind: 'pane', d: 240, x: -2.35, y: 2.35, w: 2.1, h: 4.7 },
    { id: 'p7', kind: 'pane', d: 240, x: 2.35, y: 2.35, w: 2.1, h: 4.7 },
    { id: 'p8', kind: 'pane', d: 240, x: 0, y: 4.0, w: 2.6, h: 1.4 },
    { id: 'c9', kind: 'crystal', d: 270, x: 0, y: 2.2 },
  ],
};
