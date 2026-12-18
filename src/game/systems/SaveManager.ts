export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Versioned save data with an in-memory fallback.
 * Sandboxed frames (the artifact viewer, some WebViews, private browsing) throw on
 * localStorage access; the game must keep working and simply not persist.
 */
export class SaveManager<T> {
  private readonly key: string;
  private readonly defaults: () => T;
  private readonly migrate: (input: unknown) => T;
  private storage: StorageLike | null;
  private current: T;

  constructor(key: string, defaults: () => T, migrate: (input: unknown) => T, storage?: StorageLike | null) {
    this.key = key;
    this.defaults = defaults;
    this.migrate = migrate;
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

  get data(): Readonly<T> {
    return this.current;
  }

  /** Replace the whole record (used when restoring from a hot-reload snapshot). */
  replace(next: unknown): void {
    this.current = this.migrate(next);
    this.write();
  }

  update(mutate: (draft: T) => void): void {
    mutate(this.current);
    this.write();
  }

  reset(): void {
    this.current = this.defaults();
    this.write();
  }

  private read(): T {
    if (!this.storage) return this.defaults();
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return this.defaults();
      return this.migrate(JSON.parse(raw));
    } catch {
      return this.defaults();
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
}
