import { WORLD } from '../core/constants';
import type { WorldId } from '../../data/worlds';

export type ObstacleKind = 'pane' | 'crystal';

export interface ObstacleDef {
  id: string;
  kind: ObstacleKind;
  /** Distance from the level start, in metres. */
  d: number;
  x: number;
  y: number;
  /** Pane size (ignored for crystals). */
  w?: number;
  h?: number;
}

export interface LevelDef {
  id: string;
  name: string;
  world: WorldId;
  /** Distance to the exit door. */
  length: number;
  /** Cruise speed in metres per second at Dream difficulty. */
  speed: number;
  obstacles: ObstacleDef[];
}

/** Obstacles whose distance falls within [from, to), sorted near to far. Cheap enough to call when spawning. */
export function obstaclesInRange(level: LevelDef, from: number, to: number): ObstacleDef[] {
  return level.obstacles.filter((o) => o.d >= from && o.d < to).sort((a, b) => a.d - b.d);
}

/** Does a pane cover the camera's flight line? Such a pane must be broken or the player crashes. */
export function blocksCamera(o: ObstacleDef): boolean {
  if (o.kind !== 'pane' || o.w === undefined || o.h === undefined) return false;
  return Math.abs(o.x) < o.w / 2 && Math.abs(o.y - WORLD.cameraHeight) < o.h / 2;
}

/** Authoring checks, run by unit tests over every level file. Returns human-readable problems. */
export function validateLevel(level: LevelDef): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const o of level.obstacles) {
    if (ids.has(o.id)) problems.push(`${o.id}: duplicate id`);
    ids.add(o.id);
    if (o.d < 20) problems.push(`${o.id}: closer than 20 m to the start, no time to react`);
    if (o.d > level.length) problems.push(`${o.id}: past the exit door`);
    const halfW = o.kind === 'pane' ? (o.w ?? 0) / 2 : 0.4;
    if (Math.abs(o.x) + halfW > WORLD.corridorHalfWidth + 0.01) problems.push(`${o.id}: pokes outside the corridor`);
    if (o.kind === 'pane' && (!o.w || !o.h)) problems.push(`${o.id}: pane without a size`);
    if (o.y < 0 || o.y > WORLD.ceiling) problems.push(`${o.id}: outside floor-to-ceiling`);
  }
  return problems;
}
