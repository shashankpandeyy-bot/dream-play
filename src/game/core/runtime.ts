/**
 * Mutable per-frame state. The render loop writes here every frame; UI that needs
 * live values (progress bar, debug readouts) reads it with requestAnimationFrame.
 * Never mirror these values into React or Zustand state every frame.
 */
export const runtime = {
  /** Distance travelled along the current level, in metres. */
  distance: 0,
  /** 0..1 progress through the current level. */
  progress: 0,
  /** Time scale (1 = normal, <1 = slow motion). */
  timeScale: 1,
  /** Smoothed frames per second, for the debug readout. */
  fps: 60,
};

export function resetRuntime(): void {
  runtime.distance = 0;
  runtime.progress = 0;
  runtime.timeScale = 1;
}
