export type QualityTier = 'low' | 'medium' | 'high';

export interface QualitySettings {
  tier: QualityTier;
  /** Upper bound for devicePixelRatio. Full-DPR rendering on phones is the biggest GPU cost. */
  maxDpr: number;
  /** Max live glass shards across the scene. */
  shardBudget: number;
  /** Max live glow particles. */
  particleBudget: number;
  /** Bloom and other post-processing passes. */
  postprocessing: boolean;
  /** Environment instances drawn per corridor period. */
  sceneryDensity: number;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  low: { tier: 'low', maxDpr: 1, shardBudget: 90, particleBudget: 80, postprocessing: false, sceneryDensity: 0.5 },
  medium: {
    tier: 'medium',
    maxDpr: 1.25,
    shardBudget: 180,
    particleBudget: 160,
    postprocessing: false,
    sceneryDensity: 0.75,
  },
  high: { tier: 'high', maxDpr: 1.6, shardBudget: 320, particleBudget: 260, postprocessing: true, sceneryDensity: 1 },
};

const ORDER: QualityTier[] = ['low', 'medium', 'high'];

export interface DeviceHints {
  isMobile: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}

/** A conservative starting tier; the runtime monitor moves it up or down from measured frame times. */
export function initialTier(h: DeviceHints): QualityTier {
  const mem = h.deviceMemory ?? 4;
  const cores = h.hardwareConcurrency ?? 4;
  if (h.isMobile) return mem >= 6 && cores >= 8 ? 'medium' : 'low';
  return mem >= 8 && cores >= 8 ? 'high' : 'medium';
}

export function stepTier(tier: QualityTier, direction: 'up' | 'down'): QualityTier {
  const i = ORDER.indexOf(tier) + (direction === 'up' ? 1 : -1);
  return ORDER[Math.max(0, Math.min(ORDER.length - 1, i))];
}

export function detectHints(): DeviceHints {
  const nav = globalThis.navigator as (Navigator & { deviceMemory?: number }) | undefined;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return { isMobile: coarse, deviceMemory: nav?.deviceMemory, hardwareConcurrency: nav?.hardwareConcurrency };
}
