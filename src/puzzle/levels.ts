import type { Axis, LevelDef, MechDef, PropDef, TileDef, V3, WorldId } from './types';

/*
 * Level data. Coordinates: x runs right-down on screen, z runs left-down, y is up.
 * Static tiles are named by their coordinates, so `start: '0,0,0'` is the tile at (0,0,0).
 * Every level is checked by tests/unit/puzzle.test.ts (solvable, no overlaps) and
 * tests/unit/difficulty.test.ts (par floors per world, solver effort, no soft-locks).
 */

export const id = (x: number, y: number, z: number) => `${x},${y},${z}`;
export const B = (x: number, y: number, z: number, o: Partial<TileDef> = {}): TileDef => ({
  id: id(x, y, z),
  at: [x, y, z],
  ...o,
});
export const S = (x: number, y: number, z: number, dir: V3, o: Partial<TileDef> = {}): TileDef => ({
  id: id(x, y, z),
  at: [x, y, z],
  kind: 'stair',
  dir,
  ...o,
});
/** Blocks from a to b along one axis, inclusive. */
export function line(a: V3, b: V3, o: Partial<TileDef> = {}): TileDef[] {
  const out: TileDef[] = [];
  const d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1]), Math.sign(b[2] - a[2])];
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]));
  for (let i = 0; i <= n; i++) out.push(B(a[0] + d[0] * i, a[1] + d[1] * i, a[2] + d[2] * i, o));
  return out;
}
export const P = (kind: PropDef['kind'], at: [number, number, number], o: Partial<PropDef> = {}): PropDef => ({
  kind,
  at,
  ...o,
});

export interface WorldInfo {
  id: WorldId;
  name: string;
  blurb: string;
  sky: [string, string];
  top: string;
  side: string;
  accent: string;
}

export const WORLDS: WorldInfo[] = [
  {
    id: 'palace',
    name: 'Cloud Citadel',
    blurb: 'Pastel towers that only connect when you stop believing your eyes.',
    sky: ['#9fe0d2', '#f4e9cf'],
    top: '#fbe8cf',
    side: '#e48b7b',
    accent: '#ff7a59',
  },
  {
    id: 'toys',
    name: 'Toy Attic',
    blurb: 'Giant letter blocks that grow, shrink and slide under your hands.',
    sky: ['#1f7f86', '#0f4d58'],
    top: '#ffd25a',
    side: '#f08a24',
    accent: '#ffd25a',
  },
  {
    id: 'ruins',
    name: 'Sunken Ruins',
    blurb: 'Mossy bridges in the deepest dream. Lanterns show the way.',
    sky: ['#123b40', '#071d22'],
    top: '#7fae7a',
    side: '#5b6f6b',
    accent: '#ffcf6b',
  },
];

export const worldOf = (w: WorldId) => WORLDS.find((x) => x.id === w)!;

/* ---------------------------------------------------------------- Cloud Citadel */

/**
 * The same level reflected across the x = z plane: the view diagonal is symmetric in x and z, so
 * every path and illusion survives, and rotators turn the other way (q → −q).
 */
const swapXZ = (v: readonly number[]): [number, number, number] => [v[2], v[1], v[0]];
const swapId = (s: string) => (/^-?\d+,-?\d+,-?\d+$/.test(s) ? swapXZ(s.split(',').map(Number)).join(',') : s);
export function mirrorXZ(l: LevelDef): LevelDef {
  return {
    ...l,
    tiles: l.tiles.map((t) => ({ ...t, id: swapId(t.id), at: swapXZ(t.at), ...(t.dir ? { dir: swapXZ(t.dir) } : {}) })),
    mechs: l.mechs.map((m): MechDef => {
      const handle = m.handle && swapXZ(m.handle);
      if (m.type === 'rotator') {
        const axis: Axis = m.axis === 'x' ? 'z' : m.axis === 'z' ? 'x' : 'y';
        return { ...m, axis, pivot: swapXZ(m.pivot), states: m.states.map((q) => (4 - q) % 4), handle };
      }
      if (m.type === 'slider') return { ...m, step: swapXZ(m.step), handle };
      return { ...m, anchor: swapXZ(m.anchor), grow: [m.grow[1], m.grow[0]], handle };
    }),
    plates: l.plates?.map((p) => ({ ...p, tile: swapId(p.tile) })),
    start: swapId(l.start),
    goal: swapId(l.goal),
    props: l.props?.map((p) => ({ ...p, at: swapXZ(p.at) })),
  };
}

