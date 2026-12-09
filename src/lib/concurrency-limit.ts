/**
 * Run `worker` over `items` with at most `limit` calls in flight.
 *
 * Workers call `stop()` to keep further items from starting (calls already in
 * flight still finish). Resolves with one result per item that started, in
 * item order; items that never started are left out.
 */
export const mapWithConcurrency = async <T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, stop: () => void) => Promise<R>,
): Promise<R[]> => {
  const results: (R | undefined)[] = new Array(items.length);
  const started: boolean[] = new Array(items.length).fill(false);
  let next = 0;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };

  const lane = async () => {
    while (!stopped && next < items.length) {
      const index = next++;
      started[index] = true;
      results[index] = await worker(items[index], stop);
    }
  };

  const lanes = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: lanes }, lane));
  return results.filter((_, index) => started[index]) as R[];
};
