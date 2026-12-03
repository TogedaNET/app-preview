// Dates as iOS writes them, in the viewer's time zone. Pure: safe in the browser, the routes and the tests.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A backend date-time, or null when it's missing or unreadable. */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "12 Nov" in the viewer's time zone (iOS "d MMM"). */
export function dayMonth(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "1 Dec 2026" in the viewer's time zone (iOS "d MMM yyyy"). English months, so never "Sept". */
export function formatLongDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "1 Dec" (iOS "d MMM", the tier row badges). */
export function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** A backend date-time, or null when it's missing or unreadable. */
export function parseDateTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * A backend calendar date ("2026-12-15") as local midnight of that day, like iOS
 * birthDayFromStringToDate, so the day never shifts with the time zone. Null when it isn't one.
 */
export function parseCalendarDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.getMonth() === Number(m) - 1 ? date : null;
}

/** The price-change deadline as "15 Dec 2026", or the raw value when it can't be read (iOS). */
export function formatDeadline(value: string): string {
  const date = parseCalendarDate(value);
  return date ? formatLongDate(date) : value;
}

/** "Saturday 5 December 2026" (en-GB, the event page's full date line). */
export function formatFullDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

/** The date falls on today's calendar day, in the time zone this runs in. */
export function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  );
}
