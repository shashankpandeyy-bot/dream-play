import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  Euler,
  type Material,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { worldOf } from '../puzzle/levels';
import type { WorldId } from '../puzzle/types';
import { LOOKS } from './look';

/** Geometry, textures and materials shared by every board, built once. */

/* ------------------------------------------------------------------ geometry helpers */

type V3t = readonly [number, number, number];

/** Bake a transform into a geometry clone. */
export function place(geo: BufferGeometry, at: V3t = [0, 0, 0], rot: V3t = [0, 0, 0], scale: V3t | number = 1) {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  const m = new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(rot[0], rot[1], rot[2])),
    new Vector3(s[0], s[1], s[2]),
  );
  const g = geo.clone();
  g.applyMatrix4(m);
  return g;
}

/** Merge geometries after dropping attributes they don't all share. */
export function merge(parts: BufferGeometry[], keep: string[] = ['position', 'normal']) {
  const ready = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    return g;
  });
  return mergeGeometries(ready)!;
}

export const lathe = (pts: [number, number][], segs = 20) =>
  new LatheGeometry(
    pts.map(([r, y]) => new Vector2(r, y)),
    segs,
  );

export interface Part {
  geo: BufferGeometry;
  color: string;
  at?: V3t;
  rot?: V3t;
  scale?: V3t | number;
}

/**
 * Merge coloured parts into one geometry with baked vertex colours: the part colour times a
 * soft ambient-occlusion ramp (darker toward the bottom of the whole prop). One draw call per prop.
 */
export function bakeParts(parts: Part[], low = 0.62): BufferGeometry {
  const geos = parts.map((p) => {
    const g = place(p.geo, p.at, p.rot, p.scale).toNonIndexed();
    const c = new Color(p.color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
  });
  const out = merge(geos, ['position', 'normal', 'color']);
  out.computeBoundingBox();
  const bb = out.boundingBox!;
  const pos = out.attributes.position;
  const col = out.attributes.color;
  const span = Math.max(1e-3, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    const h = (pos.getY(i) - bb.min.y) / span;
    const ao = low + (1 - low) * Math.pow(Math.min(1, h * 1.25), 0.6);
    col.setXYZ(i, col.getX(i) * ao, col.getY(i) * ao, col.getZ(i) * ao);
  }
  return out;
}

/* ------------------------------------------------------------------ board geometry */

export const boxGeo = new BoxGeometry(1, 1, 1);
export const discGeo = new CylinderGeometry(0.34, 0.34, 0.05, 28);
export const ringGeo = new RingGeometry(0.3, 0.42, 40);
export const dotGeo = new CylinderGeometry(0.1, 0.1, 0.02, 18);
/** A unit quad lying flat (for blob shadows, ripples and tap flashes). */
export const flatGeo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export const thinRingGeo = new RingGeometry(0.4, 0.5, 40).rotateX(-Math.PI / 2);

/** A raised pink pressure plate with a dark lip and a cream ring glyph (readable without colour). */
export const plateGeo = bakeParts(
  [
    { geo: new CylinderGeometry(0.35, 0.37, 0.05, 36), color: '#3a0c22', at: [0, -0.005, 0] },
    { geo: new CylinderGeometry(0.3, 0.32, 0.06, 36), color: '#ff3f88', at: [0, 0.01, 0] },
    { geo: new TorusGeometry(0.17, 0.035, 8, 36), color: '#fff2e0', at: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new CylinderGeometry(0.06, 0.06, 0.02, 20), color: '#fff2e0', at: [0, 0.042, 0] },
  ],
  1,
);

/** Reach dot: white centre, dark ring, lying flat. */
export const reachDotGeo = bakeParts(
  [
    { geo: new RingGeometry(0.085, 0.125, 28), color: '#0b2230', rot: [-Math.PI / 2, 0, 0] },
    { geo: new CircleGeometry(0.086, 28), color: '#ffffff', rot: [-Math.PI / 2, 0, 0] },
  ],
  1,
);

/** Hint marker on a tile: a dark ring with a white ring inside it. */
export const hintRingGeo = bakeParts(
  [
    { geo: new RingGeometry(0.33, 0.43, 44), color: '#0b2230', rot: [-Math.PI / 2, 0, 0] },
    { geo: new RingGeometry(0.255, 0.335, 44), color: '#ffffff', rot: [-Math.PI / 2, 0, 0], at: [0, 0.002, 0] },
  ],
  1,
);

/** Four steps rising toward +x inside one unit cell. */
export const stairGeo: BufferGeometry = (() => {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const h = (i + 1) * 0.25;
    const g = new BoxGeometry(0.25, h, 1);
    g.translate(-0.5 + 0.125 + i * 0.25, -0.5 + h / 2, 0);
    parts.push(g);
  }
  return mergeGeometries(parts)!;
})();



