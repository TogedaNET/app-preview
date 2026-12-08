// The join sheets' date lines. `dateAndTime` itself is shared: `lib/format/dates.ts`.
import { dateAndTime, parseDate } from "~/lib/format/dates";

/** The summary card's calendar line: "Today · 18:30", or "Any day" without a date. */
export function summaryDateText(fromDate: string | null | undefined, now: Date): string {
  const from = parseDate(fromDate);
  if (!from) return "Any day";
  const parts = dateAndTime(from, now);
  return `${parts.date} · ${parts.time}`;
}

/** The welcome's date block: one or two days, and the time range (JoinEventWelcomeView). */
export function welcomeDateLines(
  fromDate: string | null | undefined,
  toDate: string | null | undefined,
  now: Date,
): { title: string; subtitle: string } {
  const from = parseDate(fromDate);
  if (!from) return { title: "Any Day", subtitle: "There is no fixed Date&Time." };
  const start = dateAndTime(from, now);
  const to = parseDate(toDate);
  if (!to) return { title: start.date, subtitle: start.time };
  const end = dateAndTime(to, now);
  return {
    title: start.date === end.date ? start.date : `${start.date} - ${end.date}`,
    subtitle: `${start.time} - ${end.time}`,
  };
}
