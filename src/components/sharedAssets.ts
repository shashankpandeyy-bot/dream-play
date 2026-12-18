import * as THREE from 'three';
import type { WorldId, WorldPalette } from '../data/worlds';

/**
 * Geometries and materials are created once and shared by every instance.
 * Components pass these to <mesh geometry material> rather than declaring their own,
 * which keeps GPU memory flat however many panes or crystals are on screen.
 */
export const GEO = {
  unitBox: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  crystal: new THREE.OctahedronGeometry(1, 0),
  sphere: new THREE.SphereGeometry(1, 16, 12),
};

export interface WorldMaterials {
  glass: THREE.MeshPhysicalMaterial;
  frame: THREE.MeshBasicMaterial;
  glint: THREE.MeshBasicMaterial;
  crystal: THREE.MeshStandardMaterial;
  floor: THREE.MeshLambertMaterial;
  accent: THREE.MeshBasicMaterial;
  glow: THREE.SpriteMaterial;
  crystalGlow: THREE.SpriteMaterial;
}

let glowTexture: THREE.Texture | null = null;

/** Soft radial dot used for lamp and crystal halos (additive sprites, cheaper than bloom). */
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

const cache = new Map<WorldId, WorldMaterials>();

export function getWorldMaterials(p: WorldPalette): WorldMaterials {
  const hit = cache.get(p.id);
  if (hit) return hit;
  const glow = getGlowTexture();
  const m: WorldMaterials = {
    // No transmission: it costs an extra full-scene render pass on phones. Reflections come from the
    // scene environment map, and low opacity sells the glass.
    glass: new THREE.MeshPhysicalMaterial({
      color: p.glass,
      roughness: 0.04,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    frame: new THREE.MeshBasicMaterial({ color: p.glassEdge, transparent: true, opacity: 0.9 }),
    glint: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    crystal: new THREE.MeshStandardMaterial({
      color: p.crystal,
      emissive: p.crystal,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.1,
      flatShading: true,
    }),
    floor: new THREE.MeshLambertMaterial({ color: p.floor }),
    accent: new THREE.MeshBasicMaterial({ color: p.accent }),
    glow: new THREE.SpriteMaterial({ map: glow, color: p.accent, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    crystalGlow: new THREE.SpriteMaterial({ map: glow, color: p.crystal, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
  cache.set(p.id, m);
  return m;
}

/** Free GPU memory for a world that is no longer loaded (called on world change). */
export function disposeWorldMaterials(id: WorldId): void {
  const m = cache.get(id);
  if (!m) return;
  Object.values(m).forEach((mat) => mat.dispose());
  cache.delete(id);
}