/** The golden crank: a ship's-wheel ring with spokes and eight grips. */
export const crankGeo = (() => {
  const parts: BufferGeometry[] = [place(new TorusGeometry(0.31, 0.048, 12, 48), [0, 0, 0], [Math.PI / 2, 0, 0])];
  for (let i = 0; i < 2; i++)
    parts.push(place(new CylinderGeometry(0.024, 0.024, 0.62, 8), [0, 0, 0], [0, (i * Math.PI) / 2, Math.PI / 2]));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    parts.push(
      place(new CapsuleGeometry(0.026, 0.07, 3, 8), [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [0, -a, Math.PI / 2]),
    );
  }
  parts.push(place(new CylinderGeometry(0.075, 0.075, 0.07, 20)));
  return merge(parts);
})();

export const gemGeo = {
  rotator: new IcosahedronGeometry(0.11, 1),
  slider: merge([
    place(new CylinderGeometry(0.0, 0.11, 0.14, 4), [0, 0.13, 0], [0, Math.PI / 4, 0]),
    place(new CylinderGeometry(0.11, 0.0, 0.14, 4), [0, -0.13, 0], [0, Math.PI / 4, 0]),
    place(new BoxGeometry(0.08, 0.14, 0.08), [0, 0, 0], [0, Math.PI / 4, 0]),
  ]),
  lens: new OctahedronGeometry(0.2, 0),
};

/** The door frame: two posts, a round top and a step. */
export const doorFrameGeo = merge([
  place(new BoxGeometry(0.11, 0.9, 0.13), [-0.31, 0.45, 0]),
  place(new BoxGeometry(0.11, 0.9, 0.13), [0.31, 0.45, 0]),
  place(new TorusGeometry(0.31, 0.06, 10, 28, Math.PI), [0, 0.9, 0]),
  place(new BoxGeometry(0.86, 0.06, 0.32), [0, 0.03, 0]),
  place(new SphereGeometry(0.06, 12, 10), [0, 1.27, 0]),
]);

/** Arch-shaped portal surface inside the door. */
export const doorPortalGeo = (() => {
  const s = new Shape();
  s.moveTo(-0.26, 0.06);
  s.lineTo(0.26, 0.06);
  s.lineTo(0.26, 0.9);
  s.absarc(0, 0.9, 0.26, 0, Math.PI, false);
  s.lineTo(-0.26, 0.06);
  const g = new ShapeGeometry(s, 16);
  // UVs: v runs bottom (0) to top (1) for the gradient texture.
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.26) / 0.52, (pos.getY(i) - 0.06) / 1.1);
  return g;
})();

/* ------------------------------------------------------------------ canvas textures */

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Soft round glow, white; tint it with the material colour. */
export const glowTex = canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  r.addColorStop(0.6, 'rgba(255,255,255,0.14)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

/** Soft dark disc for blob shadows. */
export const blobTex = canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

/** Light rays for the door. */
export const raysTex = canvasTex(128, 128, (g) => {
  g.translate(64, 64);
  for (let i = 0; i < 12; i++) {
    g.rotate((Math.PI * 2) / 12);
    const w = i % 2 ? 5 : 9;
    const grad = g.createLinearGradient(0, 0, 0, -64);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-w, 0);
    g.lineTo(0, -64);
    g.lineTo(w, 0);
    g.fill();
  }
});

