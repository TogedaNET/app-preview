// What the calendar surfaces need from an event (ticket 2.4). Pure, so it can be tested.
import type { EventViewer } from "~/lib/app-api/types/events";
import { type CalendarEvent, googleCalendarUrl } from "~/lib/links/calendar";

/**
 * The event as a calendar entry. Its location is the venue's name when the viewer may see it, else
 * "City, Country": iOS writes `post.location.name` whatever the viewer's status
 * (`AllEventTabsView.swift:93`), but the web's server never sends that name to someone outside an
 * ask-to-join event (`event-join/logic/viewer.ts`), so there is nothing else to put there.
 */
export function toCalendarEvent(event: EventViewer): CalendarEvent {
  return {
    id: event.id,
    title: event.title,
    location: event.venue?.name ?? event.place,
    fromDate: event.fromDate,
    toDate: event.toDate,
    description: event.description,
  };
}

/**
 * Whether the event can be saved at all. iOS renders its date row — which *is* the add-to-calendar
 * button — only inside `if let from = post.fromDate` (`AllEventTabsView.swift:82`), so an "Any Day"
 * event has no entry point.
 */
export function hasCalendarEntry(event: CalendarEvent): boolean {
  return googleCalendarUrl(event) !== null;
}

/**
 * The .ics download's filename: the title's word characters, spaces and hyphens, else "event".
 * Nothing that could steer a path survives.
 */
export function icsFileName(title: string): string {
  return `${title.replace(/[^\w\- ]+/g, "").trim() || "event"}.ics`;
}
