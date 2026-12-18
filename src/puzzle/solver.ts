import { arrive, explore, getConfig, isWon, levelIndex, tracePath, turn } from './rules';
import type { Action, GameState, LevelDef } from './types';
import { initialState } from './types';

/**
 * Breadth-first search over (where Mira stands, every mechanism's position). One tap is one
 * move: walking anywhere reachable (or up to `maxWalk` tiles in duels), or turning one handle.
 * The answer is the fewest moves. Levels are small (a few thousand states at most), so this
 * runs in milliseconds and the hint system, the coach and the duel AI all call it freely.
 */

export const stateKey = (s: GameState) => `${s.player}|${s.mechs.join(',')}`;

export function neighbors(level: LevelDef, s: GameState, maxWalk = Infinity): Array<[Action, GameState]> {
  const out: Array<[Action, GameState]> = [];
  const prev = explore(getConfig(level, s.mechs), s.player, maxWalk);
  for (const tile of prev.keys()) {
    if (tile === s.player) continue;
    out.push([{ t: 'walk', tile }, arrive(level, s, tracePath(prev, tile)!).state]);
  }
  level.mechs.forEach((_, mi) => {
    const r = turn(level, s, mi);
    if (!('blocked' in r)) out.push([{ t: 'turn', mech: mi }, r.state]);
  });
  return out;
}

const solveCache = new WeakMap<LevelDef, Map<string, Action[] | null>>();
const exploredCache = new Map<string, number>();

/** How many states the most recent search looked at (shown by the hint system). */
export const lastSolveStats = { explored: 0 };

export function solve(
  level: LevelDef,
  from: GameState = initialState(level),
  maxWalk = Infinity,
  limit = 60000,
): Action[] | null {
  let cache = solveCache.get(level);
  if (!cache) solveCache.set(level, (cache = new Map()));
  const sk = stateKey(from);
  const cacheKey = `${maxWalk}#${sk}`;
  const hit = cache.get(cacheKey);
  if (hit !== undefined) {
    lastSolveStats.explored = exploredCache.get(`${level.id}#${cacheKey}`) ?? 1;
    return hit;
  }
  if (isWon(level, from)) return [];

  const prev = new Map<string, [string, Action]>();
  const states = new Map<string, GameState>([[sk, from]]);
  const queue = [sk];
  let found: string | null = null;
  for (let qi = 0; qi < queue.length && !found && states.size < limit; qi++) {
    const key = queue[qi];
    for (const [a, ns] of neighbors(level, states.get(key)!, maxWalk)) {
      const nk = stateKey(ns);
      if (states.has(nk)) continue;
      states.set(nk, ns);
      prev.set(nk, [key, a]);
      if (isWon(level, ns)) {
        found = nk;
        break;
      }
      queue.push(nk);
    }
  }
  let plan: Action[] | null = null;
  if (found) {
    const keys = [found];
    const acts: Action[] = [];
    let k = found;
    while (k !== sk) {
      const [p, a] = prev.get(k)!;
      acts.push(a);
      keys.push(p);
      k = p;
    }
    acts.reverse();
    keys.reverse();
    plan = acts;
    // Every suffix of a shortest plan is itself shortest: remember them for later hints and AI turns.
    for (let i = 1; i < keys.length; i++) {
      cache.set(`${maxWalk}#${keys[i]}`, acts.slice(i));
      exploredCache.set(`${level.id}#${maxWalk}#${keys[i]}`, states.size);
    }
  }
  lastSolveStats.explored = states.size;
  exploredCache.set(`${level.id}#${cacheKey}`, states.size);
  cache.set(cacheKey, plan);
  return plan;
}

/** Fewest moves left from this state (Infinity if stuck). */
export function distance(level: LevelDef, s: GameState, maxWalk = Infinity) {
  const p = solve(level, s, maxWalk);
  return p ? p.length : Infinity;
}

export function par(level: LevelDef) {
  return solve(level)?.length ?? 0;
}

export function sameAction(a: Action, b: Action) {
  if (a.t === 'walk') return b.t === 'walk' && a.tile === b.tile;
  return b.t === 'turn' && a.mech === b.mech;
}

/** Describe an action for hints and the duel feed. */
export function describe(level: LevelDef, a: Action): string {
  if (a.t === 'turn') {
    const m = level.mechs[a.mech];
    if (m.type === 'rotator') return m.axis === 'y' ? 'turn the golden wheel' : 'pull the drawbridge crank';
    if (m.type === 'slider') return 'push the golden lever';
    return `tap the ${m.letter ?? 'toy'} block to change its size`;
  }
  if (a.tile === level.goal) return 'walk to the dream door';
  if (levelIndex(level).plateByTile.has(a.tile)) return 'step on the pink pressure plate';
  if (a.tile.includes(':')) return 'climb onto the toy block';
  const t = level.tiles.find((x) => x.id === a.tile);
  if (t?.group) return 'step onto the moving platform';
  return 'walk to the glowing tile';
}