/** A bold downward chevron, white with a dark edge: "tap here". */
export const chevronTex = canvasTex(64, 64, (g) => {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const path = () => {
    g.beginPath();
    g.moveTo(14, 18);
    g.lineTo(32, 40);
    g.lineTo(50, 18);
  };
  g.strokeStyle = '#0b2230';
  g.lineWidth = 17;
  path();
  g.stroke();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 9;
  path();
  g.stroke();
});

/** Bright at the bottom of the doorway, softer toward the top. */
export const portalTex = canvasTex(4, 64, (g) => {
  const grad = g.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,246,214,0.85)');
  grad.addColorStop(1, 'rgba(255,226,170,0.55)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
});

/** Lumi's face: a warm ball of light with two small eyes. */
export const lumiTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,250,1)');
  r.addColorStop(0.34, 'rgba(255,250,222,1)');
  r.addColorStop(0.46, 'rgba(255,236,170,0.75)');
  r.addColorStop(0.7, 'rgba(255,220,140,0.18)');
  r.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(70,52,40,0.9)';
  for (const x of [52, 76]) {
    g.beginPath();
    g.ellipse(x, 62, 4.2, 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.95)';
  for (const x of [53.5, 77.5]) {
    g.beginPath();
    g.arc(x, 59.5, 1.6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255,150,150,0.45)';
  for (const x of [44, 84]) {
    g.beginPath();
    g.ellipse(x, 71, 5, 3, 0, 0, Math.PI * 2);
    g.fill();
  }
});

/* ------------------------------------------------------------------ diorama shading */

export interface DioramaOpts {
  top: string;
  side: string;
  /** Side colour multiplier at the very bottom of a block (fake ambient occlusion). */
  low?: number;
  /** Lighter band along the edges of up-facing faces (reads as a bevel catching light). */
  rim?: number;
  /** Highlight along the top edge of side faces. */
  bevel?: number;
  /** Thin darker line at the border of up-facing faces, so neighbouring tiles read apart. */
  groove?: number;
  /** Draw the rim on every unit cell of an up-facing face (giant toy blocks). */
  grid?: boolean;
  /** How much side faces fade toward `haze` at their feet (support pillars). */
  fade?: number;
  haze?: string;
  /** Glow, on up-facing faces only (scaled by `emissiveSides` on the rest). */
  emissive?: string;
  ei?: number;
  emissiveSides?: number;
  /** Keep the material's own colour/texture on side faces instead of `side`. */
  keepSides?: boolean;
  /** Mechanism glyph on up-facing faces: 1 ring, 2 square, 3 diamond, 4 triangle, 5 plus. */
  glyph?: number;
  map?: Texture;
}

const DIORAMA_VERT_PARS = /* glsl */ `
varying vec3 vDOff;
varying vec3 vDHalf;
varying vec3 vDN;
`;
const DIORAMA_VERT = /* glsl */ `
{
  mat3 dm = mat3( modelMatrix );
  #ifdef USE_INSTANCING
    dm = dm * mat3( instanceMatrix );
  #endif
  vDOff = dm * transformed;
  vDHalf = 0.5 * ( abs( dm[ 0 ] ) + abs( dm[ 1 ] ) + abs( dm[ 2 ] ) );
  vDN = dm * objectNormal;
}
`;
const DIORAMA_FRAG_PARS = /* glsl */ `
varying vec3 vDOff;
varying vec3 vDHalf;
varying vec3 vDN;
uniform vec3 uDSide;
uniform vec4 uDAO;
uniform vec4 uDFade;
uniform vec4 uDMisc;
`;
/*
 * Everything here depends only on the block's own orientation and its local offsets, never on its
 * world position or depth. Blocks that line up on screen therefore shade identically, which keeps
 * the impossible joins seamless. It also follows rotating mechanisms: whichever face points up is
 * shaded as the walkable top.
 */