/* ---------------------------------------------------------------- Cloud Citadel */

const wakeUp: LevelDef = {
  id: 'c1',
  name: 'Wake Up, Mira',
  world: 'palace',
  tags: ['walk', 'stairs'],
  tiles: [...line([0, 0, 0], [2, 0, 0]), S(2, 1, 1, [0, 0, 1]), ...line([2, 1, 2], [2, 1, 3]), B(3, 1, 3), B(4, 1, 3)],
  mechs: [],
  start: '0,0,0',
  goal: '4,1,3',
  floor: -2,
  guide: ['Hi! I am Lumi, your dream guide.', 'Tap the glowing door and Mira will walk there.'],
  props: [
    P('tower', [-1, -1, 3], { scale: 1.1 }),
    P('cypress', [4, -1, 0]),
    P('cloud', [-2, -1, -2]),
    P('cloud', [6, 0, 5]),
  ],
};

// Turn the bridge to reach it, step on, then turn it again to ride it round to the stairs.
const turningBridge: LevelDef = {
  id: 'c2',
  name: 'The Turning Bridge',
  world: 'palace',
  tags: ['wheel', 'ride'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([3, 0, -1], [3, 0, 1], { group: 'w1' }),
    B(3, 0, 2),
    S(3, 1, 3, [0, 0, 1]),
    B(3, 1, 4),
  ],
  mechs: [{ id: 'w1', type: 'rotator', axis: 'y', pivot: [3, 0, 0], states: [0, 1, 2, 3], handle: [4.6, 1.4, -1.6] }],
  start: '0,0,0',
  goal: '3,1,4',
  floor: -2,
  guide: ['That bridge points the wrong way.', 'Turn the golden wheel. You can ride it, too.'],
  props: [P('tower', [0, -1, 3]), P('cypress', [6, -1, -1]), P('cloud', [6, -1, 4])],
};

// A one-armed wheel high above. Turn it until its arm lines up with your path (two turns), walk
// the illusion, then ride it round so the arm lines up with the door ledge. The east lookout is a decoy.
const skySteps: LevelDef = {
  id: 'c3',
  name: 'Sky Steps',
  world: 'palace',
  tags: ['wheel', 'illusion', 'ride'],
  tiles: [
    ...line([-3, 0, 0], [-1, 0, 0]),
    B(3, 2, 2, { group: 'w1' }),
    B(4, 2, 2, { group: 'w1' }),
    B(6, 3, 3),
    B(7, 3, 3),
    B(5, 4, 6),
    B(5, 4, 7),
  ],
  mechs: [{ id: 'w1', type: 'rotator', axis: 'y', pivot: [3, 2, 2], states: [0, 1, 2, 3], handle: [2.4, 3.8, 0.4] }],
  start: '-3,0,0',
  goal: '5,4,7',
  floor: -2,
  guide: [
    'The high wheel is far above us…',
    'In dreams, paths that LOOK joined ARE joined. Turn the wheel and look again.',
  ],
  props: [P('tower', [-2, -1, -3], { scale: 1.2 }), P('cloud', [0, -1, 3]), P('cypress', [8, 2, 2])],
};

