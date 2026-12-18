import type { Axis, GameState, LensDef, LevelDef, MechDef, TileDef, TileKind, Vec } from './types';

/**
 * Puzzle rules. Pure functions over (level, state): no three.js, no React.
 *
 * The camera looks down the (1,1,1) diagonal with an orthographic lens, so two points that
 * differ by k·(1,1,1) land on the same pixel. That is the illusion: two flat tiles are joined
 * when they *look* joined, i.e. when q − p = e + k·(1,1,1) for a horizontal unit step e, and
 * the tile nearer the camera is the higher one (so it is drawn on top and the seam is hidden).
 */

export interface Placed {
  id: string;
  pos: Vec;
  kind: TileKind;
  dir?: Vec;
  group?: string;
}

export interface Config {
  key: string;
  placed: Map<string, Placed>;
  solid: Set<string>;
  walkable: Set<string>;
  adj: Map<string, string[]>;
  /** Pairs "a|b" (sorted) joined only by perspective. */
  illusions: Set<string>;
}

export type Blocked = 'hold' | 'crush' | 'gone' | 'fixed';

export const k3 = (v: readonly number[]) => `${v[0]},${v[1]},${v[2]}`;
export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const add = (a: readonly number[], b: readonly number[]): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: readonly number[], b: readonly number[]): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: readonly number[], s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
const UP: Vec = [0, 1, 0];
/** Horizontal steps; the first two point toward the camera. */
const STEPS: Vec[] = [
  [1, 0, 0],
  [0, 0, 1],
  [-1, 0, 0],
  [0, 0, -1],
];

/** Rotate an integer vector by q quarter turns (right-handed, matching three.js rotation). */
export function rotQ(v: readonly number[], axis: Axis, q: number): Vec {
  let [x, y, z] = v;
  const n = ((q % 4) + 4) % 4;
  for (let i = 0; i < n; i++) {
    if (axis === 'y') [x, y, z] = [z, y, -x];
    else if (axis === 'x') [x, y, z] = [x, -z, y];
    else [x, y, z] = [-y, x, z];
  }
  return [x + 0, y + 0, z + 0];
}

/** Screen-equivalence key: every point on a (1,1,1) line shares it. */
const canon = (p: readonly number[]) => `${p[0] - p[1]},${p[2] - p[1]}`;

interface LevelIndex {
  mechIndex: Map<string, number>;
  plateByTile: Map<string, number>;
  configs: Map<string, Config>;
}
const indexCache = new WeakMap<LevelDef, LevelIndex>();

export function levelIndex(level: LevelDef): LevelIndex {
  let ix = indexCache.get(level);
  if (!ix) {
    const mechIndex = new Map(level.mechs.map((m, i) => [m.id, i] as const));
    const plateByTile = new Map<string, number>();
    for (const p of level.plates ?? []) {
      const mi = mechIndex.get(p.target);
      if (mi !== undefined) plateByTile.set(p.tile, mi);
    }
    ix = { mechIndex, plateByTile, configs: new Map() };
    indexCache.set(level, ix);
  }
  return ix;
}

export function lensSize(m: LensDef, idx: number) {
  return m.sizes[idx] ?? m.sizes[0];
}

/** Top tiles of a lens block at a size. Ids are `${lens}:${i}:${k}`. */
export function lensTops(m: LensDef, size: number): Placed[] {
  const out: Placed[] = [];
  for (let i = 0; i < size; i++)
    for (let k = 0; k < size; k++)
      out.push({
        id: `${m.id}:${i}:${k}`,
        pos: [m.anchor[0] + i * m.grow[0], m.anchor[1] + size - 1, m.anchor[2] + k * m.grow[1]],
        kind: 'block',
        group: m.id,
      });
  return out;
}

function placeTile(level: LevelDef, t: TileDef, mechs: readonly number[]): Placed {
  const kind = t.kind ?? 'block';
  let pos: Vec = [t.at[0], t.at[1], t.at[2]];
  let dir: Vec | undefined = t.dir ? [t.dir[0], t.dir[1], t.dir[2]] : undefined;
  if (t.group) {
    const mi = levelIndex(level).mechIndex.get(t.group);
    const m = mi === undefined ? undefined : level.mechs[mi];
    if (m && mi !== undefined) {
      if (m.type === 'rotator') {
        const q = m.states[mechs[mi]] ?? 0;
        pos = add(m.pivot, rotQ(sub(t.at, m.pivot), m.axis, q));
        if (dir) dir = rotQ(dir, m.axis, q);
      } else if (m.type === 'slider') {
        pos = add(t.at, mul(m.step, mechs[mi]));
      }
    }
  }
  return { id: t.id, pos, kind, dir, group: t.group };
}

