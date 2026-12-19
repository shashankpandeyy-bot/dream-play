import { describe, expect, it } from 'vitest';
import { DUELS, STORY } from '../../src/puzzle/levels';
import { lastSolveStats, neighbors, solve, stateKey } from '../../src/puzzle/solver';
import { initialState, type GameState, type LevelDef } from '../../src/puzzle/types';

/**
 * Difficulty guard rails. The solver's par is the fewest moves (a walk or one handle turn);
 * these floors keep the curve from sliding back to "too easy", and the ceilings keep it learnable.
 */
const PAR: Record<string, [min: number, max: number]> = {
  c1: [1, 2],
  c2: [3, 4],
  c3: [5, 6],
  c4: [7, 8],
  t1: [5, 6],
  t2: [7, 9],
  t3: [8, 9],
  t4: [10, 12],
  r1: [7, 9],
  r2: [10, 11],
  r3: [11, 13],
  r4: [14, 16],
};

/** Hints call the solver live on phones, so a cold solve must stay small. */
const EXPLORED_CEILING = 30000;

describe('story difficulty', () => {
  it.each(STORY.map((l) => [l.id, l] as const))('%s has par in its band and a cheap solve', (_, level) => {
    const plan = solve(level, initialState(level), Infinity, 100000);
    expect(plan).not.toBeNull();
    const [min, max] = PAR[level.id];
    expect(plan!.length).toBeGreaterThanOrEqual(min);
    expect(plan!.length).toBeLessThanOrEqual(max);
    expect(lastSolveStats.explored).toBeLessThan(EXPLORED_CEILING);
  });

  it('gets harder within each world', () => {
    for (const world of ['palace', 'toys', 'ruins'] as const) {
      const pars = STORY.filter((l) => l.world === world).map((l) => solve(l)!.length);
      for (let i = 1; i < pars.length; i++)
        expect(pars[i], `${world} level ${i + 1}`).toBeGreaterThanOrEqual(pars[i - 1]);
      expect(pars[3], `${world} finale`).toBeGreaterThan(pars[0]);
    }
  });

  it.each(STORY.map((l) => [l.id, l] as const))('%s never traps Mira: the door stays reachable', (_, level) => {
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

describe('duel difficulty', () => {
  it.each(DUELS.map((l) => [l.id, l] as const))('%s takes each dreamer 6–8 turns', (_, level: LevelDef) => {
    const mechs = initialState(level).mechs;
    for (const player of [level.start, level.start2!]) {
      const turns = solve(level, { player, mechs }, 3)!.length;
      expect(turns).toBeGreaterThanOrEqual(6);
      expect(turns).toBeLessThanOrEqual(8);
      expect(lastSolveStats.explored).toBeLessThan(EXPLORED_CEILING);
    }
  });
});
