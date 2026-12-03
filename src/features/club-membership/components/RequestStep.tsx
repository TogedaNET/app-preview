"use client";

import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Icon, type IconName } from "~/components/ui/Icon";
import { ClubSummaryCard, type PublicClub } from "./parts";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";

type StepState = "done" | "active" | "upcoming";

function StepRow({ icon, title, subtitle, state }: { icon: IconName; title: string; subtitle: string; state: StepState }) {
  const disc =
    state === "done"
      ? "bg-emerald-500/15 text-emerald-300"
      : state === "active"
        ? "bg-blue-500/15 text-blue-300"
        : "border border-hairline-strong bg-glass text-fg-muted";
  return (
    <li className="flex items-center gap-3">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${disc}`}>
        <Icon name={state === "done" ? "check" : icon} className="h-3.5 w-3.5" strokeWidth={2.25} />
      </span>
      <div className="min-w-0">
        <p className={`text-sm font-semibold ${state === "upcoming" ? "text-fg-muted" : "text-fg"}`}>{title}</p>
        <p className="text-xs text-fg-muted">{subtitle}</p>
      </div>
      <span className="sr-only">{state === "done" ? "(done)" : state === "active" ? "(current step)" : "(next)"}</span>
    </li>
  );
}

/**
 * Ask a club that approves its members to let you in (iOS ClubRequestPage). Also the first step of
 * a members-only event whose club does this.
 */
export function RequestStep({
  club,
  context,
  isPending,
  error,
  busy,
  onRequest,
  onCancel,
}: {
  club: PublicClub;
  context: "club" | "event";
  isPending: boolean;
  error: string | null;
  busy: boolean;
  onRequest: () => void;
  onCancel: () => void;
}) {
  const explanation =
    context === "event"
      ? isPending
        ? `Your request to join **${club.title}** is waiting for approval. We'll notify you once you're accepted, then come back and join the event.`
        : `**${club.title}** approves its members personally. To join this event, first ask to join the club.`
      : isPending
        ? `Your request to join **${club.title}** is waiting for approval. We'll notify you once you're accepted.`
        : `**${club.title}** approves every new member. Send a request and an admin will review it.`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={isPending ? "clock" : "check-badge"}
        tint={isPending ? "amber" : "blue"}
        title={isPending ? "Request pending" : "Approval needed"}
        subtitle={explanation}
      />
      <ClubSummaryCard club={club} />
      <Card as="ol" padding="md" className="flex flex-col gap-3.5">
        <StepRow
          icon="paper-airplane"
          title="Send a request"
          subtitle={isPending ? "Your request has been sent" : "Ask to join the club"}
          state={isPending ? "done" : "active"}
        />
        <StepRow
          icon="check-badge"
          title="Get approved"
          subtitle={isPending ? "Waiting for the club's approval" : "A club admin reviews your request"}
          state={isPending ? "active" : "upcoming"}
        />
        {context === "event" ? (
          <StepRow icon="calendar" title="Join the event" subtitle="Pick a membership and you're in" state="upcoming" />
        ) : (
          <StepRow
            icon="users"
            title="You're a member"
            subtitle={club.hasTiers ? "Then pick a membership tier" : "Take part in the club's events and chat"}
            state="upcoming"
          />
        )}
      </Card>
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        {isPending ? (
          <Button variant="danger" size="lg" fullWidth loading={busy} loadingLabel="Cancelling…" onClick={onCancel}>
            Cancel Request
          </Button>
        ) : (
          <Button size="lg" fullWidth loading={busy} loadingLabel="Sending…" onClick={onRequest}>
            Request to Join
          </Button>
        )}
      </SheetFooter>
    </div>
  );
}