export function getConfig(level: LevelDef, mechs: readonly number[]): Config {
  const ix = levelIndex(level);
  const key = mechs.join(',');
  const hit = ix.configs.get(key);
  if (hit) return hit;

  const placed = new Map<string, Placed>();
  const solid = new Set<string>();
  for (const t of level.tiles) {
    const p = placeTile(level, t, mechs);
    placed.set(p.id, p);
    solid.add(k3(p.pos));
  }
  level.mechs.forEach((m, mi) => {
    if (m.type !== 'lens') return;
    const s = lensSize(m, mechs[mi]);
    for (let i = 0; i < s; i++)
      for (let j = 0; j < s; j++)
        for (let k = 0; k < s; k++)
          solid.add(k3([m.anchor[0] + i * m.grow[0], m.anchor[1] + j, m.anchor[2] + k * m.grow[1]]));
    for (const top of lensTops(m, s)) placed.set(top.id, top);
  });

  const walkable = new Set<string>();
  const blockAt = new Map<string, Placed>();
  const stairAt = new Map<string, Placed>();
  const byCanon = new Map<string, Placed[]>();
  for (const p of placed.values()) {
    if (p.kind === 'solid' || solid.has(k3(add(p.pos, UP)))) continue;
    walkable.add(p.id);
    if (p.kind === 'stair') stairAt.set(k3(p.pos), p);
    else {
      blockAt.set(k3(p.pos), p);
      const c = canon(p.pos);
      const list = byCanon.get(c);
      if (list) list.push(p);
      else byCanon.set(c, [p]);
    }
  }

  const adjSet = new Map<string, Set<string>>();
  const illusions = new Set<string>();
  const link = (a: string, b: string, illusion: boolean) => {
    if (a === b) return;
    let sa = adjSet.get(a);
    if (!sa) adjSet.set(a, (sa = new Set()));
    let sb = adjSet.get(b);
    if (!sb) adjSet.set(b, (sb = new Set()));
    sa.add(b);
    sb.add(a);
    if (illusion) illusions.add(pairKey(a, b));
  };
  const allowIllusions = level.illusions !== false;
  // A top face is hidden when any cube sits on its line of sight toward the camera.
  const visible = (p: Placed) => {
    for (let k = 1; k <= 12; k++) if (solid.has(k3(add(p.pos, [k, k, k])))) return false;
    return true;
  };

  for (const p of blockAt.values()) {
    const pv = visible(p);
    STEPS.forEach((e, si) => {
      const next = add(p.pos, e);
      const towardCamera = si < 2;
      for (const q of byCanon.get(canon(next)) ?? []) {
        const k = q.pos[1] - next[1];
        if (k === 0) link(p.id, q.id, false);
        else if (allowIllusions && pv && (towardCamera ? k > 0 : k < 0) && visible(q)) link(p.id, q.id, true);
      }
    });
  }
  for (const s of stairAt.values()) {
    const d = s.dir ?? [1, 0, 0];
    const upBlock = blockAt.get(k3(add(s.pos, d)));
    if (upBlock) link(s.id, upBlock.id, false);
    const upStair = stairAt.get(k3(add(add(s.pos, d), UP)));
    if (upStair && k3(upStair.dir ?? []) === k3(d)) link(s.id, upStair.id, false);
    const downBlock = blockAt.get(k3(sub(sub(s.pos, d), UP)));
    if (downBlock) link(s.id, downBlock.id, false);
  }

  const adj = new Map<string, string[]>();
  for (const id of walkable) adj.set(id, [...(adjSet.get(id) ?? [])].sort());
  const cfg: Config = { key, placed, solid, walkable, adj, illusions };
  ix.configs.set(key, cfg);
  return cfg;
}

/**
 * Breadth-first walk from `from`, at most `maxSteps` tiles, never entering `avoid`.
 * Returns each reached tile's predecessor (the start maps to itself).
 */
