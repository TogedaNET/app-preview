// The ended event's chat permissions (iOS `EndedEventChatPermissionView` and
// `ChatSharePermissionOptions`): who may see the screen, what it opens on, and what a Save sends.
// Pure, so it can be tested.
import type { ChatSharePermission, EventStatus, ParticipantRole, Schemas } from "~/lib/api/types";

/** Who may write in the event's chat (iOS `ChatAccessEventPermissions`). */
export type ChatWriteAccess = "all" | "hostsOnly";

export type ChatPermissionChoices = {
  write: ChatWriteAccess;
  /** Who may share events and clubs into the chat. */
  share: ChatSharePermission;
};

/** In iOS's order (`EventChatPermissionView.swift:72-131`). */
export const WRITE_OPTIONS: readonly ChatWriteAccess[] = ["all", "hostsOnly"];

/** `ChatSharePermission.allCases`, in its declared order. */
export const SHARE_OPTIONS: readonly ChatSharePermission[] = ["ALL", "ADMINS_ONLY", "REQUIRES_APPROVAL"];

export const WRITE_LABEL: Record<ChatWriteAccess, string> = {
  all: "All Participants",
  hostsOnly: "Host & Co-Hosts only",
};

export const WRITE_DESCRIPTION: Record<ChatWriteAccess, string> = {
  all: "Everyone in this event will be able to write in the chat.",
  hostsOnly: "Only the host and the co-hosts will be able to write in the chat.",
};

/**
 * The event wording of `ChatSharePermission.title(isClub:)`. iOS carries the club wording in the
 * same enum; the club screen is ticket 4.x's and the create-event one 5.4's, and when the second
 * caller arrives this pair moves down to a shared folder and gains those strings.
 */
export const SHARE_LABEL: Record<ChatSharePermission, string> = {
  ALL: "All Participants",
  ADMINS_ONLY: "Host & Co-Hosts only",
  REQUIRES_APPROVAL: "Needs approval",
};

export const SHARE_DESCRIPTION: Record<ChatSharePermission, string> = {
  ALL: "Everyone in this event can share events and clubs in the chat.",
  ADMINS_ONLY: "Only the host and the co-hosts can share events and clubs in the chat.",
  REQUIRES_APPROVAL:
    "Participants can share, but the host or a co-host approves each share before it shows in the chat.",
};

function isSharePermission(value: string | undefined): value is ChatSharePermission {
  return SHARE_OPTIONS.some((option) => option === value);
}

/**
 * What the screen opens on (`EventChatPermissionView.swift:147-158`). `chatSharePermission` is read
 * loosely on purpose: iOS's `ChatSharePermission(raw:)` reads a missing **or unknown** value as the
 * server default, so a value this build doesn't know yet can't leave the radios with none chosen.
 */
export function chatPermissionsOf(event: {
  chatRoomIsRestricted?: boolean;
  chatSharePermission?: string;
}): ChatPermissionChoices {
  return {
    write: event.chatRoomIsRestricted === true ? "hostsOnly" : "all",
    share: isSharePermission(event.chatSharePermission) ? event.chatSharePermission : "ALL",
  };
}

/**
 * Only what changed: the backend leaves a missing field as it is
 * (`EventChatPermissionView.swift:225-227`).
 */
export function changedFields(
  choices: ChatPermissionChoices,
  baseline: ChatPermissionChoices,
): Schemas["PatchChatPermissionDto"] {
  return {
    ...(choices.write !== baseline.write ? { isRestricted: choices.write === "hostsOnly" } : {}),
    ...(choices.share !== baseline.share ? { chatSharePermission: choices.share } : {}),
  };
}

/** Save does nothing until a choice moves (`EventChatPermissionView.swift:160-166`). */
export function hasChanges(choices: ChatPermissionChoices, baseline: ChatPermissionChoices): boolean {
  return Object.keys(changedFields(choices, baseline)).length > 0;
}

/**
 * Who may open the screen at all (`EventView.swift:586-592`): the event has ended, it has a chat
 * room, and the viewer owns it, hosts it or co-hosts it.
 */
export function managesChatPermissions(f: {
  status: EventStatus;
  hasChatRoom: boolean;
  isOwner: boolean;
  role: ParticipantRole | null | undefined;
}): boolean {
  if (f.status !== "HAS_ENDED" || !f.hasChatRoom) return false;
  return f.isOwner || f.role === "HOST" || f.role === "CO_HOST";
}
