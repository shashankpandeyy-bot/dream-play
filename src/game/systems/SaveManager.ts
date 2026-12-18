export type Difficulty = 'nap' | 'dream' | 'nightmare';

export interface SaveData {
  version: 1;
  difficulty: Difficulty | null;
  /** Stars per level index (0–3). */
  stars: number[];
  /** Best score per level index. */
  best: number[];
  shards: number;
  skins: string[];
  skin: string;
}

export const LEVEL_COUNT = 20;

export const defaultSave = (): SaveData => ({
  version: 1,
  difficulty: null,
  stars: Array<number>(LEVEL_COUNT).fill(0),
  best: Array<number>(LEVEL_COUNT).fill(0),
  shards: 0,
  skins: ['marble'],
  skin: 'marble',
});

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Versioned save data with an in-memory fallback.
 * Sandboxed frames (the artifact viewer, some WebViews, private browsing) throw on
 * localStorage access; the game must keep working and simply not persist.
 */
export class SaveManager {
  private readonly key: string;
  private storage: StorageLike | null;
  private current: SaveData;

  constructor(key = 'dreamplay.save', storage?: StorageLike | null) {
    this.key = key;
    this.storage = storage === undefined ? SaveManager.detectStorage() : storage;
    this.current = this.read();
  }

  static detectStorage(): StorageLike | null {
    try {
      const s = globalThis.localStorage;
      if (!s) return null;
      const probe = '__dreamplay_probe';
      s.setItem(probe, '1');
      s.removeItem(probe);
      return s;
    } catch {
      return null;
    }
  }

  /** False when progress only lives in memory for this session. */
  get persistent(): boolean {
    return this.storage !== null;
  }

  get data(): Readonly<SaveData> {
    return this.current;
  }

  update(mutate: (draft: SaveData) => void): void {
    mutate(this.current);
    this.write();
  }

  reset(): void {
    this.current = defaultSave();
    this.write();
  }

  private read(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return defaultSave();
      return SaveManager.migrate(JSON.parse(raw));
    } catch {
      return defaultSave();
    }
  }

  private write(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.key, JSON.stringify(this.current));
    } catch {
      // Quota exceeded or storage revoked mid-session: keep playing in memory.
      this.storage = null;
    }
  }

  /** Accepts unknown JSON and returns a valid SaveData, keeping whatever fields are sound. */
  static migrate(input: unknown): SaveData {
    const base = defaultSave();
    if (!input || typeof input !== 'object') return base;
    const o = input as Record<string, unknown>;
    if (o.version !== 1) return base;
    const nums = (v: unknown, fallback: number[]) =>
      Array.isArray(v) && v.length === LEVEL_COUNT && v.every((n) => typeof n === 'number') ? (v as number[]) : fallback;
    return {
      version: 1,
      difficulty: o.difficulty === 'nap' || o.difficulty === 'dream' || o.difficulty === 'nightmare' ? o.difficulty : null,
      stars: nums(o.stars, base.stars).map((n) => Math.max(0, Math.min(3, Math.round(n)))),
      best: nums(o.best, base.best),
      shards: typeof o.shards === 'number' && o.shards >= 0 ? Math.floor(o.shards) : 0,
      skins: Array.isArray(o.skins) && o.skins.every((s) => typeof s === 'string') ? (o.skins as string[]) : base.skins,
      skin: typeof o.skin === 'string' ? o.skin : base.skin,
    };
  }
}

export const saves = new SaveManager();
