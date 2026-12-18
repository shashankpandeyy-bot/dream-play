/**
 * Mutable per-frame state. The render loop writes here every frame; UI that needs
 * live values reads it with requestAnimationFrame. Never mirror these into React state.
 */
export const runtime = {
  /** True while any mechanism or dreamer is still moving. */
  animating: false,
  /** Smoothed frames per second, for the debug readout. */
  fps: 60,
};
