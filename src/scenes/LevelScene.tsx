import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { WORLDS } from '../data/worlds';
import { WORLD } from '../game/core/constants';
import { runtime, resetRuntime } from '../game/core/runtime';
import { cameraPose, fovForAspect } from '../game/player/CameraController';
import type { LevelDef } from '../game/levels/LevelManager';
import { QUALITY } from '../game/systems/PerformanceManager';
import { useGameStore } from '../store/gameStore';
import { SkyDome } from '../components/SkyDome';
import { DreamCorridor } from '../components/DreamCorridor';
import { GlassWall } from '../components/GlassWall';
import { Crystal } from '../components/Crystal';

/**
 * Palette light values were tuned under three.js's old (pre-r155) light units; current
 * physically based units render about this much darker, so scale them up here.
 */
const LIGHT_UNITS = 2.4;

/** Longest frame step we simulate; a stall (tab switch, GC) must not teleport the player. */
const MAX_STEP = 1 / 20;

/**
 * Foundation scene: lights, sky, scenery and the level's glass and crystals, with the
 * camera flying the level on a loop. Gameplay systems (throwing, shattering, crashing,
 * scoring) plug in here next; see docs/03-technical-plan.md.
 */
export function LevelScene({ level }: { level: LevelDef }) {
  const palette = WORLDS[level.world];
  const quality = useGameStore((s) => s.quality);
  const treadmill = useRef<THREE.Group>(null);
  const lastAspect = useRef(0);

  useEffect(() => {
    resetRuntime();
  }, [level]);

  useFrame(({ clock, camera, size }, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    if (aspect !== lastAspect.current) {
      lastAspect.current = aspect;
      cam.fov = fovForAspect(aspect);
      cam.updateProjectionMatrix();
    }

    const step = Math.min(delta, MAX_STEP) * runtime.timeScale;
    runtime.distance += level.speed * step;
    if (runtime.distance > level.length) runtime.distance = 0;
    runtime.progress = runtime.distance / level.length;
    runtime.fps += (1 / Math.max(delta, 1e-3) - runtime.fps) * 0.05;

    const pose = cameraPose(runtime.distance, clock.elapsedTime);
    cam.position.set(pose.x, pose.y, pose.z);
    cam.rotation.set(0, 0, pose.roll);

    const g = treadmill.current;
    if (g) g.position.z = -Math.floor(runtime.distance / WORLD.environmentPeriod) * WORLD.environmentPeriod;
  });

  return (
    <>
      <fog attach="fog" args={[palette.fog.color, palette.fog.near, palette.fog.far]} />
      <hemisphereLight args={[palette.hemi.sky, palette.hemi.ground, palette.hemi.intensity * LIGHT_UNITS]} />
      <directionalLight color={palette.key.color} intensity={palette.key.intensity * LIGHT_UNITS} position={[4, 10, 6]} />
      <SkyDome palette={palette} />
      {/* Rendered once into a small cube map, offline: gives glass and crystals something to reflect. */}
      <Environment frames={1} resolution={128}>
        <Lightformer form="rect" intensity={2.2} color={palette.sky[2]} position={[0, 4, -12]} scale={[16, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} color={palette.accent} position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[20, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color={palette.crystal} position={[8, 2, 0]} rotation-y={-Math.PI / 2} scale={[20, 3, 1]} />
        <Lightformer form="ring" intensity={3} color="#ffffff" position={[0, 8, -4]} scale={3} />
      </Environment>
      <group ref={treadmill}>
        <DreamCorridor palette={palette} density={QUALITY[quality].sceneryDensity} />
      </group>
      {level.obstacles.map((o) =>
        o.kind === 'pane' ? <GlassWall key={o.id} def={o} palette={palette} /> : <Crystal key={o.id} def={o} palette={palette} />,
      )}
    </>
  );
}
