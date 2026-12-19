import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  AdditiveBlending,
  type OrthographicCamera,
} from 'three';
import { useGameStore } from '../store/gameStore';
import { runtime } from '../game/core/runtime';
import { QUALITY } from '../game/systems/PerformanceManager';
import { ECHO_SKIN, KAI_SKIN, SKINS } from '../game/profile';
import { explore, getConfig, k3, lensSize, levelIndex, pairKey } from '../puzzle/rules';
import { DUEL_STEPS } from '../puzzle/duel';
import type { LevelDef, MechDef, TileDef } from '../puzzle/types';
import {
  blobTex,
  boxGeo,
  chevronTex,
  crankGeo,
  crankOutlineGeo,
  doorFrameGeo,
  doorMat,
  doorPortalGeo,
  flatGeo,
  fxMats,
  gemMat,
  glowMat,
  glowTex,
  glyphGemGeo,
  glyphGemOutlineGeo,
  goldMat,
  hintRingGeo,
  inkMat,
  letterMats,
  lockedMat,
  MECH_COLORS,
  plateGeo,
  raysTex,
  reachDotGeo,
  stairGeo,
  thinRingGeo,
  worldMats,
} from './assets';
import { Dreamer, Wisp } from './Dreamer';
import { Prop } from './Props';
import { FxPool } from './fxPool';
import { LOOKS } from './look';
import { motionPrefs, newDreamerFx, useReducedMotion, type DreamerFx } from './motion';

const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
const HALF_PI = Math.PI / 2;
const WALK_SPEED = 3.6;
const HOP = 0.15;
const _pivot = new Vector3();
const _step = new Vector3();

/** Animated value of one mechanism: quarter turns, slider steps or lens size. */
interface MechAnim {
  cur: number;
  target: number;
  /** What is drawn: `cur` plus any "nope" wiggle. */
  show: number;
  /** When a turn of this mechanism was refused. */
  nope: number;
}

const stairRotation = (dir: readonly number[] | undefined) => {
  const [x, , z] = dir ?? [1, 0, 0];
  if (x === 1) return 0;
  if (x === -1) return Math.PI;
  if (z === 1) return -HALF_PI;
  return HALF_PI;
};

function mechValue(m: MechDef, idx: number) {
  if (m.type === 'rotator') return m.states[idx] ?? 0;
  if (m.type === 'slider') return idx;
  return lensSize(m, idx);
}

/** World position of a tile's walking surface, given the mechanisms' current animated values. */
function tileSurface(level: LevelDef, id: string, anims: MechAnim[], out: Vector3, tiles: Map<string, TileDef>) {
  const ix = levelIndex(level);
  if (id.includes(':')) {
    const [lid, si, sk] = id.split(':');
    const mi = ix.mechIndex.get(lid)!;
    const m = level.mechs[mi];
    if (m.type === 'lens') {
      const s = anims[mi].show;
      return out.set(m.anchor[0] + Number(si) * m.grow[0], m.anchor[1] + s - 0.5, m.anchor[2] + Number(sk) * m.grow[1]);
    }
  }
  const t = tiles.get(id);
  if (!t) return out.set(0, 0, 0);
  out.set(t.at[0], t.at[1], t.at[2]);
  if (t.group) {
    const mi = ix.mechIndex.get(t.group)!;
    const m = level.mechs[mi];
    if (m.type === 'rotator') {
      _pivot.set(m.pivot[0], m.pivot[1], m.pivot[2]);
      out
        .sub(_pivot)
        .applyAxisAngle(AXES[m.axis], anims[mi].show * HALF_PI)
        .add(_pivot);
    } else if (m.type === 'slider') {
      out.addScaledVector(_step.set(m.step[0], m.step[1], m.step[2]), anims[mi].show);
    }
  }
  out.y += t.kind === 'stair' ? 0 : 0.5;
  return out;
}