const DIORAMA_FRAG = /* glsl */ `
float dUp;
{
  vec3 dN = normalize( vDN );
  dUp = smoothstep( 0.55, 0.92, dN.y );
  float dH = clamp( vDOff.y / max( 2.0 * vDHalf.y, 1e-4 ) + 0.5, 0.0, 1.0 );
  vec3 dE = vDHalf - abs( vDOff );
  float dEdge = min( dE.x, dE.z );
  if ( uDMisc.x > 0.5 ) {
    vec2 dC = fract( vDOff.xz + vDHalf.xz + 0.0005 );
    dEdge = min( dEdge, min( min( dC.x, 1.0 - dC.x ), min( dC.y, 1.0 - dC.y ) ) );
  }
  vec3 dSide = mix( uDSide, diffuseColor.rgb, uDMisc.z );
  vec3 dCol = mix( dSide, diffuseColor.rgb, dUp );
  float dAO = mix( uDAO.x, 1.0, pow( dH, 0.65 ) );
  dCol *= mix( dAO, 1.0, dUp );
  float dRim = ( 1.0 - smoothstep( 0.014, 0.09, dEdge ) ) * dUp * uDAO.y;
  dCol = mix( dCol, dCol * 1.12 + vec3( 0.075 ), dRim );
  float dGroove = ( 1.0 - smoothstep( 0.0, 0.016, dEdge ) ) * dUp * uDAO.w;
  dCol *= 1.0 - 0.2 * dGroove;
  float dBevel = ( 1.0 - smoothstep( 0.0, 0.05, vDHalf.y - vDOff.y ) ) * ( 1.0 - dUp ) * uDAO.z;
  dCol = mix( dCol, dCol * 1.2 + vec3( 0.05 ), dBevel );
  float dFade = ( 1.0 - smoothstep( 0.0, 0.7, dH ) ) * ( 1.0 - dUp ) * uDFade.w;
  dCol = mix( dCol, uDFade.rgb, dFade );
  if ( uDMisc.w > 0.5 ) {
    // Mechanism glyph in the middle of each up-facing tile: ring, diamond, square, triangle, plus.
    vec2 gp = vDOff.xz - floor( vDOff.xz + vDHalf.xz ) + vDHalf.xz - 0.5;
    gp = vec2( gp.x - gp.y, gp.x + gp.y ) * 0.7071;
    float gd;
    if ( uDMisc.w < 1.5 ) gd = abs( length( gp ) - 0.17 ) - 0.032;
    else if ( uDMisc.w < 2.5 ) gd = abs( max( abs( gp.x ), abs( gp.y ) ) - 0.15 ) - 0.03;
    else if ( uDMisc.w < 3.5 ) gd = abs( abs( gp.x - gp.y ) * 0.7071 + abs( gp.x + gp.y ) * 0.7071 - 0.2 ) - 0.03;
    else if ( uDMisc.w < 4.5 ) {
      vec2 tp = vec2( gp.x + gp.y, gp.y - gp.x ) * 0.7071;
      gd = abs( max( abs( tp.x ) * 0.866 + tp.y * 0.5, -tp.y ) - 0.11 ) - 0.03;
    } else gd = min( max( abs( gp.x ) - 0.035, abs( gp.y ) - 0.19 ), max( abs( gp.y ) - 0.035, abs( gp.x ) - 0.19 ) );
    float ga = ( 1.0 - smoothstep( -0.008, 0.008, gd ) ) * dUp;
    dCol = mix( dCol, dCol * 0.72, ga );
  }
  diffuseColor.rgb = dCol;
}
`;

