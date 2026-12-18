import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type OrthographicCamera,
} from 'three';
import type { QualityTier } from '../game/systems/PerformanceManager';
import { setStudioEnv } from './assets';
import { paintBackdrop } from './backdrop';
import { FILL_DIR, KEY_DIR, LOOKS, RIM_DIR, VIEW_D, type LookId } from './look';
import { useReducedMotion } from './motion';

/* ------------------------------------------------------------------ lights */

/**
 * Diorama light rig: warm key from the upper left, cool fill from the right, a gentle rim from
 * behind. Only directional and hemisphere lights: their shading depends on a face's direction, not
 * its position, so tiles that line up on screen always shade alike. No shadow maps (they would
 * reveal true depth and give the illusions away).
 */
export function WorldLights({ look }: { look: LookId }) {
  const L = LOOKS[look];
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMappingExposure = L.exposure;
  }, [gl, L.exposure]);
  return (
    <>
      <hemisphereLight args={[L.sky, L.ground, L.hemiI]} />
      <directionalLight position={KEY_DIR} color={L.key} intensity={L.keyI} />
      <directionalLight position={FILL_DIR} color={L.fill} intensity={L.fillI} />
      <directionalLight position={RIM_DIR} color={L.rim} intensity={L.rimI} />
    </>
  );
}

/* ------------------------------------------------------------------ studio environment */

/** A tiny procedural studio (gradient dome plus soft boxes), pre-filtered once for metal and gloss. */
export function StudioEnv() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const scene = new Scene();
    const dome = new SphereGeometry(20, 32, 16);
    const pos = dome.attributes.position;
    const col: number[] = [];
    const top = new Color('#fff0dc').multiplyScalar(1.4);
    const mid = new Color('#8a7c92');
    const bot = new Color('#231d33');
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 20;
      if (y > 0) c.copy(mid).lerp(top, Math.pow(y, 0.7));
      else c.copy(mid).lerp(bot, Math.min(1, -y * 2.2));
      col.push(c.r, c.g, c.b);
    }
    dome.setAttribute('color', new Float32BufferAttribute(col, 3));
    const domeMat = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
    scene.add(new Mesh(dome, domeMat));
    const box = (x: number, y: number, z: number, w: number, h: number, color: string, k: number) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k) }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      scene.add(m);
    };
    box(0, 9, 0, 10, 10, '#fff2dc', 4);
    box(-8, 4, 6, 3, 9, '#ffe2b8', 3);
    box(8, 2, -3, 2, 10, '#bfe8ff', 2.2);
    box(2, 3, -9, 6, 2, '#ffd0e8', 1.6);
    box(6, 5, 7, 2.5, 2.5, '#ffffff', 3);
    const pmrem = new PMREMGenerator(gl);
    const rt = pmrem.fromScene(scene, 0.03);
    pmrem.dispose();
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as MeshBasicMaterial).dispose();
      }
    });
    setStudioEnv(rt.texture);
    return () => {
      setStudioEnv(null);
      rt.dispose();
    };
  }, [gl]);
  return null;
}

/* ------------------------------------------------------------------ screen-space layer */

/**
 * A group pinned to the camera: x/y in CSS pixels, z in world units along the view axis.
 * Children placed at negative z sit behind the whole board, positive z in front of it, so the
 * layer never lands between two blocks and can't reveal their true depth.
 */
function ScreenLayer({ children }: { children: React.ReactNode }) {
  const g = useRef<Group>(null);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  useFrame(() => {
    const grp = g.current;
    if (!grp) return;
    grp.position.copy(camera.position).addScaledVector(VIEW_D, -60);
    grp.quaternion.copy(camera.quaternion);
    const k = 1 / Math.max(1e-3, camera.zoom);
    grp.scale.set(k, k, 1);
  });
  return <group ref={g}>{children}</group>;
}

/* ------------------------------------------------------------------ backdrop */

const planeGeo = new PlaneGeometry(1, 1);

function Backdrop({ look }: { look: LookId }) {
  const size = useThree((s) => s.size);
  // Repaint only when the size changes by a noticeable step.
  const bw = Math.max(64, Math.round(size.width / 48) * 48);
  const bh = Math.max(64, Math.round(size.height / 48) * 48);
  const tex = useMemo(() => {
    // Painted at one resolution for every tier: a tier drop must not trigger a costly repaint.
    const k = Math.min(1, 1024 / Math.max(bw, bh));
    const c = document.createElement('canvas');
    c.width = Math.round(bw * k);
    c.height = Math.round(bh * k);
    paintBackdrop(c, look);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.generateMipmaps = false;
    return t;
  }, [look, bw, bh]);
  const mat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [tex],
  );
  useEffect(
    () => () => {
      tex.dispose();
      mat.dispose();
    },
    [tex, mat],
  );
  return (
    <mesh
      geometry={planeGeo}
      material={mat}
      position={[0, 0, -120]}
      scale={[size.width, size.height, 1]}
      frustumCulled={false}
      renderOrder={-10}
    />
  );
}

/* ------------------------------------------------------------------ motes */

