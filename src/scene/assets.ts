import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RingGeometry,
  SRGBColorSpace,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { worldOf } from '../puzzle/levels';
import type { WorldId } from '../puzzle/types';

/** Geometry and materials shared by every board, built once. */

export const boxGeo = new BoxGeometry(1, 1, 1);
export const discGeo = new CylinderGeometry(0.34, 0.34, 0.05, 28);
export const ringGeo = new RingGeometry(0.3, 0.42, 32);
export const dotGeo = new CylinderGeometry(0.11, 0.11, 0.02, 14);

/** Four steps rising toward +x inside one unit cell. */
export const stairGeo: BufferGeometry = (() => {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const h = (i + 1) * 0.25;
    const g = new BoxGeometry(0.25, h, 1);
    g.translate(-0.5 + 0.125 + i * 0.25, -0.5 + h / 2, 0);
    parts.push(g);
  }
  return mergeGeometries(parts)!;
})();

const lambert = (color: string, emissive = '#000000', ei = 0) =>
  new MeshLambertMaterial({ color, emissive: new Color(emissive), emissiveIntensity: ei });

export const MECH_COLORS = ['#ffcf4a', '#5ce1ff', '#ff6fb1', '#9dff7a'];

export interface WorldMats {
  block: Material[];
  dark: Material[];
  stair: Material;
  goal: Material[];
  mech: Material[][];
  plate: Material;
  dot: Material;
  ring: Material;
  hintRing: Material;
}

const cache = new Map<WorldId, WorldMats>();

/** Box face order: +x, -x, +y, -y, +z, -z. Top gets the light colour, sides the deep one. */
const faces = (top: Material, side: Material) => [side, side, top, side, side, side];

export function worldMats(world: WorldId): WorldMats {
  const hit = cache.get(world);
  if (hit) return hit;
  const w = worldOf(world);
  const top = lambert(w.top);
  const side = lambert(w.side);
  const darkTop = lambert(new Color(w.top).multiplyScalar(0.78).getStyle());
  const darkSide = lambert(new Color(w.side).multiplyScalar(0.7).getStyle());
  const mats: WorldMats = {
    block: faces(top, side),
    dark: faces(darkTop, darkSide),
    stair: lambert(new Color(w.top).lerp(new Color(w.side), 0.25).getStyle()),
    goal: faces(lambert('#fff4c2', '#ffcf4a', 0.45), side),
    mech: MECH_COLORS.map((c) =>
      faces(
        lambert(new Color(w.top).lerp(new Color(c), 0.35).getStyle()),
        lambert(new Color(w.side).lerp(new Color(c), 0.45).getStyle()),
      ),
    ),
    plate: lambert('#ff5c9a', '#ff2f7a', 0.5),
    dot: new MeshBasicMaterial({ color: '#2fd3c8', transparent: true, opacity: 0.9, depthWrite: false }),
    ring: new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }),
    hintRing: new MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.95, depthWrite: false }),
  };
  cache.set(world, mats);
  return mats;
}

const letterCache = new Map<string, Material[]>();

/** A toy block with its letter painted on the two faces the camera sees. */
export function letterMats(letter: string, world: WorldId): Material[] {
  const key = `${world}:${letter}`;
  const hit = letterCache.get(key);
  if (hit) return hit;
  const make = (bg: string, fg: string) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = bg;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 8;
    g.strokeRect(8, 8, 112, 112);
    g.fillStyle = fg;
    g.font = '900 92px "Barlow Condensed", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(letter, 64, 70);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return new MeshLambertMaterial({ map: t });
  };
  const sideA = make('#ff8a3d', '#fff4dc');
  const sideB = make('#3fa9f5', '#fff4dc');
  const top = lambert('#ffd25a');
  const mats = [sideA, sideA, top, top, sideB, sideB];
  letterCache.set(key, mats);
  return mats;
}