/** Waypoints for a walk, including the instant hop across an impossible join. */
function walkPoints(level: LevelDef, mechs: number[], path: string[]) {
  const cfg = getConfig(level, mechs);
  const top = (id: string) => {
    const p = cfg.placed.get(id)!;
    return new Vector3(p.pos[0], p.pos[1] + (p.kind === 'stair' ? 0 : 0.5), p.pos[2]);
  };
  const pts: Vector3[] = [top(path[0])];
  const jumps: boolean[] = [false];
  const tops: boolean[] = [true];
  for (let i = 1; i < path.length; i++) {
    const a = cfg.placed.get(path[i - 1])!;
    const b = cfg.placed.get(path[i])!;
    if (cfg.illusions.has(pairKey(a.id, b.id))) {
      const k = b.pos[1] - a.pos[1];
      const e = new Vector3(b.pos[0] - a.pos[0] - k, 0, b.pos[2] - a.pos[2] - k);
      pts.push(top(a.id).addScaledVector(e, 0.5));
      jumps.push(false);
      tops.push(false);
      pts.push(top(b.id).addScaledVector(e, -0.5));
      jumps.push(true);
      tops.push(false);
    } else {
      const h =
        a.kind !== 'stair' ? a.pos[1] + 0.5 : b.kind !== 'stair' ? b.pos[1] + 0.5 : Math.max(a.pos[1], b.pos[1]) - 0.5;
      pts.push(new Vector3((a.pos[0] + b.pos[0]) / 2, h, (a.pos[2] + b.pos[2]) / 2));
      jumps.push(false);
      tops.push(false);
    }
    pts.push(top(b.id));
    jumps.push(false);
    tops.push(true);
  }
  return { pts, jumps, tops };
}

/** Did that tap get refused? The store says so with a coach line and no change to `play`. */
function tapRefused(act: () => void) {
  const s0 = useGameStore.getState();
  act();
  const s1 = useGameStore.getState();
  return s1.play === s0.play && !!s1.coach && s1.coach.id !== s0.coach?.id;
}

type OnTap = (tile: string, refused: boolean) => void;

interface TileProps {
  t: TileDef;
  level: LevelDef;
  offset?: readonly number[];
  mi?: number;
  plate: boolean;
  onTap: OnTap;
}

function Tile({ t, level, offset = [0, 0, 0], mi, plate, onTap }: TileProps) {
  const mats = worldMats(level.world);
  const pos: [number, number, number] = [t.at[0] - offset[0], t.at[1] - offset[1], t.at[2] - offset[2]];
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const refused = tapRefused(() => useGameStore.getState().tapTile(t.id));
    onTap(t.id, refused);
  };
  const isGoal = t.id === level.goal;
  const material =
    t.kind === 'stair'
      ? mats.stair
      : isGoal
        ? mats.goal
        : mi !== undefined
          ? mats.mech[mi % mats.mech.length]
          : t.kind === 'solid'
            ? mats.solid
            : t.look === 'dark'
              ? mats.dark
              : mats.block;
  return (
    <group position={pos}>
      {t.kind === 'stair' ? (
        <mesh geometry={stairGeo} material={material} rotation-y={stairRotation(t.dir)} onClick={onClick} />
      ) : (
        <mesh geometry={boxGeo} material={material} onClick={onClick} />
      )}
      {plate && <mesh geometry={plateGeo} material={mats.plate} position-y={0.525} onClick={onClick} />}
    </group>
  );
}

const hitGeo = new SphereGeometry(1, 10, 8);
const chevronMat = new SpriteMaterial({
  map: chevronTex,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
});

/** A bobbing chevron pointing at what Lumi suggests (static with reduced motion). */
function Chevron({ y = 0.75, scale = 0.42 }: { y?: number; scale?: number }) {
  const s = useRef<Sprite>(null);
  useFrame(({ clock }) => {
    if (s.current)
      s.current.position.y = y + (motionPrefs.reduced ? 0 : Math.abs(Math.sin(clock.elapsedTime * 3.2)) * 0.16);
  });
  return <sprite ref={s} material={chevronMat} position-y={y} scale={scale} renderOrder={10} />;
}

interface HandleProps {
  m: MechDef;
  mi: number;
  hinted: boolean;
  locked: boolean;
  anim: MechAnim;
  onTap: (mi: number, refused: boolean) => void;
}

