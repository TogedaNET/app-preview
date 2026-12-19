// Dates as iOS writes them, in the viewer's time zone. Pure: safe in the browser, the routes and the tests.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const pad2 = (n: number) => String(n).padStart(2, "0");

/** The same calendar day, in the time zone this runs in (iOS `Calendar.isDate(_:inSameDayAs:)`). */
function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * "Today", "Tomorrow", "05.12" this year or "05.12.2027", and "18:30" (iOS
 * `DateHelpers.separateDateAndTime`). The join sheets and the compact event card both write dates
 * this way.
 */
export function dateAndTime(date: Date, now: Date): { date: string; time: string } {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  let day: string;
  if (sameDay(date, now)) day = "Today";
  else if (sameDay(date, tomorrow)) day = "Tomorrow";
  else if (date.getFullYear() === now.getFullYear()) day = `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}`;
  else day = `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()}`;
  return { date: day, time: `${pad2(date.getHours())}:${pad2(date.getMinutes())}` };
}

/** A backend date-time, or null when it's missing or unreadable. */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Monday" in the viewer's time zone (iOS's "EEEE"). English, like the months above. */
export function weekdayName(date: Date): string {
  return WEEKDAYS[date.getDay()] ?? "";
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

/** The inverse: a date as `<input type="date">` wants it, "2026-12-15", in the viewer's time zone. */
export function calendarDateValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Whole years from a backend birth date ("1990-06-15") in the viewer's time zone, or null when it
 * can't be read (iOS `calculateAge`, `Helpers/DateHelpers.swift:124-141`, which builds the date
 * from year, month and day alone so the answer never shifts with daylight saving).
 */
export function calculateAge(value: string, now: Date = new Date()): number | null {
  const birth = parseCalendarDate(value);
  if (birth === null) return null;
  const beforeBirthday =
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  return now.getFullYear() - birth.getFullYear() - (beforeBirthday ? 1 : 0);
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

/**
 * "Today, 09:05", "Tomorrow, 23:00" or "02.01.2027, 14:30", in the viewer's time zone — iOS
 * `formatDateAndTime` (`Helpers/DateHelpers.swift:49-61`), used for the blocked page's
 * "Blocked until" row. 24-hour, as iOS's "HH:mm" is.
 */
export function formatDateAndTime(date: Date, now = new Date()): string {
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  if (sameDay(date, now)) return `Today, ${time}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (sameDay(date, tomorrow)) return `Tomorrow, ${time}`;
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getFullYear()}, ${time}`;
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
