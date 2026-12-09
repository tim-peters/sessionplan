/**
 * Offline content warm-up.
 *
 * Route loaders fetch page content from /data/**.json, which the service
 * worker caches at runtime (NetworkFirst, see vite.config.ts). On the very
 * first visit those requests run before the worker controls the page, so
 * nothing would be cached and an offline reload of the planner would fail on
 * its route loader. Once the worker reports offline readiness, re-request the
 * content JSON this page already loaded so it passes through the worker.
 */

const isContentJson = (href: string): boolean => {
  try {
    const url = new URL(href, window.location.href);
    return (
      url.origin === window.location.origin &&
      url.pathname.startsWith('/data/') &&
      url.pathname.endsWith('.json')
    );
  } catch {
    return false;
  }
};

const waitForController = (): Promise<void> => {
  if (!('serviceWorker' in navigator)) return Promise.reject(new Error('no service worker'));
  if (navigator.serviceWorker.controller) return Promise.resolve();
  return new Promise((resolve) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
  });
};

export async function cacheLoadedContentForOffline(): Promise<void> {
  try {
    await waitForController();
  } catch {
    return;
  }
  const urls = new Set(
    performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter(isContentJson),
  );
  await Promise.all(
    [...urls].map((url) =>
      fetch(url).catch(() => {
        /* best effort — the next online visit caches it anyway */
      }),
    ),
  );
}
