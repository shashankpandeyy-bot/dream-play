import { useSyncExternalStore } from 'react';

/** `prefers-reduced-motion`, readable from render code and from inside useFrame. */
export const motionPrefs = { reduced: false };

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
motionPrefs.reduced = !!query?.matches;
const listeners = new Set<() => void>();
query?.addEventListener?.('change', (e) => {
  motionPrefs.reduced = e.matches;
  for (const l of listeners) l();
});

export function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => motionPrefs.reduced,
    () => false,
  );
}

/**
 * Feedback a board writes for one dreamer and the dreamer reads each frame.
 * Times are `clock.elapsedTime` seconds; -1e9 means "never".
 */
export interface DreamerFx {
  /** Progress through the current hop (0..1), or -1 when standing still. */
  hop: number;
  /** When the dreamer last finished a walk (big squash). */
  land: number;
  /** When the dreamer last touched down between tiles (small squash). */
  step: number;
  /** When a tap was refused (head shake). */
  nope: number;
}

export const newDreamerFx = (): DreamerFx => ({ hop: -1, land: -1e9, step: -1e9, nope: -1e9 });
