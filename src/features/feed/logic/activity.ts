// What a friend did, above their card (iOS ActivityPostCell, ClubCellActivity). Pure.
import type { ActivityType } from "~/lib/api/types";

const SENTENCES: Record<ActivityType, string> = {
  JOINED_EVENT: "Joined this event.",
  CREATED_EVENT: "Created this event.",
  JOINED_CLUB: "Joined this club.",
  CREATED_CLUB: "Created this club.",
};

/** iOS's words, verbatim (`ActivityPostCell.swift:28-43`, `ClubCellActivity.swift:26-41`). */
export function activitySentence(type: ActivityType): string {
  return SENTENCES[type];
}