/** Block material: lambert with fake AO, top-edge highlights and orientation-aware top/side colours. */
export function dioramaMat(o: DioramaOpts): MeshLambertMaterial {
  const m = new MeshLambertMaterial({
    color: o.top,
    map: o.map ?? null,
    emissive: new Color(o.emissive ?? '#000000'),
    emissiveIntensity: o.ei ?? 0,
  });
  const haze = new Color(o.haze ?? '#000000');
  const uniforms = {
    uDSide: { value: new Color(o.side) },
    uDAO: { value: [o.low ?? 0.64, o.rim ?? 0, o.bevel ?? 0, o.groove ?? 0] },
    uDFade: { value: [haze.r, haze.g, haze.b, o.fade ?? 0] },
    uDMisc: { value: [o.grid ? 1 : 0, o.emissiveSides ?? 0, o.keepSides ? 1 : 0, o.glyph ?? 0] },
  };
  m.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${DIORAMA_VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${DIORAMA_VERT}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${DIORAMA_FRAG_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${DIORAMA_FRAG}`)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance *= mix( uDMisc.y, 1.0, dUp );',
      );
  };
  m.customProgramCacheKey = () => 'diorama-1';
  m.userData.diorama = uniforms;
  return m;
}

/* ------------------------------------------------------------------ environment and metals */

const envUsers = new Set<MeshStandardMaterial>();
let envMap: Texture | null = null;

/** Standard material that picks up the studio environment (built once by the stage). */
export function std(params: ConstructorParameters<typeof MeshStandardMaterial>[0]) {
  const m = new MeshStandardMaterial(params);
  m.envMap = envMap;
  envUsers.add(m);
  return m;
}

export function setStudioEnv(tex: Texture | null) {
  envMap = tex;
  for (const m of envUsers) {
    m.envMap = tex;
    m.needsUpdate = true;
  }
}

/** Polished gold for everything you can tap. */
export const goldMat = std({
  color: '#ffcf5c',
  metalness: 1,
  roughness: 0.24,
  envMapIntensity: 1.5,
  emissive: new Color('#7a4a00'),
  emissiveIntensity: 0.35,
});
export const lockedMat = std({ color: '#9aa0b8', metalness: 0.9, roughness: 0.45, envMapIntensity: 1 });
export const doorMat = std({
  color: '#fff7ea',
  roughness: 0.4,
  metalness: 0.15,
  envMapIntensity: 0.8,
  emissive: new Color('#ffd98a'),
  emissiveIntensity: 0.22,
});

const gemCache = new Map<string, MeshStandardMaterial>();
export function gemMat(color: string) {
  let m = gemCache.get(color);
  if (!m) {
    m = std({
      color,
      roughness: 0.12,
      metalness: 0.1,
      envMapIntensity: 1.6,
      emissive: new Color(color),
      emissiveIntensity: 0.55,
    });
    gemCache.set(color, m);
  }
  return m;
}

export const fxMats = {
  shadow: new MeshBasicMaterial({
    map: blobTex,
    color: '#1a1030',
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  }),
  portal: new MeshBasicMaterial({
    map: portalTex,
    color: '#fff3c8',
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    toneMapped: false,
  }),
};

/** Additive glow sprite material, cached per colour. */
const glowCache = new Map<string, SpriteMaterial>();
export function glowMat(color: string, opacity = 1, tex: Texture = glowTex) {
  const key = `${color}:${opacity}:${tex.id}`;
  let m = glowCache.get(key);
  if (!m) {
    m = new SpriteMaterial({
      map: tex,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    glowCache.set(key, m);
  }
  return m;
}

/* ------------------------------------------------------------------ world materials */

/**
 * Mechanism identity: a colour and a glyph. The glyph is drawn on the mechanism's tiles and
 * shaped into its handle's gem, so mechanisms differ by shape as well as hue. None of these
 * reuse the reach-dot cyan or the plate pink.
 */
export const MECH_COLORS = ['#ffcf4a', '#a98bff', '#4fd18b', '#ff9a4a', '#7fb4ff'];
export const MECH_GLYPHS = [1, 3, 2, 4, 5];

/** Glyph gems for handles, matching MECH_GLYPHS: sphere, diamond, cube, pyramid, cross. */
export const glyphGemGeo: BufferGeometry[] = [
  new IcosahedronGeometry(0.115, 1),
  new OctahedronGeometry(0.15, 0),
  place(new BoxGeometry(0.17, 0.17, 0.17), [0, 0, 0], [0.62, 0.79, 0]),
  place(new CylinderGeometry(0, 0.15, 0.22, 3), [0, 0.02, 0]),
  merge([new BoxGeometry(0.26, 0.08, 0.08), new BoxGeometry(0.08, 0.26, 0.08), new BoxGeometry(0.08, 0.08, 0.26)]),
];

/** Inflate a geometry along its normals; drawn back-facing in a dark colour it becomes an outline. */
export function outlineGeo(geo: BufferGeometry, w: number) {
  const g = geo.clone();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  return g;
}

/** Dark ink used for luminance edges on every gameplay signal (11:1 on yellow, 13:1 on cream). */
export const INK = '#0b2230';
export const inkMat = new MeshBasicMaterial({ color: INK, side: BackSide });
export const crankOutlineGeo = outlineGeo(crankGeo, 0.024);
export const glyphGemOutlineGeo = glyphGemGeo.map((g) => outlineGeo(g, 0.028));

export interface WorldMats {
  block: Material;
  solid: Material;
  dark: Material;
  pillar: Material;
  stair: Material;
  goal: MeshLambertMaterial;
  mech: Material[];
  plate: Material;
  dot: MeshBasicMaterial;
  ring: Material;
  hintRing: Material;
}

const plateMat = std({
  color: '#ffffff',
  vertexColors: true,
  roughness: 0.5,
  envMapIntensity: 0.45,
  emissive: new Color('#ff2f7a'),
  emissiveIntensity: 0.12,
});

const cache = new Map<WorldId, WorldMats>();
const hex = (c: Color) => '#' + c.getHexString();

export function worldMats(world: WorldId): WorldMats {
  const hit = cache.get(world);
  if (hit) return hit;
  const look = LOOKS[world];
  const w = { ...worldOf(world), top: look.top ?? worldOf(world).top };
  const top = new Color(w.top);
  const side = new Color(w.side);
  const darkTop = hex(top.clone().multiplyScalar(0.8));
  const darkSide = hex(side.clone().multiplyScalar(0.72));
  const walk = { low: 0.6, rim: 0.85, bevel: 0.55, groove: 0.7 };
  const mats: WorldMats = {
    block: dioramaMat({ top: w.top, side: w.side, ...walk }),
    solid: dioramaMat({ top: w.top, side: w.side, low: 0.6, bevel: 0.45 }),
    dark: dioramaMat({ top: darkTop, side: darkSide, ...walk }),
    pillar: dioramaMat({
      top: darkTop,
      side: hex(side.clone().multiplyScalar(0.82)),
      low: 0.5,
      fade: 0.75,
      haze: look.haze,
    }),
    stair: dioramaMat({ top: hex(top.clone().lerp(side, 0.12)), side: w.side, low: 0.66, rim: 0.4, bevel: 0.5 }),
    goal: dioramaMat({
      top: '#fff6d2',
      side: w.side,
      ...walk,
      emissive: '#ffcf4a',
      ei: 0.42,
      emissiveSides: 0.08,
    }),
    mech: MECH_COLORS.map((c, i) =>
      dioramaMat({
        top: hex(top.clone().lerp(new Color(c), 0.38)),
        side: hex(side.clone().lerp(new Color(c), 0.5)),
        ...walk,
        glyph: MECH_GLYPHS[i],
      }),
    ),
    plate: plateMat,
    dot: new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    }),
    ring: new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }),
    hintRing: new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      toneMapped: false,
    }),
  };
  cache.set(world, mats);
  return mats;
}

const letterCache = new Map<string, Material[]>();

/** A toy block with its letter painted on the side faces; the top shows a cell grid. */
export function letterMats(letter: string, world: WorldId): Material[] {
  const key = `${world}:${letter}`;
  const hit = letterCache.get(key);
  if (hit) return hit;
  const make = (bg: string, rim: string, fg: string) => {
    const t = canvasTex(128, 128, (g) => {
      g.fillStyle = rim;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = bg;
      g.beginPath();
      g.roundRect(10, 10, 108, 108, 14);
      g.fill();
      g.font = '900 88px "Barlow Condensed", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillText(letter, 67, 73);
      g.fillStyle = fg;
      g.fillText(letter, 64, 69);
    });
    t.anisotropy = 4;
    return dioramaMat({ top: '#ffffff', side: '#ffffff', map: t, keepSides: true, low: 0.66, bevel: 0.4 });
  };
  const sideA = make('#ff8a3d', '#ffb070', '#fff4dc');
  const sideB = make('#3fa9f5', '#7cc6ff', '#fff4dc');
  const top = dioramaMat({ top: '#ffd25a', side: '#f08a24', rim: 0.85, groove: 0.8, grid: true, low: 0.66 });
  const mats = [sideA, sideA, top, top, sideB, sideB];
  letterCache.set(key, mats);
  return mats;
}

/* ------------------------------------------------------------------ dreamers */

/**
 * The dreamer, built once and shared by Mira, Echo and Kai. Parts that share a material are
 * merged, so a whole character is about nine draw calls. Units: about 1.35 tall at scale 1.
 */
export const dreamerGeo = (() => {
  const robe = lathe(
    [
      [0, 0],
      [0.24, 0],
      [0.285, 0.025],
      [0.295, 0.07],
      [0.28, 0.17],
      [0.245, 0.29],
      [0.2, 0.4],
      [0.155, 0.49],
      [0.115, 0.535],
      [0, 0.56],
    ],
    28,
  );
  const capBase = lathe(
    [
      [0.205, 0],
      [0.19, 0.1],
      [0.155, 0.22],
      [0.11, 0.33],
      [0.06, 0.43],
      [0.02, 0.5],
      [0, 0.52],
    ],
    22,
  );
  // Bend the nightcap so it flops back and to one side.
  const cap = capBase.clone();
  const cp = cap.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const k = Math.pow(cp.getY(i) / 0.52, 2);
    cp.setXYZ(i, cp.getX(i) + 0.16 * k, cp.getY(i) - 0.05 * k, cp.getZ(i) - 0.2 * k);
  }
  cap.computeVertexNormals();
  const capAt: V3t = [0, 0.83, -0.01];
  const capRot: V3t = [-0.12, 0, 0.1];
  const tip = new Vector3(0.16, 0.47, -0.2).applyEuler(new Euler(...capRot)).add(new Vector3(...capAt));

  const armR = place(new CapsuleGeometry(0.055, 0.13, 4, 10), [0.2, 0.4, 0.04], [0.2, 0, 0.75]);
  const armL = place(new CapsuleGeometry(0.055, 0.13, 4, 10), [-0.19, 0.37, 0.03], [0.1, 0, -0.35]);

  const eyeL = place(new SphereGeometry(0.036, 14, 12), [-0.076, 0.725, 0.184], [0, -0.35, 0], [0.82, 1.18, 0.6]);
  const eyeR = place(new SphereGeometry(0.036, 14, 12), [0.076, 0.725, 0.184], [0, 0.35, 0], [0.82, 1.18, 0.6]);
  const shine = merge([
    place(new SphereGeometry(0.012, 8, 6), [-0.066, 0.742, 0.204]),
    place(new SphereGeometry(0.012, 8, 6), [0.086, 0.742, 0.204]),
  ]);
  const blush = (x: number): Part => ({
    geo: new SphereGeometry(0.036, 12, 8),
    color: '#ff9fb8',
    at: [x, 0.672, 0.152],
    rot: [0, x > 0 ? 0.75 : -0.75, 0],
    scale: [1, 0.62, 0.45],
  });
  const face = bakeParts(
    [
      blush(-0.135),
      blush(0.135),
      {
        geo: new TorusGeometry(0.024, 0.0075, 6, 14, Math.PI),
        color: '#b0445e',
        at: [0, 0.668, 0.208],
        rot: [0.15, 0, Math.PI],
      },
    ],
    1,
  );

  return {
    cloak: merge([robe, place(cap, capAt, capRot), armR, armL]),
    trim: merge([
      place(new TorusGeometry(0.282, 0.03, 8, 40), [0, 0.045, 0], [Math.PI / 2, 0, 0]),
      place(new TorusGeometry(0.125, 0.045, 8, 28), [0, 0.53, 0], [Math.PI / 2, 0, 0]),
      place(new TorusGeometry(0.2, 0.048, 10, 32), [0, 0.835, -0.01], [Math.PI / 2 - 0.12, 0, 0.1]),
      place(new SphereGeometry(0.075, 14, 12), [tip.x, tip.y, tip.z]),
      place(new SphereGeometry(0.062, 12, 10), [-0.095, 0.035, 0.1], [0, 0, 0], [1, 0.6, 1.4]),
      place(new SphereGeometry(0.062, 12, 10), [0.095, 0.035, 0.1], [0, 0, 0], [1, 0.6, 1.4]),
    ]),
    skin: merge([
      place(new SphereGeometry(0.215, 28, 22), [0, 0.73, 0]),
      place(new SphereGeometry(0.048, 12, 10), [0.275, 0.31, 0.09]),
      place(new SphereGeometry(0.045, 12, 10), [-0.235, 0.27, 0.06]),
    ]),
    eyes: merge([eyeL, eyeR]),
    shine,
    face,
    lanternFrame: merge([
      place(new TorusGeometry(0.035, 0.009, 6, 16), [0, 0.0, 0]),
      place(new CylinderGeometry(0.03, 0.055, 0.035, 14), [0, -0.05, 0]),
      place(new CylinderGeometry(0.05, 0.035, 0.03, 14), [0, -0.19, 0]),
      place(new CylinderGeometry(0.006, 0.006, 0.12, 5), [0.048, -0.12, 0]),
      place(new CylinderGeometry(0.006, 0.006, 0.12, 5), [-0.048, -0.12, 0]),
    ]),
    lanternCore: place(new SphereGeometry(0.058, 16, 12), [0, -0.12, 0], [0, 0, 0], [1, 1.15, 1]),
    /** Where the lantern hangs from the right hand. */
    lanternAt: [0.29, 0.29, 0.1] as V3t,
  };
})();

const RIM_PARS = /* glsl */ `
uniform vec3 uRimColor;
uniform float uRimPower;
`;
const RIM_FRAG = /* glsl */ `
{
  vec3 rimV = isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( vViewPosition );
  float rimF = pow( 1.0 - clamp( dot( normal, rimV ), 0.0, 1.0 ), uRimPower );
  totalEmissiveRadiance += uRimColor * rimF;
}
`;

/** Soft toy plastic with a fresnel rim light, for characters. */
export function charMat(color: string, rim: string, rimStrength = 0.55, rough = 0.62) {
  const m = std({ color, roughness: rough, metalness: 0, envMapIntensity: 0.55 });
  const u = {
    uRimColor: { value: new Color(rim).multiplyScalar(rimStrength) },
    uRimPower: { value: 2.6 },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${RIM_PARS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${RIM_FRAG}`);
  };
  m.customProgramCacheKey = () => 'char-rim-1';
  m.userData.rim = u;
  return m;
}

