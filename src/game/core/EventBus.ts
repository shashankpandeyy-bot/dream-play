import type { QualityTier } from '../systems/PerformanceManager';

/**
 * Gameplay events. Systems talk through these instead of importing each other,
 * so destruction, audio, scoring and UI can be developed independently.
 */
export type GameEvents = {
  'glass:shatter': { id: string; x: number; y: number; z: number };
  'crystal:collect': { id: string };
  'player:crash': { z: number };
  'level:complete': { levelId: string };
  'quality:change': { tier: QualityTier };
};

type Handler<T> = (payload: T) => void;

export class EventBus<E extends Record<string, unknown>> {
  private readonly handlers = new Map<keyof E, Set<Handler<never>>>();

  /** Subscribe; returns an unsubscribe function (use it in effect cleanups). */
  on<K extends keyof E>(type: K, handler: Handler<E[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(handler as Handler<never>);
    return () => {
      set.delete(handler as Handler<never>);
    };
  }

  emit<K extends keyof E>(type: K, payload: E[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    for (const handler of [...set]) (handler as Handler<E[K]>)(payload);
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const bus = new EventBus<GameEvents>();
