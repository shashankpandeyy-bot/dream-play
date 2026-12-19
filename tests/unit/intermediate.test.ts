import { describe, expect, it } from 'vitest';
import { INTERMEDIATE } from '../../src/puzzle/levels-intermediate';
import { lastSolveStats, neighbors, solve, stateKey } from '../../src/puzzle/solver';
import { initialState, type GameState } from '../../src/puzzle/types';

/**
 * Intermediate pack guard rails. Par is the fewest moves (a walk or one handle turn).
 * Each world has a floor so the pack never slides back to Beginner difficulty.
 */
const WORLD_FLOOR = { palace: 8, toys: 11, ruins: 14 } as const;
const PAR: Record<string, [min: number, max: number]> = {
  ic1: [8, 10],
  ic2: [9, 11],
  ic3: [11, 13],
  ic4: [12, 14],
  it1: [11, 12],
  it2: [12, 14],
  it3: [14, 16],
  it4: [15, 17],
  ir1: [14, 15],
  ir2: [15, 17],
  ir3: [17, 19],
  ir4: [19, 21],
};

/** Hints call the solver live on phones, so a cold solve must stay small. */
const EXPLORED_CEILING = 40000;

const cases = INTERMEDIATE.map((l) => [l.id, l] as const);

describe('intermediate pack', () => {
  it('has 12 story dreams, 4 per world in world order', () => {
    expect(INTERMEDIATE.map((l) => l.id)).toEqual(Object.keys(PAR));
    expect(INTERMEDIATE.map((l) => l.world)).toEqual([
      ...Array(4).fill('palace'),
      ...Array(4).fill('toys'),
      ...Array(4).fill('ruins'),
    ]);
    for (const l of INTERMEDIATE) {
      expect(l.kind).toBe('story');
      expect(l.guide?.[0]).toMatch(/two hints/i);
    }
  });

  it.each(cases)('%s has par above its world floor and a cheap solve', (_, level) => {
    const plan = solve(level, initialState(level), Infinity, 100000);
    expect(plan).not.toBeNull();
    const par = plan!.length;
    expect(par).toBeGreaterThanOrEqual(WORLD_FLOOR[level.world as keyof typeof WORLD_FLOOR]);
    const [min, max] = PAR[level.id];
    expect(par).toBeGreaterThanOrEqual(min);
    expect(par).toBeLessThanOrEqual(max);
    expect(lastSolveStats.explored).toBeLessThan(EXPLORED_CEILING);
  });

  it('never gets easier within a world', () => {
    for (const world of ['palace', 'toys', 'ruins'] as const) {
      const pars = INTERMEDIATE.filter((l) => l.world === world).map((l) => solve(l)!.length);
      for (let i = 1; i < pars.length; i++)
        expect(pars[i], `${world} level ${i + 1}`).toBeGreaterThanOrEqual(pars[i - 1]);
      expect(pars[3], `${world} finale`).toBeGreaterThan(pars[0]);
    }
  });

  it.each(cases)('%s never traps Mira: the door stays reachable', (_, level) => {
    // Build the whole state graph, then walk it backwards from every winning state.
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
    const stuck = [...states.keys()].filter((k) => !good.has(k));
    expect(stuck, `${level.id} soft-locks`).toEqual([]);
  });
});
