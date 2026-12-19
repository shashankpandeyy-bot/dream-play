import { SaveManager } from './systems/SaveManager';
import { PACKS, isTier, tierOfLevel, type Tier } from '../puzzle/tiers';

/*
 * The player's profile and Dream Sense, the adaptive director. Dream Sense is a 0–100 rating
 * learned from how the player solves puzzles (moves against the solver's par, hints, time) and
 * how duels go. It sets how soon Lumi offers hints, how chatty she is, whether reachable tiles
 * glow, and how strong Echo plays.
 */

export type EchoSetting = 'adaptive' | 'easy' | 'hard';

export interface Settings {
  sound: boolean;
  music: boolean;
  dots: boolean;
  echo: EchoSetting;
}

export interface Profile {
  version: 2;
  name: string;
  xp: number;
  shards: number;
  stars: Record<string, number>;
  best: Record<string, number>;
  rating: number;
  solved: number;
  duels: { won: number; lost: number; drawn: number };
  skins: string[];
  skin: string;
  settings: Settings;
  missions: { day: string; progress: Record<string, number>; claimed: string[] };
  intro: boolean;
  /** The story difficulty the player picked last. */
  tier: Tier;
}

export const defaultProfile = (): Profile => ({
  version: 2,
  name: 'Dreamer',
  xp: 0,
  shards: 40,
  stars: {},
  best: {},
  rating: 30,
  solved: 0,
  duels: { won: 0, lost: 0, drawn: 0 },
  skins: ['lilac'],
  skin: 'lilac',
  settings: { sound: true, music: true, dots: true, echo: 'adaptive' },
  missions: { day: '', progress: {}, claimed: [] },
  intro: false,
  tier: 'beginner',
});

const num = (v: unknown, d: number, lo = 0, hi = 1e9) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
const rec = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object')
    for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n)) out[k] = n;
  return out;
};

export function migrateProfile(input: unknown): Profile {
  const base = defaultProfile();
  if (!input || typeof input !== 'object') return base;
  const o = input as Record<string, unknown>;
  if (o.version !== 2) return base;
  const s = (o.settings ?? {}) as Record<string, unknown>;
  const d = (o.duels ?? {}) as Record<string, unknown>;
  const m = (o.missions ?? {}) as Record<string, unknown>;
  const skins = Array.isArray(o.skins) ? o.skins.filter((x): x is string => typeof x === 'string' && x in SKINS) : [];
  if (!skins.includes('lilac')) skins.unshift('lilac');
  return {
    version: 2,
    name: typeof o.name === 'string' && o.name.trim() ? o.name.slice(0, 16) : base.name,
    xp: num(o.xp, 0),
    shards: Math.floor(num(o.shards, base.shards)),
    stars: rec(o.stars),
    best: rec(o.best),
    rating: num(o.rating, base.rating, 0, 100),
    solved: Math.floor(num(o.solved, 0)),
    duels: { won: num(d.won, 0), lost: num(d.lost, 0), drawn: num(d.drawn, 0) },
    skins,
    skin: typeof o.skin === 'string' && skins.includes(o.skin) ? o.skin : 'lilac',
    settings: {
      sound: s.sound !== false,
      music: s.music !== false,
      dots: s.dots !== false,
      echo: s.echo === 'easy' || s.echo === 'hard' ? s.echo : 'adaptive',
    },
    missions: {
      day: typeof m.day === 'string' ? m.day : '',
      progress: rec(m.progress),
      claimed: Array.isArray(m.claimed) ? m.claimed.filter((x): x is string => typeof x === 'string') : [],
    },
    intro: o.intro === true,
    tier: isTier(o.tier) ? o.tier : 'beginner',
  };
}

/* ------------------------------------------------------------------ levels, XP, ranks */

export const xpLevel = (xp: number) => Math.floor(Math.sqrt(xp / 40)) + 1;
export const xpForLevel = (lv: number) => (lv - 1) ** 2 * 40;

export function rank(rating: number) {
  if (rating < 25) return 'Sleepwalker';
  if (rating < 50) return 'Daydreamer';
  if (rating < 75) return 'Lucid Dreamer';
  return 'Dream Architect';
}

export const totalStars = (p: Profile) => Object.values(p.stars).reduce((a, b) => a + b, 0);

/** A level unlocks when the one before it in the same pack is solved. */
export function isUnlocked(p: Profile, index: number, tier: Tier = p.tier) {
  const pack = PACKS[tier];
  return index === 0 || (p.stars[pack[index - 1].id] ?? 0) > 0;
}

/** Stars earned in one pack, out of `pack.length * 3`. */
export const tierStars = (p: Profile, tier: Tier) => PACKS[tier].reduce((a, l) => a + (p.stars[l.id] ?? 0), 0);

/** Dream Sense picks what to play next: the first unsolved level, else the weakest one. */
export function recommendLevel(p: Profile, tier: Tier = p.tier): number {
  const pack = PACKS[tier];
  const first = pack.findIndex((l) => !(p.stars[l.id] > 0));
  if (first >= 0) return first;
  let best = 0;
  pack.forEach((l, i) => {
    if ((p.stars[l.id] ?? 0) < (p.stars[pack[best].id] ?? 0)) best = i;
  });
  return best;
}

/* ------------------------------------------------------------------ the director */

export interface LevelResult {
  levelId: string;
  moves: number;
  par: number;
  hints: number;
  seconds: number;
  undos: number;
}

