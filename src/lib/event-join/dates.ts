// Event date text as iOS writes it (DateHelpers.separateDateAndTime), in the viewer's time zone.
import { parseDate } from "~/lib/format/dates";

const pad2 = (n: number) => String(n).padStart(2, "0");

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "Today", "Tomorrow", "05.12" this year or "05.12.2027", and "18:30". */
export function dateAndTime(date: Date, now: Date): { date: string; time: string } {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  let day: string;
  if (sameDay(date, now)) day = "Today";
  else if (sameDay(date, tomorrow)) day = "Tomorrow";
  else if (date.getFullYear() === now.getFullYear()) day = `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}`;
  else day = `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()}`;
  return { date: day, time: `${pad2(date.getHours())}:${pad2(date.getMinutes())}` };
}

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
