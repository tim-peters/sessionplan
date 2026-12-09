import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionHistoryList } from '@/components/sections/SessionHistoryList';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { RECENT_INDICATOR_MS } from '@/lib/timing';
import { upsertSessionToHistory } from '@/lib/workshopLocalStorage';
import type { SessionHistoryEntry } from '@/types/sessionHistory';
import { clearAllStorage, makeWorkshop } from './test-helpers';

const serverVersions: Record<string, number> = {};

vi.mock('@/lib/workshopServer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/workshopServer')>();
  return {
    ...actual,
    fetchServerSessionStatus: vi.fn(async (key: string) => ({
      status: 'available',
      data: makeWorkshop({ workshop: { ...makeWorkshop().workshop, title: `Plan ${key}` } }),
      version: serverVersions[key],
    })),
    fetchServerSessionVersions: vi.fn(async (keys: readonly string[]) => ({
      status: 'ok',
      versions: Object.fromEntries(keys.map((key) => [key, serverVersions[key] ?? null])),
    })),
  };
});

const entry = (id: string, overrides: Partial<SessionHistoryEntry>): SessionHistoryEntry => ({
  id,
  title: `Plan ${id}`,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  // Opened long ago, so only a server change can mark the entry.
  lastOpenedAt: Date.now() - 86_400_000,
  itemCount: 1,
  totalDuration: 10,
  type: 'dynamic',
  serverHash: 'k=test-key',
  ...overrides,
});

const markerIn = (title: string) =>
  screen.getByText(title, { selector: 'span' }).parentElement!.querySelector('[role="img"]');

describe('SessionHistoryList activity marker', () => {
  beforeEach(() => {
    clearAllStorage();
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const renderList = () => render(
    <MemoryRouter>
      <LocaleProvider>
        <SessionHistoryList onReopenSession={() => {}} />
      </LocaleProvider>
    </MemoryRouter>,
  );

  it('also marks the most recently opened session while it is recent', () => {
    const now = Date.now();
    upsertSessionToHistory(entry('older', { type: 'local', urlHash: 'a', lastOpenedAt: now - 60_000 }));
    upsertSessionToHistory(entry('latest', { type: 'local', urlHash: 'b', lastOpenedAt: now - 30_000 }));
    renderList();
    expect(markerIn('Plan latest')).not.toBeNull();
    expect(markerIn('Plan older')).toBeNull();
  });

  it('does not mark the most recently opened session once it is no longer recent', () => {
    upsertSessionToHistory(entry('latest', {
      type: 'local', urlHash: 'b', lastOpenedAt: Date.now() - RECENT_INDICATOR_MS - 1,
    }));
    renderList();
    expect(markerIn('Plan latest')).toBeNull();
  });

  it('marks only dynamic links whose server version is newer than the seen one', async () => {
    const changedKey = 'C'.repeat(22);
    const sameKey = 'S'.repeat(22);
    const unknownKey = 'U'.repeat(22);
    serverVersions[changedKey] = 5;
    serverVersions[sameKey] = 3;
    serverVersions[unknownKey] = 9;
    upsertSessionToHistory(entry('changed', { serverKey: changedKey, seenVersion: 4 }));
    upsertSessionToHistory(entry('same', { serverKey: sameKey, seenVersion: 3 }));
    upsertSessionToHistory(entry('unknown', { serverKey: unknownKey }));
    upsertSessionToHistory(entry('local', { type: 'local', urlHash: 'abc' }));

    renderList();

    await waitFor(() => expect(markerIn(`Plan ${changedKey}`)).not.toBeNull());
    // Unchanged version: no full fetch, so the stored title stays.
    expect(markerIn('Plan same')).toBeNull();
    expect(markerIn(`Plan ${unknownKey}`)).toBeNull();
    expect(markerIn('Plan local')).toBeNull();
  });
});
