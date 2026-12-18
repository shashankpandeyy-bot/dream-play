import { STORY } from './levels';
import type { LevelDef } from './types';

/**
 * Pro pack: 12 dreams, 4 per world, the hardest in the game. No hints in Pro.
 * Placeholder: a copy of the Beginner levels until the level designer fills it.
 */
export const PRO: LevelDef[] = STORY.map((l) => ({ ...l, id: `p${l.id}` }));
