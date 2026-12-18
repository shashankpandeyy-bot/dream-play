import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Color,
  DoubleSide,
  type Group,
} from 'three';
import type { PropDef, WorldId } from '../puzzle/types';
import { worldOf } from '../puzzle/levels';
import { bakeParts, boxGeo, gemMat, glowMat, lathe, letterMats, type Part } from './assets';
import { LOOKS } from './look';
import { motionPrefs } from './motion';

/**
 * Scenery. None of it is walkable; it is there to make each dream feel like a place.
 * Every prop is one merged geometry with baked colours and soft ambient occlusion, drawn with a
 * shared material: one draw call each (plus a glow sprite for lights).
 */

const propMat = new MeshLambertMaterial({ vertexColors: true });
const cloudMat = new MeshLambertMaterial({
  vertexColors: true,
  emissive: new Color('#fff0e6'),
  emissiveIntensity: 0.32,
});
const lampMat = new MeshBasicMaterial({ color: new Color('#ffe08a').multiplyScalar(1.2), toneMapped: false });
const pennantMat = new MeshLambertMaterial({ color: '#ff7a8a', side: DoubleSide });

const cache = new Map<string, BufferGeometry>();
function built(key: string, make: () => Part[], low = 0.62) {
  let g = cache.get(key);
  if (!g) {
    g = bakeParts(make(), low);
    cache.set(key, g);
  }
  return g;
}

const topOf = (world: WorldId) => LOOKS[world].top ?? worldOf(world).top;

const pennantGeo = (() => {
  const s = new Shape();
  s.moveTo(0, 0);
  s.lineTo(0.42, -0.1);
  s.lineTo(0, -0.22);
  s.closePath();
  return new ShapeGeometry(s);
})();

function towerParts(world: WorldId): Part[] {
  const w = worldOf(world);
  const top = topOf(world);
  return [
    { geo: new CylinderGeometry(0.68, 0.72, 0.22, 24), color: w.side, at: [0, 0.11, 0] },
    { geo: new CylinderGeometry(0.52, 0.58, 2.3, 24), color: top, at: [0, 1.35, 0] },
    { geo: new CylinderGeometry(0.64, 0.6, 0.18, 24), color: w.side, at: [0, 2.48, 0] },
    {
      geo: lathe(
        [
          [0.74, 0],
          [0.6, 0.18],
          [0.42, 0.48],
          [0.2, 0.86],
          [0.04, 1.14],
          [0, 1.2],
        ],
        24,
      ),
      color: w.accent === '#ff7a59' ? '#ff7a59' : '#e8735a',
      at: [0, 2.56, 0],
    },
    { geo: new SphereGeometry(0.09, 12, 10), color: '#ffcf4a', at: [0, 3.82, 0] },
    { geo: new CylinderGeometry(0.018, 0.018, 0.5, 6), color: '#8a5a44', at: [0, 4.05, 0] },
    { geo: new BoxGeometry(0.2, 0.36, 0.08), color: '#8a4a48', at: [0, 1.75, 0.54] },
    { geo: new CylinderGeometry(0.1, 0.1, 0.08, 14, 1, false, 0, Math.PI), color: '#8a4a48', at: [0, 1.93, 0.54], rot: [Math.PI / 2, 0, -Math.PI / 2] },
    { geo: new BoxGeometry(0.08, 0.36, 0.2), color: '#8a4a48', at: [0.54, 1.1, 0] },
    { geo: new BoxGeometry(0.3, 0.46, 0.08), color: '#7a4038', at: [0.22, 0.45, 0.52], rot: [0, 0.4, 0] },
  ];
}

function Tower({ world }: { world: WorldId }) {
  const g = built(`tower:${world}`, () => towerParts(world));
  const flag = useRef<Group>(null);
  const [seed] = useState(() => Math.random() * 6);
  useFrame(({ clock }) => {
    if (flag.current) flag.current.rotation.y = motionPrefs.reduced ? 0.3 : Math.sin(clock.elapsedTime * 2.2 + seed) * 0.35;
  });
  return (
    <group>
      <mesh geometry={g} material={propMat} />
      <group ref={flag} position={[0, 4.28, 0]}>
        <mesh geometry={pennantGeo} material={pennantMat} />
      </group>
    </group>
  );
}

