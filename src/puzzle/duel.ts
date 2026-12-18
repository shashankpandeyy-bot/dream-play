import { arrive, canTurn, explore, getConfig, moveMech, nextIndex, tracePath, type MechChange } from './rules';
import { distance } from './solver';
import type { LevelDef } from './types';

/**
 * Dream Duel: two dreamers on one board, taking turns. A turn is either a walk of up to
 * DUEL_STEPS tiles or one turn of a handle. A mechanism that just moved is locked for the next
 * turn, so a rival cannot simply undo your move. First to the door wins; after the turn limit
 * the dreamer fewer moves from the door wins.
 */

export const DUEL_STEPS = 3;
export const DUEL_TURN_LIMIT = 30;

export interface DuelState {
  pos: [string, string];
  mechs: number[];
  turn: 0 | 1;
  moves: number;
  /** Mechanism that moved last turn and cannot be turned now, or -1. */
  lock: number;
  /** -1 playing, 0 or 1 the winner, 2 a draw. */
  winner: -1 | 0 | 1 | 2;
}

export type DuelAction = { t: 'walk'; tile: string; path: string[] } | { t: 'turn'; mech: number };

export interface DuelResult {
  state: DuelState;
  change?: MechChange;
  path?: string[];
}

export function initialDuel(level: LevelDef): DuelState {
  return {
    pos: [level.start, level.start2 ?? level.start],
    mechs: level.mechs.map((m) => m.start ?? 0),
    turn: 0,
    moves: 0,
    lock: -1,
    winner: -1,
  };
}

/** Fewest turns for one dreamer to reach the door, ignoring the rival. */
export function duelDistance(level: LevelDef, pos: string, mechs: number[]) {
  return distance(level, { player: pos, mechs }, DUEL_STEPS);
}

export function duelActions(level: LevelDef, s: DuelState): DuelAction[] {
  if (s.winner !== -1) return [];
  const me = s.turn;
  const opp = 1 - me;
  const out: DuelAction[] = [];
  const prev = explore(getConfig(level, s.mechs), s.pos[me], DUEL_STEPS, s.pos[opp]);
  for (const tile of prev.keys()) if (tile !== s.pos[me]) out.push({ t: 'walk', tile, path: tracePath(prev, tile)! });
  level.mechs.forEach((m, mi) => {
    if (!canTurn(m) || mi === s.lock) return;
    const r = moveMech(level, s.pos, s.mechs, mi, nextIndex(m, s.mechs[mi]));
    if (Array.isArray(r)) out.push({ t: 'turn', mech: mi });
  });
  return out;
}

function judge(level: LevelDef, s: DuelState): DuelState['winner'] {
  if (s.pos[0] === level.goal) return 0;
  if (s.pos[1] === level.goal) return 1;
  if (s.moves < DUEL_TURN_LIMIT) return -1;
  const d0 = duelDistance(level, s.pos[0], s.mechs);
  const d1 = duelDistance(level, s.pos[1], s.mechs);
  return d0 < d1 ? 0 : d1 < d0 ? 1 : 2;
}

export function applyDuel(level: LevelDef, s: DuelState, a: DuelAction): DuelResult {
  const me = s.turn;
  const opp = 1 - me;
  let mechs = s.mechs;
  const pos: [string, string] = [s.pos[0], s.pos[1]];
  let change: MechChange | undefined;
  let lock = -1;
  if (a.t === 'walk') {
    const r = arrive(level, { player: pos[me], mechs }, a.path, [pos[opp]]);
    pos[me] = r.state.player;
    mechs = r.state.mechs;
    if (r.plate) {
      change = r.plate;
      lock = r.plate.mech;
    }
  } else {
    const to = nextIndex(level.mechs[a.mech], mechs[a.mech]);
    const r = moveMech(level, pos, mechs, a.mech, to);
    if (Array.isArray(r)) {
      change = { mech: a.mech, from: mechs[a.mech], to };
      mechs = r;
      lock = a.mech;
    }
  }
  const next: DuelState = { pos, mechs, turn: opp as 0 | 1, moves: s.moves + 1, lock, winner: -1 };
  next.winner = judge(level, next);
  return { state: next, change, path: a.t === 'walk' ? a.path : undefined };
}

