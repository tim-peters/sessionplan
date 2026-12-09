import type { SessionHistoryEntry } from '@/types/sessionHistory';
import { getSessionHistory } from '@/lib/workshopLocalStorage';
import { getServerSessionAccess } from '@/lib/workshopServer';

/**
 * A Dynamic Link opened without (or with a wrong) key can still be opened
 * when this browser saved the full link earlier in "My plans". Returns that
 * entry when its stored key differs from the one in the current URL.
 */
export const findStoredDynamicLink = (
  serverKey: string | null,
  currentHash: string = window.location.hash,
): SessionHistoryEntry | null => {
  if (!serverKey) return null;
  const entry = getSessionHistory().find((s) => s.type === 'dynamic' && s.serverKey === serverKey);
  if (!entry?.serverHash) return null;
  const stored = getServerSessionAccess(entry.serverHash).encryptionKey;
  if (!stored) return null;
  return stored === getServerSessionAccess(currentHash).encryptionKey ? null : entry;
};

export const hasSessionHistory = (): boolean => getSessionHistory().length > 0;
