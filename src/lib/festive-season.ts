/**
 * Premium Christmas / New Year festive layer — one-off season.
 *
 * Active 21 December 2026 through 2 January 2027 inclusive, judged by the
 * calendar date in Africa/Nairobi (not the visitor's timezone), and
 * automatically off from 3 January 2027. It does not recur in later years.
 *
 * To extend the season (e.g. if a later end date is ever intended), change
 * FESTIVE_SEASON_END only — every component reads this module.
 */
export const FESTIVE_SEASON_START = "2026-12-21";
export const FESTIVE_SEASON_END = "2027-01-02";
export const FESTIVE_GREETING = "🎄 Merry Christmas & Happy New Year 2027";

const nairobiDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Nairobi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar date (YYYY-MM-DD) in Africa/Nairobi for the given instant. */
export function nairobiCalendarDate(now: Date = new Date()): string {
  const parts = nairobiDateFormatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** True while the festive layer should show, by Nairobi calendar date. */
export function isFestiveSeason(now: Date = new Date()): boolean {
  const today = nairobiCalendarDate(now);
  return today >= FESTIVE_SEASON_START && today <= FESTIVE_SEASON_END;
}
