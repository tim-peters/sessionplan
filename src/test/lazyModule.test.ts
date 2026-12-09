import { describe, expect, it, vi } from 'vitest';
import { createModuleLoader, prefetchWhenIdle } from '@/lib/lazy-module';

describe('createModuleLoader', () => {
  it('imports once and exposes the module afterwards', async () => {
    const importer = vi.fn(async () => ({ value: 1 }));
    const loader = createModuleLoader(importer);

    expect(loader.get()).toBeNull();
    const [a, b] = await Promise.all([loader.load(), loader.load()]);

    expect(importer).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(loader.get()).toBe(a);
  });

  it('retries after a failed import', async () => {
    const importer = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ value: 2 });
    const loader = createModuleLoader(importer);

    await expect(loader.load()).rejects.toThrow('offline');
    expect(loader.get()).toBeNull();
    await expect(loader.load()).resolves.toEqual({ value: 2 });
    expect(importer).toHaveBeenCalledTimes(2);
  });
});

describe('prefetchWhenIdle', () => {
  it('swallows prefetch failures and can be cancelled', async () => {
    vi.useFakeTimers();
    try {
      const failing = vi.fn(() => Promise.reject(new Error('stale chunk')));
      prefetchWhenIdle(failing);
      await vi.runAllTimersAsync();
      expect(failing).toHaveBeenCalledTimes(1);

      const cancelled = vi.fn(() => Promise.resolve());
      const cancel = prefetchWhenIdle(cancelled);
      cancel();
      await vi.runAllTimersAsync();
      expect(cancelled).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