export const charBasic = {
  shine: new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
  face: new MeshBasicMaterial({ vertexColors: true }),
  lumi: new SpriteMaterial({ map: lumiTex, transparent: true, depthWrite: false, toneMapped: false }),
};

export interface DreamerMats {
  cloak: MeshStandardMaterial;
  trim: MeshStandardMaterial;
  skin: MeshStandardMaterial;
  eye: MeshBasicMaterial;
  core: MeshBasicMaterial;
}

const dreamerCache = new Map<string, DreamerMats>();

/** Materials for one look of the dreamer (Mira's skins, Echo, Kai), built once and shared. */
export function dreamerMats(skin: { cloak: string; trim: string; glow: string }, masked: boolean): DreamerMats {
  const key = `${skin.cloak}|${skin.trim}|${skin.glow}|${masked}`;
  let m = dreamerCache.get(key);
  if (m) return m;
  // Echo gets a strong cyan rim so the dark cloak never sinks into a dark sky.
  const rim = masked ? skin.glow : hex(new Color(skin.glow).lerp(new Color('#ffffff'), 0.5));
  const rimK = masked ? 1.25 : 0.42;
  m = {
    cloak: charMat(skin.cloak, rim, rimK, 0.7),
    trim: charMat(skin.trim, rim, rimK * 0.8, 0.45),
    skin: charMat(masked ? '#1b1433' : '#ffe2cc', rim, masked ? rimK : 0.3, 0.55),
    eye: new MeshBasicMaterial({ color: masked ? skin.glow : '#2a1d3a', toneMapped: !masked }),
    core: new MeshBasicMaterial({ color: new Color(skin.glow).multiplyScalar(1.25), toneMapped: false }),
  };
  dreamerCache.set(key, m);
  return m;
}
