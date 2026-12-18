import { describe, expect, it } from 'vitest';
import { blocksCamera, obstaclesInRange, validateLevel, type LevelDef } from '../../src/game/levels/LevelManager';
import { level01 } from '../../src/data/levels/level01';

const ALL_LEVELS: LevelDef[] = [level01];

describe('level data', () => {
  for (const level of ALL_LEVELS) {
    it(`${level.id} passes authoring checks`, () => {
      expect(validateLevel(level)).toEqual([]);
    });
  }

  it('foundation level 1 can be flown through without a projectile system', () => {
    expect(level01.obstacles.filter(blocksCamera)).toEqual([]);
  });

  it('returns obstacles in a range, nearest first', () => {
    const got = obstaclesInRange(level01, 75, 125).map((o) => o.id);
    expect(got).toEqual(['p1', 'p2', 'c4', 'p3']);
  });

  it('flags common authoring mistakes', () => {
    const bad: LevelDef = {
      id: 'bad',
      name: 'bad',
      world: 'city',
      length: 100,
      speed: 10,
      obstacles: [
        { id: 'a', kind: 'pane', d: 5, x: 0, y: 2, w: 2, h: 2 },
        { id: 'a', kind: 'crystal', d: 150, x: 3.3, y: 2 },
      ],
    };
    const problems = validateLevel(bad).join('\n');
    expect(problems).toMatch(/closer than 20 m/);
    expect(problems).toMatch(/duplicate id/);
    expect(problems).toMatch(/past the exit door/);
    expect(problems).toMatch(/outside the corridor/);
  });
});
