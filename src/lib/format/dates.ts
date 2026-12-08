// Dates as iOS writes them, in the viewer's time zone. Pure: safe in the browser, the routes and the tests.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A backend date-time, or null when it's missing or unreadable. */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "1 Dec 2026" in the viewer's time zone (iOS "d MMM yyyy"). English months, so never "Sept". */
export function formatLongDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "1 Dec" in the viewer's time zone (iOS "d MMM"). */
export function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/**
 * The date an event card shows, iOS `separateDateAndTime(from:).date`
 * (`Helpers/DateHelpers.swift:10-33`): "Today", "Tomorrow", the day and month inside this year, and
 * the year as well outside it.
 *
 * iOS prints the last two numerically, `dd.MM` and `dd.MM.yyyy`. The web writes dates as `d MMM`
 * everywhere else (`formatShortDate`, `formatLongDate`), which is this repo's en-GB convention
 * (CLAUDE.md § Design), so the **rule** is ported and the format stays the web's.
 */
export function formatCardDate(date: Date, now: Date = new Date()): string {
  const sameDay = (a: Date, b: Date) =>
    a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  if (sameDay(date, now)) return "Today";
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (sameDay(date, tomorrow)) return "Tomorrow";
  return date.getFullYear() === now.getFullYear() ? formatShortDate(date) : formatLongDate(date);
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
