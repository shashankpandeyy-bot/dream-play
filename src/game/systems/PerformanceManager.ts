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
  /** Frames per second while nothing but ambient motion is on screen (0 = always full rate). */
  idleFps: number;
  /** Ambient motes (background and foreground) drawn; the foreground ones are the costly, large ones. */
  motes: number;
  frontMotes: boolean;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  low: {
    tier: 'low',
    maxDpr: 1,
    shardBudget: 90,
    particleBudget: 80,
    postprocessing: false,
    sceneryDensity: 0.5,
    idleFps: 30,
    motes: 28,
    frontMotes: false,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    shardBudget: 180,
    particleBudget: 160,
    postprocessing: false,
    sceneryDensity: 0.75,
    idleFps: 30,
    motes: 70,
    frontMotes: false,
  },
  high: {
    tier: 'high',
    maxDpr: 1.6,
    shardBudget: 320,
    particleBudget: 260,
    postprocessing: true,
    sceneryDensity: 1,
    idleFps: 0,
    motes: 145,
    frontMotes: true,
  },
};

const ORDER: QualityTier[] = ['low', 'medium', 'high'];

export interface DeviceHints {
  isMobile: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  /** Shorter side of the screen in CSS px. */
  screenMin?: number;
}

/**
 * The starting tier; the runtime governor steps it down fast if frames run slow.
 * Phones start on medium (DPR 1.5 with MSAA): low (DPR 1, no MSAA) looks blurry and jagged on a
 * retina phone, and this board is cheap to draw. Only phones that report under 4 GB of memory, or
 * fewer than 4 cores, start on low. Safari reports no deviceMemory. Phones never start on high.
 */
export function initialTier(h: DeviceHints): QualityTier {
  const cores = h.hardwareConcurrency ?? 4;
  if (h.isMobile) {
    const weak = (h.deviceMemory !== undefined && h.deviceMemory < 4) || cores < 4;
    return weak ? 'low' : 'medium';
  }
  // Safari and Firefox report no deviceMemory: decide by cores alone there.
  const mem = h.deviceMemory ?? (cores >= 8 ? 8 : 4);
  return mem >= 8 && cores >= 8 ? 'high' : 'medium';
}

export function stepTier(tier: QualityTier, direction: 'up' | 'down'): QualityTier {
  const i = ORDER.indexOf(tier) + (direction === 'up' ? 1 : -1);
  return ORDER[Math.max(0, Math.min(ORDER.length - 1, i))];
}

export function detectHints(): DeviceHints {
  const nav = globalThis.navigator as (Navigator & { deviceMemory?: number }) | undefined;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const scr = globalThis.screen;
  const screenMin = scr ? Math.min(scr.width, scr.height) : undefined;
  // A coarse pointer on a small screen is a phone; big coarse screens (tablets, touch laptops) count as desktop.
  const isMobile = coarse && (screenMin === undefined || screenMin <= 820);
  return { isMobile, deviceMemory: nav?.deviceMemory, hardwareConcurrency: nav?.hardwareConcurrency, screenMin };
}

/** The pixel ratio the canvas will really use at a tier (device ratio clamped into [1, maxDpr]). */
export function effectiveDpr(tier: QualityTier, devicePixelRatio: number): number {
  return Math.max(1, Math.min(devicePixelRatio || 1, QUALITY[tier].maxDpr));
}

/** MSAA is skipped on the low tier and wherever the pixel ratio is already 2 or more. */
export function wantsAntialias(tier: QualityTier, devicePixelRatio: number): boolean {
  return tier !== 'low' && effectiveDpr(tier, devicePixelRatio) < 2;
}

/**
 * Watches frame times and says when to change tier: down fast (about 2 s of sustained slowness),
 * up slowly (about 10 s of a steady 57+ fps, at least 20 s after the last change), and never up
 * again once an upgrade was undone within 45 s. Feed it only frames rendered at full rate.
 */
export class TierGovernor {
  static readonly DOWN_FPS = 42;
  static readonly UP_FPS = 57;
  private frames = 0;
  private time = 0;
  private slow = 0;
  private fast = 0;
  private settle = 2.5;
  private sinceChange = 0;
  private lastUpAt = -Infinity;
  private upLocked = false;
  private clock = 0;

  /** Forget the current window, e.g. after a level change or a pause (shader compiles, texture paints). */
  reset(settleSeconds = 1.5) {
    this.frames = this.time = this.slow = this.fast = 0;
    this.settle = Math.max(this.settle, settleSeconds);
  }

  update(dt: number, tier: QualityTier): 'up' | 'down' | null {
    if (dt <= 0 || dt > 0.5) {
      this.reset();
      return null;
    }
    this.clock += dt;
    this.sinceChange += dt;
    if (this.settle > 0) {
      this.settle -= dt;
      return null;
    }
    this.frames++;
    this.time += dt;
    if (this.time < 1) return null;
    const fps = this.frames / this.time;
    this.frames = this.time = 0;
    if (fps < TierGovernor.DOWN_FPS) {
      this.fast = 0;
      if (++this.slow >= 2 && tier !== 'low') return this.change('down');
    } else if (fps >= TierGovernor.UP_FPS) {
      this.slow = 0;
      if (++this.fast >= 10 && tier !== 'high' && !this.upLocked && this.sinceChange > 20) return this.change('up');
    } else this.slow = this.fast = 0;
    return null;
  }

  private change(dir: 'up' | 'down'): 'up' | 'down' {
    if (dir === 'up') this.lastUpAt = this.clock;
    else if (this.clock - this.lastUpAt < 45) this.upLocked = true;
    this.slow = this.fast = 0;
    this.sinceChange = 0;
    this.settle = 1.5;
    return dir;
  }
}