// The low wheel ferries Mira to where the high wheel's arm looks joined; the high wheel then
// carries her to the stairs. Each wheel must be turned before boarding and again while riding.
const twoWheels: LevelDef = {
  id: 'c4',
  name: 'Two Wheels',
  world: 'palace',
  tags: ['wheel', 'ride', 'illusion', 'stairs'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([3, 0, -1], [3, 0, 1], { group: 'w1' }),
    ...line([4, 2, 5], [6, 2, 5], { group: 'w2' }),
    S(7, 3, 5, [1, 0, 0]),
    ...line([8, 3, 5], [9, 3, 5]),
  ],
  mechs: [
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [3, 0, 0], states: [0, 1, 2, 3], handle: [4.6, 1.2, -1.6] },
    { id: 'w2', type: 'rotator', axis: 'y', pivot: [5, 2, 5], states: [0, 1, 2, 3], handle: [6.6, 3.6, 3.6] },
  ],
  start: '0,0,0',
  goal: '9,3,5',
  floor: -2,
  guide: ['Two wheels this time.', 'One wheel can carry you to the other.'],
  props: [P('tower', [8, 0, 1], { scale: 0.9 }), P('cypress', [0, -1, 3]), P('cloud', [8, 0, 8])],
};

/* ---------------------------------------------------------------- Toy Attic */

// Ride the toy block up two sizes, then turn the wheel to finish the path.
const growUp: LevelDef = {
  id: 't1',
  name: 'Grow Up',
  world: 'toys',
  tags: ['lens', 'wheel', 'ride'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([2, 2, 1], [2, 2, 2]),
    ...line([1, 2, 4], [3, 2, 4], { group: 'w1' }),
    ...line([2, 2, 6], [2, 2, 7]),
  ],
  mechs: [
    { id: 'A', type: 'lens', anchor: [2, 0, 0], grow: [1, -1], sizes: [1, 2, 3], letter: 'A', handle: [4.6, 1.2, 1.4] },
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [2, 2, 4], states: [0, 1, 2, 3], handle: [3.8, 3.6, 5.6] },
  ],
  start: '0,0,0',
  goal: '2,2,7',
  floor: 0,
  guide: ['A toy block! Hop on top of it.', 'Tap the golden star to make it grow, and ride it up.'],
  props: [P('pawn', [-1, 0, 3]), P('rook', [5, 0, 6], { scale: 1.3 }), P('ball', [-1, 0, -2], { color: '#ff5c8a' })],
};

// Lift up, ferry across, stop on the far plate (it moves the gap by the door), ferry back, lift down.
const toyElevator: LevelDef = {
  id: 't2',
  name: 'The Toy Lift',
  world: 'toys',
  tags: ['plate', 'lever', 'ride'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([1, 0, 1], [1, 0, 3]),
    B(2, 0, 4, { group: 'e2' }),
    ...line([3, 0, 3], [4, 0, 3]),
    B(2, 0, 0, { group: 'e1', look: 'plate' }),
    ...line([3, 2, 0], [4, 2, 0]),
    B(5, 2, 0, { group: 's1' }),
    ...line([6, 2, -2], [7, 2, -2]),
  ],
  mechs: [
    { id: 'e1', type: 'slider', step: [0, 2, 0], positions: 2 },
    { id: 's1', type: 'slider', step: [0, 0, -2], positions: 2, handle: [5, 3.4, 1.2] },
    { id: 'e2', type: 'slider', step: [0, 0, -1], positions: 2 },
  ],
  plates: [
    { tile: '2,0,0', target: 'e1' },
    { tile: '7,2,-2', target: 'e2' },
  ],
  start: '0,0,0',
  goal: '4,0,3',
  floor: 0,
  guide: [
    'Pink plates make things move, even far away.',
    'Stop on a plate to use it. The lift goes up, and down again.',
  ],
  props: [
    P('rook', [-1, 0, 3]),
    P('letter', [8, 0, -1], { letter: 'Z', scale: 1.4 }),
    P('ball', [6, 0, 5], { color: '#4fb3ff' }),
  ],
};

