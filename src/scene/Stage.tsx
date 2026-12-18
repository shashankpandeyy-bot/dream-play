import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, Sparkles } from '@react-three/drei';
import { Group, OrthographicCamera, Vector3 } from 'three';
import { QUALITY, stepTier } from '../game/systems/PerformanceManager';
import { runtime } from '../game/core/runtime';
import { useGameStore } from '../store/gameStore';
import { ECHO_SKIN, SKINS } from '../game/profile';
import { getConfig, lensSize } from '../puzzle/rules';
import type { LevelDef } from '../puzzle/types';
import { Board } from './Board';
import { Dreamer, Wisp } from './Dreamer';
import { boxGeo, stairGeo, worldMats } from './assets';
import { Prop } from './Props';

const U = new Vector3(1, 0, -1).normalize();
const V = new Vector3(-1, 2, -1).normalize();
const D = new Vector3(1, 1, 1).normalize();

export interface Bounds {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

export interface Pad {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

function addPoint(b: Bounds, x: number, y: number, z: number, r = 0.8) {
  const u = (x - z) / Math.SQRT2;
  const v = (-x + 2 * y - z) / Math.sqrt(6);
  b.u0 = Math.min(b.u0, u - r);
  b.u1 = Math.max(b.u1, u + r);
  b.v0 = Math.min(b.v0, v - r);
  b.v1 = Math.max(b.v1, v + r);
}

/** Screen-space extent of everything a level can show, across every mechanism position. */
export function levelBounds(level: LevelDef): Bounds {
  const b: Bounds = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity };
  const base = level.mechs.map((m) => m.start ?? 0);
  const variants: number[][] = [base];
  level.mechs.forEach((m, i) => {
    const n = m.type === 'rotator' ? m.states.length : m.type === 'slider' ? m.positions : m.sizes.length;
    for (let k = 0; k < n; k++) {
      const v = base.slice();
      v[i] = k;
      variants.push(v);
    }
  });
  for (const mechs of variants)
    for (const p of getConfig(level, mechs).placed.values()) addPoint(b, p.pos[0], p.pos[1], p.pos[2]);
  level.mechs.forEach((m) => {
    if (m.handle) addPoint(b, m.handle[0], m.handle[1], m.handle[2], 0.6);
    if (m.type === 'lens') {
      const s = Math.max(...m.sizes.map((_, i) => lensSize(m, i)));
      addPoint(b, m.anchor[0] + (s - 1) * m.grow[0], m.anchor[1] + s, m.anchor[2] + (s - 1) * m.grow[1]);
    }
  });
  const goal = getConfig(level, base).placed.get(level.goal);
  if (goal) addPoint(b, goal.pos[0], goal.pos[1] + 1.6, goal.pos[2], 0.6);
  if (level.floor !== undefined)
    for (const t of level.tiles) if (!t.group) addPoint(b, t.at[0], Math.max(level.floor, t.at[1] - 1.5), t.at[2], 0.5);
  for (const p of level.props ?? []) addPoint(b, p.at[0], p.at[1] + 0.8 * (p.scale ?? 1), p.at[2], 0.4);
  return b;
}

/** Orthographic camera looking down the (1,1,1) diagonal, framing `bounds` inside the padded area. */
function IsoCamera({ bounds, pad, maxZoom = 150 }: { bounds: Bounds; pad: Pad; maxZoom?: number }) {
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  const target = useRef(new Vector3());
  const goalZoom = useRef(60);
  const first = useRef(true);
  useFrame((_, dt) => {
    const w = Math.max(80, size.width - pad.left - pad.right);
    const h = Math.max(80, size.height - pad.top - pad.bottom);
    const zoom = Math.max(14, Math.min(maxZoom, Math.min(w / (bounds.u1 - bounds.u0), h / (bounds.v1 - bounds.v0))));
    const uc = (bounds.u0 + bounds.u1) / 2 - (pad.right - pad.left) / (2 * zoom);
    const vc = (bounds.v0 + bounds.v1) / 2 - (pad.bottom - pad.top) / (2 * zoom);
    goalZoom.current = zoom;
    target.current.copy(U).multiplyScalar(uc).addScaledVector(V, vc);
    const k = first.current ? 1 : 1 - Math.exp(-dt * 6);
    first.current = false;
    camera.zoom += (goalZoom.current - camera.zoom) * k;
    const want = target.current.clone().addScaledVector(D, 60);
    camera.position.lerp(want, k);
    camera.up.set(0, 1, 0);
    camera.lookAt(camera.position.clone().addScaledVector(D, -60));
    camera.updateProjectionMatrix();
  });
  return null;
}

/** The lobby showcase: Mira on a little dream island, Lumi circling, Echo watching from afar. */
function LobbyIsland() {
  const profile = useGameStore((s) => s.profile);
  const skin = SKINS[profile.skin] ?? SKINS.lilac;
  const spin = useRef<Group>(null);
  const wisp = useRef<Group>(null);
  const mats = worldMats('palace');
  const tiles = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) out.push([x, 0, z]);
    out.push([-1, 1, -1], [0, 1, -1], [-1, 2, -1]);
    return out;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (spin.current) {
      spin.current.rotation.y = Math.sin(t * 0.25) * 0.35;
      spin.current.position.y = Math.sin(t * 0.8) * 0.08;
    }
    if (wisp.current)
      wisp.current.position.set(Math.cos(t * 0.9) * 1.1, 1.5 + Math.sin(t * 1.7) * 0.15, Math.sin(t * 0.9) * 1.1);
  });
  return (
    <group>
      <hemisphereLight args={['#ffffff', '#4c5a8c', 1.5]} />
      <directionalLight position={[3, 10, 7]} intensity={2.1} />
      <group ref={spin}>
        {tiles.map((p, i) => (
          <mesh key={i} position={p} geometry={boxGeo} material={i === 4 ? mats.goal : mats.block} />
        ))}
        <mesh position={[1, 1, -1]} geometry={stairGeo} material={mats.stair} rotation-y={Math.PI} />
        <mesh position={[0, -1.2, 0]} scale={[2.4, 1.4, 2.4]} geometry={boxGeo} material={mats.dark} />
        <Prop def={{ kind: 'cypress', at: [-1, 0.5, 1] }} world="palace" />
        <Prop def={{ kind: 'tower', at: [-1, 2.5, -1], scale: 0.55 }} world="palace" />
        <Dreamer skin={skin} scale={1.7} />
        <group ref={wisp}>
          <Wisp />
        </group>
      </group>
      <group position={[2.6, -1.2, -2.6]}>
        <mesh geometry={boxGeo} material={mats.dark} />
        <group position-y={0.5}>
          <Dreamer skin={ECHO_SKIN} masked scale={1.1} />
        </group>
      </group>
      <Prop def={{ kind: 'cloud', at: [-3, -1, 2] }} world="palace" />
      <Prop def={{ kind: 'cloud', at: [2.5, 1.5, -4] }} world="palace" />
    </group>
  );
}

