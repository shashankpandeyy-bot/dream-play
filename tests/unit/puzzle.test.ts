import { describe, expect, it } from 'vitest';
import { DUELS, STORY } from '../../src/puzzle/levels';
import { PACKS } from '../../src/puzzle/tiers';

/** Every story pack (Beginner, Intermediate, Pro) and both duel arenas. */
const ALL_STORY = [...PACKS.beginner, ...PACKS.intermediate, ...PACKS.pro];
const ALL_LEVELS = [...ALL_STORY, ...DUELS];
import { getConfig, k3, pathTo, rotQ, walk } from '../../src/puzzle/rules';
import { describe as say, neighbors, solve, stateKey } from '../../src/puzzle/solver';
import { initialState, type GameState, type LevelDef } from '../../src/puzzle/types';

/** Every configuration the player can actually reach. */
function reachableStates(level: LevelDef, from: GameState = initialState(level)) {
  const seen = new Map<string, GameState>([[stateKey(from), from]]);
  const queue = [from];
  for (let i = 0; i < queue.length && seen.size < 20000; i++)
    for (const [, ns] of neighbors(level, queue[i])) {
      const k = stateKey(ns);
      if (!seen.has(k)) {
        seen.set(k, ns);
        queue.push(ns);
      }
    }
  return [...seen.values()];
}

describe('rules', () => {
  it('rotates like three.js', () => {
    expect(rotQ([1, 0, 0], 'y', 1)).toEqual([0, 0, -1]);
    expect(rotQ([0, 1, 0], 'x', 1)).toEqual([0, 0, 1]);
    expect(rotQ([0, 1, 0], 'z', 3)).toEqual([1, 0, 0]);
  });
});

describe.each(ALL_LEVELS.map((l) => [l.id, l] as const))('level %s', (_, level) => {
  it('is well formed', () => {
    const ids = level.tiles.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cfg = getConfig(level, initialState(level).mechs);
    expect(cfg.walkable.has(level.start)).toBe(true);
    if (level.start2) expect(cfg.walkable.has(level.start2)).toBe(true);
    expect(cfg.placed.has(level.goal)).toBe(true);
    for (const m of level.mechs) {
      const driven = (level.plates ?? []).some((p) => p.target === m.id);
      expect(!!m.handle || driven, `${m.id} can never move`).toBe(true);
    }
  });

  it('never stacks two tiles in one place', () => {
    for (const s of reachableStates(level)) {
      const cfg = getConfig(level, s.mechs);
      const seen = new Set<string>();
      for (const p of cfg.placed.values()) {
        if (p.id.includes(':')) continue;
        const key = k3(p.pos);
        expect(seen.has(key), `overlap at ${key} in ${s.mechs}`).toBe(false);
        seen.add(key);
      }
    }
  });
});

describe('story levels', () => {
  it.each(ALL_STORY.map((l) => [l.id, l] as const))('%s is solvable', (_, level) => {
    const plan = solve(level);
    expect(plan).not.toBeNull();
    const cfg0 = getConfig(level, initialState(level).mechs);
    // Not solvable by one walk unless it is the tutorial.
    if (level.id !== 'c1') expect(pathTo(cfg0, level.start, level.goal)).toBeNull();
    const st = reachableStates(level).length;
    console.log(
      `${level.id} ${level.name}: par ${plan!.length}, ${st} states, illusions ${[...cfg0.illusions].join(' ')}\n   ` +
        plan!.map((a) => say(level, a) + (a.t === 'walk' ? ` (${a.tile})` : '')).join(' → '),
    );
  });

  it('a walk follows the solver plan to the door', () => {
    for (const level of ALL_STORY) {
      let s = initialState(level);
      for (const a of solve(level)!) {
        if (a.t === 'walk') s = walk(level, s, a.tile)!.state;
        else s = neighbors(level, s).find(([b]) => b.t === 'turn' && b.mech === a.mech)![1];
      }
      expect(s.player).toBe(level.goal);
    }
  });
});

describe('duels', () => {
  it.each(DUELS.map((l) => [l.id, l] as const))('%s is fair and solvable from both starts', (_, level) => {
    const a = solve(level, initialState(level), 3);
    const b = solve(level, { player: level.start2!, mechs: initialState(level).mechs }, 3);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(a!.length).toBe(b!.length);
    console.log(`${level.id}: ${a!.length} turns each`);
  });
});