// Climb the block to the ledge, then shrink it: while big it hides the ferry you must drop onto.
const growingPains: LevelDef = {
  id: 't3',
  name: 'Climb to Fall',
  world: 'toys',
  tags: ['lens', 'illusion', 'lever', 'plate', 'ride'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([2, 2, 1], [2, 2, 2]),
    B(0, 0, -2, { group: 's1' }),
    B(-3, 0, -2),
    B(-4, 0, -2, { group: 'e1', look: 'plate' }),
    ...line([-5, 2, -2], [-5, 2, -3]),
  ],
  mechs: [
    { id: 'B', type: 'lens', anchor: [2, 0, 0], grow: [1, -1], sizes: [1, 3], letter: 'B', handle: [4.4, 1.4, 1.6] },
    { id: 'e1', type: 'slider', step: [0, 2, 0], positions: 2 },
    { id: 's1', type: 'slider', step: [-2, 0, 0], positions: 2, handle: [-1, 1.4, -3.4] },
  ],
  plates: [{ tile: '-4,0,-2', target: 'e1' }],
  start: '0,0,0',
  goal: '-5,2,-3',
  floor: 0,
  guide: [
    'The door is close, but there is no path.',
    'Sometimes you must climb up to come down. Watch what the big block hides.',
  ],
  props: [P('pawn', [3, 0, 3]), P('rook', [-3, 0, 1], { scale: 1.2 }), P('ball', [4, 0, -4], { color: '#ffd25a' })],
};

// No illusions: grow the block, ferry out to the far plate, ferry back, ride the block down,
// cross the bridge the plate moved, and take the plate lift to the door.
const rooksGambit: LevelDef = {
  id: 't4',
  name: "Rook's Gambit",
  world: 'toys',
  tags: ['lens', 'plate', 'lever', 'ride'],
  // A pure mechanism level: perspective links are switched off so only real paths count.
  illusions: false,
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([1, 0, 1], [1, 0, 3]),
    B(2, 0, 4, { group: 'e2' }),
    ...line([3, 0, 3], [4, 0, 3]),
    B(5, 0, 3, { group: 'e3', look: 'plate' }),
    ...line([5, 2, 2], [5, 2, 1]),
    B(5, 2, -2, { group: 's1' }),
    ...line([6, 2, -4], [7, 2, -4]),
  ],
  mechs: [
    { id: 'C', type: 'lens', anchor: [2, 0, 0], grow: [1, -1], sizes: [1, 3], letter: 'C', handle: [1.2, 3.4, -2.6] },
    { id: 's1', type: 'slider', step: [0, 0, -2], positions: 2, handle: [6.2, 3.4, -1.2] },
    { id: 'e2', type: 'slider', step: [0, 0, -1], positions: 2 },
    { id: 'e3', type: 'slider', step: [0, 2, 0], positions: 2 },
  ],
  plates: [
    { tile: '7,2,-4', target: 'e2' },
    { tile: '5,0,3', target: 'e3' },
  ],
  start: '0,0,0',
  goal: '5,2,1',
  floor: 0,
  guide: [
    'Everything you have learned, and no dream tricks.',
    'Only real paths count here. Plan the trip there and back.',
  ],
  props: [
    P('rook', [8, 0, 2], { scale: 1.4 }),
    P('pawn', [-2, 0, 4]),
    P('letter', [-3, 0, -2], { letter: 'Q', scale: 1.2 }),
  ],
};

/* ---------------------------------------------------------------- Sunken Ruins */

// Lower a bridge to cross, then raise it again to clear the low road that runs beneath it.
const drawbridge: LevelDef = {
  id: 'r1',
  name: 'Drawbridges',
  world: 'ruins',
  tags: ['drawbridge', 'plate'],
  illusions: false,
  tiles: [
    ...line([0, 1, 0], [1, 1, 0]),
    ...line([2, 1, 0], [2, 3, 0], { group: 'd1', look: 'dark' }),
    B(5, 1, 0, { look: 'plate' }),
    ...line([5, 1, 1], [5, 3, 1], { group: 'd2', look: 'dark' }),
    ...line([5, 1, 4], [5, 1, 5]),
    S(4, 1, 5, [1, 0, 0]),
    ...line([3, 0, 5], [3, 0, 3]),
    ...line([4, 0, 3], [6, 0, 3]),
    ...line([6, 0, 2], [6, 0, 0]),
    ...line([6, 0, -1], [6, 2, -1], { group: 'd3', look: 'dark' }),
    B(3, 0, -1),
    B(3, 0, 0),
  ],
  mechs: [
    { id: 'd1', type: 'rotator', axis: 'z', pivot: [2, 1, 0], states: [0, 3], handle: [1.2, 3.8, -1] },
    { id: 'd2', type: 'rotator', axis: 'x', pivot: [5, 1, 1], states: [0, 1], handle: [6.6, 3.8, 0.4] },
    { id: 'd3', type: 'rotator', axis: 'z', pivot: [6, 0, -1], states: [0, 1] },
  ],
  plates: [{ tile: '5,1,0', target: 'd3' }],
  start: '0,1,0',
  goal: '3,0,0',
  floor: -1,
  guide: ['The old drawbridges are raised.', 'Lower them to cross. A lowered bridge also blocks the road beneath it.'],
  props: [P('lantern', [0, 1.5, -1.5]), P('tree', [8, -1, 1]), P('column', [-1, -1, 3])],
};