/* ------------------------------------------------------------------ Echo, the rival AI */

export interface EchoBrain {
  /** 0 (sleepy) … 1 (lucid). Sets search depth, noise and blunder rate. */
  skill: number;
  rng: () => number;
}

const CAP = 25;

function evaluate(level: LevelDef, s: DuelState, me: number): number {
  if (s.winner === me) return 1000 - s.moves;
  if (s.winner === 1 - me) return -1000 + s.moves;
  if (s.winner === 2) return 0;
  const mine = Math.min(CAP, duelDistance(level, s.pos[me], s.mechs));
  const theirs = Math.min(CAP, duelDistance(level, s.pos[1 - me], s.mechs));
  // Being on the move is worth about half a turn.
  const tempo = s.turn === me ? 0.5 : -0.5;
  return theirs - mine + tempo;
}

export interface EchoChoice {
  action: DuelAction;
  /** What Echo "thought" – shown in the duel feed. */
  thought: string;
}

export function echoChoose(level: LevelDef, s: DuelState, brain: EchoBrain): EchoChoice | null {
  const me = s.turn;
  const actions = duelActions(level, s);
  if (!actions.length) return null;
  if (brain.rng() < (1 - brain.skill) * 0.12) {
    const action = actions[Math.floor(brain.rng() * actions.length)];
    return { action, thought: 'Echo is daydreaming…' };
  }
  const deep = brain.skill >= 0.4;
  // A sharp Echo also checks its own follow-up (3 plies) when the board is small enough to stay instant.
  const deeper = brain.skill >= 0.85 && actions.length * actions.length <= 400;
  let best: DuelAction = actions[0];
  let bestScore = -Infinity;
  let bestReason = '';
  for (const a of actions) {
    const r = applyDuel(level, s, a).state;
    let score: number;
    let reason = '';
    if (r.winner !== -1 || !deep) score = evaluate(level, r, me);
    else {
      score = Infinity;
      for (const b of duelActions(level, r)) {
        const rb = applyDuel(level, r, b).state;
        let v = evaluate(level, rb, me);
        if (deeper && rb.winner === -1) {
          let mine = -Infinity;
          for (const c of duelActions(level, rb)) mine = Math.max(mine, evaluate(level, applyDuel(level, rb, c).state, me));
          if (mine > -Infinity) v = mine;
        }
        if (v < score) score = v;
      }
      if (score === Infinity) score = evaluate(level, r, me);
    }
    if (a.t === 'turn') {
      const before = Math.min(CAP, duelDistance(level, s.pos[1 - me], s.mechs));
      const after = Math.min(CAP, duelDistance(level, r.pos[1 - me], r.mechs));
      reason = after > before ? 'Echo blocks your path.' : 'Echo opens a way forward.';
    } else reason = r.winner === me ? 'Echo dives for the door!' : 'Echo moves closer.';
    score += (brain.rng() - 0.5) * (1 - brain.skill) * 2;
    if (score > bestScore) {
      bestScore = score;
      best = a;
      bestReason = reason;
    }
  }
  return { action: best, thought: bestReason };
}

/** Echo's strength for a player rating 0–100, so duels stay close. */
export function echoSkillFor(
  rating: number,
  setting: 'adaptive' | 'easy' | 'hard',
  tier: 'beginner' | 'intermediate' | 'pro' = 'beginner',
) {
  if (setting === 'easy') return 0.3;
  if (setting === 'hard') return 1;
  // Adaptive Echo starts as a real threat and is near-perfect against strong players.
  const adaptive = Math.max(0.45, Math.min(0.98, 0.45 + rating / 160));
  // The story difficulty sets a floor: sharp from the start on Intermediate, flawless on Pro.
  if (tier === 'pro') return 1;
  if (tier === 'intermediate') return Math.max(0.8, adaptive);
  return adaptive;
}
