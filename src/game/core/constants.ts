/** World-space measurements shared by rendering, collision and level validation. Units are metres. */
export const WORLD = {
  /** Half the corridor width; obstacles and the camera stay within ±this on x. */
  corridorHalfWidth: 3.4,
  /** Height of the corridor ceiling. */
  ceiling: 4.7,
  /** Eye height of the first-person camera. */
  cameraHeight: 1.9,
  /** Length of one repeating environment period (see DreamCorridor). */
  environmentPeriod: 48,
} as const;

/** Levels are authored in "distance ahead of the start"; the camera flies toward -z. */
export const distanceToZ = (distance: number): number => -distance;