// Raise the stone to climb the view to the high wheel, ferry to the far plate, come back down
// the same way, then lower the stone again: it is the road to the door.
const mossyIllusion: LevelDef = {
  id: 'r2',
  name: 'The Raised Stone',
  world: 'ruins',
  tags: ['drawbridge', 'illusion', 'plate', 'wheel', 'ride'],
  tiles: [
    ...line([-2, 0, -2], [-1, 0, -2]),
    ...line([-1, 0, -1], [-1, 0, 0]),
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([2, 0, 0], [4, 0, 0], { group: 'd1', look: 'dark' }),
    B(4, 0, 1),
    ...line([4, 0, 2], [4, 0, 4], { group: 'd2', look: 'dark' }),
    ...line([4, 0, 5], [5, 0, 5]),
    ...line([2, 2, -1], [2, 2, -2]),
    ...line([1, 2, -4], [3, 2, -4], { group: 'w1' }),
    ...line([4, 2, -4], [5, 2, -4]),
  ],
  mechs: [
    { id: 'd1', type: 'rotator', axis: 'z', pivot: [2, 0, 0], states: [0, 1], handle: [0.8, 2.2, 1.6] },
    { id: 'd2', type: 'rotator', axis: 'x', pivot: [4, 0, 4], states: [1, 0] },
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [2, 2, -4], states: [0, 1, 2, 3], handle: [0.6, 3.6, -5.2] },
  ],
  plates: [{ tile: '5,2,-4', target: 'd2' }],
  start: '-2,0,-2',
  goal: '5,0,5',
  floor: -1,
  guide: [
    'The door is down the old road, but the road is shut.',
    'Raise the stone and look at where its top meets the paths.',
  ],
  props: [P('lantern', [-2, 0.5, -3.5]), P('tree', [6, -1, 2]), P('column', [-2, -1, 3], { scale: 2 })],
};

