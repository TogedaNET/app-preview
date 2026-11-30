// How close an on-sale ticket is to the end of its sales period (iOS TicketSaleDeadline.swift).
// Only the labels change with it; the server still decides what can be bought.

export type SaleDeadline = "later" | "soon" | "finalHour" | "passed";

/** Further off than this: just the date. */
export const SOON_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** A backend date-time, or null when it's missing or unreadable. */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function saleDeadline(end: Date | null, now: Date): SaleDeadline | null {
  if (!end) return null;
  const left = end.getTime() - now.getTime();
  if (left <= 0) return "passed";
  if (left < 60 * 60 * 1000) return "finalHour";
  if (left <= SOON_WINDOW_MS) return "soon";
  return "later";
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "2d 4h" over a day, "5h 12m" over an hour, "42:10" in the last hour. */
export function saleCountdownText(end: Date, now: Date): string {
  const seconds = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  if (seconds < 3600) return `${Math.floor(seconds / 60)}:${pad2(seconds % 60)}`;
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
  }
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  return hours === 0 ? `${days}d` : `${days}d ${hours}h`;
}

/** "12 Nov" in the viewer's time zone (iOS "d MMM"). */
export function dayMonth(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** The buyer's sales-end line on an on-sale ticket. */
export function saleEndLabel(end: Date, now: Date): { text: string; deadline: SaleDeadline } {
  const deadline = saleDeadline(end, now) ?? "later";
  switch (deadline) {
    case "later":
      return { text: `On sale until ${dayMonth(end)}`, deadline };
    case "passed":
      return { text: "Sales ended", deadline };
    default:
      return { text: `Sales end in ${saleCountdownText(end, now)}`, deadline };
  }
}

/** "VIP", "VIP and Standard", "A, B and C" (ListFormatter, en). */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "today at 18:00", "tomorrow at 09:00" or "on Fri, 17 Oct at 18:00" (24-hour time). */
export function saleEndTimeText(date: Date, now: Date): string {
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  if (sameDay(date, now)) return `today at ${time}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (sameDay(date, tomorrow)) return `tomorrow at ${time}`;
  return `on ${DAYS[date.getDay()]}, ${dayMonth(date)} at ${time}`;
}

type CartTicket = { name: string; salesEndDate?: string | null };

/** The cart's earliest sales end and the tickets that stop selling then (TicketSaleEndNotice.deadline). */
export function cartSaleEnd(cart: readonly CartTicket[]): { end: Date; names: string[] } | null {
  const ends = cart
    .map((t) => ({ name: t.name, end: parseDate(t.salesEndDate) }))
    .filter((t): t is { name: string; end: Date } => t.end !== null);
  if (ends.length === 0) return null;
  const earliest = Math.min(...ends.map((t) => t.end.getTime()));
  return { end: new Date(earliest), names: ends.filter((t) => t.end.getTime() === earliest).map((t) => t.name) };
}

/**
 * The checkout heads-up for a cart whose earliest sales end isn't "later". Null when there's nothing
 * to say. `**bold**` runs as on iOS.
 */
export function saleEndNotice(
  cart: readonly CartTicket[],
  now: Date,
): { title: string; countdown: string | null; message: string; deadline: SaleDeadline } | null {
  const soonest = cartSaleEnd(cart);
  if (!soonest) return null;
  const deadline = saleDeadline(soonest.end, now);
  if (!deadline || deadline === "later") return null;
  const names = joinNames(soonest.names);
  const one = soonest.names.length === 1;
  if (deadline === "passed") {
    return {
      title: "Sales have ended",
      countdown: null,
      message: `**${names}** ${one ? "is" : "are"} no longer on sale.`,
      deadline,
    };
  }
  return {
    title: "Sales end in",
    countdown: saleCountdownText(soonest.end, now),
    message: `**${names}** ${one ? "stops" : "stop"} selling **${saleEndTimeText(soonest.end, now)}**. Complete your order before then.`,
    deadline,
  };
}
