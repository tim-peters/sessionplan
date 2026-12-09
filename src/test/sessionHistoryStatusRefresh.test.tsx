import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionHistoryList } from '@/components/sections/SessionHistoryList';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { mapWithConcurrency } from '@/lib/concurrency-limit';
import {
  SESSION_HISTORY_RATE_LIMIT_BACKOFF_MS,
  SESSION_HISTORY_STATUS_CONCURRENCY,
  SESSION_HISTORY_STATUS_TTL_MS,
} from '@/lib/timing';
import {
  getHistoryStatusBackoffUntil,
  getSessionHistory,
  setHistoryStatusBackoffUntil,
  upsertSessionToHistory,
} from '@/lib/workshopLocalStorage';
import {
  fetchServerSessionStatus,
  fetchServerSessionVersions,
  parseRetryAfterMs,
  type FetchServerSessionResult,
  type FetchServerSessionVersionsResult,
} from '@/lib/workshopServer';
import type { SessionHistoryEntry } from '@/types/sessionHistory';
import { clearAllStorage, makeWorkshop } from './test-helpers';

vi.mock('@/lib/workshopServer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/workshopServer')>();
  return { ...actual, fetchServerSessionStatus: vi.fn(), fetchServerSessionVersions: vi.fn() };
});

const fetchMock = vi.mocked(fetchServerSessionStatus);
const versionsMock = vi.mocked(fetchServerSessionVersions);

const available = (version = 1): FetchServerSessionResult => ({
  status: 'available',
  data: makeWorkshop(),
  version,
});

/** Every queried key reports `version` (null = deleted). */
const versionsAll = (version: number | null) => async (keys: readonly string[]): Promise<FetchServerSessionVersionsResult> => ({
  status: 'ok',
  versions: Object.fromEntries(keys.map((k) => [k, version])),
});

const key = (char: string) => char.repeat(22);

const entry = (id: string, overrides: Partial<SessionHistoryEntry> = {}): SessionHistoryEntry => ({
  id,
  title: `Plan ${id}`,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  lastOpenedAt: Date.now() - 86_400_000,
  itemCount: 1,
  totalDuration: 10,
  type: 'dynamic',
  serverKey: key(id[0].toUpperCase()),
  serverHash: 'k=test-key',
  ...overrides,
});

const renderList = () => render(
  <MemoryRouter>
    <LocaleProvider>
      <SessionHistoryList onReopenSession={() => {}} />
    </LocaleProvider>
  </MemoryRouter>,
);

const stored = (id: string) => getSessionHistory().find((e) => e.id === id)!;

