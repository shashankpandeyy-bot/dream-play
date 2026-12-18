import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { ACESFilmicToneMapping, Group, OrthographicCamera, SRGBColorSpace, Vector3 } from 'three';
import { QUALITY, stepTier } from '../game/systems/PerformanceManager';
import { runtime } from '../game/core/runtime';
import { useGameStore } from '../store/gameStore';
import { ECHO_SKIN, SKINS } from '../game/profile';
import { getConfig, lensSize } from '../puzzle/rules';
import type { LevelDef } from '../puzzle/types';
import { Board } from './Board';
import { Dreamer, Wisp } from './Dreamer';
import { boxGeo, stairGeo, worldMats } from './assets';
import { Bush, Prop, rockGeo } from './Props';
import { Atmosphere, StudioEnv, WorldLights } from './Atmosphere';
import { SCREEN_U as U, SCREEN_V as V, VIEW_D as D, type LookId } from './look';
import { motionPrefs, newDreamerFx } from './motion';
import { MeshLambertMaterial } from 'three';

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
  const want = useRef(new Vector3());
  const look = useRef(new Vector3());
  const first = useRef(true);
  useFrame((_, dt) => {
    const w = Math.max(80, size.width - pad.left - pad.right);
    const h = Math.max(80, size.height - pad.top - pad.bottom);
    const zoom = Math.max(14, Math.min(maxZoom, Math.min(w / (bounds.u1 - bounds.u0), h / (bounds.v1 - bounds.v0))));
    const uc = (bounds.u0 + bounds.u1) / 2 - (pad.right - pad.left) / (2 * zoom);
    const vc = (bounds.v0 + bounds.v1) / 2 - (pad.bottom - pad.top) / (2 * zoom);
    target.current.copy(U).multiplyScalar(uc).addScaledVector(V, vc);
    // Reduced motion: no easing glide, the view snaps.
    const k = first.current || motionPrefs.reduced ? 1 : 1 - Math.exp(-dt * 6);
    first.current = false;
    camera.zoom += (zoom - camera.zoom) * k;
    want.current.copy(target.current).addScaledVector(D, 60);
    camera.position.lerp(want.current, k);
    camera.up.set(0, 1, 0);
    camera.lookAt(look.current.copy(camera.position).addScaledVector(D, -60));
    camera.updateProjectionMatrix();
  });
  return null;
}

/* ------------------------------------------------------------------ lobby island */

const islandUnder = new MeshLambertMaterial({ color: '#b86c62' });

/** The lobby hero diorama: Mira centre stage on a floating citadel island, Lumi circling, Echo watching. */
function LobbyIsland() {
  const profile = useGameStore((s) => s.profile);
  const skin = SKINS[profile.skin] ?? SKINS.lilac;
  const spin = useRef<Group>(null);
  const wisp = useRef<Group>(null);
  const echo = useRef<Group>(null);
  const mats = worldMats('palace');
  const miraFx = useMemo(() => newDreamerFx(), []);
  const tiles = useMemo(() => {
    const out: { p: [number, number, number]; goal?: boolean }[] = [];
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) out.push({ p: [x, 0, z], goal: x === 0 && z === 0 });
    out.push({ p: [-1, 1, -1] }, { p: [0, 1, -1] }, { p: [-1, 1, 0] });
    return out;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const still = motionPrefs.reduced;
    if (spin.current) {
      spin.current.rotation.y = still ? 0 : Math.sin(t * 0.22) * 0.28;
      spin.current.position.y = still ? 0 : Math.sin(t * 0.8) * 0.06;
    }
    if (wisp.current) {
      const a = still ? 0.9 : t * 0.9;
      wisp.current.position.set(Math.cos(a) * 1.05, 1.55 + (still ? 0 : Math.sin(t * 1.7) * 0.12), Math.sin(a) * 1.05);
    }
    if (echo.current) echo.current.position.y = still ? 0 : Math.sin(t * 0.9 + 1.5) * 0.1;
  });
  return (
    <group>
      <group ref={spin}>
        {tiles.map((t, i) => (
          <mesh key={i} position={t.p} geometry={boxGeo} material={t.goal ? mats.goal : mats.block} />
        ))}
        <mesh position={[1, 1, -1]} geometry={stairGeo} material={mats.stair} rotation-y={Math.PI} />
        {/* Earthy underside, stepping in like an upturned ziggurat. */}
        <mesh position={[0, -0.95, 0]} scale={[2.9, 0.9, 2.9]} geometry={boxGeo} material={mats.pillar} />
        <mesh position={[0, -1.75, 0]} scale={[2.1, 0.7, 2.1]} geometry={boxGeo} material={mats.pillar} />
        <mesh position={[0.1, -2.75, 0.1]} scale={0.95} geometry={rockGeo} material={islandUnder} />
        <Prop def={{ kind: 'tower', at: [-1, 1.5, -1], scale: 0.42 }} world="palace" />
        <Prop def={{ kind: 'cypress', at: [-1, 0.5, 1], scale: 0.8 }} world="palace" />
        <Prop def={{ kind: 'arch', at: [1, 0.5, 1], scale: 0.62, rot: Math.PI / 4 }} world="palace" />
        <group position={[-1, 1.5, 0]}>
          <Bush />
        </group>
        <group position={[1, 0.5, 0.05]} scale={0.8}>
          <Bush flowers="#ffd25a" />
        </group>
        <group position={[0, 0.5, 0]}>
          <Dreamer skin={skin} scale={1.5} fx={miraFx} />
        </group>
        <group ref={wisp}>
          <Wisp />
        </group>
      </group>
      <group position={[2.9, -0.7, -2.1]}>
        <group ref={echo}>
          <mesh geometry={boxGeo} material={mats.block} scale={[0.9, 0.5, 0.9]} />
          <mesh position={[0, -0.25, 0]} scale={0.5} geometry={rockGeo} material={islandUnder} />
          <group position-y={0.25}>
            <Dreamer skin={ECHO_SKIN} masked scale={1.05} />
          </group>
        </group>
      </group>
      <Prop def={{ kind: 'cloud', at: [-2.9, -1.6, 2.2], scale: 1.1 }} world="palace" />
      <Prop def={{ kind: 'cloud', at: [2.6, -2.4, 1.4], scale: 0.9 }} world="palace" />
    </group>
  );
}