function Handle({ m, mi, hinted, locked, anim, onTap }: HandleProps) {
  const g = useRef<Group>(null);
  const hit = useRef<Mesh>(null);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const reduced = useReducedMotion();
  const color = MECH_COLORS[mi % MECH_COLORS.length];
  const glyph = mi % glyphGemGeo.length;
  useFrame(({ clock }, dt) => {
    const grp = g.current;
    if (grp) {
      const t = clock.elapsedTime;
      const still = motionPrefs.reduced;
      if (!still) grp.rotation.y += dt * (hinted ? 2.6 : 0.6);
      const pulse = hinted && !still ? 1.12 + Math.sin(t * 7) * 0.1 : 1;
      grp.scale.setScalar(pulse);
      // Gentle float, and a sharp shake when a turn is refused.
      const na = t - anim.nope;
      const shake = !still && na >= 0 && na < 0.42 ? Math.sin(na * 42) * 0.07 * (1 - na / 0.42) : 0;
      grp.position.set(shake, still ? 0 : Math.sin(t * 1.6 + mi) * 0.05, -shake);
    }
    // Keep the finger target at least ~52 CSS px across at any zoom.
    if (hit.current) hit.current.scale.setScalar(Math.min(1.3, Math.max(0.62, 26 / Math.max(1, camera.zoom))));
  });
  if (!m.handle) return null;
  const metal = locked ? lockedMat : goldMat;
  return (
    <group
      position={m.handle as [number, number, number]}
      onClick={(e) => {
        e.stopPropagation();
        const refused = tapRefused(() => useGameStore.getState().tapHandle(mi));
        onTap(mi, refused);
      }}
    >
      {!locked && <sprite material={glowMat('#ffd878', hinted ? 0.8 : 0.45)} scale={hinted ? 1.7 : 1.25} />}
      <group ref={g}>
        <mesh geometry={crankGeo} material={metal} />
        <mesh geometry={crankOutlineGeo} material={inkMat} />
        <mesh geometry={glyphGemGeo[glyph]} material={gemMat(locked ? '#7c7c90' : color)} />
        <mesh geometry={glyphGemOutlineGeo[glyph]} material={inkMat} />
      </group>
      {hinted && reduced && <mesh geometry={hintRingGeoFlat} material={worldMats('palace').hintRing} scale={1.25} />}
      {hinted && <Chevron y={0.62} />}
      {/* A generous invisible hit area for fingers. */}
      <mesh ref={hit} geometry={hitGeo} visible={false} scale={0.62} />
    </group>
  );
}
const hintRingGeoFlat = hintRingGeo;

