import { describe, expect, it } from 'vitest';
import { PRO } from '../../src/puzzle/levels-pro';
import { lastSolveStats, neighbors, solve, stateKey } from '../../src/puzzle/solver';
import { initialState, type GameState } from '../../src/puzzle/types';

/** Pro difficulty guard rails: long chains, few safe moves, never a soft-lock, and a solve cheap enough for a phone. */
const FLOOR: Record<string, number> = { palace: 16, toys: 20, ruins: 24 };
const EXPLORED_CEILING = 60000;

describe('pro pack', () => {
  it('has 12 levels, 4 per world, with the Pro ids', () => {
    expect(PRO.map((l) => l.id)).toEqual([
      'pc1',
      'pc2',
      'pc3',
      'pc4',
      'pt1',
      'pt2',
      'pt3',
      'pt4',
      'pr1',
      'pr2',
      'pr3',
      'pr4',
    ]);
    for (const w of ['palace', 'toys', 'ruins']) expect(PRO.filter((l) => l.world === w)).toHaveLength(4);
    for (const l of PRO) expect(l.guide?.length, l.id).toBeGreaterThan(0);
  });

  it.each(PRO.map((l) => [l.id, l] as const))('%s is very hard but cheap to solve', (_, level) => {
    const plan = solve(level, initialState(level), Infinity, EXPLORED_CEILING);
    expect(plan).not.toBeNull();
    expect(plan!.length).toBeGreaterThanOrEqual(FLOOR[level.world]);
    expect(lastSolveStats.explored).toBeLessThan(EXPLORED_CEILING);
    // Several mechanisms must be worked, not just one.
    const used = new Set(plan!.filter((a) => a.t === 'turn').map((a) => (a as { mech: number }).mech));
    expect(used.size).toBeGreaterThanOrEqual(2);
  });

  it('never gets easier within a world', () => {
    for (const world of ['palace', 'toys', 'ruins'] as const) {
      const pars = PRO.filter((l) => l.world === world).map((l) => solve(l)!.length);
      for (let i = 1; i < pars.length; i++)
        expect(pars[i], `${world} level ${i + 1}`).toBeGreaterThanOrEqual(pars[i - 1]);
      expect(pars[3], `${world} finale`).toBeGreaterThan(pars[0]);
    }
  });

  it.each(PRO.map((l) => [l.id, l] as const))('%s never traps Mira: the door stays reachable', (_, level) => {
    const start = initialState(level);
    const states = new Map<string, GameState>([[stateKey(start), start]]);
    const back = new Map<string, string[]>();
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const from = stateKey(queue[i]);
      for (const [, ns] of neighbors(level, queue[i])) {
        const k = stateKey(ns);
        const list = back.get(k);
        if (list) list.push(from);
        else back.set(k, [from]);
        if (!states.has(k)) {
          states.set(k, ns);
          queue.push(ns);
        }
      }
    }
    expect(states.size).toBeLessThan(EXPLORED_CEILING);
    const good = new Set([...states].filter(([, s]) => s.player === level.goal).map(([k]) => k));
    const todo = [...good];
    while (todo.length) {
      for (const p of back.get(todo.pop()!) ?? []) {
        if (good.has(p)) continue;
        good.add(p);
        todo.push(p);
      }
    }
    expect(
      [...states.keys()].filter((k) => !good.has(k)),
      `${level.id} soft-locks`,
    ).toEqual([]);
  });
});
