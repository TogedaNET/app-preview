// Saving a joined event to a calendar: iOS opens Google Calendar's web form or EventKit. The web
// gives the same Google link plus an .ics file (Apple Calendar, Outlook and others).
import { parseDate } from "~/lib/format/dates";
import { shareUrl } from "./urls";

export type CalendarEvent = {
  id: string;
  title: string;
  location: string;
  fromDate: string | null | undefined;
  toDate: string | null | undefined;
  description: string | null | undefined;
};

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "20261205T173000Z" (iOS formatDateToISO8601). */
export function utcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

/** Start, and end (an hour later when there's none). Null for an event without a date. */
function span(event: CalendarEvent): { start: Date; end: Date } | null {
  const start = parseDate(event.fromDate);
  if (!start) return null;
  const end = parseDate(event.toDate) ?? new Date(start.getTime() + 60 * 60 * 1000);
  return { start, end };
}

function details(event: CalendarEvent): string {
  return `${event.description ?? "Event in Togeda."}\n\nEvent link: ${shareUrl("event", event.id)}`;
}

/** Google Calendar's "add event" page, or null when the event has no date. */
export function googleCalendarUrl(event: CalendarEvent): string | null {
  const times = span(event);
  if (!times) return null;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${utcStamp(times.start)}/${utcStamp(times.end)}`,
    location: event.location,
    details: details(event),
  });
  return `https://www.google.com/calendar/render?${params.toString()}`;
}

/** RFC 5545 text escaping. */
function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
}

const utf8 = new TextEncoder();

/**
 * RFC 5545 folding: at most 75 octets a line, a continuation starting with a space. Counted in
 * octets, because Cyrillic takes two and an emoji four, and split only between code points —
 * cutting one in half would leave replacement characters in the file.
 */
function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = utf8.encode(char).length;
    if (octets + size > 75) {
      out.push(current);
      current = " ";
      octets = 1;
    }
    current += char;
    octets += size;
  }
  out.push(current);
  return out.join("\r\n");
}

/** An .ics file for the event, or null when it has no date. `now` stamps the file. */
export function icsFile(event: CalendarEvent, now: Date): string | null {
  const times = span(event);
  if (!times) return null;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Togeda//Event//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${event.id}@togeda.net`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(times.start)}`,
    `DTEND:${utcStamp(times.end)}`,
    `SUMMARY:${escapeText(event.title)}`,
    `LOCATION:${escapeText(event.location)}`,
    `DESCRIPTION:${escapeText(details(event))}`,
    `URL:${shareUrl("event", event.id)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