/** Island extent in screen units (u, v), measured with the spin. */
const LOBBY_BOUNDS: Bounds = { u0: -2.9, u1: 3.9, v0: -3.4, v1: 3.1 };

/** The UI's top safe-area inset (`--st`), if the shell defines one. */
function safeTop() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--st');
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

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
  const playLevel = play?.level;
  const bounds = useMemo(() => (playLevel ? levelBounds(playLevel) : LOBBY_BOUNDS), [playLevel]);
  const portrait = size.h > size.w;
  const st = size.st;
  const pad: Pad = onBoard
    ? portrait
      ? // Phone: HUD on top; undo/hint buttons plus ~120 px for Lumi's coach card at the bottom.
        { top: 150 + st, bottom: 310, left: 16, right: 16 }
      : { top: 96 + st, bottom: 120, left: 40, right: 40 }
    : portrait
      ? // Phone lobby: the logo ends near y 140; cards and buttons fill the bottom ~330 px.
        { top: 158 + st, bottom: 300, left: 20, right: 20 }
      : // Desktop lobby: the logo band ends near y 170; side panels take ~330 px each.
        { top: 198 + st, bottom: 110, left: Math.min(360, size.w * 0.28), right: Math.min(360, size.w * 0.28) };
  const look: LookId = onBoard ? play!.level.world : 'lobby';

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
          gl.toneMapping = ACESFilmicToneMapping;
          gl.outputColorSpace = SRGBColorSpace;
          if (import.meta.env.DEV) Object.assign(window, { __dreamplay: { gl, scene, runtime, store: useGameStore } });
        }}
      >
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setQuality(stepTier(useGameStore.getState().quality, 'down'))}
          onIncline={() => setQuality(stepTier(useGameStore.getState().quality, 'up'))}
          onFallback={() => setQuality('low')}
        />
        <IsoCamera bounds={onBoard ? bounds : LOBBY_BOUNDS} pad={pad} maxZoom={onBoard ? 72 : 120} />
        <StudioEnv />
        <WorldLights look={look} />
        <Atmosphere look={look} tier={q.tier} />
        {onBoard ? <Board key={play!.level.id + (play!.duel ? play!.mode : '')} /> : <LobbyIsland />}
      </Canvas>
    </div>
  );
}

function useWindowSize() {
  const [s, setS] = useState(() => ({ w: window.innerWidth, h: window.innerHeight, st: safeTop() }));
  useEffect(() => {
    const on = () => setS({ w: window.innerWidth, h: window.innerHeight, st: safeTop() });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return s;
}
