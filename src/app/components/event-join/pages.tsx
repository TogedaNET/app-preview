"use client";

import { useState } from "react";
import type { EventViewer } from "~/lib/app-api/types/events";
import { type ArrivalResult, arrivalMessage } from "~/lib/event-join/arrival";
import {
  type HostAction,
  type JoinOutcome,
  blockedNotice,
  blockedReason,
  blockedTitle,
  canDelete,
  canLeave,
  detailsCopy,
  isPaidEvent,
  joinNotices,
} from "~/lib/event-join/rules";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";
import { EventSummaryCard, NoticeList, noticeIcon } from "./parts";

// The one-page actions and the free join of the event sheet (iOS EventJoinPages, EventManagePages,
// EventJoinResultPage, AskToJoinInfo). Each is a header, the event card and one action.

type ActionProps = { busy: boolean; error: string | null };

/** A free event: join, request or join the waitlist, or why it can't be joined (iOS EventJoinDetailsPage). */
export function DetailsPage({
  event,
  busy,
  error,
  onJoin,
  onLink,
}: ActionProps & { event: EventViewer; onJoin: () => void; onLink: (link: "askToJoinInfo") => void }) {
  const now = new Date();
  const reason = blockedReason(event, now);
  if (reason) {
    const notice = blockedNotice(reason);
    return (
      <div className="flex flex-col gap-5">
        <PageHeader icon={noticeIcon(notice.id)} tint={notice.tint} title={notice.title} subtitle={notice.message} />
        <EventSummaryCard event={event} />
        {error && <Banner tone="error">{error}</Banner>}
        <SheetFooter>
          <Button variant="secondary" size="lg" fullWidth disabled>
            {blockedTitle(reason)}
          </Button>
        </SheetFooter>
      </div>
    );
  }
  const copy = detailsCopy(event);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={copy.title} subtitle={copy.subtitle} />
      <EventSummaryCard event={event} />
      <NoticeList notices={joinNotices(event, false, now)} disabled={busy} onLink={onLink} />
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        <Button size="lg" fullWidth loading={busy} loadingLabel={copy.processing} onClick={onJoin} data-autofocus>
          {copy.action}
        </Button>
      </SheetFooter>
    </div>
  );
}

/** The last page of a join that isn't in yet (iOS EventJoinResultPage). */
export function ResultPage({ event, outcome, onDone }: { event: EventViewer; outcome: JoinOutcome; onDone: () => void }) {
  const copy =
    outcome === "waitlisted"
      ? {
          icon: "queue-list" as const,
          tint: "blue" as const,
          title: "You're on the waitlist",
          subtitle: "You'll be moved in automatically if a spot opens up. You can leave the waitlist from the event page.",
        }
      : {
          icon: "clock" as const,
          tint: "amber" as const,
          title: "Request sent",
          subtitle:
            outcome === "requestedPaid"
              ? "The host will review your request. Your payment is held until then, and **refunded automatically** if you're not approved."
              : "The host will review your request. We'll notify you when they respond.",
        };
  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        <PageHeader icon={copy.icon} tint={copy.tint} title={copy.title} subtitle={copy.subtitle} />
      </div>
      <EventSummaryCard event={event} />
      <SheetFooter>
        <Button size="lg" fullWidth onClick={onDone} data-autofocus>
          Done
        </Button>
      </SheetFooter>
    </div>
  );
}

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
          event.participantsCount > 1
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

const STEPS = [
  {
    icon: "credit-card" as const,
    tone: "stone",
    title: "You request and pay",
    text: "Your payment is held safely. The organizer doesn’t receive it yet.",
  },
  { icon: "clock" as const, tone: "stone", title: "The organizer reviews", text: "They have up to 7 days to approve your request." },
  {
    icon: "check" as const,
    tone: "emerald",
    title: "You’re in",
    text: "Once approved, you join the event and your payment goes to the organizer.",
  },
];

/** What happens to a paid request, and how the money comes back (iOS AskToJoinInfoPage). */
export function HowItWorksPage({ onDone }: { onDone: () => void }) {
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-3.5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
          <Icon name="clock" className="h-7 w-7" strokeWidth={1.75} />
        </span>
        <div>
          <h3 className="text-xl font-bold text-white">How requests work</h3>
          <p className="mt-1 text-sm text-stone-400">The organizer approves everyone who joins this event.</p>
        </div>
      </div>

      <ol className="flex flex-col">
        {STEPS.map((step, index) => {
          const isLast = index === STEPS.length - 1;
          return (
            <li key={step.title} className="relative flex items-start gap-3.5 pb-6 last:pb-0">
              {!isLast && <span aria-hidden className="absolute top-10 bottom-1.5 left-4 w-0.5 bg-white/15" />}
              <span
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  step.tone === "emerald" ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-white"
                }`}
              >
                <Icon name={step.icon} className="h-4 w-4" strokeWidth={2} />
              </span>
              <div className="pt-1">
                <p className="text-sm font-semibold text-white">{step.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-stone-400">{step.text}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <section className="flex flex-col gap-3">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-white">
          <Icon name="shield-check" className="h-4.5 w-4.5 text-emerald-300" strokeWidth={2} />
          Your money is protected
        </h4>
        <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
          {[
            {
              icon: "arrow-uturn-left" as const,
              title: "Not approved?",
              text: "If the organizer declines or doesn’t respond within 7 days, you get your money back automatically.",
            },
            {
              icon: "x-mark" as const,
              title: "Changed your mind?",
              text: "Cancel your request any time before the event starts and get your money back automatically.",
            },
          ].map((row) => (
            <div key={row.title} className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                <Icon name={row.icon} className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">{row.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-stone-400">{row.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <SheetFooter>
        <Button size="lg" fullWidth onClick={onDone} data-autofocus>
          Got it
        </Button>
      </SheetFooter>
    </div>
  );
}
