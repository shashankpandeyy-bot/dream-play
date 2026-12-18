import { create } from 'zustand';
import { detectHints, initialTier, type QualityTier } from '../game/systems/PerformanceManager';
import { bus } from '../game/core/EventBus';

export type Screen = 'menu' | 'playing' | 'paused';

/**
 * UI-level state only: things that change a few times per run (screen, quality tier).
 * Per-frame values live in game/core/runtime.ts.
 */
interface GameStore {
  screen: Screen;
  quality: QualityTier;
  setScreen: (screen: Screen) => void;
  setQuality: (tier: QualityTier) => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'menu',
  quality: initialTier(detectHints()),
  setScreen: (screen) => set({ screen }),
  setQuality: (tier) => {
    if (get().quality === tier) return;
    set({ quality: tier });
    bus.emit('quality:change', { tier });
  },
}));