// One crank, many plates: the stone, the road bridge, the door bridge and the lift all move by plates.
const lanternPlates: LevelDef = {
  id: 'r3',
  name: 'Lantern Plates',
  world: 'ruins',
  tags: ['plate', 'wheel', 'drawbridge', 'illusion', 'ride'],
  tiles: [
    ...line([-2, 0, -2], [-1, 0, -2]),
    ...line([-1, 0, -1], [-1, 0, 0]),
    B(0, 0, 0, { look: 'plate' }),
    B(1, 0, 0),
    ...line([2, 0, 0], [4, 0, 0], { group: 'd1', look: 'dark' }),
    B(4, 0, 1),
    ...line([4, 0, 2], [4, 0, 4], { group: 'd2', look: 'dark' }),
    B(4, 0, 5),
    ...line([5, 0, 5], [5, 2, 5], { group: 'd3', look: 'dark' }),
    B(8, 0, 5, { group: 'e1', look: 'plate' }),
    ...line([8, 2, 4], [8, 2, 3]),
    ...line([2, 2, -1], [2, 2, -2]),
    ...line([1, 2, -4], [3, 2, -4], { group: 'w1' }),
    ...line([4, 2, -4], [5, 2, -4]),
    ...line([0, 2, -4], [-1, 2, -4]),
  ],
  mechs: [
    { id: 'd1', type: 'rotator', axis: 'z', pivot: [2, 0, 0], states: [0, 1] },
    { id: 'd2', type: 'rotator', axis: 'x', pivot: [4, 0, 4], states: [1, 0] },
    { id: 'd3', type: 'rotator', axis: 'z', pivot: [5, 0, 5], states: [0, 3] },
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [2, 2, -4], states: [0, 1, 2, 3], handle: [2, 3.6, -5.6] },
    { id: 'e1', type: 'slider', step: [0, 2, 0], positions: 2 },
  ],
  plates: [
    { tile: '0,0,0', target: 'd1' },
    { tile: '5,2,-4', target: 'd2' },
    { tile: '-1,2,-4', target: 'd3' },
    { tile: '8,0,5', target: 'e1' },
  ],
  start: '-2,0,-2',
  goal: '8,2,3',
  floor: -1,
  guide: [
    'Only one crank here. The lantern plates do the rest.',
    'Each plate moves something. Watch what changes, and where.',
  ],
  props: [
    P('lantern', [-2, 0.5, -3.5]),
    P('lantern', [6, 2.5, -5]),
    P('tree', [7, -1, 1]),
    P('column', [-2, -1, 3], { scale: 2 }),
  ],
};

// The deepest ruin, seen from the other side. The wheel has one arm, so it reaches one island at
// a time: both far plates must be visited, in an order that keeps the trips short.
const heartOfDream: LevelDef = mirrorXZ({
  id: 'r4',
  name: 'Heart of the Dream',
  world: 'ruins',
  tags: ['wheel', 'drawbridge', 'illusion', 'plate', 'ride'],
  tiles: [
    ...line([-2, 0, -2], [-1, 0, -2]),
    ...line([-1, 0, -1], [-1, 0, 0]),
    B(0, 0, 0, { look: 'plate' }),
    B(1, 0, 0),
    ...line([2, 0, 0], [4, 0, 0], { group: 'd1', look: 'dark' }),
    B(4, 0, 1),
    ...line([4, 0, 2], [4, 0, 4], { group: 'd2', look: 'dark' }),
    B(4, 0, 5),
    ...line([5, 0, 5], [5, 2, 5], { group: 'd3', look: 'dark' }),
    B(8, 0, 5, { group: 'e1', look: 'plate' }),
    ...line([8, 2, 4], [8, 2, 3]),
    ...line([2, 2, -1], [2, 2, -2]),
    B(2, 2, -4, { group: 'w1' }),
    B(2, 2, -3, { group: 'w1' }),
    ...line([4, 2, -4], [5, 2, -4]),
    ...line([0, 2, -4], [-1, 2, -4]),
  ],
  mechs: [
    { id: 'd1', type: 'rotator', axis: 'z', pivot: [2, 0, 0], states: [0, 1] },
    { id: 'd2', type: 'rotator', axis: 'x', pivot: [4, 0, 4], states: [1, 0] },
    { id: 'd3', type: 'rotator', axis: 'z', pivot: [5, 0, 5], states: [0, 3] },
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [2, 2, -4], states: [0, 1, 2, 3], start: 3, handle: [2, 3.6, -5.6] },
    { id: 'e1', type: 'slider', step: [0, 2, 0], positions: 2 },
  ],
  plates: [
    { tile: '0,0,0', target: 'd1' },
    { tile: '5,2,-4', target: 'd2' },
    { tile: '-1,2,-4', target: 'd3' },
    { tile: '8,0,5', target: 'e1' },
  ],
  start: '-2,0,-2',
  goal: '8,2,3',
  floor: -1,
  guide: ['The heart of the dream. Mira is almost awake.', 'The wheel reaches one island at a time. Plan your trips.'],
  props: [
    P('lantern', [-2, 0.5, -3.5]),
    P('crystal', [6, 2, -6]),
    P('tree', [7, -1, 1]),
    P('column', [-2, -1, 3], { scale: 2 }),
  ],
});

