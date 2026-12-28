"use client";

import type { EventViewer } from "~/lib/app-api/types/events";
import { type JoinOutcome, blockedNotice, blockedReason, blockedTitle, detailsCopy, joinNotices } from "../../logic/rules";
import { useLocationDenied } from "~/hooks/useLocationDenied";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Icon } from "~/components/ui/Icon";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";
import { EventSummaryCard, JoinNoticeList, noticeIcon } from "../parts";
import type { ActionProps } from "./action-props";

// The free join of the event sheet, its result and How it works (iOS EventJoinDetailsPage,
// EventJoinResultPage, AskToJoinInfo). Each is a header, the event card and one action.

/** A free event: join, request or join the waitlist, or why it can't be joined (iOS EventJoinDetailsPage). */
export function DetailsPage({
  event,
  busy,
  error,
  onJoin,
  onLink,
}: ActionProps & { event: EventViewer; onJoin: () => void; onLink: (link: "askToJoinInfo") => void }) {
  const now = new Date();
  // Read, never asked for. Only the free join shows the location-off wording, as on iOS: its
  // checkout pages leave `locationOff` at its default.
  const locationOff = useLocationDenied(event.needsLocationalConfirmation === true);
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
      <JoinNoticeList
        notices={joinNotices(event, false, now, { locationOff, hostFirstName: event.hostFirstName })}
        disabled={busy}
        onLink={onLink}
      />
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        <Button size="lg" fullWidth loading={busy} loadingLabel={copy.processing} onClick={onJoin} data-autofocus>
          {copy.action}
        </Button>
      </SheetFooter>
    </div>
  );
}
const RESULT_COPY = {
  // Not shown in practice, as on iOS: a join that's in closes the sheet and the welcome opens.
  joined: {
    icon: "check" as const,
    tint: "emerald" as const,
    title: "You're in!",
    subtitle: null,
  },
  waitlisted: {
    icon: "queue-list" as const,
    tint: "blue" as const,
    title: "You're on the waitlist",
    subtitle: "You'll be moved in automatically if a spot opens up. You can leave the waitlist from the event page.",
  },
  requested: {
    icon: "clock" as const,
    tint: "amber" as const,
    title: "Request sent",
    subtitle: "The host will review your request. We'll notify you when they respond.",
  },
  requestedPaid: {
    icon: "clock" as const,
    tint: "amber" as const,
    title: "Request sent",
    subtitle:
      "The host will review your request. Your payment is held until then, and **refunded automatically** if you're not approved.",
  },
} satisfies Record<JoinOutcome, { icon: string; tint: string; title: string; subtitle: string | null }>;

/** The last page of a join that isn't in yet (iOS EventJoinResultPage). */
export function ResultPage({ event, outcome, onDone }: { event: EventViewer; outcome: JoinOutcome; onDone: () => void }) {
  const copy = RESULT_COPY[outcome];
  // Only the joined page names the event (iOS: "See you at **<title>**.").
  const subtitle = copy.subtitle ?? `See you at **${event.title}**.`;
  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        <PageHeader icon={copy.icon} tint={copy.tint} title={copy.title} subtitle={subtitle} />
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
          <h3 className="text-xl font-bold text-fg">How requests work</h3>
          <p className="mt-1 text-sm text-fg-muted">The organizer approves everyone who joins this event.</p>
        </div>
      </div>

      <ol className="flex flex-col">
        {STEPS.map((step, index) => {
          const isLast = index === STEPS.length - 1;
          return (
            <li key={step.title} className="relative flex items-start gap-3.5 pb-6 last:pb-0">
              {!isLast && <span aria-hidden className="absolute top-10 bottom-1.5 left-4 w-0.5 bg-hairline-strong" />}
              <span
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  step.tone === "emerald" ? "bg-emerald-500/15 text-emerald-300" : "bg-fill-strong text-fg"
                }`}
              >
                <Icon name={step.icon} className="h-4 w-4" strokeWidth={2} />
              </span>
              <div className="pt-1">
                <p className="text-sm font-semibold text-fg">{step.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{step.text}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <section className="flex flex-col gap-3">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
          <Icon name="shield-check" className="h-4.5 w-4.5 text-emerald-300" strokeWidth={2} />
          Your money is protected
        </h4>
        <Card padding="md" className="flex flex-col gap-4">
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
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fill-strong text-fg">
                <Icon name={row.icon} className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
              <div>
                <p className="text-sm font-semibold text-fg">{row.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{row.text}</p>
              </div>
            </div>
          ))}
        </Card>
      </section>

      <SheetFooter>
        <Button size="lg" fullWidth onClick={onDone} data-autofocus>
          Got it
        </Button>
      </SheetFooter>
    </div>
  );
}