/**
 * Stars for a cleared dream. The tier comes from the level id unless given.
 * - Beginner: 3 stars with no hints and par plus one spare move per six.
 * - Intermediate: 3 stars only at par with no hints.
 * - Pro: 3 stars only at par; 2 stars within 2 moves of par (Pro has no hints).
 */
export function starsFor(r: LevelResult, tier: Tier = tierOfLevel(r.levelId)) {
  if (tier === 'pro') {
    if (r.hints === 0 && r.moves <= r.par) return 3;
    if (r.hints === 0 && r.moves <= r.par + 2) return 2;
    return 1;
  }
  if (tier === 'intermediate') {
    if (r.hints === 0 && r.moves <= r.par) return 3;
    if (r.hints <= 1 && r.moves <= Math.ceil(r.par * 1.25) + 1) return 2;
    return 1;
  }
  if (r.hints === 0 && r.moves <= r.par + Math.floor(r.par / 6)) return 3;
  if (r.hints <= 1 && r.moves <= Math.ceil(r.par * 1.5) + 1) return 2;
  return 1;
}

/** How well this solve went, 0..1: moves against par, hints and time. */
export function performance(r: LevelResult) {
  const efficiency = Math.min(1, r.par / Math.max(r.moves, 1));
  const hintCost = Math.min(0.5, r.hints * 0.18);
  const slow = Math.min(0.2, Math.max(0, r.seconds - 20 - r.par * 12) / 300);
  return Math.max(0, efficiency - hintCost - slow);
}

/** Move the rating toward what this solve shows, a little at a time. */
export function rateSolve(rating: number, r: LevelResult) {
  const target = performance(r) * 100;
  // Harder dreams say more about a player than the one-tap tutorial does.
  const weight = 0.06 + 0.04 * Math.min(5, r.par);
  return Math.max(0, Math.min(100, rating + (target - rating) * weight));
}

export function rateDuel(rating: number, outcome: 'won' | 'lost' | 'drawn', echoSkill: number) {
  const expected = 0.25 + echoSkill * 0.5;
  const score = outcome === 'won' ? 1 : outcome === 'drawn' ? 0.5 : 0;
  return Math.max(0, Math.min(100, rating + (score - expected) * 12));
}

/** Seconds of no progress before Lumi offers a hint. Stronger players get more room. */
export const hintDelay = (rating: number) => Math.round(25 + rating * 0.5);
/** Gentle players hear more coaching. */
export const chatty = (rating: number) => rating < 45;

/* ------------------------------------------------------------------ daily missions */

export interface Mission {
  id: string;
  text: string;
  goal: number;
  reward: number;
}

const POOL: Mission[] = [
  { id: 'clear2', text: 'Clear 2 dreams', goal: 2, reward: 30 },
  { id: 'stars5', text: 'Earn 5 stars', goal: 5, reward: 40 },
  { id: 'beatEcho', text: 'Match Echo’s par on a dream', goal: 1, reward: 35 },
  { id: 'noHint', text: 'Clear a dream with no hints', goal: 1, reward: 25 },
  { id: 'duelWin', text: 'Win a duel against Echo', goal: 1, reward: 50 },
  { id: 'duelPlay', text: 'Play 2 duels', goal: 2, reward: 30 },
  { id: 'illusion', text: 'Walk an impossible path 3 times', goal: 3, reward: 35 },
];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export function dailyMissions(day = today()): Mission[] {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = POOL.slice();
  const out: Mission[] = [];
  for (let i = 0; i < 3; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}

/** Roll missions over at midnight. */
export function freshMissions(p: Profile) {
  const day = today();
  if (p.missions.day !== day) p.missions = { day, progress: {}, claimed: [] };
}

export function bumpMission(p: Profile, id: string, by = 1) {
  freshMissions(p);
  p.missions.progress[id] = (p.missions.progress[id] ?? 0) + by;
}

/* ------------------------------------------------------------------ wardrobe */

export interface Skin {
  name: string;
  price: number;
  cloak: string;
  trim: string;
  glow: string;
}

export const SKINS: Record<string, Skin> = {
  lilac: { name: 'Lilac Sleeper', price: 0, cloak: '#8f7bff', trim: '#ffd25a', glow: '#fff1a8' },
  mint: { name: 'Mint Drifter', price: 60, cloak: '#3fd0b0', trim: '#ffffff', glow: '#b8fff0' },
  ember: { name: 'Ember Walker', price: 120, cloak: '#ff6a3d', trim: '#ffd25a', glow: '#ffb36b' },
  night: { name: 'Midnight Owl', price: 200, cloak: '#27306b', trim: '#7fe7ff', glow: '#7fe7ff' },
  gold: { name: 'Golden Lucid', price: 350, cloak: '#ffc23d', trim: '#ff5c8a', glow: '#fff4c2' },
};

/** Echo, the rival, and Kai, the second local player. */
export const ECHO_SKIN: Skin = { name: 'Echo', price: 0, cloak: '#2a1d4f', trim: '#5cf2ff', glow: '#5cf2ff' };
export const KAI_SKIN: Skin = { name: 'Kai', price: 0, cloak: '#ff8a3d', trim: '#2a1d4f', glow: '#ffe08a' };

// Created last: migrateProfile reads SKINS, which must be initialised before the first load.
export const saves = new SaveManager<Profile>('dreamplay.puzzle.v2', defaultProfile, migrateProfile);
