import { WORLD, distanceToZ } from '../core/constants';

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  /** Roll around the view axis, radians. */
  roll: number;
}

/**
 * First-person camera pose for a given distance and time. Pure, so it can be unit
 * tested and reused by replays. Shake is added on top by the feedback system.
 */
export function cameraPose(distance: number, time: number, rollAmplitude = 0): CameraPose {
  return {
    x: Math.sin(time * 0.7) * 0.05,
    y: WORLD.cameraHeight + Math.sin(time * 2.4) * 0.04,
    z: distanceToZ(distance),
    roll: Math.sin(time * 0.35) * rollAmplitude,
  };
}

/**
 * Vertical field of view that keeps the corridor's width on screen in portrait
 * without fish-eye in landscape. Narrower on tall phones so distant glass stays readable.
 */
export function fovForAspect(aspect: number): number {
  const deg = (2 * Math.atan(0.42 / aspect) * 180) / Math.PI;
  return Math.max(60, Math.min(80, deg));
}
