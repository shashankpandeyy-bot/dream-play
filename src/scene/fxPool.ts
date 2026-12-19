import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  NormalBlending,
  Points,
  ShaderMaterial,
  type BufferAttribute,
} from 'three';

const VERT = /* glsl */ `
uniform float uTime;
uniform float uScale;
attribute vec3 aVel;
attribute vec4 aLife;
attribute vec3 aColor;
varying vec3 vCol;
varying float vA;
void main() {
  float age = uTime - aLife.x;
  float k = age / aLife.y;
  if ( age < 0.0 || k >= 1.0 ) {
    gl_Position = vec4( 0.0, 0.0, -2.0, 1.0 );
    gl_PointSize = 0.0;
    vA = 0.0;
    vCol = vec3( 0.0 );
    return;
  }
  // Fast start, eased stop, plus a little lift or fall.
  float travel = ( 1.0 - exp( -3.5 * age ) ) / 3.5;
  vec3 p = position + aVel * travel + vec3( 0.0, aLife.w * age * age, 0.0 );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
  gl_PointSize = aLife.z * uScale * ( 0.55 + 0.8 * sqrt( k ) );
  vA = ( 1.0 - k ) * ( 1.0 - k ) * smoothstep( 0.0, 0.08, k + 0.02 );
  vCol = aColor;
}
`;

const FRAG = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
  float d = length( gl_PointCoord - 0.5 ) * 2.0;
  float a = 1.0 - smoothstep( 0.25, 1.0, d );
  gl_FragColor = vec4( vCol, a * vA );
  #include <colorspace_fragment>
}
`;

/**
 * A fixed ring buffer of short-lived particles drawn as one Points call. Emitting writes a slot;
 * the shader ages, moves and fades each particle from its birth time, so nothing runs per
 * particle on the CPU and nothing is allocated after construction.
 */
export class FxPool {
  readonly points: Points;
  private next = 0;
  private readonly cap: number;
  private readonly pos: BufferAttribute;
  private readonly vel: BufferAttribute;
  private readonly life: BufferAttribute;
  private readonly col: BufferAttribute;
  private readonly mat: ShaderMaterial;
  private dirty = false;

  constructor(cap: number, additive: boolean) {
    this.cap = cap;
    const g = new BufferGeometry();
    const life = new Float32Array(cap * 4);
    for (let i = 0; i < cap; i++) life[i * 4] = -1e6;
    for (let i = 0; i < cap; i++) life[i * 4 + 1] = 1;
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(cap * 3), 3));
    g.setAttribute('aVel', new Float32BufferAttribute(new Float32Array(cap * 3), 3));
    g.setAttribute('aLife', new Float32BufferAttribute(life, 4));
    g.setAttribute('aColor', new Float32BufferAttribute(new Float32Array(cap * 3), 3));
    this.pos = g.attributes.position as BufferAttribute;
    this.vel = g.attributes.aVel as BufferAttribute;
    this.life = g.attributes.aLife as BufferAttribute;
    this.col = g.attributes.aColor as BufferAttribute;
    this.mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: { value: 0 }, uScale: { value: 40 } },
      transparent: true,
      depthWrite: false,
      blending: additive ? AdditiveBlending : NormalBlending,
    });
    this.points = new Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  /** Spawn one particle. `size` is in world units; `lift` is upward acceleration (negative falls). */
  emit(
    now: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    color: Color,
    lift = 0,
  ) {
    const i = this.next;
    this.next = (this.next + 1) % this.cap;
    this.pos.setXYZ(i, x, y, z);
    this.vel.setXYZ(i, vx, vy, vz);
    this.life.setXYZW(i, now, life, size, lift);
    this.col.setXYZ(i, color.r, color.g, color.b);
    this.dirty = true;
  }

  /** A ring of `n` particles bursting outward from a point. */
  burst(now: number, x: number, y: number, z: number, n: number, speed: number, life: number, size: number, color: Color, lift = 0) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.4;
      const s = speed * (0.6 + Math.random() * 0.6);
      this.emit(
        now,
        x,
        y,
        z,
        Math.cos(a) * s,
        speed * (0.2 + Math.random() * 0.5),
        Math.sin(a) * s,
        life * (0.7 + Math.random() * 0.5),
        size * (0.7 + Math.random() * 0.6),
        color,
        lift,
      );
    }
  }

  update(now: number, zoom: number, dpr: number) {
    this.mat.uniforms.uTime.value = now;
    this.mat.uniforms.uScale.value = zoom * dpr;
    if (this.dirty) {
      this.pos.needsUpdate = true;
      this.vel.needsUpdate = true;
      this.life.needsUpdate = true;
      this.col.needsUpdate = true;
      this.dirty = false;
    }
  }

  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
