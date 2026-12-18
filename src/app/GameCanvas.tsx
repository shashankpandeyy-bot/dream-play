import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { WORLD } from '../game/core/constants';
import { runtime } from '../game/core/runtime';
import { QUALITY, stepTier } from '../game/systems/PerformanceManager';
import { useGameStore } from '../store/gameStore';
import { LevelScene } from '../scenes/LevelScene';
import { level01 } from '../data/levels/level01';

export function GameCanvas() {
  const quality = useGameStore((s) => s.quality);
  const screen = useGameStore((s) => s.screen);
  const setQuality = useGameStore((s) => s.setQuality);
  // Antialiasing can only be chosen when the WebGL context is created, so it is fixed at startup.
  const [antialias] = useState(() => QUALITY[useGameStore.getState().quality].tier !== 'low');
  const q = QUALITY[quality];

  return (
    <div className="game-canvas" role="img" aria-label="Dream Play 3D view">
      <Canvas
        dpr={[1, q.maxDpr]}
        // Paused means paused: no rendering, no battery drain.
        frameloop={screen === 'paused' ? 'never' : 'always'}
        gl={{ antialias, powerPreference: 'high-performance' }}
        camera={{ fov: 70, near: 0.1, far: 420, position: [0, WORLD.cameraHeight, 0] }}
        onCreated={({ gl, scene }) => {
          // Development-only handle for automated play tests and profiling (stripped from production builds).
          if (import.meta.env.DEV) Object.assign(window, { __dreamplay: { gl, scene, runtime, store: useGameStore } });
        }}
      >
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setQuality(stepTier(useGameStore.getState().quality, 'down'))}
          onIncline={() => setQuality(stepTier(useGameStore.getState().quality, 'up'))}
          onFallback={() => setQuality('low')}
        />
        <Suspense fallback={null}>
          <LevelScene level={level01} />
        </Suspense>
        {q.postprocessing && (
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.5} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
