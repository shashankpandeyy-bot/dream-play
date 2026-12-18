/** Integer grid vector. y is up. A block at (x, y, z) is a unit cube whose top is at y + 0.5. */
export type V3 = readonly [number, number, number];
export type Vec = [number, number, number];

export type WorldId = 'palace' | 'toys' | 'ruins';
export type TileKind = 'block' | 'stair' | 'solid';
export type Axis = 'x' | 'y' | 'z';

export interface TileDef {
  id: string;
  at: V3;
  /** block (walkable top), stair (ramp going up along `dir`), solid (wall, never walkable). Default block. */
  kind?: TileKind;
  /** Stairs only: horizontal unit vector pointing up the stairs. */
  dir?: V3;
  /** Mechanism that carries this tile (rotator or slider). */
  group?: string;
  /** Visual variant: 'moss', 'dark', 'gold'... */
  look?: string;
}

/** Turns a group of tiles around an axis through `pivot`, in quarter turns. */
export interface RotatorDef {
  id: string;
  type: 'rotator';
  axis: Axis;
  pivot: V3;
  /** Quarter-turn values it cycles through, e.g. [0, 1, 2, 3] or [1, 0] for a drawbridge. */
  states: readonly number[];
  start?: number;
  /** Where the golden crank floats. Omit for plate-only mechanisms. */
  handle?: readonly [number, number, number];
}

/** Moves a group of tiles by `step` per position. */
export interface SliderDef {
  id: string;
  type: 'slider';
  step: V3;
  positions: number;
  start?: number;
  handle?: readonly [number, number, number];
}

/** A giant toy block that grows and shrinks ("forced perspective"). Its top tiles are walkable. */
export interface LensDef {
  id: string;
  type: 'lens';
  /** Bottom cell of the block at size 1. */
  anchor: V3;
  /** Growth direction on x and z (+1 or -1). It always grows upward. */
  grow: readonly [1 | -1, 1 | -1];
  sizes: readonly number[];
  start?: number;
  letter?: string;
  handle?: readonly [number, number, number];
}

export type MechDef = RotatorDef | SliderDef | LensDef;

/** Stepping onto (and stopping on) this tile advances the target mechanism. */
export interface PlateDef {
  tile: string;
  target: string;
}

export interface PropDef {
  kind:
    | 'tower'
    | 'tree'
    | 'cypress'
    | 'lantern'
    | 'pawn'
    | 'rook'
    | 'letter'
    | 'ball'
    | 'arch'
    | 'column'
    | 'flag'
    | 'cloud'
    | 'crystal';
  at: readonly [number, number, number];
  scale?: number;
  color?: string;
  letter?: string;
  rot?: number;
}

export interface LevelDef {
  id: string;
  name: string;
  world: WorldId;
  tiles: TileDef[];
  mechs: MechDef[];
  plates?: PlateDef[];
  start: string;
  /** Second player's start (duel arenas only). */
  start2?: string;
  goal: string;
  /** Story levels are solved alone; duel arenas are played by two. */
  kind?: 'story' | 'duel';
  /** Draw support columns from walkable tiles down to this height. */
  floor?: number;
  /** Set false to turn off impossible (perspective) links on this level. */
  illusions?: boolean;
  /** What the level teaches; used by the coach and missions. */
  tags?: string[];
  /** Lumi's lines for this level, shown in order as the player starts. */
  guide?: string[];
  props?: PropDef[];
}

export interface GameState {
  player: string;
  mechs: number[];
}

export type Action = { t: 'walk'; tile: string } | { t: 'turn'; mech: number };

export function initialState(level: LevelDef): GameState {
  return { player: level.start, mechs: level.mechs.map((m) => m.start ?? 0) };
}