const MOTE_VERT = /* glsl */ `
uniform float uTime;
uniform vec2 uView;
uniform float uDpr;
uniform float uKind;
uniform float uMove;
attribute vec4 aSeed;
varying float vA;
varying float vSoft;
varying float vMix;
void main() {
  float ph = aSeed.z * 6.2831;
  float front = step( 0.0, position.z );
  float t = uTime * uMove;
  vec2 p;
  float a;
  float size;
  if ( uKind < 0.5 ) {
    // Light motes: rise slowly and sway.
    p.x = fract( aSeed.x + 0.015 * sin( t * 0.23 + ph ) );
    p.y = fract( aSeed.y + t * 0.011 * ( 0.6 + aSeed.w * 0.8 ) );
    a = 0.5 + 0.5 * sin( t * 1.1 + ph );
    a = mix( 0.75, a, uMove ) * smoothstep( 0.0, 0.12, p.y ) * smoothstep( 1.0, 0.85, p.y );
    size = mix( 2.5, 4.6, aSeed.w );
  } else if ( uKind < 1.5 ) {
    // Dust drifting down the lamp beam.
    float along = fract( aSeed.y + t * 0.007 );
    vec2 c = mix( vec2( 0.06, 1.02 ), vec2( 0.6, -0.02 ), along );
    float wid = mix( 0.05, 0.3, along );
    p = c + vec2( ( aSeed.x - 0.5 ) * wid * 2.0 + 0.01 * sin( t * 0.5 + ph ), 0.01 * sin( t * 0.37 + ph ) );
    a = ( 0.45 + 0.55 * sin( t * 1.7 + ph ) ) * ( 1.0 - abs( aSeed.x - 0.5 ) * 1.4 );
    a = mix( 0.6, a, uMove );
    size = mix( 2.0, 3.8, aSeed.w );
  } else {
    // Fireflies: wander and blink.
    p.x = aSeed.x + 0.05 * sin( t * 0.31 * ( 0.7 + aSeed.w ) + ph );
    p.y = aSeed.y * 0.8 + 0.04 * sin( t * 0.43 * ( 0.7 + aSeed.w ) + ph * 1.7 );
    a = smoothstep( -0.2, 1.0, sin( t * ( 0.9 + aSeed.w ) + ph ) );
    a = mix( 0.8, a, uMove );
    size = mix( 4.0, 6.5, aSeed.w );
  }
  size *= mix( 1.0, 2.1, front );
  vA = a * mix( 0.95, 0.5, front );
  vSoft = mix( 0.15, 0.0, front );
  vMix = fract( aSeed.z * 7.0 );
  vec3 pos = vec3( ( p - 0.5 ) * uView * 1.06, position.z );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( pos, 1.0 );
  gl_PointSize = size * uDpr;
}
`;

const MOTE_FRAG = /* glsl */ `
uniform vec3 uColA;
uniform vec3 uColB;
varying float vA;
varying float vSoft;
varying float vMix;
void main() {
  float d = length( gl_PointCoord - 0.5 ) * 2.0;
  float a = 1.0 - smoothstep( vSoft, 1.0, d );
  float core = 1.0 - smoothstep( 0.0, 0.4, d );
  vec3 col = mix( uColA, uColB, step( 0.72, vMix ) ) * ( 0.55 + 0.8 * core );
  gl_FragColor = vec4( col, a * vA );
  #include <colorspace_fragment>
}
`;

/** Ambient motes, dust or fireflies: one draw call, at most 150 points. */
function Motes({ look, count }: { look: LookId; count: number }) {
  const L = LOOKS[look];
  const reduced = useReducedMotion();
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const n = reduced ? Math.min(18, count) : count;
  const points = useMemo(() => {
    const g = new BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    // Deterministic spread (golden-ratio sequence), so the field looks even, not clumped.
    for (let i = 0; i < n; i++) {
      const front = (i * 0.618034) % 1 > 0.74;
      pos[i * 3 + 2] = front ? 30 : -70;
      seed[i * 4] = (i * 0.754877) % 1;
      seed[i * 4 + 1] = (i * 0.56984) % 1;
      seed[i * 4 + 2] = (i * 0.381966) % 1;
      seed[i * 4 + 3] = (i * 0.137) % 1;
    }
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
    const mat = new ShaderMaterial({
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uView: { value: [1, 1] },
        uDpr: { value: 1 },
        uKind: { value: 0 },
        uMove: { value: 1 },
        uColA: { value: new Color() },
        uColB: { value: new Color() },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const p = new Points(g, mat);
    p.frustumCulled = false;
    p.renderOrder = -5;
    return p;
  }, [n]);
  useEffect(() => {
    const u = (points.material as ShaderMaterial).uniforms;
    u.uKind.value = L.motes === 'motes' ? 0 : L.motes === 'dust' ? 1 : 2;
    (u.uColA.value as Color).set(L.moteA);
    (u.uColB.value as Color).set(L.moteB);
  }, [points, L]);
  useEffect(
    () => () => {
      points.geometry.dispose();
      (points.material as ShaderMaterial).dispose();
    },
    [points],
  );
  useFrame(({ clock }) => {
    const u = (points.material as ShaderMaterial).uniforms;
    u.uTime.value = reduced ? 0 : clock.elapsedTime;
    u.uMove.value = reduced ? 0 : 1;
    const v = u.uView.value as number[];
    v[0] = size.width;
    v[1] = size.height;
    u.uDpr.value = gl.getPixelRatio();
  });
  return <primitive object={points} />;
}

/* ------------------------------------------------------------------ atmosphere */

const MOTE_COUNT: Record<QualityTier, number> = { low: 45, medium: 95, high: 145 };

/** Everything behind (and a few motes in front of) the board, pinned to the screen. */
export function Atmosphere({ look, tier }: { look: LookId; tier: QualityTier }) {
  return (
    <ScreenLayer>
      <Backdrop look={look} />
      <Motes look={look} count={MOTE_COUNT[tier]} />
    </ScreenLayer>
  );
}