export function explore(cfg: Config, from: string, maxSteps = Infinity, avoid?: string): Map<string, string> {
  const prev = new Map<string, string>([[from, from]]);
  if (!cfg.walkable.has(from)) return prev;
  let frontier = [from];
  for (let depth = 0; depth < maxSteps && frontier.length; depth++) {
    const next: string[] = [];
    for (const cur of frontier)
      for (const n of cfg.adj.get(cur) ?? []) {
        if (prev.has(n) || n === avoid) continue;
        prev.set(n, cur);
        next.push(n);
      }
    frontier = next;
  }
  return prev;
}

export function tracePath(prev: Map<string, string>, to: string): string[] | null {
  if (!prev.has(to)) return null;
  const path = [to];
  let c = to;
  while (prev.get(c) !== c) {
    c = prev.get(c)!;
    path.push(c);
  }
  return path.reverse();
}

/** Shortest walk from `from` to `to`, or null. Includes both ends. */
export function pathTo(cfg: Config, from: string, to: string, maxSteps = Infinity, avoid?: string): string[] | null {
  if (!cfg.walkable.has(to)) return null;
  return tracePath(explore(cfg, from, maxSteps, avoid), to);
}

export function reachable(cfg: Config, from: string): string[] {
  return [...explore(cfg, from).keys()];
}

export function nextIndex(m: MechDef, idx: number): number {
  const n = m.type === 'rotator' ? m.states.length : m.type === 'slider' ? m.positions : m.sizes.length;
  return (idx + 1) % n;
}

export interface MechChange {
  mech: number;
  from: number;
  to: number;
}

/** Move mechanism `mi` to position `to` with these players on the board, if nobody would be hurt. */
export function moveMech(
  level: LevelDef,
  players: readonly string[],
  mechs: readonly number[],
  mi: number,
  to: number,
): number[] | { blocked: Blocked } {
  const m = level.mechs[mi];
  const cur = getConfig(level, mechs);
  if (m.type === 'rotator' && m.axis !== 'y')
    for (const p of players) if (cur.placed.get(p)?.group === m.id) return { blocked: 'hold' };
  const next = mechs.slice();
  next[mi] = to;
  const cfg = getConfig(level, next);
  for (const p of players) {
    if (!cfg.placed.has(p)) return { blocked: 'gone' };
    if (!cfg.walkable.has(p)) return { blocked: 'crush' };
  }
  return next;
}

export function canTurn(m: MechDef) {
  return !!m.handle;
}

/** Tap a handle. `others` are other players standing on the board (duels). */
export function turn(
  level: LevelDef,
  st: GameState,
  mi: number,
  others: readonly string[] = [],
): { state: GameState; change: MechChange } | { blocked: Blocked } {
  const m = level.mechs[mi];
  if (!m || !canTurn(m)) return { blocked: 'fixed' };
  const to = nextIndex(m, st.mechs[mi]);
  const r = moveMech(level, [st.player, ...others], st.mechs, mi, to);
  if (!Array.isArray(r)) return r;
  return { state: { player: st.player, mechs: r }, change: { mech: mi, from: st.mechs[mi], to } };
}

export interface WalkResult {
  state: GameState;
  path: string[];
  plate?: MechChange;
  plateBlocked?: Blocked;
}

/** Arrive at the end of `path`. Stopping on a plate advances its mechanism. */
export function arrive(level: LevelDef, st: GameState, path: string[], others: readonly string[] = []): WalkResult {
  const tile = path[path.length - 1];
  const state: GameState = { player: tile, mechs: st.mechs };
  const mi = levelIndex(level).plateByTile.get(tile);
  if (mi === undefined) return { state, path };
  const to = nextIndex(level.mechs[mi], st.mechs[mi]);
  const r = moveMech(level, [tile, ...others], st.mechs, mi, to);
  if (!Array.isArray(r)) return { state, path, plateBlocked: r.blocked };
  return { state: { player: tile, mechs: r }, path, plate: { mech: mi, from: st.mechs[mi], to } };
}

/** Walk to a tile (one move). */
export function walk(level: LevelDef, st: GameState, tile: string): WalkResult | null {
  if (tile === st.player) return null;
  const path = pathTo(getConfig(level, st.mechs), st.player, tile);
  return path ? arrive(level, st, path) : null;
}

export function isWon(level: LevelDef, st: GameState) {
  return st.player === level.goal;
}
