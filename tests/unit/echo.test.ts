import { describe, expect, it } from 'vitest';
import { applyDuel, echoChoose, echoSkillFor, initialDuel, DUEL_TURN_LIMIT, duelDistance } from '../../src/puzzle/duel';
import { DUELS } from '../../src/puzzle/levels';

/** Small seeded generator so the duels replay the same way every run. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Plays one duel between two Echo brains; returns 0, 1 or 2 (draw). */
function play(levelIndex: number, skills: [number, number], seed: number) {
  const level = DUELS[levelIndex];
  const rng = seeded(seed);
  let s = initialDuel(level);
  for (let i = 0; i < DUEL_TURN_LIMIT + 2 && s.winner === -1; i++) {
    const choice = echoChoose(level, s, { skill: skills[s.turn], rng });
    if (!choice) break;
    s = applyDuel(level, s, choice.action).state;
  }
  if (s.winner !== -1) return s.winner;
  const d0 = duelDistance(level, s.pos[0], s.mechs);
  const d1 = duelDistance(level, s.pos[1], s.mechs);
  return d0 < d1 ? 0 : d1 < d0 ? 1 : 2;
}

describe('Echo difficulty', () => {
  it('adaptive Echo is a real threat from the start and near-perfect against strong players', () => {
    expect(echoSkillFor(0, 'adaptive')).toBeGreaterThanOrEqual(0.45);
    expect(echoSkillFor(100, 'adaptive')).toBeGreaterThan(0.9);
    expect(echoSkillFor(50, 'hard')).toBe(1);
    expect(echoSkillFor(50, 'easy')).toBeLessThan(echoSkillFor(0, 'adaptive'));
  });

  it('a sharp Echo beats a sleepy Echo in most duels', () => {
    let sharp = 0;
    let sleepy = 0;
    DUELS.forEach((_, li) => {
      for (let g = 0; g < 6; g++) {
        // Alternate who moves first so neither side gets the tempo every time.
        const sharpSeat = g % 2;
        const skills: [number, number] = sharpSeat === 0 ? [1, 0.3] : [0.3, 1];
        const w = play(li, skills, 1000 + li * 31 + g);
        if (w === sharpSeat) sharp++;
        else if (w === 1 - sharpSeat) sleepy++;
      }
    });
    // Short arenas give the first mover a real edge, so this asks for a clear majority, not a sweep.
    expect(sharp).toBeGreaterThan(sleepy);
    expect(sharp / Math.max(1, sharp + sleepy)).toBeGreaterThanOrEqual(0.6);
  });
});
