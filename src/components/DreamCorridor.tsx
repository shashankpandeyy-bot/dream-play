import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { WORLD } from '../game/core/constants';
import { GEO, getWorldMaterials } from './sharedAssets';
import type { WorldPalette } from '../data/worlds';

/** Periods drawn: one behind the camera, the rest ahead (fog hides the far end). */
const PERIODS_BEHIND = 1;
const PERIODS_AHEAD = 5;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

interface Box {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  tint: number;
}

/** One period of Folding City: buildings on both sides plus the inverted city hanging overhead. */
function buildPeriod(seed: number): Box[] {
  const r = mulberry32(seed);
  const P = WORLD.environmentPeriod;
  const boxes: Box[] = [];
  for (const side of [-1, 1]) {
    let z = 0;
    while (z < P - 3) {
      const depth = 4 + r() * 5;
      if (z + depth > P) break;
      const width = 4 + r() * 5;
      const height = 7 + r() * 30;
      boxes.push({ x: side * (7 + width / 2 + r() * 2), y: height / 2, z: -(z + depth / 2), sx: width, sy: height, sz: depth, tint: r() });
      z += depth + 0.5 + r() * 2;
    }
  }
  for (let k = 0; k < 3; k++) {
    const height = 12 + r() * 30;
    const width = 5 + r() * 8;
    boxes.push({ x: (r() < 0.5 ? -1 : 1) * (8 + r() * 40), y: 78 - height / 2, z: -r() * P, sx: width, sy: height, sz: width, tint: r() });
  }
  return boxes;
}

const TINTS = ['#ffffff', '#d9ccff', '#ffd6e6'].map((c) => new THREE.Color(c));

/**
 * Folding City scenery. Built for exactly one environment period and repeated, so the
 * parent group can snap forward by whole periods (treadmill) with no visible seam.
 * Buildings are one InstancedMesh: a single draw call whatever the count.
 */
export function DreamCorridor({ palette, density }: { palette: WorldPalette; density: number }) {
  const P = WORLD.environmentPeriod;
  const periods = PERIODS_BEHIND + PERIODS_AHEAD;
  const shared = getWorldMaterials(palette);
  const buildings = useRef<THREE.InstancedMesh>(null);

  const assets = useMemo(() => {
    const windows = canvasTexture(64, 128, (ctx) => {
      const r = mulberry32(7);
      ctx.fillStyle = '#2b2160';
      ctx.fillRect(0, 0, 64, 128);
      const lit = ['#ffd27a', '#ffb3c8', '#bfe9ff', '#ffe9a8'];
      for (let y = 4; y < 124; y += 8)
        for (let x = 4; x < 60; x += 8) {
          ctx.fillStyle = r() < 0.45 ? lit[Math.floor(r() * lit.length)] : 'rgba(0,0,0,.25)';
          ctx.fillRect(x, y, 4, 5);
        }
    });
    const road = canvasTexture(64, 256, (ctx) => {
      ctx.fillStyle = '#231a44';
      ctx.fillRect(0, 0, 64, 256);
      ctx.fillStyle = '#ffd27a';
      for (let y = 0; y < 256; y += 64) ctx.fillRect(30, y, 4, 32);
      ctx.fillStyle = '#3a2d6c';
      ctx.fillRect(0, 0, 3, 256);
      ctx.fillRect(61, 0, 3, 256);
    });
    road.wrapT = THREE.RepeatWrapping;
    road.repeat.set(1, (P * periods) / 16);
    return {
      building: new THREE.MeshLambertMaterial({ map: windows }),
      road: new THREE.MeshLambertMaterial({ map: road }),
      walk: new THREE.MeshLambertMaterial({ color: '#4a3a8a' }),
      pole: new THREE.MeshLambertMaterial({ color: '#1f1650' }),
      period: buildPeriod(1234),
    };
  }, [P, periods]);

  const total = assets.period.length * periods;

  useLayoutEffect(() => {
    const mesh = buildings.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    let i = 0;
    for (let k = -PERIODS_BEHIND; k < PERIODS_AHEAD; k++)
      for (const b of assets.period) {
        p.set(b.x, b.y, b.z - k * P);
        s.set(b.sx, b.sy, b.sz);
        mesh.setMatrixAt(i, m.compose(p, q, s));
        mesh.setColorAt(i, TINTS[Math.floor(b.tint * TINTS.length)]);
        i++;
      }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // Quality tiers draw fewer buildings; the far, small ones are interleaved so thinning stays even.
    mesh.count = Math.max(1, Math.round(total * density));
    mesh.computeBoundingSphere();
  }, [assets, total, density, P]);

  const length = P * periods;
  const centerZ = -(length / 2) + PERIODS_BEHIND * P;
  const lamps: number[] = [];
  for (let k = -PERIODS_BEHIND; k < PERIODS_AHEAD; k++) lamps.push(-(k * P + 6), -(k * P + 30));

  return (
    <group name="dream-corridor">
      <mesh geometry={GEO.unitBox} material={assets.road} position={[0, -0.1, centerZ]} scale={[7.4, 0.2, length]} />
      <mesh geometry={GEO.unitBox} material={assets.walk} position={[-5.2, 0.05, centerZ]} scale={[3, 0.3, length]} />
      <mesh geometry={GEO.unitBox} material={assets.walk} position={[5.2, 0.05, centerZ]} scale={[3, 0.3, length]} />
      <instancedMesh ref={buildings} args={[GEO.unitBox, assets.building, total]} frustumCulled={false} />
      {lamps.map((z, i) => {
        const x = i % 2 ? 4.2 : -4.2;
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh geometry={GEO.unitBox} material={assets.pole} position={[0, 1.8, 0]} scale={[0.12, 3.6, 0.12]} />
            <sprite material={shared.glow} position={[0, 3.6, 0]} scale={[1.6, 1.6, 1]} />
          </group>
        );
      })}
    </group>
  );
}