function Door({ at, burst }: { at: Vector3; burst: { t: number } }) {
  const halo = useRef<Sprite>(null);
  const rays = useRef<Sprite>(null);
  const portal = useRef<Mesh>(null);
  const mats = useMemo(
    () => ({
      halo: new SpriteMaterial({
        map: glowTex,
        color: '#ffe7a0',
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
      rays: new SpriteMaterial({
        map: raysTex,
        color: '#fff1c4',
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
      portal: (fxMats.portal as MeshBasicMaterial).clone(),
    }),
    [],
  );
  useEffect(
    () => () => {
      mats.halo.dispose();
      mats.rays.dispose();
      mats.portal.dispose();
    },
    [mats],
  );
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const still = motionPrefs.reduced;
    const b = t - burst.t;
    const won = b >= 0;
    // Win: a bright flash that settles into a stronger glow.
    const flash = won ? Math.exp(-b * 2.2) : 0;
    const base = won ? 1.35 : 1;
    const pulse = still ? 0 : Math.sin(t * 2.4) * 0.08;
    if (halo.current) {
      halo.current.scale.setScalar((1.7 + pulse) * base + flash * (still ? 1 : 3.2));
      mats.halo.opacity = Math.min(1, 0.62 + flash * 0.5 + (won ? 0.2 : 0));
    }
    if (rays.current) {
      if (!still) mats.rays.rotation += dt * (0.15 + flash * 2.5);
      rays.current.scale.setScalar(2.1 * base + flash * 2.6);
      mats.rays.opacity = 0.28 + flash * 0.6 + (won ? 0.15 : 0);
    }
    mats.portal.opacity = Math.min(1, 0.85 + (still ? 0 : Math.sin(t * 3) * 0.08) + flash * 0.3);
  });
  return (
    <group position={at}>
      <group rotation-y={Math.PI / 4}>
        <mesh geometry={doorFrameGeo} material={doorMat} />
        <mesh ref={portal} geometry={doorPortalGeo} material={mats.portal} position-z={0.01} />
      </group>
      <sprite ref={rays} material={mats.rays} position-y={0.62} scale={2.1} renderOrder={4} />
      <sprite ref={halo} material={mats.halo} position-y={0.6} scale={1.7} renderOrder={5} />
    </group>
  );
}

/** Lumi's suggested tile: a dark and white double ring (readable on any top) and a chevron. */
function HintMarker({ at }: { at: Vector3 }) {
  const r = useRef<Mesh>(null);
  const mats = worldMats('palace');
  useFrame(({ clock }) => {
    if (r.current) r.current.scale.setScalar(motionPrefs.reduced ? 1 : 1 + Math.sin(clock.elapsedTime * 5) * 0.07);
  });
  return (
    <group position={at}>
      <mesh ref={r} geometry={hintRingGeo} material={mats.hintRing} position-y={0.012} renderOrder={3} />
      <Chevron y={0.9} />
    </group>
  );
}

/* ------------------------------------------------------------------ tap ripples */

interface Ripple {
  ring: Mesh;
  flash: Mesh;
  ringMat: MeshBasicMaterial;
  flashMat: MeshBasicMaterial;
  start: number;
}

const RIPPLE_OK = new Color('#fffaf0');
const RIPPLE_NO = new Color('#ff5a5a');

function useRipples(n: number) {
  return useMemo(() => {
    const out: Ripple[] = [];
    for (let i = 0; i < n; i++) {
      const ringMat = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
      const flashMat = new MeshBasicMaterial({
        map: blobTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      const ring = new Mesh(thinRingGeo, ringMat);
      const flash = new Mesh(flatGeo, flashMat);
      ring.visible = flash.visible = false;
      ring.renderOrder = flash.renderOrder = 3;
      out.push({ ring, flash, ringMat, flashMat, start: -1e9 });
    }
    return out;
  }, [n]);
}

/* ------------------------------------------------------------------ board */

export function Board() {
  const play = useGameStore((s) => s.play)!;
  const profile = useGameStore((s) => s.profile);
  const walkDone = useGameStore((s) => s.walkDone);
  const quality = useGameStore((s) => s.quality);
  const clock = useThree((s) => s.clock);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const { level, view, walk, hint } = play;
  const mats = worldMats(level.world);
  const look = LOOKS[level.world];
  const tiles = useMemo(() => new Map(level.tiles.map((t) => [t.id, t])), [level]);
  const plateTiles = useMemo(() => new Set((level.plates ?? []).map((p) => p.tile)), [level]);
  const low = QUALITY[quality].tier === 'low';

  /* ------------------------------------------------ fx pools */
  const pools = useMemo(
    () => ({ dust: new FxPool(48, false), spark: new FxPool(low ? 48 : 120, true) }),
    // Rebuilt only when the tier crosses low/not-low.
    [low],
  );
  useEffect(
    () => () => {
      pools.dust.dispose();
      pools.spark.dispose();
    },
    [pools],
  );
  const ripples = useRipples(4);
  useEffect(
    () => () => {
      for (const r of ripples) {
        r.ringMat.dispose();
        r.flashMat.dispose();
      }
    },
    [ripples],
  );
  const rippleNext = useRef(0);
  const colors = useMemo(
    () => ({
      dust: new Color(look.dust),
      gold: new Color('#ffd76a'),
      white: new Color('#fffbe8'),
      magic: new Color('#bff6ff'),
    }),
    [look.dust],
  );

  /* ------------------------------------------------ mechanism animation */
  const anims = useRef<MechAnim[]>([]);
  const lastMechs = useRef<number[] | null>(null);
  const lastLevel = useRef<LevelDef | null>(null);
  if (lastLevel.current !== level) {
    lastLevel.current = level;
    anims.current = level.mechs.map((m, i) => {
      const v = mechValue(m, view.mechs[i]);
      return { cur: v, target: v, show: v, nope: -1e9 };
    });
    lastMechs.current = view.mechs;
  } else if (lastMechs.current !== view.mechs) {
    const prev = lastMechs.current ?? view.mechs;
    level.mechs.forEach((m, i) => {
      if (prev[i] === view.mechs[i]) return;
      if (m.type === 'rotator') {
        let dq = (m.states[view.mechs[i]] ?? 0) - (m.states[prev[i]] ?? 0);
        while (dq > 2) dq -= 4;
        while (dq <= -2) dq += 4;
        anims.current[i].target += dq;
      } else anims.current[i].target = mechValue(m, view.mechs[i]);
    });
    lastMechs.current = view.mechs;
  }

  const groupRefs = useRef<(Group | null)[]>([]);
  const lensRefs = useRef<(Mesh | null)[]>([]);

  /* ------------------------------------------------ dreamers */
  const isDuel = !!play.duel;
  const skins = isDuel
    ? [SKINS[profile.skin] ?? SKINS.lilac, play.mode === 'echo' ? ECHO_SKIN : KAI_SKIN]
    : [SKINS[profile.skin] ?? SKINS.lilac];
  const dreamerRefs = useRef<(Group | null)[]>([]);
  const dfx = useMemo(() => [newDreamerFx(), newDreamerFx()] as DreamerFx[], []);
  const wispRef = useRef<Group>(null);
  const walker = useRef<{
    seq: number;
    pts: Vector3[];
    jumps: boolean[];
    tops: boolean[];
    seg: number;
    t: number;
  } | null>(null);
  const scratch = useMemo(() => new Vector3(), []);
  const heading = useRef<number[]>([0.8, 0.8]);
  const lastTrail = useRef(0);

  useEffect(() => {
    if (!walk) {
      walker.current = null;
      return;
    }
    const { pts, jumps, tops } = walkPoints(level, view.mechs, walk.path);
    walker.current = { seq: walk.seq, pts, jumps, tops, seg: 1, t: 0 };
  }, [walk, level, view.mechs]);

  /* ------------------------------------------------ win: the door bursts with light */
  const doorBurst = useRef({ t: Infinity });
  const reachedDoor = play.over && view.pos.includes(level.goal);
  useEffect(() => {
    // A replay or restart of the same level keeps this Board mounted, so clear the old win.
    if (!reachedDoor) {
      doorBurst.current.t = Infinity;
      return;
    }
    const now = clock.elapsedTime;
    doorBurst.current.t = now;
    if (motionPrefs.reduced) return;
    const cfg = getConfig(level, view.mechs);
    const p = cfg.placed.get(level.goal);
    if (!p) return;
    const y = p.pos[1] + 0.5;
    pools.spark.burst(now, p.pos[0], y + 0.6, p.pos[2], low ? 20 : 40, 2.4, 1.3, 0.16, colors.gold, -1.2);
    pools.spark.burst(now + 0.12, p.pos[0], y + 0.4, p.pos[2], low ? 10 : 22, 1.4, 1.6, 0.12, colors.white, 0.4);
  }, [reachedDoor, clock, level, view.mechs, pools, colors, low]);

  /* ------------------------------------------------ taps */
  const spawnRipple = (id: string, refused: boolean) => {
    const r = ripples[rippleNext.current];
    rippleNext.current = (rippleNext.current + 1) % ripples.length;
    const p = tileSurface(level, id, anims.current, scratch, tiles);
    r.ring.position.set(p.x, p.y + 0.02, p.z);
    r.flash.position.set(p.x, p.y + 0.015, p.z);
    const c = refused ? RIPPLE_NO : RIPPLE_OK;
    r.ringMat.color.copy(c);
    r.flashMat.color.copy(c);
    r.start = clock.elapsedTime;
  };
  const onTile: OnTap = (id, refused) => {
    spawnRipple(id, refused);
    if (refused) dfx[isDuel ? play.duel!.state.turn : 0].nope = clock.elapsedTime;
  };
  const onHandle = (mi: number, refused: boolean) => {
    if (refused) anims.current[mi].nope = clock.elapsedTime;
  };

  useFrame(({ clock: c }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const now = c.elapsedTime;
    const reduced = motionPrefs.reduced;
    let moving = false;
    // Mechanisms ease toward their targets.
    level.mechs.forEach((m, i) => {
      const a = anims.current[i];
      const diff = a.target - a.cur;
      if (Math.abs(diff) > 0.002) {
        moving = true;
        a.cur += diff * (1 - Math.exp(-dt * 9));
      } else a.cur = a.target;
      // "Nope": the mechanism tries to move and springs back.
      const na = now - a.nope;
      const amp = m.type === 'rotator' ? 0.05 : 0.07;
      a.show = a.cur + (!reduced && na >= 0 && na < 0.42 ? Math.sin(na * 38) * amp * (1 - na / 0.42) : 0);
      const g = groupRefs.current[i];
      if (g) {
        if (m.type === 'rotator') g.rotation[m.axis] = a.show * HALF_PI;
        else if (m.type === 'slider') g.position.set(m.step[0] * a.show, m.step[1] * a.show, m.step[2] * a.show);
      }
      const lens = lensRefs.current[i];
      if (lens && m.type === 'lens') {
        const s = a.show;
        lens.scale.setScalar(s);
        lens.position.set(
          m.anchor[0] + ((s - 1) / 2) * m.grow[0],
          m.anchor[1] + (s - 1) / 2,
          m.anchor[2] + ((s - 1) / 2) * m.grow[1],
        );
      }
    });

    // Dreamers: hop along waypoints, or ride whatever tile they stand on.
    skins.forEach((_, who) => {
      const d = dreamerRefs.current[who];
      if (!d) return;
      const f = dfx[who];
      const w = walker.current;
      if (w && walk && walk.who === who) {
        moving = true;
        let step = WALK_SPEED * dt;
        while (step > 0 && w.seg < w.pts.length) {
          if (w.jumps[w.seg]) {
            // The impossible join: a blink of light at both ends.
            if (!reduced) {
              const a = w.pts[w.seg - 1];
              const b = w.pts[w.seg];
              pools.spark.burst(now, a.x, a.y + 0.2, a.z, 6, 0.8, 0.6, 0.08, colors.magic);
              pools.spark.burst(now, b.x, b.y + 0.2, b.z, 6, 0.8, 0.6, 0.08, colors.magic);
            }
            w.seg++;
            continue;
          }
          const a = w.pts[w.seg - 1];
          const b = w.pts[w.seg];
          const len = a.distanceTo(b);
          const remain = len * (1 - w.t);
          if (step >= remain) {
            step -= remain;
            if (w.tops[w.seg]) {
              // Touchdown on a tile: a small squash and a puff of dust.
              f.step = now;
              if (!reduced)
                for (let k = 0; k < 4; k++) {
                  const ang = (k / 4) * Math.PI * 2 + now;
                  pools.dust.emit(
                    now,
                    b.x,
                    b.y + 0.04,
                    b.z,
                    Math.cos(ang) * 0.55,
                    0.12,
                    Math.sin(ang) * 0.55,
                    0.5,
                    0.17,
                    colors.dust,
                    0.3,
                  );
                }
            }
            w.seg++;
            w.t = 0;
          } else {
            w.t += step / Math.max(len, 1e-6);
            step = 0;
          }
        }
        if (w.seg >= w.pts.length) {
          const end = w.pts[w.pts.length - 1];
          d.position.copy(end);
          f.hop = -1;
          f.land = now;
          if (!reduced)
            for (let k = 0; k < 7; k++) {
              const ang = (k / 7) * Math.PI * 2;
              pools.dust.emit(
                now,
                end.x,
                end.y + 0.04,
                end.z,
                Math.cos(ang) * 0.8,
                0.15,
                Math.sin(ang) * 0.8,
                0.6,
                0.2,
                colors.dust,
                0.25,
              );
            }
          walker.current = null;
          walkDone(w.seq);
        } else {
          const a = w.pts[w.seg - 1];
          const b = w.pts[w.seg];
          d.position.lerpVectors(a, b, w.t);
          // One hop per tile: the first half-segment rises, the second lands.
          f.hop = w.tops[w.seg] ? 0.5 + w.t * 0.5 : w.t * 0.5;
          if (!reduced) d.position.y += Math.sin(f.hop * Math.PI) * HOP;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          if (Math.abs(dx) + Math.abs(dz) > 0.01) heading.current[who] = Math.atan2(dx, dz);
        }
      } else {
        f.hop = -1;
        tileSurface(level, view.pos[who], anims.current, scratch, tiles);
        d.position.copy(scratch);
      }
      const body = d.rotation;
      body.y += (heading.current[who] - body.y) * (1 - Math.exp(-dt * 12));
    });

    if (wispRef.current && dreamerRefs.current[0]) {
      const p = dreamerRefs.current[0].position;
      const wp = wispRef.current.position;
      if (reduced) wp.set(p.x - 0.45, p.y + 1.2, p.z + 0.25);
      else {
        wp.set(
          p.x - 0.45 + Math.cos(now) * 0.1,
          p.y + 1.15 + Math.sin(now * 2) * 0.08,
          p.z + 0.25 + Math.sin(now) * 0.1,
        );
        if (!low && now - lastTrail.current > 0.14) {
          lastTrail.current = now;
          pools.spark.emit(
            now,
            wp.x,
            wp.y - 0.05,
            wp.z,
            (Math.random() - 0.5) * 0.2,
            -0.1,
            (Math.random() - 0.5) * 0.2,
            0.9,
            0.07,
            colors.gold,
            -0.05,
          );
        }
      }
    }

    // Reach dots breathe gently.
    mats.dot.opacity = reduced ? 0.95 : 0.82 + Math.sin(now * 3) * 0.13;

    // Tap ripples.
    for (const r of ripples) {
      const age = now - r.start;
      const on = age >= 0 && age < 0.55;
      r.ring.visible = r.flash.visible = on;
      if (!on) continue;
      const k = age / 0.55;
      const e = 1 - Math.pow(1 - k, 3);
      r.ring.scale.setScalar(reduced ? 1 : 0.55 + e * 0.75);
      r.ringMat.opacity = (1 - k) * 0.95;
      r.flash.scale.setScalar(0.95);
      r.flashMat.opacity = (1 - k) * (1 - k) * 0.55;
    }

    pools.dust.update(now, camera.zoom, gl.getPixelRatio());
    pools.spark.update(now, camera.zoom, gl.getPixelRatio());
    runtime.animating = moving;
  });
  // Leaving mid-walk or mid-turn must not leave the frame driver boosting in the lobby.
  useEffect(
    () => () => {
      runtime.animating = false;
    },
    [],
  );

  /* ------------------------------------------------ reach dots and hint */
  const cfg = getConfig(level, view.mechs);
  const showDots =
    !walk && !play.over && (isDuel ? play.mode === 'local' || play.duel!.state.turn === 0 : profile.settings.dots);
  const mover = isDuel ? play.duel!.state.turn : 0;
  const reach = showDots
    ? [
        ...explore(
          cfg,
          view.pos[mover],
          isDuel ? DUEL_STEPS : Infinity,
          isDuel ? view.pos[1 - mover] : undefined,
        ).keys(),
      ].filter((id) => id !== view.pos[mover])
    : [];
  const surf = (id: string) => {
    const p = cfg.placed.get(id);
    if (!p) return null;
    return new Vector3(p.pos[0], p.pos[1] + (p.kind === 'stair' ? 0.02 : 0.52), p.pos[2]);
  };
  const hintTile = hint?.t === 'walk' ? surf(hint.tile) : null;
  const goal = surf(level.goal);
  const lock = play.duel?.state.lock ?? -1;

  const statics = level.tiles.filter((t) => !t.group);
  return (
    <group>
      {statics.map((t) => (
        <Tile key={t.id} t={t} level={level} plate={plateTiles.has(t.id) || t.look === 'plate'} onTap={onTile} />
      ))}

      {level.mechs.map((m, mi) => {
        if (m.type === 'lens') {
          return (
            <mesh
              key={m.id}
              ref={(r) => {
                lensRefs.current[mi] = r;
              }}
              geometry={boxGeo}
              material={letterMats(m.letter ?? '?', level.world)}
              onClick={(e) => {
                e.stopPropagation();
                const s = lensSize(m, view.mechs[mi]);
                const i = Math.max(0, Math.min(s - 1, Math.round((e.point.x - m.anchor[0]) * m.grow[0])));
                const k = Math.max(0, Math.min(s - 1, Math.round((e.point.z - m.anchor[2]) * m.grow[1])));
                const id = `${m.id}:${i}:${k}`;
                const refused = tapRefused(() => useGameStore.getState().tapTile(id));
                onTile(id, refused);
              }}
            />
          );
        }
        const groupTiles = level.tiles.filter((t) => t.group === m.id);
        const origin = m.type === 'rotator' ? m.pivot : [0, 0, 0];
        return (
          <group key={m.id} position={m.type === 'rotator' ? (m.pivot as [number, number, number]) : undefined}>
            <group
              ref={(r) => {
                groupRefs.current[mi] = r;
              }}
            >
              {groupTiles.map((t) => (
                <Tile
                  key={t.id}
                  t={t}
                  level={level}
                  offset={origin}
                  mi={mi}
                  plate={plateTiles.has(t.id)}
                  onTap={onTile}
                />
              ))}
            </group>
          </group>
        );
      })}

      {level.mechs.map((m, mi) => (
        <Handle
          key={m.id}
          m={m}
          mi={mi}
          hinted={hint?.t === 'turn' && hint.mech === mi}
          locked={lock === mi}
          anim={anims.current[mi]}
          onTap={onHandle}
        />
      ))}

      {goal && <Door at={goal} burst={doorBurst.current} />}

      {reach.map((id) => {
        const p = surf(id);
        return p ? <mesh key={id} geometry={reachDotGeo} material={mats.dot} position={p} renderOrder={2} /> : null;
      })}
      {hintTile && <HintMarker at={hintTile} />}

      {skins.map((skin, who) => (
        <Dreamer
          key={who}
          skin={skin}
          masked={isDuel && who === 1 && play.mode === 'echo'}
          fx={dfx[who]}
          ref={(r) => {
            dreamerRefs.current[who] = r;
          }}
        />
      ))}
      {!isDuel && <Wisp ref={wispRef} />}

      {(level.props ?? []).map((p, i) => (
        <Prop key={i} def={p} world={level.world} />
      ))}
      <Floor level={level} />

      <primitive object={pools.dust.points} />
      <primitive object={pools.spark.points} />
      {ripples.map((r, i) => (
        <group key={i}>
          <primitive object={r.ring} />
          <primitive object={r.flash} />
        </group>
      ))}
    </group>
  );
}

/** Support pillars under the lowest static tiles, so islands read as built, not floating crumbs. */
function Floor({ level }: { level: LevelDef }) {
  const mats = worldMats(level.world);
  const floor = level.floor;
  const cols = useMemo(() => {
    if (floor === undefined) return [];
    const cfg = getConfig(
      level,
      level.mechs.map((m) => m.start ?? 0),
    );
    const out: { x: number; z: number; y0: number; h: number }[] = [];
    const seen = new Set<string>();
    for (const t of level.tiles) {
      if (t.group || t.kind === 'stair') continue;
      const below = t.at[1] - 1;
      if (below < floor) continue;
      if (cfg.solid.has(k3([t.at[0], below, t.at[2]]))) continue;
      const key = `${t.at[0]},${t.at[2]}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ x: t.at[0], z: t.at[2], y0: floor - 0.5, h: t.at[1] - 0.5 - (floor - 0.5) });
    }
    return out;
  }, [level, floor]);
  return (
    <>
      {cols.map((c, i) => (
        <mesh
          key={i}
          position={[c.x, c.y0 + c.h / 2, c.z]}
          scale={[0.86, c.h, 0.86]}
          geometry={boxGeo}
          material={mats.pillar}
        />
      ))}
    </>
  );
}
