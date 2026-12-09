/**
 * clock-time — Conversions between "HH:MM" strings and minutes since 00:00.
 */

/** Converts an "HH:MM" string to minutes since 00:00. */
export const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/** Formats minutes since 00:00 as "HH:MM". Hours wrap around at midnight. */
export const minutesToTime = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

/** Like `minutesToTime`, for computed values: rounds, and treats negatives as 00:00. */
export const formatMinAsHHMM = (min: number): string => minutesToTime(Math.max(0, Math.round(min)));

/**
 * Reads a typed clock time leniently: "9:30", "9.30", "9,30", "930", "0930"
 * or just "9". Returns "HH:MM", or null when the text is no valid time.
 */
export const parseClockInput = (text: string): string | null => {
  const value = text.trim();
  const separated = value.match(/^(\d{1,2})(?:\s*[:.,h]\s*(\d{1,2}))?$/i);
  const compact = value.match(/^(\d{1,2})(\d{2})$/);
  const match = compact ?? separated;
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  if (hours > 23 || minutes > 59) return null;
  return minutesToTime(hours * 60 + minutes);
};
