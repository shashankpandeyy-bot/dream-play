import type { LevelDef, PropDef, TileDef, V3, WorldId } from './types';

/*
 * Level data. Coordinates: x runs right-down on screen, z runs left-down, y is up.
 * Static tiles are named by their coordinates, so `start: '0,0,0'` is the tile at (0,0,0).
 * Every level is checked by tests/unit/puzzle.test.ts: solvable, par in range, no overlaps.
 */

const id = (x: number, y: number, z: number) => `${x},${y},${z}`;
const B = (x: number, y: number, z: number, o: Partial<TileDef> = {}): TileDef => ({
  id: id(x, y, z),
  at: [x, y, z],
  ...o,
});
const S = (x: number, y: number, z: number, dir: V3, o: Partial<TileDef> = {}): TileDef => ({
  id: id(x, y, z),
  at: [x, y, z],
  kind: 'stair',
  dir,
  ...o,
});
/** Blocks from a to b along one axis, inclusive. */
function line(a: V3, b: V3, o: Partial<TileDef> = {}): TileDef[] {
  const out: TileDef[] = [];
  const d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1]), Math.sign(b[2] - a[2])];
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]));
  for (let i = 0; i <= n; i++) out.push(B(a[0] + d[0] * i, a[1] + d[1] * i, a[2] + d[2] * i, o));
  return out;
}
const P = (kind: PropDef['kind'], at: [number, number, number], o: Partial<PropDef> = {}): PropDef => ({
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

const turningBridge: LevelDef = {
  id: 'c2',
  name: 'The Turning Bridge',
  world: 'palace',
  tags: ['wheel'],
  tiles: [
    ...line([0, 0, 0], [2, 0, 0]),
    ...line([4, 0, -1], [4, 0, 1], { group: 'w1' }),
    ...line([6, 0, 0], [6, 0, 2]),
    B(6, 0, 3),
  ],
  mechs: [{ id: 'w1', type: 'rotator', axis: 'y', pivot: [4, 0, 0], states: [0, 1, 2, 3], handle: [4, 1.6, -2.2] }],
  start: '0,0,0',
  goal: '6,0,3',
  floor: -2,
  guide: ['That bridge points the wrong way.', 'Tap the golden wheel to turn it.'],
  props: [P('tower', [1, -1, 3]), P('cypress', [7, -1, -1]), P('cloud', [3, -1, 4])],
};

const skySteps: LevelDef = {
  id: 'c3',
  name: 'Sky Steps',
  world: 'palace',
  tags: ['wheel', 'illusion'],
  tiles: [
    ...line([-3, 0, 0], [-1, 0, 0]),
    ...line([3, 2, 1], [3, 2, 3], { group: 'w1' }),
    ...line([5, 2, 2], [5, 2, 4]),
  ],
  mechs: [{ id: 'w1', type: 'rotator', axis: 'y', pivot: [3, 2, 2], states: [0, 1, 2, 3], handle: [3, 3.7, 0.2] }],
  start: '-3,0,0',
  goal: '5,2,4',
  floor: -2,
  guide: [
    'The high bridge is far above us…',
    'In dreams, if two paths LOOK joined, they ARE joined. Turn the wheel and look again.',
  ],
  props: [P('tower', [-2, -1, -3], { scale: 1.2 }), P('cloud', [0, -1, 3]), P('cypress', [6, 1, 1])],
};

const twoWheels: LevelDef = {
  id: 'c4',
  name: 'Two Wheels',
  world: 'palace',
  tags: ['wheel', 'ride', 'illusion', 'stairs'],
  tiles: [
    B(0, 0, 0),
    B(1, 0, 0),
    B(3, 0, 0, { group: 'w1' }),
    B(3, 0, -1, { group: 'w1' }),
    S(3, 1, 1, [0, 0, 1]),
    ...line([3, 1, 2], [3, 1, 4]),
    ...line([3, 1, 5], [5, 1, 5], { group: 'w2' }),
    B(7, 3, 10),
    B(7, 3, 11),
  ],
  mechs: [
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [3, 0, 0], states: [0, 1, 2, 3], handle: [4.6, 1.2, -1.6] },
    { id: 'w2', type: 'rotator', axis: 'y', pivot: [5, 1, 5], states: [0, 1, 2, 3], start: 3, handle: [6.8, 2.6, 4.4] },
  ],
  start: '0,0,0',
  goal: '7,3,11',
  floor: -2,
  guide: ['Two wheels this time.', 'Tip: you can ride a turning platform. Stand on it, then turn it.'],
  props: [P('tower', [8, 0, 13], { scale: 0.9 }), P('cypress', [0, -1, 3]), P('cloud', [8, 0, 6])],
};

/* ---------------------------------------------------------------- Toy Attic */

const growUp: LevelDef = {
  id: 't1',
  name: 'Grow Up',
  world: 'toys',
  tags: ['lens'],
  tiles: [...line([0, 0, 0], [2, 0, 0]), ...line([6, 2, 0], [7, 2, 0]), B(7, 2, -1)],
  mechs: [
    { id: 'A', type: 'lens', anchor: [3, 0, 0], grow: [1, 1], sizes: [1, 3], letter: 'A', handle: [2.2, 1.6, 2.6] },
  ],
  start: '0,0,0',
  goal: '7,2,-1',
  floor: 0,
  guide: ['A toy block! Hop on top of it.', 'Then tap the golden star to make the block grow.'],
  props: [P('pawn', [0, 0, 3]), P('rook', [8, 0, 3], { scale: 1.3 }), P('ball', [-1, 0, -2], { color: '#ff5c8a' })],
};

const toyElevator: LevelDef = {
  id: 't2',
  name: 'The Toy Lift',
  world: 'toys',
  tags: ['plate', 'lever'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    B(2, 0, 0, { group: 'e1', look: 'plate' }),
    ...line([3, 2, 0], [4, 2, 0]),
    B(5, 2, -2, { group: 's1' }),
    ...line([6, 2, 0], [6, 2, 2]),
  ],
  mechs: [
    { id: 'e1', type: 'slider', step: [0, 2, 0], positions: 2 },
    { id: 's1', type: 'slider', step: [0, 0, 2], positions: 2, handle: [5, 3.4, -3] },
  ],
  plates: [{ tile: '2,0,0', target: 'e1' }],
  start: '0,0,0',
  goal: '6,2,2',
  floor: 0,
  guide: ['Pink plates make things move.', 'Stand on the plate to ride the lift, then fix the gap with the lever.'],
  props: [
    P('rook', [0, 0, 3]),
    P('letter', [8, 0, -1], { letter: 'Z', scale: 1.4 }),
    P('ball', [4, 0, 3], { color: '#4fb3ff' }),
  ],
};

const growingPains: LevelDef = {
  id: 't3',
  name: 'Climb to Fall',
  world: 'toys',
  tags: ['lens', 'illusion'],
  tiles: [...line([0, 0, 0], [2, 0, 0]), B(0, 0, -2), B(0, 0, -3), B(-1, 0, -3)],
  mechs: [
    { id: 'B', type: 'lens', anchor: [3, 0, 0], grow: [1, 1], sizes: [1, 2, 3], letter: 'B', handle: [1.8, 2.2, 2.8] },
  ],
  start: '0,0,0',
  goal: '-1,0,-3',
  floor: 0,
  guide: ['The door is right behind us, but there is no path.', 'Sometimes you must climb up to come down.'],
  props: [P('pawn', [3, 0, -3]), P('rook', [-2, 0, 1], { scale: 1.2 }), P('ball', [6, 0, 4], { color: '#ffd25a' })],
};

const rooksGambit: LevelDef = {
  id: 't4',
  name: "Rook's Gambit",
  world: 'toys',
  tags: ['lens', 'plate', 'lever', 'ride'],
  // A pure mechanism level: perspective links are switched off so only real paths count.
  illusions: false,
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    B(2, 0, 0, { group: 'e1', look: 'plate' }),
    ...line([3, 2, 0], [3, 2, 1]),
    B(3, 2, 2, { group: 's1' }),
    ...line([3, 2, 4], [3, 2, 5]),
    S(2, 2, 5, [1, 0, 0]),
    B(0, 1, 5),
    B(-1, 1, 5),
  ],
  mechs: [
    { id: 'e1', type: 'slider', step: [0, 2, 0], positions: 2 },
    { id: 's1', type: 'slider', step: [0, 0, 1], positions: 2, handle: [4.7, 3.4, 1.6] },
    { id: 'C', type: 'lens', anchor: [2, 0, 5], grow: [-1, 1], sizes: [1, 2], letter: 'C', handle: [0.6, 2.6, 7.4] },
  ],
  plates: [{ tile: '2,0,0', target: 'e1' }],
  start: '0,0,0',
  goal: '-1,1,5',
  floor: 0,
  guide: ['Everything you have learned, all at once.', 'Stuck? Tap Hint and I will think it through with you.'],
  props: [
    P('rook', [5, 0, -2], { scale: 1.4 }),
    P('pawn', [5, 0, 5]),
    P('letter', [-3, 0, -2], { letter: 'Q', scale: 1.2 }),
  ],
};

