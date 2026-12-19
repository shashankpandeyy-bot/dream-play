import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, Group, OrthographicCamera, SRGBColorSpace, Vector3 } from 'three';
import { QUALITY, TierGovernor, stepTier, wantsAntialias, type QualityTier } from '../game/systems/PerformanceManager';
import { runtime } from '../game/core/runtime';
import { useGameStore } from '../store/gameStore';
import { ECHO_SKIN, SKINS } from '../game/profile';
import { getConfig, lensSize } from '../puzzle/rules';
import type { LevelDef } from '../puzzle/types';
import { Board } from './Board';
import { Dreamer, Wisp } from './Dreamer';
import { boxGeo, doorMat, fxMats, glowMat, goldMat, lockedMat, stairGeo, worldMats } from './assets';
import { Bush, Prop, rockGeo } from './Props';
import { Atmosphere, StudioEnv, WorldLights } from './Atmosphere';
import { SCREEN_U as U, SCREEN_V as V, VIEW_D as D, type LookId } from './look';
import { motionPrefs, newDreamerFx } from './motion';
import { MeshLambertMaterial } from 'three';
import type { Material } from 'three';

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

/* ------------------------------------------------------------------ frame pacing, tier governor, warm-up */

/** True while the loop renders at full rate; the governor only learns from such frames. */
const pacing = { full: true };

/**
 * On the low and medium tiers the canvas runs in `demand` mode and this driver asks for frames:
 * every refresh while anything moves (walk, mechanism, a store change, a resize, the tail after
 * them), and only `idleFps` per second when the board merely breathes. That halves the work of a
 * still board without touching any gameplay animation.
 */
function FrameDriver({ idleFps }: { idleFps: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let id = 0;
    let last = 0;
    let boostUntil = 0;
    const boost = (ms: number) => (boostUntil = Math.max(boostUntil, performance.now() + ms));
    boost(1500);
    const interval = 1000 / idleFps;
    const tick = (t: number) => {
      id = requestAnimationFrame(tick);
      if (runtime.animating) boost(700);
      const full = t < boostUntil;
      pacing.full = full;
      if (full || t - last >= interval - 5) {
        last = t;
        invalidate();
      }
    };
    id = requestAnimationFrame(tick);
    const unsub = useGameStore.subscribe(() => boost(900));
    const onResize = () => boost(900);
    window.addEventListener('resize', onResize);
    window.addEventListener('pointerdown', onResize, { passive: true });
    return () => {
      cancelAnimationFrame(id);
      unsub();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerdown', onResize);
      pacing.full = true;
    };
  }, [invalidate, idleFps]);
  return null;
}

/** Steps the quality tier down fast and up slowly from measured frame times. A manual choice wins. */
function TierWatch({ resetKey }: { resetKey: string }) {
  const gov = useMemo(() => new TierGovernor(), []);
  const auto = useRef<QualityTier>(useGameStore.getState().quality);
  const manual = useRef(false);
  useEffect(() => gov.reset(2), [gov, resetKey]);
  useFrame((_, dt) => {
    if (manual.current) return;
    const st = useGameStore.getState();
    if (st.quality !== auto.current) {
      manual.current = true; // the player picked a tier in Settings: stop auto-adjusting
      return;
    }
    if (!pacing.full || document.hidden) {
      gov.reset(0.5);
      return;
    }
    const move = gov.update(dt, st.quality);
    if (move) {
      auto.current = stepTier(st.quality, move);
      if (auto.current !== st.quality) st.setQuality(auto.current);
    }
  });
  return null;
}

/**
 * Compiles the board's shader programs once, a moment after the lobby appears, so the first level
 * doesn't hitch. The materials sit in a hidden group inside the real scene (same lights, same
 * program keys), compiled with `compileAsync` (non-blocking where the browser can), then hidden.
 */
function ProgramWarmup() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const group = useRef<Group>(null);
  const items = useMemo(() => {
    const mats: Material[] = [goldMat, lockedMat, doorMat, fxMats.shadow, fxMats.portal];
    for (const w of ['palace', 'toys', 'ruins'] as const) {
      const m = worldMats(w);
      mats.push(m.block, m.solid, m.dark, m.pillar, m.stair, m.goal, m.plate, m.dot, m.ring, m.hintRing, ...m.mech);
    }
    return mats;
  }, []);
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    let dead = false;
    const timer = window.setTimeout(() => {
      g.visible = true;
      gl.compileAsync(scene, camera)
        .catch(() => undefined)
        .finally(() => {
          if (!dead) g.visible = false;
        });
    }, 700);
    return () => {
      dead = true;
      clearTimeout(timer);
      g.visible = false;
    };
  }, [gl, scene, camera]);
  return (
    <group ref={group} visible={false}>
      {items.map((m, i) => (
        <mesh key={i} geometry={boxGeo} material={m} frustumCulled={false} />
      ))}
      <sprite material={glowMat('#ffd878', 0.45)} />
    </group>
  );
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
  // MSAA is fixed when the context is created: off on low tier and wherever the pixel ratio is 2 or more.
  const [antialias] = useState(() =>
    wantsAntialias(useGameStore.getState().quality, window.devicePixelRatio),
  );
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
        frameloop={paused ? 'never' : q.idleFps ? 'demand' : 'always'}
        gl={{ antialias, alpha: true, powerPreference: 'high-performance', stencil: false }}
        camera={{ position: [40, 40, 40], zoom: 50, near: 0.1, far: 400 }}
        onCreated={({ gl, scene }) => {
          gl.setClearColor(0x000000, 0);
          gl.toneMapping = ACESFilmicToneMapping;
          gl.outputColorSpace = SRGBColorSpace;
          if (import.meta.env.DEV || import.meta.env.MODE === 'perf') Object.assign(window, { __dreamplay: { gl, scene, runtime, store: useGameStore } });
        }}
      >
        {q.idleFps > 0 && <FrameDriver idleFps={q.idleFps} />}
        <TierWatch resetKey={`${screen}:${playLevel?.id ?? ''}:${paused}`} />
        <ProgramWarmup />
        <IsoCamera bounds={onBoard ? bounds : LOBBY_BOUNDS} pad={pad} maxZoom={onBoard ? 72 : 120} />
        <StudioEnv />
        <WorldLights look={look} />
        <Atmosphere look={look} motes={q.motes} front={q.frontMotes} />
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
