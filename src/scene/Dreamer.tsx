import { forwardRef, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Sprite } from 'three';
import type { Skin } from '../game/profile';
import { charBasic, dreamerGeo as G, dreamerMats, flatGeo, fxMats, glowMat } from './assets';
import { motionPrefs, type DreamerFx } from './motion';

interface DreamerProps {
  skin: Skin;
  /** Echo: dark face, glowing eyes, cyan rim and aura. */
  masked?: boolean;
  scale?: number;
  idle?: boolean;
  /** Hop, landing and "nope" feedback written by the board. */
  fx?: DreamerFx;
}

/**
 * Mira (and her rival Echo, and Kai): a small dreamer in a sleeping robe and a floppy nightcap,
 * carrying a lantern. Built from shared merged primitives (about nine draw calls).
 * The outer group is positioned by the board; the inner one bobs, squashes and turns.
 */
export const Dreamer = forwardRef<Group, DreamerProps>(function Dreamer(
  { skin, masked = false, scale = 1, idle = true, fx },
  ref,
) {
  const inner = useRef<Group>(null);
  const lantern = useRef<Group>(null);
  const mats = dreamerMats(skin, masked);
  const [phase] = useState(() => Math.random() * 6);

  useFrame(({ clock }) => {
    const b = inner.current;
    if (!b) return;
    const t = clock.elapsedTime;
    if (motionPrefs.reduced) {
      b.scale.set(1, 1, 1);
      b.position.y = 0;
      b.rotation.set(0, 0, 0);
      if (lantern.current) lantern.current.rotation.z = 0;
      return;
    }
    let sy = 1;
    let y = 0;
    let ry = 0;
    let rz = 0;
    let swing = Math.sin((t + phase) * 2.1) * 0.1;
    if (fx && fx.hop >= 0) {
      // Stretch while airborne.
      sy = 1 + 0.1 * Math.sin(fx.hop * Math.PI);
      swing = Math.sin(fx.hop * Math.PI * 2) * 0.35;
    } else if (idle) {
      const k = Math.sin((t + phase) * 2.2);
      y = (k * 0.5 + 0.5) * 0.024;
      sy = 1 + k * 0.02;
      rz = Math.sin((t + phase) * 1.3) * 0.03;
    }
    if (fx) {
      // Squash on landing, then a small springy overshoot.
      const la = t - fx.land;
      if (la >= 0 && la < 0.55) {
        const k = la / 0.55;
        sy *= 1 - 0.22 * Math.exp(-k * 4) * Math.cos(k * Math.PI * 2.6);
      }
      const sa = t - fx.step;
      if (sa >= 0 && sa < 0.16) sy *= 1 - 0.1 * Math.sin((sa / 0.16) * Math.PI);
      // A quick head shake when a tap is refused.
      const na = t - fx.nope;
      if (na >= 0 && na < 0.5) ry = Math.sin(na * 30) * 0.34 * (1 - na / 0.5);
    }
    const sxz = 1 / Math.sqrt(sy);
    b.scale.set(sxz, sy, sxz);
    b.position.y = y;
    b.rotation.set(0, ry, rz);
    if (lantern.current) lantern.current.rotation.z = swing;
  });

  return (
    <group ref={ref} scale={scale}>
      <mesh geometry={flatGeo} material={fxMats.shadow} scale={0.74} position-y={0.012} renderOrder={1} />
      <group ref={inner}>
        <mesh geometry={G.cloak} material={mats.cloak} />
        <mesh geometry={G.trim} material={mats.trim} />
        <mesh geometry={G.skin} material={mats.skin} />
        <mesh geometry={G.eyes} material={mats.eye} />
        {!masked && <mesh geometry={G.shine} material={charBasic.shine} />}
        {!masked && <mesh geometry={G.face} material={charBasic.face} />}
        <group ref={lantern} position={G.lanternAt as [number, number, number]}>
          <mesh geometry={G.lanternFrame} material={mats.trim} />
          <mesh geometry={G.lanternCore} material={mats.core} />
          <sprite material={glowMat(skin.glow, 0.8)} position-y={-0.12} scale={0.6} />
        </group>
        {masked && <sprite material={glowMat(skin.glow, 0.32)} position-y={0.62} scale={1.6} />}
      </group>
    </group>
  );
});

/** Lumi, the wisp who guides Mira: a warm little light with a face, a halo and an orbiting spark. */
export const Wisp = forwardRef<Group, { color?: string }>(function Wisp({ color = '#fff3b0' }, ref) {
  const spark = useRef<Group>(null);
  const face = useRef<Sprite>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const still = motionPrefs.reduced;
    if (spark.current) spark.current.rotation.y = still ? 0.8 : t * 3;
    if (face.current) face.current.scale.setScalar(still ? 0.44 : 0.44 + Math.sin(t * 6.5) * 0.015);
  });
  return (
    <group ref={ref}>
      <sprite material={glowMat(color, 0.5)} scale={1.05} />
      <sprite ref={face} material={charBasic.lumi} scale={0.44} renderOrder={3} />
      <group ref={spark}>
        <sprite material={glowMat('#ffffff', 0.95)} position={[0.25, 0.06, 0]} scale={0.12} />
      </group>
    </group>
  );
});