function Tree({ dark }: { dark?: boolean }) {
  const [a, b, c] = dark ? ['#2f6f5a', '#285f4d', '#3f8f6e'] : ['#5fae7a', '#4c9a68', '#86cc95'];
  const g = built(`tree:${dark}`, () => [
    { geo: new CylinderGeometry(0.07, 0.12, 0.95, 8), color: '#8a5a44', at: [0, 0.47, 0] },
    { geo: new IcosahedronGeometry(0.52, 1), color: a, at: [0, 1.18, 0] },
    { geo: new IcosahedronGeometry(0.34, 1), color: c, at: [0.3, 1.5, 0.12] },
    { geo: new IcosahedronGeometry(0.3, 1), color: b, at: [-0.28, 1.38, -0.12] },
    { geo: new IcosahedronGeometry(0.26, 1), color: c, at: [0.05, 1.64, -0.2] },
  ]);
  return <mesh geometry={g} material={propMat} />;
}

function Cypress() {
  const g = built('cypress', () => [
    { geo: new CylinderGeometry(0.06, 0.09, 0.4, 8), color: '#8a5a44', at: [0, 0.2, 0] },
    {
      geo: lathe(
        [
          [0, 0],
          [0.22, 0.05],
          [0.32, 0.32],
          [0.32, 0.66],
          [0.26, 1.02],
          [0.16, 1.36],
          [0.05, 1.62],
          [0, 1.68],
        ],
        14,
      ),
      color: '#2f7a5e',
      at: [0, 0.24, 0],
    },
    {
      geo: lathe(
        [
          [0, 0],
          [0.18, 0.06],
          [0.23, 0.3],
          [0.18, 0.62],
          [0.06, 0.86],
          [0, 0.9],
        ],
        12,
      ),
      color: '#46a07a',
      at: [0.06, 0.78, 0.12],
    },
  ]);
  return <mesh geometry={g} material={propMat} />;
}

function Cloud() {
  const g = built(
    'cloud',
    () =>
      (
        [
          [0, 0, 0, 0.6],
          [0.62, -0.08, 0.1, 0.46],
          [-0.58, -0.1, 0, 0.44],
          [0.2, 0.2, -0.25, 0.42],
          [-0.22, -0.14, 0.32, 0.4],
          [0.95, -0.18, -0.15, 0.3],
        ] as const
      ).map(([x, y, z, r]) => ({
        geo: new SphereGeometry(r, 16, 12),
        color: '#ffffff',
        at: [x, y, z] as const,
        scale: [1, 0.82, 1] as const,
      })),
    0.72,
  );
  const grp = useRef<Group>(null);
  const [seed] = useState(() => Math.random() * 10);
  useFrame(({ clock }) => {
    if (grp.current && !motionPrefs.reduced) grp.current.position.x = Math.sin(clock.elapsedTime * 0.2 + seed) * 0.4;
  });
  return (
    <group ref={grp}>
      <mesh geometry={g} material={cloudMat} />
    </group>
  );
}

function Pawn({ color }: { color?: string }) {
  const c = color ?? '#ffd25a';
  const g = built(`pawn:${c}`, () => [
    {
      geo: lathe(
        [
          [0, 0],
          [0.5, 0],
          [0.53, 0.07],
          [0.46, 0.17],
          [0.36, 0.24],
          [0.29, 0.34],
          [0.21, 0.62],
          [0.18, 0.88],
          [0.3, 0.94],
          [0.3, 1.0],
          [0.15, 1.06],
          [0, 1.08],
        ],
        28,
      ),
      color: c,
    },
    { geo: new SphereGeometry(0.31, 22, 16), color: c, at: [0, 1.3, 0] },
  ]);
  return <mesh geometry={g} material={propMat} />;
}

function Rook() {
  const c = '#ff8a3d';
  const g = built('rook', () => [
    {
      geo: lathe(
        [
          [0, 0],
          [0.6, 0],
          [0.62, 0.1],
          [0.52, 0.22],
          [0.43, 0.36],
          [0.38, 1.2],
          [0.5, 1.34],
          [0.52, 1.62],
          [0, 1.62],
        ],
        28,
      ),
      color: c,
    },
    ...[0, 1, 2, 3].map(
      (i): Part => ({
        geo: new BoxGeometry(0.24, 0.24, 0.24),
        color: c,
        at: [Math.cos((i * Math.PI) / 2 + Math.PI / 4) * 0.38, 1.73, Math.sin((i * Math.PI) / 2 + Math.PI / 4) * 0.38],
        rot: [0, -(i * Math.PI) / 2 - Math.PI / 4, 0],
      }),
    ),
  ]);
  return <mesh geometry={g} material={propMat} />;
}

