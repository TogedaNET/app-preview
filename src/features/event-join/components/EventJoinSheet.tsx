"use client";

import { useId, useState } from "react";
import type { EventViewer } from "~/lib/app-api/types/events";
import { eventPath } from "~/lib/links/urls";
import { MEMBERSHIP_STILL_ACTIVATING } from "~/features/club-membership/logic/gate";
import { MembershipSheet } from "~/features/club-membership/components/MembershipSheet";
import { SheetBody, SheetFrame, SheetHeader } from "~/components/ui/Sheet";
import type { ArrivalResult } from "../logic/arrival";
import { type JoinPage, eventSteps, isCompactSheet, pageTitle, progress } from "../logic/rules";
import type { Prepared } from "../hooks/prepare";
import { useEventActions } from "../hooks/useEventActions";
import { useEventPayment } from "../hooks/useEventPayment";
import { useEventSheetFlow } from "../hooks/useEventSheetFlow";
import { useSeatHold } from "../hooks/useSeatHold";
import { EventSheetPage } from "./EventSheetPages";

const MEMBERSHIP_PAGES: ReadonlySet<JoinPage["kind"]> = new Set(["clubRequest", "tiers", "review", "clubUnavailable"]);

/**
 * The one sheet for an event (iOS EventJoinSheet + EventJoinModel): join with any club, membership,
 * ticket and payment steps; request; waitlist; cancel; leave; check in; and the host's start, stop
 * and delete. One frame stays mounted while its pages change. The work is in `../hooks`: the shared
 * flow, the seat hold, paying and the other actions.
 */
export function EventJoinSheet({
  prepared,
  initialPage = null,
  onClose,
  onChanged,
  onJoined,
  onDeleted,
  onAccountBlocked,
  checkArrival,
  onContactOrganizer,
  suspended = false,
}: {
  prepared: Prepared;
  /** Opens on this page instead of planning (back from a Stripe redirect: the result). */
  initialPage?: JoinPage | null;
  onClose: () => void;
  /** A fresh copy of the event for the page behind (iOS publish). */
  onChanged: (event: EventViewer) => void;
  /** The user is in: the sheet closes and the welcome opens. */
  onJoined: (event: EventViewer) => void;
  onDeleted: () => void;
  onAccountBlocked: () => void;
  checkArrival: () => Promise<ArrivalResult>;
  onContactOrganizer: () => void;
  /** A dialog is open on top (contact the organizer): this sheet ignores keys until it closes. */
  suspended?: boolean;
}) {
  const titleId = useId();
  const flow = useEventSheetFlow({ prepared, initialPage, onChanged, onJoined, onAccountBlocked });
  const hold = useSeatHold(flow.postId);
  const pay = useEventPayment(flow, hold);
  const actions = useEventActions(flow, { onClose, onDeleted, onChanged, checkArrival });
  const [membershipFrame, setMembershipFrame] = useState({ busy: false, dismissible: true, suspended: false });

  const { event, nav, busy, postId } = flow;
  const page = nav.page;

  function back() {
    if (page.kind === "payment") pay.leavePayment();
    else nav.back();
  }

  function close() {
    hold.release();
    onClose();
  }

  const inMembership = MEMBERSHIP_PAGES.has(page.kind);
  const anyBusy = inMembership
    ? membershipFrame.busy || busy
    : busy || pay.confirming || (page.kind === "checkout" && flow.checkout.isBusy);
  const compact = isCompactSheet(page, nav.journey);
  const extraSteps = eventSteps(event, flow.tickets?.length ?? null).length;
  // The club for the membership steps when it couldn't be loaded (they show "Couldn't check your membership").
  const placeholderClub = {
    id: event.clubId ?? "",
    title: "",
    image: null,
    place: "",
    askToJoin: false,
    hasTiers: true,
    membersCount: 0,
  };

  return (
    <SheetFrame
      labelledBy={titleId}
      onClose={close}
      busy={anyBusy}
      dismissible={inMembership ? membershipFrame.dismissible : true}
      suspended={suspended || (inMembership && membershipFrame.suspended)}
    >
      {inMembership && event.clubId ? (
        // Inert while the event sheet moves on from a finished membership (R79: it stays locked).
        <div className="flex min-h-0 flex-1 flex-col" inert={busy || undefined}>
          <MembershipSheet
            clubId={event.clubId}
            publicClub={placeholderClub}
            publicTiers={[]}
            knownStatus={null}
            context={{
              kind: "event",
              eventTitle: event.title,
              requiredTierIds: event.requiredTierIds,
              initial: prepared.membership,
              onReady: actions.onMembershipReady,
              initialMessage: prepared.stillActivating ? MEMBERSHIP_STILL_ACTIVATING : null,
              returnUrl: `${eventPath(postId)}?join=tier-return`,
            }}
            onClose={close}
            onChanged={actions.onMembershipChanged}
            embedded={{ titleId, extraSteps, onFrame: setMembershipFrame }}
          />
        </div>
      ) : (
        <>
          <SheetHeader
            titleId={titleId}
            title={pageTitle(page) || event.title}
            hideTitle={compact || pageTitle(page) === ""}
            onClose={close}
            onBack={nav.stack.length > 1 ? back : null}
            progress={progress(nav.journey, nav.stack)}
            busy={anyBusy}
          />
          {/* Keyed by the page, so each page starts scrolled to the top. */}
          <SheetBody key={`${nav.stack.length}-${page.kind}`}>
            <EventSheetPage
              flow={flow}
              pay={pay}
              actions={actions}
              sheetBusy={anyBusy}
              onBack={back}
              onClose={onClose}
              onContactOrganizer={onContactOrganizer}
            />
          </SheetBody>
        </>
      )}
    </SheetFrame>
  );
}
