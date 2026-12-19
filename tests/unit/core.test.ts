import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/game/core/EventBus';
import { initialTier, stepTier, QUALITY } from '../../src/game/systems/PerformanceManager';

describe('EventBus', () => {
  it('delivers payloads and unsubscribes', () => {
    const bus = new EventBus<{ ping: { n: number } }>();
    const fn = vi.fn();
    const off = bus.on('ping', fn);
    bus.emit('ping', { n: 1 });
    off();
    bus.emit('ping', { n: 2 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ n: 1 });
  });

  it('lets a handler unsubscribe itself during emit without skipping others', () => {
    const bus = new EventBus<{ e: null }>();
    const calls: string[] = [];
    const offA = bus.on('e', () => {
      calls.push('a');
      offA();
    });
    bus.on('e', () => calls.push('b'));
    bus.emit('e', null);
    bus.emit('e', null);
    expect(calls).toEqual(['a', 'b', 'b']);
  });
});

describe('PerformanceManager', () => {
  it('starts phones conservatively', () => {
    expect(initialTier({ isMobile: true, deviceMemory: 2, hardwareConcurrency: 8 })).toBe('low');
    expect(initialTier({ isMobile: true, deviceMemory: 4, hardwareConcurrency: 2 })).toBe('low');
    expect(initialTier({ isMobile: true, deviceMemory: 4, hardwareConcurrency: 8 })).toBe('medium');
    expect(initialTier({ isMobile: true, hardwareConcurrency: 6 })).toBe('medium');
    expect(initialTier({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 8 })).toBe('medium');
    expect(initialTier({ isMobile: false, deviceMemory: 16, hardwareConcurrency: 10 })).toBe('high');
  });

  it('steps within bounds', () => {
    expect(stepTier('low', 'down')).toBe('low');
    expect(stepTier('low', 'up')).toBe('medium');
    expect(stepTier('high', 'up')).toBe('high');
  });

  it('never renders phones above 1.6x pixel ratio', () => {
    for (const q of Object.values(QUALITY)) expect(q.maxDpr).toBeLessThanOrEqual(1.6);
  });
});