/* ---------------------------------------------------------------- Sunken Ruins */

const drawbridge: LevelDef = {
  id: 'r1',
  name: 'Drawbridges',
  world: 'ruins',
  tags: ['drawbridge'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([2, 0, 0], [2, 2, 0], { group: 'd1', look: 'dark' }),
    ...line([5, 0, 0], [5, 0, 1]),
    ...line([5, 0, 2], [5, 2, 2], { group: 'd2', look: 'dark' }),
    B(5, 0, 5),
    B(5, 0, 6),
  ],
  mechs: [
    { id: 'd1', type: 'rotator', axis: 'z', pivot: [2, 0, 0], states: [0, 3], handle: [1.2, 3.2, -1] },
    { id: 'd2', type: 'rotator', axis: 'x', pivot: [5, 0, 2], states: [0, 1], handle: [6.6, 3.2, 1.6] },
  ],
  start: '0,0,0',
  goal: '5,0,6',
  floor: -1,
  guide: ['The old drawbridges are raised.', 'Pull each crank to lower them. Mira cannot turn a bridge she stands on.'],
  props: [P('lantern', [0, 0.5, -1.5]), P('tree', [7, -1, -1]), P('column', [-1, -1, 3])],
};

const mossyIllusion: LevelDef = {
  id: 'r2',
  name: 'The Raised Stone',
  world: 'ruins',
  tags: ['drawbridge', 'illusion'],
  tiles: [
    ...line([-3, 0, -2], [-1, 0, -2]),
    ...line([2, 0, 0], [4, 0, 0], { group: 'd1', look: 'dark' }),
    ...line([4, 4, 3], [4, 4, 5]),
  ],
  mechs: [{ id: 'd1', type: 'rotator', axis: 'z', pivot: [2, 0, 0], states: [0, 1], handle: [0.6, 1.8, 1.8] }],
  start: '-3,0,-2',
  goal: '4,4,5',
  floor: -1,
  guide: ['That ledge is four floors up.', 'Raise the stone and look at where its top meets the paths.'],
  props: [P('lantern', [-3, 0.5, -3.5]), P('tree', [6, 3, 6]), P('column', [4, -1, 6], { scale: 4.5 })],
};

