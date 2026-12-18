import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Group, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import type { PropDef, WorldId } from '../puzzle/types';
import { worldOf } from '../puzzle/levels';
import { letterMats } from './assets';

/** Scenery. None of it is walkable; it is there to make each dream feel like a place. */

const lam = (c: string) => new MeshLambertMaterial({ color: c });
const M = {
  cream: lam('#fbe8cf'),
  coral: lam('#e48b7b'),
  roof: lam('#ff7a59'),
  leaf: lam('#5fae7a'),
  leafDark: lam('#2f6f5a'),
  trunk: lam('#8a5a44'),
  cloud: new MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 }),
  pawn: lam('#ffd25a'),
  rook: lam('#ff8a3d'),
  stone: lam('#6f817c'),
  moss: lam('#4f8a5b'),
  gold: lam('#ffcf4a'),
  lamp: new MeshBasicMaterial({ color: '#ffe08a' }),
  crystal: new MeshLambertMaterial({ color: '#7fe7ff', emissive: new Color('#2aa8d8'), emissiveIntensity: 0.5 }),
};

function Tower({ world }: { world: WorldId }) {
  const w = worldOf(world);
  const body = useMemo(() => lam(w.top), [w.top]);
  return (
    <group>
      <mesh position-y={1.2} material={body}>
        <cylinderGeometry args={[0.55, 0.6, 2.4, 20]} />
      </mesh>
      <mesh position-y={2.45} material={M.coral}>
        <cylinderGeometry args={[0.66, 0.66, 0.18, 20]} />
      </mesh>
      <mesh position-y={3.05} material={M.roof}>
        <coneGeometry args={[0.66, 1.1, 20]} />
      </mesh>
      <mesh position={[0, 1.5, 0.56]} material={M.coral}>
        <boxGeometry args={[0.2, 0.36, 0.05]} />
      </mesh>
      <mesh position={[0, 3.75, 0]} material={M.gold}>
        <sphereGeometry args={[0.09, 10, 10]} />
      </mesh>
    </group>
  );
}

function Tree({ dark }: { dark?: boolean }) {
  return (
    <group>
      <mesh position-y={0.45} material={M.trunk}>
        <cylinderGeometry args={[0.08, 0.12, 0.9, 8]} />
      </mesh>
      <mesh position-y={1.15} material={dark ? M.leafDark : M.leaf}>
        <icosahedronGeometry args={[0.55, 0]} />
      </mesh>
      <mesh position={[0.25, 1.5, 0.1]} material={dark ? M.leafDark : M.leaf}>
        <icosahedronGeometry args={[0.32, 0]} />
      </mesh>
    </group>
  );
}

function Cypress() {
  return (
    <group>
      <mesh position-y={0.2} material={M.trunk}>
        <cylinderGeometry args={[0.07, 0.09, 0.4, 8]} />
      </mesh>
      <mesh position-y={1} material={M.leafDark}>
        <coneGeometry args={[0.32, 1.6, 10]} />
      </mesh>
    </group>
  );
}

function Cloud() {
  const g = useRef<Group>(null);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.x = Math.sin(clock.elapsedTime * 0.2 + seed) * 0.4;
  });
  return (
    <group ref={g}>
      <mesh material={M.cloud}>
        <sphereGeometry args={[0.6, 14, 12]} />
      </mesh>
      <mesh position={[0.6, -0.1, 0.1]} material={M.cloud}>
        <sphereGeometry args={[0.45, 14, 12]} />
      </mesh>
      <mesh position={[-0.55, -0.12, 0]} material={M.cloud}>
        <sphereGeometry args={[0.42, 14, 12]} />
      </mesh>
    </group>
  );
}

function Pawn({ color }: { color?: string }) {
  const m = useMemo(() => (color ? lam(color) : M.pawn), [color]);
  return (
    <group>
      <mesh position-y={0.15} material={m}>
        <cylinderGeometry args={[0.45, 0.5, 0.3, 20]} />
      </mesh>
      <mesh position-y={0.7} material={m}>
        <cylinderGeometry args={[0.18, 0.36, 0.9, 20]} />
      </mesh>
      <mesh position-y={1.35} material={m}>
        <sphereGeometry args={[0.32, 18, 14]} />
      </mesh>
    </group>
  );
}

function Rook() {
  return (
    <group>
      <mesh position-y={0.18} material={M.rook}>
        <cylinderGeometry args={[0.55, 0.6, 0.36, 20]} />
      </mesh>
      <mesh position-y={0.9} material={M.rook}>
        <cylinderGeometry args={[0.38, 0.45, 1.2, 20]} />
      </mesh>
      <mesh position-y={1.6} material={M.rook}>
        <cylinderGeometry args={[0.5, 0.42, 0.3, 20]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[Math.cos((i * Math.PI) / 2) * 0.36, 1.85, Math.sin((i * Math.PI) / 2) * 0.36]}
          material={M.rook}
        >
          <boxGeometry args={[0.22, 0.22, 0.22]} />
        </mesh>
      ))}
    </group>
  );
}

function LetterBlock({ letter, world }: { letter: string; world: WorldId }) {
  const mats = useMemo(() => letterMats(letter, world), [letter, world]);
  return (
    <mesh position-y={0.5} material={mats}>
      <boxGeometry args={[1, 1, 1]} />
    </mesh>
  );
}

function Lantern() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = Math.sin(clock.elapsedTime * 1.5) * 0.08;
  });
  return (
    <group ref={g}>
      <mesh material={M.lamp}>
        <sphereGeometry args={[0.16, 12, 12]} />
      </mesh>
      <mesh material={new MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.2, depthWrite: false })}>
        <sphereGeometry args={[0.38, 14, 14]} />
      </mesh>
    </group>
  );
}

function Column() {
  return (
    <group>
      <mesh position-y={0.5} material={M.stone}>
        <boxGeometry args={[0.8, 1, 0.8]} />
      </mesh>
      <mesh position-y={1.03} material={M.moss}>
        <boxGeometry args={[0.84, 0.08, 0.84]} />
      </mesh>
    </group>
  );
}

function Crystal() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.y = clock.elapsedTime * 0.6;
  });
  return (
    <group ref={g}>
      <mesh position-y={0.6} material={M.crystal}>
        <octahedronGeometry args={[0.45, 0]} />
      </mesh>
    </group>
  );
}

function Ball({ color }: { color?: string }) {
  const m = useMemo(() => lam(color ?? '#ff5c8a'), [color]);
  return (
    <mesh position-y={0.4} material={m}>
      <sphereGeometry args={[0.4, 20, 16]} />
    </mesh>
  );
}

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
      body = <Column />;
      break;
    case 'crystal':
      body = <Crystal />;
      break;
    default:
      body = null;
  }
  const scale: [number, number, number] = def.kind === 'column' ? [1, s, 1] : [s, s, s];
  return (
    <group position={def.at} scale={scale} rotation-y={def.rot ?? 0}>
      {body}
    </group>
  );
}
