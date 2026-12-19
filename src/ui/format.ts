import { starsFor } from '../game/profile';
import type { Tier } from '../puzzle/tiers';
import { DUEL_STEPS } from '../puzzle/duel';
import type { Play, Result } from '../store/gameStore';

/*
 * Words the HUD, the results card and the screen-reader live region share, so they never disagree.
 * Star targets are read back from `starsFor` itself rather than copied, so they follow any rule change.
 */

const probe = (par: number, hints: number, moves: number, tier: Tier = 'beginner') =>
  starsFor({ levelId: '', par, hints, moves, seconds: 0, undos: 0 }, tier);

/** Most moves that still earn `stars` with this many hints, or -1 if no move count can. */
export function movesFor(par: number, hints: number, stars: number, tier: Tier = 'beginner') {
  let best = -1;
  for (let m = 0; m <= par * 4 + 12; m++) if (probe(par, hints, m, tier) >= stars) best = m;
  return best;
}

/** The best star tier still reachable right now, with its move limit. */
export function liveTarget(par: number, hints: number, moves: number, tier: Tier = 'beginner') {
  for (const stars of [3, 2] as const) {
    const limit = movesFor(par, hints, stars, tier);
    if (limit >= 0 && moves <= limit) return { stars, limit };
  }
  return { stars: 1 as const, limit: -1 };
}

/** Stars a dream can still give after one hint, played at par. */
export const hintCap = (par: number, tier: Tier = 'beginner') => probe(par, 1, par, tier);

/** Why a story result missed its third star, in a few words each. */
export function missedReasons(r: Result) {
  if (r.mode !== 'story' || r.stars >= 3) return [];
  const out: string[] = [];
  if (r.hints > 0) out.push(`${r.hints} hint${r.hints > 1 ? 's' : ''} used`);
  const limit = movesFor(r.par, 0, 3, r.tier);
  if (limit >= 0 && r.moves > limit) out.push(`${r.moves - r.par} over par`);
  return out;
}

export function resultTitle(r: Result) {
  if (r.mode === 'story') return r.stars === 3 ? 'Perfect dream!' : 'Dream cleared';
  if (r.winner === 2) return 'A draw';
  if (r.mode === 'echo') return r.winner === 0 ? 'You beat Echo!' : 'Echo wins this time';
  return r.winner === 0 ? 'Mira wins!' : 'Kai wins!';
}

/** One sentence for the live region, e.g. "Perfect dream! 3 of 3 stars. 5 moves, par 5." */
export function resultSummary(r: Result) {
  const t = resultTitle(r);
  const parts = [/[.!?]$/.test(t) ? t : `${t}.`];
  if (r.mode === 'story' || r.mode === 'echo') parts.push(`${r.stars} of 3 stars.`);
  if (r.mode === 'story') {
    parts.push(`${r.moves} move${r.moves === 1 ? '' : 's'}, par ${r.par}.`);
    const why = missedReasons(r);
    if (why.length) parts.push(`Missed a star: ${why.join(', ')}.`);
  } else parts.push(`${r.moves} turns played.`);
  return parts.join(' ');
}

const RULE = `walk up to ${DUEL_STEPS} tiles or move one mechanism`;

/** What the duel banner shows. Keeps the words "Your turn" for the player's turn (e2e relies on it). */
export function duelBanner(mode: Play['mode'], st: { turn: number; winner: number }, thinking: boolean) {
  if (st.winner !== -1) return { head: 'Duel over', rule: '' };
  if (thinking) return { head: 'Echo is thinking…', rule: '' };
  if (mode === 'echo') return st.turn === 0 ? { head: 'Your turn', rule: RULE } : { head: 'Echo’s turn', rule: '' };
  return { head: `${st.turn === 0 ? 'Mira' : 'Kai'}’s turn`, rule: RULE };
}

/** The same moment, worded for the live region. */
export function duelSpeech(play: Play) {
  if (!play.duel) return '';
  const b = duelBanner(play.mode, play.duel.state, play.duel.thinking);
  if (play.mode === 'echo' && play.duel?.state.turn === 0 && b.rule) return `Your move: ${b.rule}.`;
  return b.rule ? `${b.head}: ${b.rule}.` : b.head;
}
