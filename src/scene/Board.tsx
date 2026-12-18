import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Group, Mesh, Vector3 } from 'three';
import { useGameStore } from '../store/gameStore';
import { runtime } from '../game/core/runtime';
import { ECHO_SKIN, KAI_SKIN, SKINS } from '../game/profile';
import { explore, getConfig, k3, lensSize, levelIndex, pairKey } from '../puzzle/rules';
import { DUEL_STEPS } from '../puzzle/duel';
import type { LevelDef, MechDef, TileDef } from '../puzzle/types';
import { boxGeo, discGeo, dotGeo, letterMats, MECH_COLORS, ringGeo, stairGeo, worldMats } from './assets';
import { Dreamer, Wisp } from './Dreamer';
import { Prop } from './Props';

const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
const HALF_PI = Math.PI / 2;
const WALK_SPEED = 3.6;

/** Animated value of one mechanism: quarter turns, slider steps or lens size. */
interface MechAnim {
  cur: number;
  target: number;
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
      const s = anims[mi].cur;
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
      out
        .sub(new Vector3(...m.pivot))
        .applyAxisAngle(AXES[m.axis], anims[mi].cur * HALF_PI)
        .add(new Vector3(...m.pivot));
    } else if (m.type === 'slider') {
      out.addScaledVector(new Vector3(...m.step), anims[mi].cur);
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
  for (let i = 1; i < path.length; i++) {
    const a = cfg.placed.get(path[i - 1])!;
    const b = cfg.placed.get(path[i])!;
    if (cfg.illusions.has(pairKey(a.id, b.id))) {
      const k = b.pos[1] - a.pos[1];
      const e = new Vector3(b.pos[0] - a.pos[0] - k, 0, b.pos[2] - a.pos[2] - k);
      pts.push(top(a.id).addScaledVector(e, 0.5));
      jumps.push(false);
      pts.push(top(b.id).addScaledVector(e, -0.5));
      jumps.push(true);
    } else {
      const h =
        a.kind !== 'stair' ? a.pos[1] + 0.5 : b.kind !== 'stair' ? b.pos[1] + 0.5 : Math.max(a.pos[1], b.pos[1]) - 0.5;
      pts.push(new Vector3((a.pos[0] + b.pos[0]) / 2, h, (a.pos[2] + b.pos[2]) / 2));
      jumps.push(false);
    }
    pts.push(top(b.id));
    jumps.push(false);
  }
  return { pts, jumps };
}

interface TileProps {
  t: TileDef;
  level: LevelDef;
  offset?: readonly number[];
  mi?: number;
  plate: boolean;
}

function Tile({ t, level, offset = [0, 0, 0], mi, plate }: TileProps) {
  const mats = worldMats(level.world);
  const tapTile = useGameStore((s) => s.tapTile);
  const pos: [number, number, number] = [t.at[0] - offset[0], t.at[1] - offset[1], t.at[2] - offset[2]];
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    tapTile(t.id);
  };
  const isGoal = t.id === level.goal;
  const material =
    t.kind === 'stair'
      ? mats.stair
      : isGoal
        ? mats.goal
        : mi !== undefined
          ? mats.mech[mi % mats.mech.length]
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
      {plate && <mesh geometry={discGeo} material={mats.plate} position-y={0.52} onClick={onClick} />}
    </group>
  );
}

