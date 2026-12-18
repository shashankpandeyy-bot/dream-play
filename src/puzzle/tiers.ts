import { STORY } from './levels';
import { INTERMEDIATE } from './levels-intermediate';
import { PRO } from './levels-pro';
import type { LevelDef } from './types';

/** The three story difficulties. Each is its own pack of 12 dreams across the 3 worlds. */
export type Tier = 'beginner' | 'intermediate' | 'pro';

export interface TierInfo {
  id: Tier;
  name: string;
  /** A few words for the picker card. */
  tagline: string;
  blurb: string;
  /** Hints Lumi may give in one dream. */
  hints: number;
}

export const TIERS: readonly TierInfo[] = [
  {
    id: 'beginner',
    name: 'Beginner',
    tagline: 'Learn the dream',
    blurb: 'The first 12 dreams. Lumi helps whenever you ask.',
    hints: Infinity,
  },
  {
    id: 'intermediate',
    name: 'Intermediate',
    tagline: 'Patterns and traps',
    blurb: 'Longer routes, decoy paths and mechanisms that must be set in the right order. Two hints per dream.',
    hints: 2,
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'No hints. No mercy.',
    blurb: 'Huge dreams where one wrong turn costs many moves. Lumi stays silent.',
    hints: 0,
  },
];

export const PACKS: Readonly<Record<Tier, readonly LevelDef[]>> = {
  beginner: STORY,
  intermediate: INTERMEDIATE,
  pro: PRO,
};

export const isTier = (v: unknown): v is Tier => v === 'beginner' || v === 'intermediate' || v === 'pro';
export const tierInfo = (t: Tier) => TIERS.find((x) => x.id === t)!;

const tierById = new Map<string, Tier>();
for (const t of TIERS) for (const l of PACKS[t.id]) tierById.set(l.id, t.id);
/** Which pack a story level belongs to (duel arenas and unknown ids count as Beginner). */
export const tierOfLevel = (levelId: string): Tier => tierById.get(levelId) ?? 'beginner';
