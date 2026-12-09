import { useEffect, useState } from 'react';
import { handleChunkLoadError } from '@/lib/lazyRoute';

/**
 * On-demand loading for feature modules that are not needed on first paint
 * (dialogs, mobile-only surfaces). Unlike `React.lazy`, the module stays out
 * of the render tree until it is actually needed, so merely mounting a closed
 * dialog never triggers the download.
 *
 * - `loader.load()` imports the module once and caches it; a failed import
 *   resets the cache so a later attempt can retry.
 * - `prefetchWhenIdle(loader.load)` warms the cache in browser idle time.
 *   Prefetch failures are swallowed: a stale-deploy reload must never fire
 *   while the user is just working.
 * - `useLoadedModule(loader, needed)` returns the module once `needed` is
 *   true (or once a prefetch has finished). Only this path applies the
 *   guarded chunk-reload recovery from `lazyRoute`.
 */
export interface ModuleLoader<T> {
  load: () => Promise<T>;
  get: () => T | null;
}

export function createModuleLoader<T>(importer: () => Promise<T>): ModuleLoader<T> {
  let loaded: T | null = null;
  let pending: Promise<T> | null = null;
  return {
    load: () => {
      pending ??= importer().then(
        (module) => {
          loaded = module;
          return module;
        },
        (error: unknown) => {
          pending = null;
          throw error;
        },
      );
      return pending;
    },
    get: () => loaded,
  };
}

/** Runs `task` when the browser is idle. Returns a cancel function. */
export function prefetchWhenIdle(task: () => Promise<unknown>, timeout = 3000): () => void {
  const run = () => {
    task().catch(() => {
      /* prefetch only — the on-demand load retries and reports */
    });
  };
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1500);
  return () => window.clearTimeout(id);
}

export function useLoadedModule<T>(loader: ModuleLoader<T>, needed: boolean): T | null {
  const [module, setModule] = useState<T | null>(loader.get);
  const [error, setError] = useState<unknown>(null);
  // A prefetch may have finished since the last render.
  const current = module ?? loader.get();

  useEffect(() => {
    if (current || !needed) return;
    let active = true;
    loader.load().then(
      (loaded) => {
        if (active) setModule(() => loaded);
      },
      (loadError: unknown) => {
        if (!active || handleChunkLoadError(loadError)) return;
        setError(() => loadError);
      },
    );
    return () => {
      active = false;
    };
  }, [current, needed, loader]);

  // Surface non-chunk failures to the nearest ErrorBoundary.
  if (error) throw error;
  return current;
}