function Handle({ m, mi, hinted, locked }: { m: MechDef; mi: number; hinted: boolean; locked: boolean }) {
  const g = useRef<Group>(null);
  const tapHandle = useGameStore((s) => s.tapHandle);
  const color = MECH_COLORS[mi % MECH_COLORS.length];
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    g.current.rotation.y += dt * (hinted ? 3 : 0.8);
    const s = hinted ? 1.15 + Math.sin(clock.elapsedTime * 8) * 0.15 : 1;
    g.current.scale.setScalar(s);
  });
  if (!m.handle) return null;
  const icon =
    m.type === 'lens' ? (
      <mesh>
        <octahedronGeometry args={[0.24, 0]} />
        <meshLambertMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
    ) : m.type === 'slider' ? (
      <mesh>
        <boxGeometry args={[0.18, 0.42, 0.18]} />
        <meshLambertMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
    ) : (
      <mesh>
        <sphereGeometry args={[0.13, 14, 12]} />
        <meshLambertMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
    );
  return (
    <group
      position={m.handle as [number, number, number]}
      onClick={(e) => {
        e.stopPropagation();
        tapHandle(mi);
      }}
    >
      <group ref={g}>
        <mesh rotation-x={HALF_PI}>
          <torusGeometry args={[0.34, 0.06, 10, 28]} />
          <meshLambertMaterial
            color={locked ? '#7c7c90' : '#ffcf4a'}
            emissive="#ffb020"
            emissiveIntensity={locked ? 0 : 0.35}
          />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh
            key={i}
            rotation-y={(i * Math.PI) / 2}
            position={[Math.cos((i * Math.PI) / 2) * 0.17, 0, -Math.sin((i * Math.PI) / 2) * 0.17]}
          >
            <boxGeometry args={[0.34, 0.04, 0.04]} />
            <meshLambertMaterial color="#ffcf4a" />
          </mesh>
        ))}
        {icon}
      </group>
      {/* A generous invisible hit area for fingers. */}
      <mesh visible={false}>
        <sphereGeometry args={[0.62, 8, 8]} />
      </mesh>
    </group>
  );
}

function Door({ at }: { at: Vector3 }) {
  const glow = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 3) * 0.06);
  });
  return (
    <group position={at} rotation-y={Math.PI / 4}>
      <mesh position={[-0.3, 0.45, 0]}>
        <boxGeometry args={[0.1, 0.9, 0.12]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.3, 0.45, 0]}>
        <boxGeometry args={[0.1, 0.9, 0.12]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <torusGeometry args={[0.3, 0.05, 8, 20, Math.PI]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>
      <mesh ref={glow} position={[0, 0.6, 0]}>
        <planeGeometry args={[0.5, 0.95]} />
        <meshBasicMaterial color="#fff2a8" transparent opacity={0.85} side={2} />
      </mesh>
    </group>
  );
}

