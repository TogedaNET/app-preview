"use client";

import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { SuccessCheck } from "~/components/ui/SuccessCheck";
import { ClubSummaryCard, type PublicClub } from "./parts";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";

/** Join a free club that doesn't approve members (iOS ClubFreeJoinPage). */
export function FreeJoinPage({ club, error, busy, onJoin }: { club: PublicClub; error: string | null; busy: boolean; onJoin: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={`Join ${club.title}?`} subtitle="It's free, and you're in right away." />
      <ClubSummaryCard club={club} />
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        <Button size="lg" fullWidth loading={busy} loadingLabel="Joining…" onClick={onJoin}>
          Join Club
        </Button>
      </SheetFooter>
    </div>
  );
}

export function LeavePage({ club, busy, onLeave }: { club: PublicClub; busy: boolean; onLeave: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon="leave"
        tint="red"
        title={`Leave ${club.title}?`}
        subtitle="All of your events related to the club will be deleted upon leaving."
      />
      <ClubSummaryCard club={club} />
      <SheetFooter>
        <Button variant="danger" size="lg" fullWidth loading={busy} loadingLabel="Leaving…" onClick={onLeave}>
          Leave Club
        </Button>
      </SheetFooter>
    </div>
  );
}

export function CancelRequestPage({ club, busy, onCancel }: { club: PublicClub; busy: boolean; onCancel: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon="clock"
        tint="amber"
        title="Cancel your request?"
        subtitle={`Your request to join **${club.title}** will be withdrawn.`}
      />
      <ClubSummaryCard club={club} />
      <SheetFooter>
        <Button variant="danger" size="lg" fullWidth loading={busy} loadingLabel="Cancelling…" onClick={onCancel}>
          Cancel Request
        </Button>
      </SheetFooter>
    </div>
  );
}

/** The owner can't leave their own club. */
export function OwnerPage({ club, onClose }: { club: PublicClub; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon="star"
        tint="amber"
        title="You own this club"
        subtitle={`As the owner of **${club.title}**, you can't leave it.`}
      />
      <ClubSummaryCard club={club} />
      <SheetFooter>
        <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
          Close
        </Button>
      </SheetFooter>
    </div>
  );
}

/** The server refused because the user was removed and banned (iOS JoinRemovedPage + RemovedNotice). */
export function RemovedPage({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader icon="user-minus" tint="red" title="You were removed" subtitle={message} />
      <SheetFooter>
        <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
          Close
        </Button>
      </SheetFooter>
    </div>
  );
}

/** A members-only event whose club couldn't be loaded (iOS EventClubUnavailablePage). */
export function ClubUnavailablePage({
  eventTitle,
  error,
  busy,
  onRetry,
}: {
  eventTitle: string;
  error: string | null;
  busy: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon="exclamation-triangle"
        tint="amber"
        title="Couldn't check your membership"
        subtitle="This event is for members of its club, and we couldn't load the club to check yours. Check your connection and try again."
      />
      <Card as="p" className="px-4 py-3 text-sm font-semibold text-fg">{eventTitle}</Card>
      {error && <Banner tone="error">{error}</Banner>}
      <SheetFooter>
        <Button size="lg" fullWidth loading={busy} loadingLabel="Checking…" onClick={onRetry}>
          Try Again
        </Button>
      </SheetFooter>
    </div>
  );
}

/** "Welcome to <club>!" after a club join (iOS ClubJoinResultPage .joined). */
export function JoinedResult({ club, tierName, onDone }: { club: PublicClub; tierName: string | null; onDone: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <div role="status" className="flex flex-col items-center gap-2 text-center">
        <SuccessCheck />
        <h3 className="mt-2 text-xl font-semibold text-fg">{`Welcome to ${club.title}!`}</h3>
        <p className="text-sm text-fg-muted">{tierName ? `You're a member on ${tierName}.` : "You're now a member."}</p>
      </div>
      <ClubSummaryCard club={club} />
      <SheetFooter>
        <Button size="lg" fullWidth onClick={onDone} data-autofocus>
          Done
        </Button>
      </SheetFooter>
    </div>
  );
}

/** A finished step with nothing more to do here (iOS JoinOutcomePage). */
export function OutcomePage({
  icon,
  tint,
  title,
  subtitle,
  card,
  onDone,
}: {
  icon: "clock" | "paper-airplane";
  tint: "amber" | "blue";
  title: string;
  subtitle: string;
  card?: React.ReactNode;
  onDone: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        <PageHeader icon={icon} tint={tint} title={title} subtitle={subtitle} />
      </div>
      {card}
      <SheetFooter>
        <Button size="lg" fullWidth onClick={onDone} data-autofocus>
          Done
        </Button>
      </SheetFooter>
    </div>
  );
}

/** The account or device is blocked: the user was signed out (iOS BlockedDeviceView, its first line). */
export function BlockedPage({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader icon="exclamation-circle" tint="red" title="Access restricted" subtitle="This device can't use Togeda right now." />
      <SheetFooter>
        <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
          Close
        </Button>
      </SheetFooter>
    </div>
  );
}
