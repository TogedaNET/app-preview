"use client";

import Link from "next/link";
import { useState } from "react";
import { StoreModal, useOpenInApp } from "~/components/app-store/StoreModal";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { CREATE_EVENT_PATH } from "~/components/layout/nav";
import { buttonClasses } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import { Toast } from "~/components/ui/Toast";
import type { ParticipantRole } from "~/lib/api/types";
import { eventsApi } from "~/lib/app-api/events";
import { failureMessage } from "~/lib/app-api/errors";
import { ReportSheet } from "~/features/reports/components/ReportSheet";
import { ShareSheet } from "~/features/sharing/components/ShareSheet";
import { eventPath, shareUrl } from "~/lib/links/urls";
import { useEventJoin } from "~/features/event-join/components/EventJoinProvider";
import { useSession } from "~/lib/session/SessionProvider";
import { managesChatPermissions } from "../logic/chat-permissions";
import { HiddenEventCover } from "./HiddenEventCover";

/** The top bar's pill. Exported for the Review entry, which the page puts beside these. */
export const PILL = `${buttonClasses({ variant: "secondary", size: "sm" })} border-hairline bg-glass backdrop-blur-md`;

/**
 * The event's own top-bar actions (iOS `EventView.navbar`): the chat, the owner's Edit or Recreate,
 * and the menu — Share via, the host's Chat Permissions and the owner's Delete once the event has
 * ended, and Hide for everyone else. The viewer's own state comes from the page's join context, so a
 * join (or stopping the event) updates them without a reload.
 *
 * Chat is Stage 7 on the web: both chat buttons keep iOS's labels and open the app instead.
 *
 * The Review entry (ticket 3.6) is `ReviewEntryLink`, which the page renders beside these: a feature
 * may not import the feature that imports it, and the review screens are built on this one's people
 * list.
 */
export function EventTopBarActions({
  eventId,
  hasChatRoom,
  viewerRole,
}: {
  eventId: string;
  hasChatRoom: boolean;
  /** This viewer's role in the event, from the server; null when nobody is signed in. */
  viewerRole: ParticipantRole | null;
}) {
  const { event, openHostDelete } = useEventJoin();
  const signedIn = useSession().status === "signedIn";
  const { openInApp, showStore, closeStore } = useOpenInApp("event", eventId);
  const [sharing, setSharing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function hide() {
    const answer = await eventsApi.hideEvent(eventId, true);
    // Only a true answer raises the cover, as iOS does: a 200 can carry `success: false`, and a
    // cover over an event that is still in the feed would be a lie.
    if (answer.ok && answer.data.success) setHidden(true);
    else setFailed(answer.ok ? "Couldn't hide the event." : failureMessage(answer, "Couldn't hide the event."));
  }

  const participating = event.currentUserStatus === "PARTICIPATING";
  const ended = event.status === "HAS_ENDED";
  const chatLabel = hasChatRoom ? "Go To Chat" : "Create Chat";
  const showsChat = participating && (hasChatRoom || !ended);

  const items: readonly MenuItem[] = [
    { label: "Share via", icon: "share", onSelect: () => setSharing(true) },
    // The chat's permissions are the one thing a host can still change once the event is over
    // (ticket 3.5, R6). The role is the server's; the status follows the page, so stopping an event
    // makes the row appear without a reload.
    ...(managesChatPermissions({ status: event.status, hasChatRoom, isOwner: event.isOwner, role: viewerRole })
      ? [{ label: "Chat Permissions", icon: "lock-closed" as const, href: `${eventPath(eventId)}/chat-permissions` }]
      : []),
    // Report (2.5) and Hide are the two rows nobody but the owner sees, and `menuRows` is the rule
    // for both: report unless you own it, hide unless you own it or are going. Both are per person,
    // so they need a session — a signed-out visitor is left with Share alone.
    ...(!signedIn || event.isOwner
      ? []
      : [{ label: "Report", icon: "flag" as const, onSelect: () => setReporting(true) }]),
    ...(!signedIn || event.isOwner || participating
      ? []
      : [{ label: "Hide", icon: "eye-slash" as const, onSelect: () => void hide() }]),
    // The owner's Delete, ended events only: until then the bottom bar carries it (R5).
    ...(event.isOwner && ended
      ? [{ label: "Delete", icon: "trash" as const, tone: "danger" as const, onSelect: openHostDelete }]
      : []),
  ];

  return (
    <>
      {showsChat && (
        <button type="button" onClick={openInApp} className={PILL}>
          {chatLabel}
        </button>
      )}

      {event.isOwner &&
        (ended ? (
          <Link href={`${CREATE_EVENT_PATH}?recreate=${encodeURIComponent(eventId)}`} className={PILL}>
            Recreate
          </Link>
        ) : (
          <Link href={`${eventPath(eventId)}/edit`} aria-label="Edit event" className={ICON_BUTTON}>
            <Icon name="pencil" className="h-5 w-5" />
          </Link>
        ))}

      <Menu
        items={items}
        align="end"
        trigger={(props) => (
          <button {...props} aria-label="Event menu" className={ICON_BUTTON}>
            <Icon name="ellipsis-horizontal" className="h-6 w-6" strokeWidth={2} />
          </button>
        )}
      />

      {sharing && (
        <ShareSheet title="Share event" url={shareUrl("event", eventId)} onClose={() => setSharing(false)} />
      )}
      {reporting && <ReportSheet kind="event" id={eventId} onClose={() => setReporting(false)} />}
      {hidden && <HiddenEventCover eventId={eventId} onRevealed={() => setHidden(false)} />}
      {showStore && <StoreModal type="event" variant="message" onClose={closeStore} />}
      <div aria-live="polite">
        {failed && <Toast message={failed} tone="error" onDone={() => setFailed(null)} />}
      </div>
    </>
  );
}