const LOBBY_BOUNDS: Bounds = { u0: -3.2, u1: 3.2, v0: -2.6, v1: 3.4 };

export function Stage() {
  const quality = useGameStore((s) => s.quality);
  const screen = useGameStore((s) => s.screen);
  const paused = useGameStore((s) => s.paused);
  const play = useGameStore((s) => s.play);
  const setQuality = useGameStore((s) => s.setQuality);
  const [antialias] = useState(() => QUALITY[useGameStore.getState().quality].tier !== 'low');
  const q = QUALITY[quality];
  const size = useWindowSize();
  const onBoard = (screen === 'play' || screen === 'result') && !!play;
  const bounds = useMemo(() => (play ? levelBounds(play.level) : LOBBY_BOUNDS), [play]);
  const portrait = size.h > size.w;
  const pad: Pad = onBoard
    ? portrait
      ? { top: 150, bottom: 190, left: 16, right: 16 }
      : { top: 96, bottom: 120, left: 40, right: 40 }
    : portrait
      ? { top: 130, bottom: 380, left: 40, right: 40 }
      : { top: 110, bottom: 150, left: Math.min(380, size.w * 0.3), right: Math.min(380, size.w * 0.3) };

  return (
    <div className="stage" aria-hidden="true">
      <Canvas
        orthographic
        dpr={[1, q.maxDpr]}
        frameloop={paused ? 'never' : 'always'}
        gl={{ antialias, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [40, 40, 40], zoom: 50, near: 0.1, far: 400 }}
        onCreated={({ gl, scene }) => {
          gl.setClearColor(0x000000, 0);
          if (import.meta.env.DEV) Object.assign(window, { __dreamplay: { gl, scene, runtime, store: useGameStore } });
        }}
      >
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setQuality(stepTier(useGameStore.getState().quality, 'down'))}
          onIncline={() => setQuality(stepTier(useGameStore.getState().quality, 'up'))}
          onFallback={() => setQuality('low')}
        />
        <IsoCamera bounds={onBoard ? bounds : LOBBY_BOUNDS} pad={pad} maxZoom={onBoard ? 72 : 130} />
        {onBoard ? <Board key={play!.level.id + (play!.duel ? play!.mode : '')} /> : <LobbyIsland />}
        <Sparkles
          count={quality === 'low' ? 20 : 45}
          scale={[16, 10, 16]}
          size={3}
          speed={0.3}
          opacity={0.6}
          color="#fff6d0"
        />
      </Canvas>
    </div>
  );
}

function useWindowSize() {
  const [s, setS] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setS({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return s;
}
