import { forwardRef, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Group, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import type { Skin } from '../game/profile';

/**
 * Mira (and her rival Echo, and Kai): a small dreamer in a sleeping cloak and nightcap,
 * carrying a lantern. Built from primitives so it costs nothing to load.
 * The outer group is positioned by the board; the inner one bobs and turns.
 */
export const Dreamer = forwardRef<Group, { skin: Skin; masked?: boolean; scale?: number; idle?: boolean }>(
  function Dreamer({ skin, masked = false, scale = 1, idle = true }, ref) {
    const inner = useRef<Group>(null);
    const mats = useMemo(
      () => ({
        cloak: new MeshLambertMaterial({ color: skin.cloak }),
        trim: new MeshLambertMaterial({ color: skin.trim }),
        face: new MeshLambertMaterial({ color: masked ? '#1b1433' : '#ffe2cc' }),
        eye: new MeshBasicMaterial({ color: masked ? skin.glow : '#2a1d3a' }),
        glow: new MeshBasicMaterial({ color: new Color(skin.glow).multiplyScalar(1.2) }),
        shadow: new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false }),
        cheek: new MeshBasicMaterial({ color: '#ff9db5' }),
      }),
      [skin, masked],
    );
    const phase = useMemo(() => Math.random() * 6, []);

    useFrame(({ clock }) => {
      if (!inner.current || !idle) return;
      const t = clock.elapsedTime + phase;
      inner.current.position.y = Math.abs(Math.sin(t * 2.2)) * 0.03;
      inner.current.rotation.z = Math.sin(t * 1.3) * 0.03;
    });

    return (
      <group ref={ref} scale={scale}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.01} material={mats.shadow}>
          <circleGeometry args={[0.26, 20]} />
        </mesh>
        <group ref={inner} name="body">
          <mesh position-y={0.27} material={mats.cloak}>
            <coneGeometry args={[0.27, 0.56, 18]} />
          </mesh>
          <mesh position-y={0.5} material={mats.trim}>
            <torusGeometry args={[0.13, 0.04, 8, 18]} />
          </mesh>
          <mesh position-y={0.66} material={mats.face}>
            <sphereGeometry args={[0.2, 20, 16]} />
          </mesh>
          <mesh position={[-0.07, 0.68, 0.17]} material={mats.eye}>
            <sphereGeometry args={[0.028, 8, 8]} />
          </mesh>
          <mesh position={[0.07, 0.68, 0.17]} material={mats.eye}>
            <sphereGeometry args={[0.028, 8, 8]} />
          </mesh>
          {!masked && (
            <>
              <mesh position={[-0.12, 0.62, 0.14]} material={mats.cheek}>
                <sphereGeometry args={[0.03, 8, 8]} />
              </mesh>
              <mesh position={[0.12, 0.62, 0.14]} material={mats.cheek}>
                <sphereGeometry args={[0.03, 8, 8]} />
              </mesh>
            </>
          )}
          <group position={[0, 0.8, -0.02]} rotation={[-0.35, 0, 0.25]}>
            <mesh position-y={0.16} material={mats.cloak}>
              <coneGeometry args={[0.19, 0.42, 16]} />
            </mesh>
            <mesh position={[0, 0.38, 0]} material={mats.trim}>
              <sphereGeometry args={[0.065, 10, 10]} />
            </mesh>
            <mesh position-y={-0.02} material={mats.trim}>
              <torusGeometry args={[0.18, 0.035, 8, 20]} />
            </mesh>
          </group>
          <group position={[0.3, 0.32, 0.06]}>
            <mesh position-y={0.12} material={mats.trim}>
              <torusGeometry args={[0.05, 0.012, 6, 12]} />
            </mesh>
            <mesh material={mats.glow}>
              <sphereGeometry args={[0.075, 12, 12]} />
            </mesh>
          </group>
        </group>
      </group>
    );
  },
);

/** Lumi, the wisp who guides Mira: a soft light with a little orbiting spark. */
export const Wisp = forwardRef<Group, { color?: string }>(function Wisp({ color = '#fff3b0' }, ref) {
  const spark = useRef<Group>(null);
  const mats = useMemo(
    () => ({
      core: new MeshBasicMaterial({ color }),
      halo: new MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }),
    }),
    [color],
  );
  useFrame(({ clock }) => {
    if (spark.current) spark.current.rotation.y = clock.elapsedTime * 3;
  });
  return (
    <group ref={ref}>
      <mesh material={mats.core}>
        <sphereGeometry args={[0.09, 12, 12]} />
      </mesh>
      <mesh material={mats.halo}>
        <sphereGeometry args={[0.2, 14, 14]} />
      </mesh>
      <group ref={spark}>
        <mesh position={[0.22, 0.05, 0]} material={mats.core}>
          <sphereGeometry args={[0.03, 8, 8]} />
        </mesh>
      </group>
    </group>
  );
});