export const STORY: LevelDef[] = [
  wakeUp,
  turningBridge,
  skySteps,
  twoWheels,
  growUp,
  toyElevator,
  growingPains,
  rooksGambit,
  drawbridge,
  mossyIllusion,
  lanternPlates,
  heartOfDream,
].map((l) => ({ ...l, kind: 'story' as const }));

/* ---------------------------------------------------------------- Duel arenas */

/** Arm A plus its mirror image as arm B, so both dreamers face exactly the same route. */
function twinArms(armA: LevelDef): LevelDef {
  const b = mirrorXZ(armA);
  const rename = (s: string) => `${s}b`;
  return {
    ...armA,
    tiles: [
      ...armA.tiles,
      ...b.tiles.filter((t) => t.id !== armA.goal).map((t) => ({ ...t, group: t.group && rename(t.group) })),
    ],
    mechs: [...armA.mechs, ...b.mechs.map((m) => ({ ...m, id: rename(m.id) }))],
    start2: b.start,
  };
}

const twinGates: LevelDef = twinArms({
  id: 'd1',
  name: 'Twin Gates',
  world: 'palace',
  kind: 'duel',
  tags: ['duel'],
  tiles: [
    B(9, 0, 0),
    B(8, 0, -1, { group: 'g1' }),
    B(7, 0, 0),
    B(6, 0, -1, { group: 'g2' }),
    ...line([5, 0, 0], [4, 0, 0]),
    B(3, 0, -1, { group: 'g3' }),
    B(2, 0, 0),
    S(1, 1, 0, [-1, 0, 0]),
    B(0, 1, 0),
  ],
  mechs: [
    { id: 'g1', type: 'slider', step: [0, 0, 1], positions: 2, handle: [8, 1.4, -2.2] },
    { id: 'g2', type: 'slider', step: [0, 0, 1], positions: 2, handle: [6, 1.4, -2.2] },
    { id: 'g3', type: 'slider', step: [0, 0, 1], positions: 2, handle: [3, 1.4, -2.2] },
  ],
  start: '9,0,0',
  goal: '0,1,0',
  floor: -2,
  guide: [
    'Take turns. Walk up to 3 tiles OR move one lever.',
    'First dreamer through the door wins. Levers work for both of you…',
  ],
  props: [P('tower', [-2, -1, -2], { scale: 1.2 }), P('cloud', [6, -1, 6])],
});

const mossBridges: LevelDef = twinArms({
  id: 'd2',
  name: 'Moss Bridges',
  world: 'ruins',
  kind: 'duel',
  tags: ['duel'],
  tiles: [
    B(9, 0, 0),
    B(8, 0, -1, { group: 'g1' }),
    ...line([7, 0, 0], [7, 2, 0], { group: 'b1', look: 'dark' }),
    ...line([4, 0, 0], [4, 2, 0], { group: 'b2', look: 'dark' }),
    S(1, 1, 0, [-1, 0, 0]),
    B(0, 1, 0),
  ],
  mechs: [
    { id: 'g1', type: 'slider', step: [0, 0, 1], positions: 2, handle: [8, 1.4, -2.2] },
    { id: 'b1', type: 'rotator', axis: 'z', pivot: [7, 0, 0], states: [0, 1], handle: [7.4, 3.2, -1.2] },
    { id: 'b2', type: 'rotator', axis: 'z', pivot: [4, 0, 0], states: [0, 1], handle: [4.4, 3.2, -1.2] },
  ],
  start: '9,0,0',
  goal: '0,1,0',
  floor: -1,
  guide: [
    'Lower your drawbridges and cross them.',
    'Careful: your rival can raise one again, unless you are standing on it.',
  ],
  props: [P('lantern', [9, 0.5, -1.5]), P('lantern', [-1.5, 0.5, 9]), P('tree', [6, -1, 6]), P('column', [-2, -1, -2])],
});

export const DUELS: LevelDef[] = [twinGates, mossBridges];

export const ALL_LEVELS = [...STORY, ...DUELS];
export const levelById = (lid: string) => ALL_LEVELS.find((l) => l.id === lid);