export function Board() {
  const play = useGameStore((s) => s.play)!;
  const profile = useGameStore((s) => s.profile);
  const walkDone = useGameStore((s) => s.walkDone);
  const { level, view, walk, hint } = play;
  const mats = worldMats(level.world);
  const tiles = useMemo(() => new Map(level.tiles.map((t) => [t.id, t])), [level]);
  const plateTiles = useMemo(() => new Set((level.plates ?? []).map((p) => p.tile)), [level]);

  /* ------------------------------------------------ mechanism animation */
  const anims = useRef<MechAnim[]>([]);
  const lastMechs = useRef<number[] | null>(null);
  const lastLevel = useRef<LevelDef | null>(null);
  if (lastLevel.current !== level) {
    lastLevel.current = level;
    anims.current = level.mechs.map((m, i) => {
      const v = mechValue(m, view.mechs[i]);
      return { cur: v, target: v };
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
  const wispRef = useRef<Group>(null);
  const walker = useRef<{ seq: number; pts: Vector3[]; jumps: boolean[]; seg: number; t: number } | null>(null);
  const scratch = useMemo(() => new Vector3(), []);
  const heading = useRef<number[]>([0.8, 0.8]);

  useEffect(() => {
    if (!walk) {
      walker.current = null;
      return;
    }
    const { pts, jumps } = walkPoints(level, view.mechs, walk.path);
    walker.current = { seq: walk.seq, pts, jumps, seg: 1, t: 0 };
  }, [walk, level, view.mechs]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    let moving = false;
    // Mechanisms ease toward their targets.
    level.mechs.forEach((m, i) => {
      const a = anims.current[i];
      const diff = a.target - a.cur;
      if (Math.abs(diff) > 0.002) {
        moving = true;
        a.cur += diff * (1 - Math.exp(-dt * 9));
      } else a.cur = a.target;
      const g = groupRefs.current[i];
      if (g) {
        if (m.type === 'rotator') g.rotation[m.axis] = a.cur * HALF_PI;
        else if (m.type === 'slider') g.position.set(m.step[0] * a.cur, m.step[1] * a.cur, m.step[2] * a.cur);
      }
      const lens = lensRefs.current[i];
      if (lens && m.type === 'lens') {
        const s = a.cur;
        lens.scale.setScalar(s);
        lens.position.set(
          m.anchor[0] + ((s - 1) / 2) * m.grow[0],
          m.anchor[1] + (s - 1) / 2,
          m.anchor[2] + ((s - 1) / 2) * m.grow[1],
        );
      }
    });

    // Dreamers: walk along waypoints, or ride whatever tile they stand on.
    skins.forEach((_, who) => {
      const d = dreamerRefs.current[who];
      if (!d) return;
      const w = walker.current;
      if (w && walk && walk.who === who) {
        moving = true;
        let step = WALK_SPEED * dt;
        while (step > 0 && w.seg < w.pts.length) {
          if (w.jumps[w.seg]) {
            w.seg++;
            continue;
          }
          const a = w.pts[w.seg - 1];
          const b = w.pts[w.seg];
          const len = a.distanceTo(b);
          const remain = len * (1 - w.t);
          if (step >= remain) {
            step -= remain;
            w.seg++;
            w.t = 0;
          } else {
            w.t += step / Math.max(len, 1e-6);
            step = 0;
          }
        }
        if (w.seg >= w.pts.length) {
          d.position.copy(w.pts[w.pts.length - 1]);
          walker.current = null;
          walkDone(w.seq);
        } else {
          const a = w.pts[w.seg - 1];
          const b = w.pts[w.seg];
          d.position.lerpVectors(a, b, w.t);
          d.position.y += Math.abs(Math.sin(w.t * Math.PI)) * 0.08;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          if (Math.abs(dx) + Math.abs(dz) > 0.01) heading.current[who] = Math.atan2(dx, dz);
        }
      } else {
        tileSurface(level, view.pos[who], anims.current, scratch, tiles);
        d.position.copy(scratch);
      }
      const body = d.rotation;
      body.y += (heading.current[who] - body.y) * (1 - Math.exp(-dt * 12));
    });

    if (wispRef.current && dreamerRefs.current[0]) {
      const p = dreamerRefs.current[0].position;
      const t = clock.elapsedTime;
      wispRef.current.position.set(
        p.x - 0.45 + Math.cos(t) * 0.1,
        p.y + 1.15 + Math.sin(t * 2) * 0.08,
        p.z + 0.25 + Math.sin(t) * 0.1,
      );
    }
    runtime.animating = moving;
  });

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
      <hemisphereLight args={['#ffffff', '#5a6b8f', 1.5]} />
      <directionalLight position={[3, 10, 7]} intensity={2.1} />

      {statics.map((t) => (
        <Tile key={t.id} t={t} level={level} plate={plateTiles.has(t.id) || t.look === 'plate'} />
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
                useGameStore.getState().tapTile(`${m.id}:${i}:${k}`);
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
                <Tile key={t.id} t={t} level={level} offset={origin} mi={mi} plate={plateTiles.has(t.id)} />
              ))}
            </group>
          </group>
        );
      })}

      {level.mechs.map((m, mi) => (
        <Handle key={m.id} m={m} mi={mi} hinted={hint?.t === 'turn' && hint.mech === mi} locked={lock === mi} />
      ))}

      {goal && <Door at={goal} />}

      {reach.map((id) => {
        const p = surf(id);
        return p ? <mesh key={id} geometry={dotGeo} material={mats.dot} position={p} /> : null;
      })}
      {hintTile && <HintRing at={hintTile} />}

      {skins.map((skin, who) => (
        <Dreamer
          key={who}
          skin={skin}
          masked={isDuel && who === 1 && play.mode === 'echo'}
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
    </group>
  );
}

function HintRing({ at }: { at: Vector3 }) {
  const r = useRef<Mesh>(null);
  const mats = worldMats('palace');
  useFrame(({ clock }) => {
    if (r.current) r.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 6) * 0.15);
  });
  return <mesh ref={r} geometry={ringGeo} material={mats.hintRing} position={at} rotation-x={-HALF_PI} />;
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
          material={mats.dark}
        />
      ))}
    </>
  );
}
