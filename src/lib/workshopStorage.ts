/**
 * workshopStorage — Barrel re-export for all workshop persistence modules.
 *
 * Role: Backward-compatible entry point. Actual implementation is split into
 *       workshopUrl.ts, workshopLocalStorage.ts, and workshopServer.ts.
 */
// Re-export all sub-modules
export * from './workshopUrl';
export * from './workshopLocalStorage';
export * from './workshopServer';
export { calculateTotalDuration, calculateBlockTime, calculateEffectiveDuration } from './workshopUtils';

// ── Duration formatting (kept here — used by Timeline and WorkshopPlanner) ────

/** Translates the `units.*` keys; react-i18next's `t` fits. */
type UnitTranslator = (key: 'units.minutes' | 'units.hours' | 'units.hoursMinutes', options: Record<string, number>) => string;

/**
 * Formats a duration in minutes as a human-readable string with the locale's
 * unit abbreviations: "1 Std. 15 Min." in German, "1 h 15 min" in English.
 */
export const formatDuration = (minutes: number, t: UnitTranslator): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return t('units.minutes', { count: mins });
  if (mins === 0) return t('units.hours', { count: hours });
  return t('units.hoursMinutes', { hours, minutes: mins });
};
