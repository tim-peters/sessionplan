import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionHistoryList } from '@/components/sections/SessionHistoryList';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { canDeleteSessionHistoryKind, getSessionHistoryKind } from '@/lib/session-history-kind';
import { upsertSessionToHistory } from '@/lib/workshopLocalStorage';
import type { SessionHistoryEntry } from '@/types/sessionHistory';
import { clearAllStorage } from './test-helpers';

vi.mock('@/lib/workshopServer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/workshopServer')>();
  // Keep entries as stored: the status refresh must not change their kind.
  return { ...actual, fetchServerSessionStatus: vi.fn(async () => ({ status: 'unavailable', reason: 'network' })) };
});

const KEY = 'A'.repeat(22);

const entry = (id: string, overrides: Partial<SessionHistoryEntry>): SessionHistoryEntry => ({
  id,
  title: `Plan ${id}`,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  lastOpenedAt: Date.now() - 86_400_000,
  itemCount: 1,
  totalDuration: 10,
  type: 'dynamic',
  ...overrides,
});

const entries = {
  local: entry('local', { type: 'local', urlHash: 'abc' }),
  dynamicEdit: entry('edit', { serverKey: KEY, serverHash: '#k=key&w=cap' }),
  dynamicView: entry('view', { serverKey: KEY, serverHash: '#k=key' }),
  legacy: entry('legacy', { serverKey: 'abcdef123456' }),
  unavailable: entry('gone', { serverKey: KEY, serverHash: '#k=key&w=cap', unavailable: true }),
} as const;

describe('getSessionHistoryKind', () => {
  it.each(Object.entries(entries))('derives %s', (kind, value) => {
    expect(getSessionHistoryKind(value)).toBe(kind);
  });

  it('treats a dynamic link without any hash as view only', () => {
    expect(getSessionHistoryKind(entry('bare', { serverKey: KEY }))).toBe('dynamicView');
  });

  it('allows server deletion only with write access', () => {
    expect(canDeleteSessionHistoryKind('dynamicEdit')).toBe(true);
    expect(canDeleteSessionHistoryKind('legacy')).toBe(true);
    expect(canDeleteSessionHistoryKind('dynamicView')).toBe(false);
    expect(canDeleteSessionHistoryKind('unavailable')).toBe(false);
    expect(canDeleteSessionHistoryKind('local')).toBe(false);
  });
});

describe('SessionHistoryList kind icons', () => {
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

  const cardOf = (title: string) => screen.getByText(title, { selector: 'span' }).closest('.group') as HTMLElement;

  it('labels each entry with its kind and offers delete only with write access', () => {
    for (const value of Object.values(entries)) upsertSessionToHistory(value);
    renderList();

    for (const [kind, value] of Object.entries(entries)) {
      const card = cardOf(value.title);
      const icon = card.querySelector(`[aria-label^="sessionHistory.kind.${kind}.label"]`);
      expect(icon, kind).not.toBeNull();
      const hasDelete = card.querySelector('[title="sessionHistory.deleteServer"]') !== null;
      expect(hasDelete, kind).toBe(kind === 'dynamicEdit' || kind === 'legacy');
    }
  });
});
