import { describe, expect, it } from 'vitest';
import { SaveManager, defaultSave, type StorageLike } from '../../src/game/systems/SaveManager';

class MemoryStorage implements StorageLike {
  store = new Map<string, string>();
  getItem(k: string) {
    return this.store.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.store.set(k, v);
  }
}

const throwingStorage: StorageLike = {
  getItem() {
    throw new DOMException('sandboxed', 'SecurityError');
  },
  setItem() {
    throw new DOMException('sandboxed', 'SecurityError');
  },
};

describe('SaveManager', () => {
  it('starts from defaults and persists updates', () => {
    const s = new MemoryStorage();
    const a = new SaveManager('k', s);
    expect(a.data).toEqual(defaultSave());
    a.update((d) => {
      d.shards = 42;
      d.stars[0] = 3;
    });
    const b = new SaveManager('k', s);
    expect(b.data.shards).toBe(42);
    expect(b.data.stars[0]).toBe(3);
  });

  it('keeps working in memory when storage throws (sandboxed frame)', () => {
    const a = new SaveManager('k', throwingStorage);
    expect(() => a.update((d) => (d.shards = 5))).not.toThrow();
    expect(a.data.shards).toBe(5);
  });

  it('falls back to memory if a write fails mid-session', () => {
    let fail = false;
    const s: StorageLike = {
      getItem: () => null,
      setItem: () => {
        if (fail) throw new DOMException('full', 'QuotaExceededError');
      },
    };
    const a = new SaveManager('k', s);
    expect(a.persistent).toBe(true);
    fail = true;
    a.update((d) => (d.shards = 1));
    expect(a.persistent).toBe(false);
    expect(a.data.shards).toBe(1);
  });

  it('ignores corrupt or foreign data', () => {
    const s = new MemoryStorage();
    s.setItem('k', '{not json');
    expect(new SaveManager('k', s).data).toEqual(defaultSave());
    s.setItem('k', JSON.stringify({ version: 99, shards: 1000 }));
    expect(new SaveManager('k', s).data.shards).toBe(0);
  });

  it('repairs out-of-range fields instead of discarding the whole save', () => {
    const bad = { ...defaultSave(), stars: Array(20).fill(9), shards: -5, difficulty: 'impossible' };
    const fixed = SaveManager.migrate(bad);
    expect(fixed.stars.every((n) => n === 3)).toBe(true);
    expect(fixed.shards).toBe(0);
    expect(fixed.difficulty).toBeNull();
  });
});