describe('SessionHistoryList status refresh', () => {
  beforeEach(() => {
    clearAllStorage();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(available());
    versionsMock.mockReset();
    versionsMock.mockImplementation(versionsAll(1));
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for all versions in one request', async () => {
    for (const id of ['a1', 'b1', 'c1']) upsertSessionToHistory(entry(id));
    renderList();
    await waitFor(() => expect(versionsMock).toHaveBeenCalledTimes(1));
    expect([...versionsMock.mock.calls[0][0]].sort()).toEqual([key('A'), key('B'), key('C')]);
  });

  it('fetches the full plan only for links whose version changed', async () => {
    versionsMock.mockImplementation(async () => ({
      status: 'ok',
      versions: { [key('S')]: 4, [key('C')]: 5, [key('N')]: 2 },
    }));
    upsertSessionToHistory(entry('same', { statusVersion: 4 }));
    upsertSessionToHistory(entry('changed', { statusVersion: 4 }));
    upsertSessionToHistory(entry('new'));
    fetchMock.mockResolvedValue(available(5));
    renderList();
    await waitFor(() => expect(stored('same').statusCheckedAt).toBeDefined());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls.map((call) => call[0]).sort()).toEqual([key('C'), key('N')]);
    expect(stored('same').statusVersion).toBe(4);
  });

  it('treats the seen version as known when no status version is stored', async () => {
    versionsMock.mockImplementation(versionsAll(3));
    upsertSessionToHistory(entry('alpha', { seenVersion: 3 }));
    renderList();
    await waitFor(() => expect(stored('alpha').statusCheckedAt).toBeDefined());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('records statusCheckedAt and statusVersion after a full fetch', async () => {
    fetchMock.mockResolvedValue(available(7));
    versionsMock.mockImplementation(versionsAll(7));
    upsertSessionToHistory(entry('alpha'));
    renderList();
    await waitFor(() => expect(stored('alpha').statusCheckedAt).toBeDefined());
    expect(stored('alpha').statusVersion).toBe(7);
  });

  it('marks links the server no longer has as unavailable without a full fetch', async () => {
    versionsMock.mockImplementation(versionsAll(null));
    upsertSessionToHistory(entry('alpha'));
    renderList();
    await waitFor(() => expect(stored('alpha').unavailable).toBe(true));
    expect(stored('alpha').statusCheckedAt).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('records statusCheckedAt when the full fetch reports not-found', async () => {
    fetchMock.mockResolvedValue({ status: 'not-found' });
    upsertSessionToHistory(entry('alpha'));
    renderList();
    await waitFor(() => expect(stored('alpha').unavailable).toBe(true));
    expect(stored('alpha').statusCheckedAt).toBeDefined();
  });

  it('skips entries checked within the TTL, unavailable ones and ones without a key', async () => {
    upsertSessionToHistory(entry('fresh', { statusCheckedAt: Date.now() - 1_000 }));
    upsertSessionToHistory(entry('gone', { unavailable: true }));
    upsertSessionToHistory(entry('nokey', { serverHash: '' }));
    upsertSessionToHistory(entry('stale', { statusCheckedAt: Date.now() - SESSION_HISTORY_STATUS_TTL_MS - 1 }));
    renderList();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(versionsMock.mock.calls[0][0]).toEqual([key('S')]);
    expect(fetchMock.mock.calls[0][0]).toBe(key('S'));
  });

  it('still checks legacy keys, which need no encryption key', async () => {
    upsertSessionToHistory(entry('legacy', { serverKey: 'abcdef123456', serverHash: undefined }));
    renderList();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('abcdef123456', expect.anything()));
  });

  it('keeps the changed marker for entries skipped by the TTL', () => {
    upsertSessionToHistory(entry('changed', {
      statusCheckedAt: Date.now(), statusVersion: 5, seenVersion: 4,
    }));
    const { container } = renderList();
    expect(versionsMock).not.toHaveBeenCalled();
    expect(container.querySelector('[role="img"]')).not.toBeNull();
  });

  it('sends at most the configured number of full fetches at once', async () => {
    let inFlight = 0;
    let peak = 0;
    fetchMock.mockImplementation(async () => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight--;
      return available();
    });
    for (const id of ['a1', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1']) upsertSessionToHistory(entry(id));
    renderList();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(7));
    expect(peak).toBeLessThanOrEqual(SESSION_HISTORY_STATUS_CONCURRENCY);
  });

  it('backs off when the version lookup is rate limited', async () => {
    versionsMock.mockResolvedValue({ status: 'rateLimited', retryAfterMs: 30_000 });
    upsertSessionToHistory(entry('alpha'));
    const before = Date.now();
    renderList();
    await waitFor(() => expect(getHistoryStatusBackoffUntil()).toBeGreaterThanOrEqual(before + 30_000));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(stored('alpha').statusCheckedAt).toBeUndefined();
  });

  it('stops full fetches after a 429 and stores a backoff from Retry-After', async () => {
    fetchMock.mockResolvedValue({ status: 'unavailable', reason: 'server', rateLimited: { retryAfterMs: 30_000 } });
    for (const id of ['a1', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1']) upsertSessionToHistory(entry(id));
    const before = Date.now();
    renderList();
    await waitFor(() => expect(getHistoryStatusBackoffUntil()).toBeGreaterThan(0));
    // Only the requests already in flight finish; no further ones start.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(SESSION_HISTORY_STATUS_CONCURRENCY);
    expect(getHistoryStatusBackoffUntil()).toBeGreaterThanOrEqual(before + 30_000);
    expect(stored('a1').statusCheckedAt).toBeUndefined();
  });

  it('falls back to the default backoff without Retry-After', async () => {
    versionsMock.mockResolvedValue({ status: 'rateLimited', retryAfterMs: null });
    upsertSessionToHistory(entry('alpha'));
    const before = Date.now();
    renderList();
    await waitFor(() => expect(getHistoryStatusBackoffUntil()).toBeGreaterThanOrEqual(
      before + SESSION_HISTORY_RATE_LIMIT_BACKOFF_MS,
    ));
  });

  it('sends no requests while a backoff is active', async () => {
    setHistoryStatusBackoffUntil(Date.now() + 60_000);
    upsertSessionToHistory(entry('alpha'));
    renderList();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(versionsMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps stored state and does not back off when the version lookup fails', async () => {
    versionsMock.mockResolvedValue({ status: 'error' });
    upsertSessionToHistory(entry('alpha'));
    renderList();
    await waitFor(() => expect(versionsMock).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getHistoryStatusBackoffUntil()).toBe(0);
    expect(stored('alpha').statusCheckedAt).toBeUndefined();
  });

  it('does not back off on other server errors', async () => {
    fetchMock.mockResolvedValue({ status: 'unavailable', reason: 'server' });
    upsertSessionToHistory(entry('alpha'));
    upsertSessionToHistory(entry('beta'));
    renderList();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(getHistoryStatusBackoffUntil()).toBe(0);
  });
});

describe('mapWithConcurrency', () => {
  it('keeps item order and skips items after stop()', async () => {
    const results = await mapWithConcurrency([1, 2, 3, 4, 5], 1, async (n, stop) => {
      if (n === 2) stop();
      return n * 10;
    });
    expect(results).toEqual([10, 20]);
  });

  it('handles an empty list', async () => {
    expect(await mapWithConcurrency([], 3, async (n: number) => n)).toEqual([]);
  });
});

describe('parseRetryAfterMs', () => {
  it('parses delta-seconds and HTTP dates', () => {
    expect(parseRetryAfterMs('60')).toBe(60_000);
    const now = Date.parse('2026-01-01T00:00:00Z');
    expect(parseRetryAfterMs('Thu, 01 Jan 2026 00:00:30 GMT', now)).toBe(30_000);
  });

  it('returns null for missing or invalid values', () => {
    expect(parseRetryAfterMs(null)).toBeNull();
    expect(parseRetryAfterMs('soon')).toBeNull();
  });
});
