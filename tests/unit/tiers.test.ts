import { describe, expect, it } from 'vitest';
import { defaultProfile, isUnlocked, migrateProfile, recommendLevel, starsFor, tierStars } from '../../src/game/profile';
import { echoSkillFor } from '../../src/puzzle/duel';
import { PACKS, TIERS, tierOfLevel } from '../../src/puzzle/tiers';
import { levelBounds } from '../../src/scene/bounds';

const result = (levelId: string, par: number, moves: number, hints = 0) => ({
  levelId,
  par,
  moves,
  hints,
  seconds: 30,
  undos: 0,
});

describe('difficulty tiers', () => {
  it('has three packs of 12 dreams with unique ids across the game', () => {
    expect(TIERS.map((t) => t.id)).toEqual(['beginner', 'intermediate', 'pro']);
    const ids = new Set<string>();
    for (const t of TIERS) {
      expect(PACKS[t.id]).toHaveLength(12);
      for (const l of PACKS[t.id]) {
        expect(ids.has(l.id)).toBe(false);
        ids.add(l.id);
        expect(tierOfLevel(l.id)).toBe(t.id);
      }
    }
  });

  it('unlocks and recommends dreams within one pack', () => {
    const p = defaultProfile();
    const [b0] = PACKS.beginner;
    p.stars[b0.id] = 3;
    expect(isUnlocked(p, 1, 'beginner')).toBe(true);
    // Beginner progress does not open Intermediate dream 2.
    expect(isUnlocked(p, 1, 'intermediate')).toBe(false);
    expect(isUnlocked(p, 0, 'pro')).toBe(true);
    expect(recommendLevel(p, 'beginner')).toBe(1);
    expect(recommendLevel(p, 'pro')).toBe(0);
    expect(tierStars(p, 'beginner')).toBe(3);
    expect(tierStars(p, 'intermediate')).toBe(0);
  });

  it('asks more for stars as the tier rises', () => {
    const b = PACKS.beginner[11].id;
    const i = PACKS.intermediate[11].id;
    const pr = PACKS.pro[11].id;
    // One move over a par of 12: still 3 stars on Beginner, 2 on Intermediate and Pro.
    expect(starsFor(result(b, 12, 13))).toBe(3);
    expect(starsFor(result(i, 12, 13))).toBe(2);
    expect(starsFor(result(pr, 12, 13))).toBe(2);
    // Three over par: Pro drops to 1 star.
    expect(starsFor(result(pr, 12, 15))).toBe(1);
    expect(starsFor(result(i, 12, 12))).toBe(3);
  });

  it('keeps the chosen tier through a save and defaults old saves to Beginner', () => {
    const p = defaultProfile();
    p.tier = 'pro';
    expect(migrateProfile(JSON.parse(JSON.stringify(p))).tier).toBe('pro');
    const old: Record<string, unknown> = { ...defaultProfile() };
    delete old.tier;
    expect(migrateProfile(old).tier).toBe('beginner');
    expect(migrateProfile({ ...old, tier: 'legendary' }).tier).toBe('beginner');
  });

  it('frames every story board big enough to tap on a phone', () => {
    // A 390×844 phone in portrait, minus the story HUD padding in Stage.tsx (top 150, bottom 310, sides 16).
    const w = 390 - 32;
    const h = 844 - 150 - 310;
    for (const t of TIERS)
      for (const l of PACKS[t.id]) {
        const b = levelBounds(l);
        const pxPerUnit = Math.min(w / (b.u1 - b.u0), h / (b.v1 - b.v0));
        expect(pxPerUnit, l.id).toBeGreaterThanOrEqual(22);
      }
  });

  it('makes Echo sharper on higher tiers', () => {
    expect(echoSkillFor(0, 'adaptive', 'intermediate')).toBeGreaterThanOrEqual(0.8);
    expect(echoSkillFor(0, 'adaptive', 'pro')).toBe(1);
    expect(echoSkillFor(0, 'adaptive', 'beginner')).toBeLessThan(0.8);
  });
});