const lanternPlates: LevelDef = {
  id: 'r3',
  name: 'Lantern Plates',
  world: 'ruins',
  tags: ['plate', 'wheel', 'drawbridge'],
  tiles: [
    ...line([0, 0, 0], [2, 0, 0]),
    B(2, 0, -1, { look: 'plate' }),
    ...line([4, 0, -1], [4, 0, 1], { group: 'w1' }),
    ...line([6, 0, 0], [6, 0, 1]),
    B(6, 0, 2, { look: 'plate' }),
    ...line([6, 0, 3], [6, 2, 3], { group: 'd1', look: 'dark' }),
    B(6, 0, 6),
    B(6, 0, 7),
  ],
  mechs: [
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [4, 0, 0], states: [0, 1] },
    { id: 'd1', type: 'rotator', axis: 'x', pivot: [6, 0, 3], states: [0, 1] },
  ],
  plates: [
    { tile: '2,0,-1', target: 'w1' },
    { tile: '6,0,2', target: 'd1' },
  ],
  start: '0,0,0',
  goal: '6,0,7',
  floor: -1,
  guide: ['No cranks here. Only the old lantern plates.', 'Each plate moves something. Watch what changes.'],
  props: [P('lantern', [0, 0.5, -1.5]), P('lantern', [7.5, 0.5, 1]), P('tree', [3, -1, 4]), P('column', [8, -1, -1])],
};

