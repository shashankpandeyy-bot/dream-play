import { memo } from 'react';
import { GEO, getWorldMaterials } from './sharedAssets';
import { distanceToZ } from '../game/core/constants';
import type { ObstacleDef } from '../game/levels/LevelManager';
import type { WorldPalette } from '../data/worlds';

const FRAME = 0.07;

/**
 * A pane of dream glass: thin glass slab, bright frame, and a diagonal glint that
 * reads as glass even when the environment reflection is dim. All meshes share
 * geometry and materials (see sharedAssets).
 */
export const GlassWall = memo(function GlassWall({ def, palette }: { def: ObstacleDef; palette: WorldPalette }) {
  const m = getWorldMaterials(palette);
  const w = def.w ?? 1;
  const h = def.h ?? 1;
  const bars: [number, number, number, number][] = [
    [0, h / 2, w + FRAME, FRAME],
    [0, -h / 2, w + FRAME, FRAME],
    [w / 2, 0, FRAME, h],
    [-w / 2, 0, FRAME, h],
  ];
  return (
    <group position={[def.x, def.y, distanceToZ(def.d)]} name={`pane-${def.id}`}>
      <mesh geometry={GEO.unitBox} material={m.glass} scale={[w, h, 0.05]} renderOrder={2} />
      {bars.map(([x, y, sx, sy], i) => (
        <mesh key={i} geometry={GEO.unitBox} material={m.frame} position={[x, y, 0]} scale={[sx, sy, FRAME]} />
      ))}
      <mesh
        geometry={GEO.plane}
        material={m.glint}
        position={[-w * 0.15, 0, 0.03]}
        rotation={[0, 0, -0.7]}
        scale={[Math.min(w, h) * 0.18, Math.hypot(w, h) * 0.8, 1]}
        renderOrder={3}
      />
    </group>
  );
});
