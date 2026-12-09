import { webcrypto } from 'node:crypto';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWorkshop } from '@/hooks/useWorkshop';
import { findStoredDynamicLink } from '@/lib/link-error-recovery';
import { upsertSessionToHistory } from '@/lib/workshopStorage';
import { isStartPlanState, START_PLAN_STATE } from '@/lib/start-plan';
import { makeBlock, makeWorkshop } from './test-helpers';

Object.defineProperty(globalThis, 'crypto', { configurable: true, value: webcrypto });

const legacyKey = 'abcdef012345';
const otherLegacyKey = 'abcdef999999';
const dynamicKey = 'A'.repeat(22);
const initial = makeWorkshop({ items: [makeBlock()] });
let offline = false;

const historyEntry = (serverKey: string) => ({
  id: serverKey, title: 'Saved', createdAt: Date.now(), updatedAt: Date.now(), lastOpenedAt: Date.now(),
  itemCount: 1, totalDuration: 10, type: 'dynamic' as const, serverKey, serverHash: '',
});

const mount = () => renderHook(() => useWorkshop(), { wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter> });

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  offline = false;
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const id = new URL(input, window.location.origin).searchParams.get('id');
    if (offline) throw new TypeError('Failed to fetch');
    if (id === legacyKey) return { ok: true, status: 200, json: async () => ({ data: { ...initial, _v: 1 } }) };
    return { ok: false, status: 404, json: async () => ({}) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('link errors on the initial load become a full page', () => {
  it('reports an unknown link from the address bar as linkError, not as toast state', async () => {
    window.history.replaceState(null, '', `/?id=${otherLegacyKey}`);
    const hook = mount();
    await waitFor(() => expect(hook.result.current.linkError).toBe('notFound'));
    expect(hook.result.current.sessionNotFound).toBe(false);
  });

  it('reports a link without key from the address bar as missingKey', async () => {
    window.history.replaceState(null, '', `/?id=${dynamicKey}`);
    const hook = mount();
    await waitFor(() => expect(hook.result.current.linkError).toBe('missingKey'));
    expect(hook.result.current.sessionUnavailable).toBeNull();
    expect(hook.result.current.serverKey).toBe(dynamicKey);
  });

  it('reports a connection failure on the initial load as linkError', async () => {
    offline = true;
    window.history.replaceState(null, '', `/?id=${legacyKey}`);
    const hook = mount();
    await waitFor(() => expect(hook.result.current.linkError).not.toBeNull());
    expect(['offline', 'network']).toContain(hook.result.current.linkError);
  });

  it('keeps toasts, not the error page, when switching away from an open plan', async () => {
    window.history.replaceState(null, '', `/?id=${legacyKey}`);
    const hook = mount();
    await waitFor(() => expect(hook.result.current.isServerSessionLoaded).toBe(true));
    act(() => { hook.result.current.loadSessionFromHistory(historyEntry(otherLegacyKey)); });
    await waitFor(() => expect(hook.result.current.sessionNotFound).toBe(true));
    expect(hook.result.current.linkError).toBeNull();

    offline = true;
    act(() => { hook.result.current.loadSessionFromHistory(historyEntry(legacyKey)); });
    await waitFor(() => expect(hook.result.current.sessionUnavailable).not.toBeNull());
    expect(hook.result.current.linkError).toBeNull();
  });
});

describe('findStoredDynamicLink', () => {
  const storedHash = `#k=${'B'.repeat(43)}&w=${'C'.repeat(43)}`;
  const store = () => upsertSessionToHistory({
    id: 's1', title: 'Saved', createdAt: Date.now(), updatedAt: Date.now(), lastOpenedAt: Date.now(),
    itemCount: 1, totalDuration: 10, type: 'dynamic', serverKey: dynamicKey, serverHash: storedHash,
  } as Parameters<typeof upsertSessionToHistory>[0]);

  it('offers the saved full link when the key is missing from the URL', () => {
    store();
    expect(findStoredDynamicLink(dynamicKey, '')?.id).toBe('s1');
  });

  it('offers nothing when the URL already carries the saved key or nothing is saved', () => {
    expect(findStoredDynamicLink(dynamicKey, '')).toBeNull();
    store();
    expect(findStoredDynamicLink(dynamicKey, storedHash)).toBeNull();
    expect(findStoredDynamicLink(null, '')).toBeNull();
  });
});

it('recognises the "create plan" router state only in its exact form', () => {
  expect(isStartPlanState(START_PLAN_STATE)).toBe(true);
  expect(isStartPlanState({ startPlan: 'yes' })).toBe(false);
  expect(isStartPlanState(null)).toBe(false);
});
