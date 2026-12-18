import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { GEO, getWorldMaterials } from './sharedAssets';
import { distanceToZ } from '../game/core/constants';
import type { ObstacleDef } from '../game/levels/LevelManager';
import type { WorldPalette } from '../data/worlds';

function hashPhase(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((h >>> 0) % 628) / 100;
}

/** Ammo crystal: spins and bobs. Animation mutates the ref directly; no React state per frame. */
export const Crystal = memo(function Crystal({ def, palette }: { def: ObstacleDef; palette: WorldPalette }) {
  const m = getWorldMaterials(palette);
  const gem = useRef<THREE.Mesh>(null);
  // Deterministic per-crystal phase so neighbours don't bob in sync (and renders stay pure).
  const phase = hashPhase(def.id);
  useFrame(({ clock }, delta) => {
    const g = gem.current;
    if (!g) return;
    g.rotation.y += delta * 1.6;
    g.position.y = Math.sin(clock.elapsedTime * 2 + phase) * 0.12;
  });
  return (
    <group position={[def.x, def.y, distanceToZ(def.d)]} name={`crystal-${def.id}`}>
      <mesh ref={gem} geometry={GEO.crystal} material={m.crystal} scale={[0.42, 0.62, 0.42]} />
      <sprite material={m.crystalGlow} scale={[1.8, 1.8, 1]} />
    </group>
  );
});
