// Whether a card's join icon opens the sheet or goes to the event page (iOS
// EventJoinModel.redirectsToEventPage). Pure: no React, no server imports.
import type { ClubMembershipResponse } from "~/lib/app-api/types/clubs";
import type { EventViewer } from "~/lib/app-api/types/events";
import { hasTierGate, sheetEntry } from "~/features/event-join/logic/rules";

/**
 * A removed event explains itself on its own page, and a members-only event whose club could not be
 * read cannot have its membership checked here, so both go to the event page
 * (`EventJoinModel.swift:132-141`). Everything else opens the sheet over the feed.
 */
export function openFromFeed(
  event: EventViewer,
  membership: ClubMembershipResponse | null,
  now: Date,
): "sheet" | "page" {
  const entry = sheetEntry(event, event.isOwner, event.clubBannedForCurrentUser, now);
  if (entry?.kind === "removed") return "page";
  // No entry page means the join flow, which is the only one that needs the club.
  if (entry === null && hasTierGate(event) && membership === null) return "page";
  return "sheet";
}
