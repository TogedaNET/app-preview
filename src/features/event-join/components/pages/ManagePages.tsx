"use client";

import { useState } from "react";
import type { EventViewer } from "~/lib/app-api/types/events";
import { type ArrivalResult, arrivalMessage } from "../../logic/arrival";
import { type HostAction, canDelete, canLeave, isPaidEvent } from "../../logic/rules";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";
import { EventSummaryCard } from "../parts";
import type { ActionProps } from "./action-props";

// The one-page actions of the event sheet for someone already in (iOS EventManagePages):
// leave, cancel a request, check in, the host's start, stop and delete, and the status pages.

/** Leave a joined event. Paid events can't be left (iOS EventLeavePage). */
export function LeavePage({
  event,
  busy,
  error,
  onLeave,
  onContactOrganizer,
}: ActionProps & { event: EventViewer; onLeave: () => void; onContactOrganizer: () => void }) {
  const leavable = canLeave(event);
  return (
    <div className="flex flex-col gap-5">
      {leavable ? (
        <PageHeader icon="leave" tint="red" title="Leave this event?" subtitle="You'll lose your spot and leave the event chat." />
      ) : (
        <PageHeader
          icon="lock-closed"
          tint="stone"
          title="You can't leave a paid event"
          subtitle="For refunds, please contact the event organizer directly. We are not responsible for processing any refunds."
        />
      )}
      <EventSummaryCard event={event} />
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        {leavable ? (
          <Button variant="danger" size="lg" fullWidth loading={busy} loadingLabel="Leaving…" onClick={onLeave}>
            Leave Event
          </Button>
        ) : (
          <>
            {/* Web: the way to reach the organizer the text points to. */}
            <Button variant="secondary" size="lg" fullWidth onClick={onContactOrganizer}>
              Contact organizer
            </Button>
            <Button variant="secondary" size="lg" fullWidth disabled>
              Leave Event
            </Button>
          </>
        )}
      </SheetFooter>
    </div>
  );
}
/** Withdraw a request, or step off the waitlist (iOS EventCancelRequestPage). */
export function CancelRequestPage({ event, busy, error, onCancel }: ActionProps & { event: EventViewer; onCancel: () => void }) {
  const isWaitlist = !event.askToJoin;
  return (
    <div className="flex flex-col gap-5">
      {isWaitlist ? (
        <PageHeader icon="queue-list" tint="blue" title="Leave the waitlist?" subtitle="You'll lose your place in line." />
      ) : (
        <PageHeader
          icon="clock"
          tint="amber"
          title="Cancel your request?"
          subtitle={isPaidEvent(event) ? "If you cancel, your money will be refunded." : "The host won't see your request anymore."}
        />
      )}
      <EventSummaryCard event={event} />
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        <Button variant="danger" size="lg" fullWidth loading={busy} loadingLabel="Cancelling…" onClick={onCancel}>
          {isWaitlist ? "Leave Waitlist" : "Cancel Request"}
        </Button>
      </SheetFooter>
    </div>
  );
}
/** Check in at the venue once the event has started (iOS EventConfirmArrivalPage). */
export function ConfirmArrivalPage({
  event,
  onConfirm,
  onDone,
  setBusy,
}: {
  event: EventViewer;
  onConfirm: () => Promise<ArrivalResult>;
  onDone: () => void;
  setBusy: (busy: boolean) => void;
}) {
  const [result, setResult] = useState<ArrivalResult | null>(null);
  const [checking, setChecking] = useState(false);
  const confirmed = result?.kind === "confirmed";
  const message = result ? arrivalMessage(result) : null;

  async function confirm() {
    setChecking(true);
    setBusy(true);
    try {
      setResult(await onConfirm());
    } finally {
      setChecking(false);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        {confirmed ? (
          <PageHeader icon="check" tint="emerald" title="You're checked in" subtitle="The host can see that you've arrived." />
        ) : (
          <PageHeader
            icon="map-pin"
            tint="emerald"
            title="Confirm your arrival"
            subtitle={event.venue ? `You need to be within 50 m of **${event.venue.name}**.` : "You need to be within 50 m of the location."}
          />
        )}
      </div>
      <EventSummaryCard event={event} />
      {message && <Banner tone="error">{message}</Banner>}
      <SheetFooter>
        {confirmed ? (
          <Button size="lg" fullWidth onClick={onDone} data-autofocus>
            Done
          </Button>
        ) : (
          <Button size="lg" fullWidth loading={checking} loadingLabel="Checking your location…" onClick={() => void confirm()}>
            Confirm Arrival
          </Button>
        )}
      </SheetFooter>
    </div>
  );
}
/** The host starting, stopping or deleting their event (iOS EventHostActionPage). */
export function HostActionPage({
  event,
  action,
  busy,
  error,
  onConfirm,
}: ActionProps & { event: EventViewer; action: HostAction; onConfirm: () => void }) {
  const deletable = canDelete(event);
  let header;
  let cta;
  if (action === "start") {
    header = <PageHeader icon="play" tint="emerald" title="Start the event?" subtitle="Everyone will see it as happening now." />;
    cta = (
      <Button size="lg" fullWidth loading={busy} loadingLabel="Starting…" onClick={onConfirm}>
        Start the Event
      </Button>
    );
  } else if (action === "stop") {
    header = <PageHeader icon="stop" tint="amber" title="End the event?" subtitle="It will be marked as ended for everyone." />;
    cta = (
      <Button size="lg" fullWidth loading={busy} loadingLabel="Stopping…" onClick={onConfirm}>
        Stop the Event
      </Button>
    );
  } else if (deletable) {
    header = (
      <PageHeader
        icon="trash"
        tint="red"
        title="Delete this event?"
        subtitle={
          // An ended event is deleted from the ⋯ menu, where iOS warns about the chat instead of the
          // participant count (`DeleteEventSheet.swift:13`; ticket 3.5, D1).
          event.status === "HAS_ENDED"
            ? "All of the information including the chat will be deleted!"
            : event.participantsCount > 1
              ? `**${event.participantsCount} people** have already joined. This can't be undone.`
              : "This can't be undone."
        }
      />
    );
    cta = (
      <Button variant="danger" size="lg" fullWidth loading={busy} loadingLabel="Deleting…" onClick={onConfirm}>
        Delete the Event
      </Button>
    );
  } else {
    header = (
      <PageHeader
        icon="lock-closed"
        tint="stone"
        title="You can't delete this event"
        subtitle="A paid event with participants can't be deleted. To cancel it, talk to your participants in the event chat."
      />
    );
    cta = (
      <Button variant="secondary" size="lg" fullWidth disabled>
        Delete the Event
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      {header}
      <EventSummaryCard event={event} />
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>{cta}</SheetFooter>
    </div>
  );
}
/** Nothing to do: ended, or already in while it's on (iOS EventStatusInfoPage). */
export function StatusPage({
  event,
  status,
  onClose,
}: {
  event: EventViewer;
  status: "ended" | "ongoingJoined";
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      {status === "ended" ? (
        <PageHeader icon="flag" tint="stone" title="This event has ended" subtitle="It's no longer taking participants." />
      ) : (
        <PageHeader icon="sparkles" tint="emerald" title="You're in" subtitle="This event is happening now. Enjoy!" />
      )}
      <EventSummaryCard event={event} />
      <SheetFooter>
        <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
          Close
        </Button>
      </SheetFooter>
    </div>
  );
}