const heartOfDream: LevelDef = {
  id: 'r4',
  name: 'Heart of the Dream',
  world: 'ruins',
  tags: ['wheel', 'drawbridge', 'illusion', 'plate', 'ride'],
  tiles: [
    ...line([0, 0, 0], [1, 0, 0]),
    ...line([2, 0, 0], [2, 2, 0], { group: 'd1', look: 'dark' }),
    ...line([5, 0, 0], [5, 0, 1]),
    B(5, 0, 2, { look: 'plate' }),
    S(5, 1, 3, [0, 0, 1]),
    ...line([5, 1, 4], [5, 1, 5]),
    B(5, 1, 6, { group: 'w1', look: 'plate' }),
    ...line([6, 1, 6], [7, 1, 6], { group: 'w1' }),
    B(9, 3, 11),
    B(9, 3, 12),
  ],
  mechs: [
    { id: 'd1', type: 'rotator', axis: 'z', pivot: [2, 0, 0], states: [0, 3], handle: [1.2, 3.2, -1] },
    { id: 'w1', type: 'rotator', axis: 'y', pivot: [7, 1, 6], states: [0, 1, 2, 3], start: 2 },
  ],
  plates: [
    { tile: '5,0,2', target: 'w1' },
    { tile: '5,1,6', target: 'w1' },
  ],
  start: '0,0,0',
  goal: '9,3,12',
  floor: -1,
  guide: [
    'The heart of the dream. Mira is almost awake.',
    'No wheel to tap here. The plates turn it… one step at a time.',
  ],
  props: [
    P('lantern', [4, 0.5, -1]),
    P('tree', [10, 2, 9]),
    P('column', [9, -1, 13], { scale: 4.5 }),
    P('crystal', [3, -1, 5]),
  ],
};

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

const twinGates: LevelDef = {
  id: 'd1',
  name: 'Twin Gates',
  world: 'palace',
  kind: 'duel',
  tags: ['duel'],
  tiles: [
    ...line([6, 0, 0], [4, 0, 0]),
    B(3, 0, -1, { group: 'g1' }),
    B(2, 0, 0),
    S(1, 1, 0, [-1, 0, 0]),
    ...line([0, 0, 6], [0, 0, 4]),
    B(-1, 0, 3, { group: 'g2' }),
    B(0, 0, 2),
    S(0, 1, 1, [0, 0, -1]),
    B(0, 1, 0),
  ],
  mechs: [
    { id: 'g1', type: 'slider', step: [0, 0, 1], positions: 2, handle: [3, 1.4, -2.2] },
    { id: 'g2', type: 'slider', step: [1, 0, 0], positions: 2, handle: [-2.2, 1.4, 3] },
  ],
  start: '6,0,0',
  start2: '0,0,6',
  goal: '0,1,0',
  floor: -2,
  guide: [
    'Take turns. Walk up to 3 tiles OR move one lever.',
    'First dreamer through the door wins. Levers work for both of you…',
  ],
  props: [P('tower', [-2, -1, -2], { scale: 1.2 }), P('cloud', [5, -1, 5])],
};

const mossBridges: LevelDef = {
  id: 'd2',
  name: 'Moss Bridges',
  world: 'ruins',
  kind: 'duel',
  tags: ['duel'],
  tiles: [
    ...line([7, 0, 0], [5, 0, 0]),
    ...line([4, 0, 0], [4, 2, 0], { group: 'b1', look: 'dark' }),
    S(1, 1, 0, [-1, 0, 0]),
    ...line([0, 0, 7], [0, 0, 5]),
    ...line([0, 0, 4], [0, 2, 4], { group: 'b2', look: 'dark' }),
    S(0, 1, 1, [0, 0, -1]),
    B(0, 1, 0),
  ],
  mechs: [
    { id: 'b1', type: 'rotator', axis: 'z', pivot: [4, 0, 0], states: [0, 1], handle: [5.2, 3, -1.2] },
    { id: 'b2', type: 'rotator', axis: 'x', pivot: [0, 0, 4], states: [0, 3], handle: [-1.2, 3, 5.2] },
  ],
  start: '7,0,0',
  start2: '0,0,7',
  goal: '0,1,0',
  floor: -1,
  guide: [
    'Lower your drawbridge and cross it.',
    'Careful: your rival can raise it again, unless you are standing on it.',
  ],
  props: [P('lantern', [6, 0.5, -1.5]), P('lantern', [-1.5, 0.5, 6]), P('tree', [5, -1, 5]), P('column', [-2, -1, -2])],
};

export const DUELS: LevelDef[] = [twinGates, mossBridges];

export const ALL_LEVELS = [...STORY, ...DUELS];
export const levelById = (lid: string) => ALL_LEVELS.find((l) => l.id === lid);
