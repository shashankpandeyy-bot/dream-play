import { getConfig, lensSize } from '../puzzle/rules';
import type { LevelDef } from '../puzzle/types';

/*
 * Screen-space framing for the orthographic (1,1,1) camera. Pure maths, no three.js, so tests can
 * check that every board is big enough to tap on a phone.
 */

export interface Bounds {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

/** Where a world point lands on screen, in world units (u right, v up). */
export function addPoint(b: Bounds, x: number, y: number, z: number, r = 0.8) {
  const u = (x - z) / Math.SQRT2;
  const v = (-x + 2 * y - z) / Math.sqrt(6);
  b.u0 = Math.min(b.u0, u - r);
  b.u1 = Math.max(b.u1, u + r);
  b.v0 = Math.min(b.v0, v - r);
  b.v1 = Math.max(b.v1, v + r);
}

/** Screen-space extent of everything a level can show, across every mechanism position. */
export function levelBounds(level: LevelDef): Bounds {
  const b: Bounds = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity };
  const base = level.mechs.map((m) => m.start ?? 0);
  const variants: number[][] = [base];
  level.mechs.forEach((m, i) => {
    const n = m.type === 'rotator' ? m.states.length : m.type === 'slider' ? m.positions : m.sizes.length;
    for (let k = 0; k < n; k++) {
      const v = base.slice();
      v[i] = k;
      variants.push(v);
    }
  });
  for (const mechs of variants)
    for (const p of getConfig(level, mechs).placed.values()) addPoint(b, p.pos[0], p.pos[1], p.pos[2]);
  level.mechs.forEach((m) => {
    if (m.handle) addPoint(b, m.handle[0], m.handle[1], m.handle[2], 0.6);
    if (m.type === 'lens') {
      const s = Math.max(...m.sizes.map((_, i) => lensSize(m, i)));
      addPoint(b, m.anchor[0] + (s - 1) * m.grow[0], m.anchor[1] + s, m.anchor[2] + (s - 1) * m.grow[1]);
    }
  });
  const goal = getConfig(level, base).placed.get(level.goal);
  if (goal) addPoint(b, goal.pos[0], goal.pos[1] + 1.6, goal.pos[2], 0.6);
  if (level.floor !== undefined)
    for (const t of level.tiles) if (!t.group) addPoint(b, t.at[0], Math.max(level.floor, t.at[1] - 1.5), t.at[2], 0.5);
  for (const p of level.props ?? []) addPoint(b, p.at[0], p.at[1] + 0.8 * (p.scale ?? 1), p.at[2], 0.4);
  return b;
}
