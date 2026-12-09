/** @file session-history-kind — Derives the display state of a session history entry. */

import type { SessionHistoryEntry } from '@/types/sessionHistory';
import { getServerSessionAccess, isLegacyServerKey } from '@/lib/workshopServer';

/**
 * What a history entry is from the user's point of view:
 * - `local`: stored only in this browser
 * - `dynamicEdit`: Dynamic Link with write capability (`w=` in the hash)
 * - `dynamicView`: Dynamic Link without write capability (view only)
 * - `legacy`: older unencrypted Dynamic Link, anyone with it can edit and delete
 * - `unavailable`: the server confirmed the Dynamic Link no longer exists
 */
export type SessionHistoryKind = 'local' | 'dynamicEdit' | 'dynamicView' | 'legacy' | 'unavailable';

export const getSessionHistoryKind = (entry: SessionHistoryEntry): SessionHistoryKind => {
  if (entry.type === 'local') return 'local';
  if (entry.unavailable) return 'unavailable';
  if (entry.serverKey && isLegacyServerKey(entry.serverKey)) return 'legacy';
  return getServerSessionAccess(entry.serverHash ?? '').writeCapability ? 'dynamicEdit' : 'dynamicView';
};

/** Kinds whose Dynamic Link can be deleted from the server by this browser. */
export const canDeleteSessionHistoryKind = (kind: SessionHistoryKind): boolean =>
  kind === 'dynamicEdit' || kind === 'legacy';
