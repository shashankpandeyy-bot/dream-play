import { STORY } from './levels';
import type { LevelDef } from './types';

/**
 * Intermediate pack: 12 dreams, 4 per world, harder than the Beginner story.
 * Placeholder: a copy of the Beginner levels until the level designer fills it.
 */
export const INTERMEDIATE: LevelDef[] = STORY.map((l) => ({ ...l, id: `i${l.id}` }));
