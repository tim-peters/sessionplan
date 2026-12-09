/**
 * Typed durations ("1h30", "1:30", "90", ...) to minutes and back.
 *
 * Accepted, ignoring case and spaces:
 * - a plain number is minutes:                       "90"            → 90
 * - hours and minutes with a colon:                  "1:30"          → 90
 * - a dot or comma before exactly two digits is h.mm: "1.30", "1,30"  → 90
 * - a dot or comma before one digit is decimal hours: "1.5", "1,5"    → 90
 * - units, German or English, in any combination:    "1h30", "1 h 30 min", "2h", "45m",
 *                                                      "1,5 h", "1 Std. 30 Min.", "1 hr 30 mins" → minutes
 */

const HOUR_UNIT = '(?:h|hrs?|hours?|std\\.?|stunden?)';
const MINUTE_UNIT = '(?:m|mins?|minutes?|min\\.|minuten?)';
const WITH_UNITS = new RegExp(
  `^(?:(\\d+(?:[.,]\\d+)?)${HOUR_UNIT})?(?:(\\d+)${MINUTE_UNIT}?)?$`,
);

/** Minutes of a typed duration, or null if the text is not one. */
export const parseDurationInput = (text: string): number | null => {
  const s = text.trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return null;

  if (/^\d+$/.test(s)) return Number(s);

  const colon = /^(\d+):(\d{1,2})$/.exec(s);
  if (colon) {
    const minutes = Number(colon[2]);
    return minutes < 60 ? Number(colon[1]) * 60 + minutes : null;
  }

  const separated = /^(\d*)[.,](\d{1,2})$/.exec(s);
  if (separated) {
    const hours = Number(separated[1] || 0);
    if (separated[2].length === 1) return hours * 60 + Number(separated[2]) * 6;
    const minutes = Number(separated[2]);
    return minutes < 60 ? hours * 60 + minutes : null;
  }

  const units = WITH_UNITS.exec(s);
  if (units && (units[1] || units[2])) {
    const hours = units[1] ? Number(units[1].replace(',', '.')) : 0;
    // Minutes after hours ("1h30") must stay below an hour; minutes alone ("90min") need not.
    const minutes = units[2] ? Number(units[2]) : 0;
    if (units[1] && minutes >= 60) return null;
    return Math.round(hours * 60) + minutes;
  }

  return null;
};

/**
 * A duration as it is shown in the field, always as hours and minutes: "0h15",
 * "1h30", "2h00". `spaced` adds a space after the "h" ("1h 30") for the
 * resting display; parseDurationInput reads both forms.
 */
export const formatDurationInput = (minutes: number, { spaced = false }: { spaced?: boolean } = {}): string => {
  const total = Math.max(0, Math.round(minutes));
  return `${Math.floor(total / 60)}h${spaced ? ' ' : ''}${String(total % 60).padStart(2, '0')}`;
};
