"use client";

import { MembershipSheet } from "~/features/club-membership/components/MembershipSheet";
import { EventJoinSheet } from "~/features/event-join/components/EventJoinSheet";
import { EventWelcomeSheet } from "~/features/event-join/components/EventWelcomeSheet";
import { checkArrival } from "~/features/event-join/hooks/arrival-check";
import { ShareSheet } from "~/features/sharing/components/ShareSheet";
import { Toast } from "~/components/ui/Toast";
import type { FeedSheetsValue } from "../hooks/useFeedSheets";

/**
 * Whatever a card opened, over the feed: the event join sheet, the welcome that follows a join, a
 * club's membership sheet or its tier manager, the share sheet, and the messages an action leaves.
 *
 * Everything here is built already: this only decides which one is open and what it is about.
 */
export function FeedSheets({ sheets }: { sheets: FeedSheetsValue }) {
  const { sheet, close, toast, setToast } = sheets;

  return (
    <>
      {sheet?.kind === "event" && (
        <EventJoinSheet
          key={sheet.key}
          prepared={sheet.prepared}
          onClose={close}
          onChanged={sheets.onEventChanged}
          onJoined={sheets.onJoined}
          onDeleted={sheets.onDeleted}
          onAccountBlocked={sheets.onSignOut}
          checkArrival={() => checkArrival(sheet.prepared.event.id)}
          onContactOrganizer={() => sheets.onContactOrganizer(sheet.prepared.event.id)}
        />
      )}

      {sheet?.kind === "club" && (
        <MembershipSheet
          key={sheet.key}
          clubId={sheet.club.id}
          publicClub={sheet.club}
          // The sheet reads the real tiers itself; this is only what it shows a signed-out visitor,
          // and nobody reaches the feed signed out.
          publicTiers={[]}
          knownStatus={sheet.club.status}
          context={{ kind: "club", open: sheet.open }}
          onClose={close}
          onChanged={() => sheets.onClubChanged(sheet.club.id)}
        />
      )}

      {sheet?.kind === "welcome" && (
        <EventWelcomeSheet
          event={sheet.event}
          onClose={close}
          onToast={(message) => setToast({ message, tone: "success" })}
        />
      )}

      {sheet?.kind === "share" && <ShareSheet title={sheet.title} url={sheet.url} onClose={close} />}

      {toast && (
        <Toast message={toast.message} tone={toast.tone} onDone={() => setToast(null)} />
      )}
    </>
  );
}
