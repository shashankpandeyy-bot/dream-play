import { describe, expect, it, vi } from 'vitest';
import { SaveManager, type StorageLike } from '../../src/game/systems/SaveManager';
import { defaultProfile, migrateProfile, rateSolve, starsFor, dailyMissions } from '../../src/game/profile';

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

const make = (s: StorageLike | null) => new SaveManager('k', defaultProfile, migrateProfile, s);

describe('SaveManager', () => {
  it('starts from defaults and persists updates', () => {
    const s = new MemoryStorage();
    const a = make(s);
    expect(a.data).toEqual(defaultProfile());
    a.update((d) => {
      d.shards = 42;
      d.stars.c1 = 3;
    });
    const b = make(s);
    expect(b.data.shards).toBe(42);
    expect(b.data.stars.c1).toBe(3);
  });

  it('keeps working in memory when storage throws (sandboxed frame)', () => {
    const a = make(throwingStorage);
    expect(() => a.update((d) => (d.shards = 5))).not.toThrow();
    expect(a.data.shards).toBe(5);
    expect(a.persistent).toBe(false);
  });

  it('falls back to memory if writes start failing mid-session', () => {
    let fail = false;
    const s: StorageLike = {
      getItem: () => null,
      setItem: () => {
        if (fail) throw new Error('quota');
      },
    };
    const a = make(s);
    fail = true;
    expect(() => a.update((d) => (d.xp = 10))).not.toThrow();
    expect(a.data.xp).toBe(10);
  });

  it('ignores corrupt or foreign data', () => {
    const s = new MemoryStorage();
    s.setItem('k', '{not json');
    expect(make(s).data).toEqual(defaultProfile());
    s.setItem('k', JSON.stringify({ version: 1, shards: 999 }));
    expect(make(s).data).toEqual(defaultProfile());
  });

  it('clamps and repairs fields', () => {
    const p = migrateProfile({
      version: 2,
      rating: 400,
      skins: ['gold', 'hacked'],
      skin: 'hacked',
      stars: { c1: 3, c2: 'x' },
    });
    expect(p.rating).toBe(100);
    expect(p.skins).toEqual(['lilac', 'gold']);
    expect(p.skin).toBe('lilac');
    expect(p.stars).toEqual({ c1: 3 });
  });
});

describe('director', () => {
  it('rates clean solves up and messy ones down', () => {
    const clean = { levelId: 'c2', moves: 2, par: 2, hints: 0, seconds: 15, undos: 0 };
    const messy = { levelId: 'c2', moves: 9, par: 2, hints: 2, seconds: 200, undos: 3 };
    expect(rateSolve(30, clean)).toBeGreaterThan(30);
    expect(rateSolve(30, messy)).toBeLessThan(30);
    expect(starsFor(clean)).toBe(3);
    expect(starsFor(messy)).toBe(1);
  });

  it('picks three different missions a day', () => {
    const m = dailyMissions('2026-12-18');
    expect(new Set(m.map((x) => x.id)).size).toBe(3);
    expect(dailyMissions('2026-12-18')).toEqual(m);
  });
});

describe('profile save on first load', () => {
  it('reads an existing save when the module first loads', async () => {
    const mem = new Map<string, string>();
    const fake = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    const saved = { ...defaultProfile(), xp: 85, intro: true, stars: { c1: 3 } };
    mem.set('dreamplay.puzzle.v2', JSON.stringify(saved));
    vi.stubGlobal('localStorage', fake);
    vi.resetModules();
    const fresh = await import('../../src/game/profile');
    expect(fresh.saves.persistent).toBe(true);
    expect(fresh.saves.data.xp).toBe(85);
    expect(fresh.saves.data.stars.c1).toBe(3);
    vi.unstubAllGlobals();
  });
});