function LetterBlock({ letter, world }: { letter: string; world: WorldId }) {
  return <mesh position-y={0.5} geometry={boxGeo} material={letterMats(letter, world)} />;
}

function Ball({ color }: { color?: string }) {
  const c = color ?? '#ff5c8a';
  const g = built(
    `ball:${c}`,
    () => [
      { geo: new SphereGeometry(0.4, 28, 20), color: c, at: [0, 0.4, 0] },
      { geo: new TorusGeometry(0.4, 0.04, 8, 40), color: '#fff6e6', at: [0, 0.4, 0], rot: [0.5, 0, 0.3] },
      { geo: new TorusGeometry(0.4, 0.04, 8, 40), color: '#fff6e6', at: [0, 0.4, 0], rot: [0.5, Math.PI / 2, 0.3] },
    ],
    0.7,
  );
  return <mesh geometry={g} material={propMat} />;
}

const lanternFrameGeo = bakeParts(
  [
    { geo: new CylinderGeometry(0.06, 0.12, 0.07, 14), color: '#6a4a2a', at: [0, 0.2, 0] },
    { geo: new CylinderGeometry(0.11, 0.06, 0.06, 14), color: '#6a4a2a', at: [0, -0.2, 0] },
    { geo: new TorusGeometry(0.045, 0.012, 6, 14), color: '#6a4a2a', at: [0, 0.27, 0] },
  ],
  1,
);
const lanternBodyGeo = new SphereGeometry(0.17, 18, 14).scale(1, 1.18, 1);

function Lantern() {
  const g = useRef<Group>(null);
  const [seed] = useState(() => Math.random() * 6);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = motionPrefs.reduced ? 0 : Math.sin(clock.elapsedTime * 1.5 + seed) * 0.08;
  });
  return (
    <group ref={g}>
      <mesh geometry={lanternFrameGeo} material={propMat} />
      <mesh geometry={lanternBodyGeo} material={lampMat} />
      <sprite material={glowMat('#ffd27a', 0.75)} scale={1.3} />
    </group>
  );
}

function Column({ height }: { height: number }) {
  const h = Math.max(0.4, height);
  const g = built(`column:${h}`, () => [
    { geo: new BoxGeometry(0.9, 0.14, 0.9), color: '#5f716c', at: [0, 0.07, 0] },
    { geo: new CylinderGeometry(0.3, 0.33, h - 0.26, 12), color: '#72857f', at: [0, 0.14 + (h - 0.26) / 2, 0] },
    { geo: new BoxGeometry(0.86, 0.12, 0.86), color: '#5f716c', at: [0, h - 0.06, 0] },
    { geo: new BoxGeometry(0.9, 0.06, 0.9), color: '#4f8a5b', at: [0, h + 0.03, 0] },
    { geo: new IcosahedronGeometry(0.16, 0), color: '#5d9e66', at: [0.3, h + 0.06, 0.25] },
    { geo: new IcosahedronGeometry(0.12, 0), color: '#4f8a5b', at: [-0.28, h + 0.05, 0.3] },
  ]);
  return <mesh geometry={g} material={propMat} />;
}

const crystalGeo = new IcosahedronGeometry(0.42, 0).scale(0.8, 1.35, 0.8);

function Crystal() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (g.current && !motionPrefs.reduced) g.current.rotation.y = clock.elapsedTime * 0.6;
  });
  return (
    <group>
      <group ref={g} position-y={0.65}>
        <mesh geometry={crystalGeo} material={gemMat('#7fe7ff')} />
      </group>
      <sprite material={glowMat('#7fe7ff', 0.45)} position-y={0.65} scale={1.8} />
    </group>
  );
}

function Arch({ world }: { world: WorldId }) {
  const w = worldOf(world);
  const top = topOf(world);
  const g = built(`arch:${world}`, () => [
    { geo: new BoxGeometry(0.26, 1.15, 0.26), color: top, at: [-0.5, 0.575, 0] },
    { geo: new BoxGeometry(0.26, 1.15, 0.26), color: top, at: [0.5, 0.575, 0] },
    { geo: new BoxGeometry(0.34, 0.12, 0.34), color: w.side, at: [-0.5, 0.06, 0] },
    { geo: new BoxGeometry(0.34, 0.12, 0.34), color: w.side, at: [0.5, 0.06, 0] },
    { geo: new TorusGeometry(0.5, 0.13, 8, 22, Math.PI), color: top, at: [0, 1.15, 0], scale: [1, 1, 1.0] },
    { geo: new BoxGeometry(0.18, 0.22, 0.3), color: w.side, at: [0, 1.66, 0] },
  ]);
  return <mesh geometry={g} material={propMat} />;
}

function Flag({ color }: { color?: string }) {
  const g = built('flagpole', () => [
    { geo: new CylinderGeometry(0.025, 0.03, 1.4, 8), color: '#8a5a44', at: [0, 0.7, 0] },
    { geo: new SphereGeometry(0.06, 10, 8), color: '#ffcf4a', at: [0, 1.43, 0] },
  ]);
  const flag = useRef<Group>(null);
  const mat = color ? flagMat(color) : pennantMat;
  useFrame(({ clock }) => {
    if (flag.current) flag.current.rotation.y = motionPrefs.reduced ? 0.3 : Math.sin(clock.elapsedTime * 2.4) * 0.4;
  });
  return (
    <group>
      <mesh geometry={g} material={propMat} />
      <group ref={flag} position={[0, 1.36, 0]} scale={1.3}>
        <mesh geometry={pennantGeo} material={mat} />
      </group>
    </group>
  );
}
const flagMats = new Map<string, MeshLambertMaterial>();
function flagMat(c: string) {
  let m = flagMats.get(c);
  if (!m) {
    m = new MeshLambertMaterial({ color: c, side: DoubleSide });
    flagMats.set(c, m);
  }
  return m;
}

/** Little round bushes and flowers, for dressing the lobby island. */
export function Bush({ flowers = '#ff9ab8' }: { flowers?: string }) {
  const g = built(`bush:${flowers}`, () => [
    { geo: new IcosahedronGeometry(0.26, 1), color: '#5fae7a', at: [0, 0.18, 0] },
    { geo: new IcosahedronGeometry(0.2, 1), color: '#86cc95', at: [0.22, 0.14, 0.08] },
    { geo: new IcosahedronGeometry(0.18, 1), color: '#4c9a68', at: [-0.18, 0.12, 0.12] },
    { geo: new SphereGeometry(0.05, 8, 6), color: flowers, at: [0.1, 0.42, 0.12] },
    { geo: new SphereGeometry(0.05, 8, 6), color: '#fff4c2', at: [-0.12, 0.34, 0.2] },
    { geo: new SphereGeometry(0.05, 8, 6), color: flowers, at: [0.3, 0.28, 0.2] },
  ]);
  return <mesh geometry={g} material={propMat} />;
}

/** A tiny cone of rock to hang below floating islands. */
export const rockGeo = bakeParts(
  [
    { geo: new ConeGeometry(0.5, 1.1, 7), color: '#8a6a6a', rot: [Math.PI, 0, 0], at: [0, -0.55, 0] },
    { geo: new CylinderGeometry(0.52, 0.5, 0.18, 7), color: '#7fbf8a', at: [0, 0.09, 0] },
  ],
  0.45,
);

export function Prop({ def, world }: { def: PropDef; world: WorldId }) {
  const s = def.scale ?? 1;
  let body;
  switch (def.kind) {
    case 'tower':
      body = <Tower world={world} />;
      break;
    case 'tree':
      body = <Tree dark={world === 'ruins'} />;
      break;
    case 'cypress':
      body = <Cypress />;
      break;
    case 'cloud':
      body = <Cloud />;
      break;
    case 'pawn':
      body = <Pawn color={def.color} />;
      break;
    case 'rook':
      body = <Rook />;
      break;
    case 'letter':
      body = <LetterBlock letter={def.letter ?? 'A'} world={world} />;
      break;
    case 'ball':
      body = <Ball color={def.color} />;
      break;
    case 'lantern':
      body = <Lantern />;
      break;
    case 'column':
      body = <Column height={s} />;
      break;
    case 'crystal':
      body = <Crystal />;
      break;
    case 'arch':
      body = <Arch world={world} />;
      break;
    case 'flag':
      body = <Flag color={def.color} />;
      break;
    default:
      body = null;
  }
  // Columns build their own height, so they keep a unit scale.
  const scale = def.kind === 'column' ? 1 : s;
  return (
    <group position={def.at as [number, number, number]} scale={scale} rotation-y={def.rot ?? 0}>
      {body}
    </group>
  );
}
