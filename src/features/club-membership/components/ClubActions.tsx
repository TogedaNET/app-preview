"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { Skeleton } from "~/components/ui/Skeleton";
import { shareUrl } from "~/lib/links/urls";
import { RemovedNotice } from "~/features/moderation/components/RemovedNotice";
import { ShareSheet } from "~/features/sharing/components/ShareSheet";
import { CLUB_REMOVED_MESSAGE } from "../logic/entry";
import { useClubMembership } from "./ClubMembershipProvider";

type Action =
  | { kind: "loading" }
  | { kind: "waiting" }
  | { kind: "viewTiers" }
  | { kind: "joined" }
  | { kind: "removed" }
  | { kind: "joinSheet" }
  | { kind: "joinOneTap" };

/** The club page's button (iOS MainClubView): what the viewer can do with this club now. */
function useClubAction(): Action {
  const { club, status, statusLoading, isAuthenticated } = useClubMembership();
  if (isAuthenticated && !status && statusLoading) return { kind: "loading" };
  const viewerStatus = status?.currentUserStatus ?? "NOT_PARTICIPATING";
  const hasTiers = status?.hasTiers ?? club.hasTiers;
  const askToJoin = status?.askToJoin ?? club.askToJoin;
  if (viewerStatus === "IN_QUEUE") return { kind: "waiting" };
  if (viewerStatus === "PARTICIPATING") return hasTiers ? { kind: "viewTiers" } : { kind: "joined" };
  if (status?.bannedForCurrentUser) return { kind: "removed" };
  // Approval and tier clubs explain themselves in the sheet; free open clubs join right here.
  if (askToJoin || hasTiers) return { kind: "joinSheet" };
  return { kind: "joinOneTap" };
}

function ActionButton({ action, size }: { action: Action; size: "lg" | "md" }) {
  const { open, joinFree, joining } = useClubMembership();
  switch (action.kind) {
    case "loading":
      return <Skeleton className={size === "lg" ? "h-14 w-full rounded-2xl" : "h-11 w-32 rounded-xl"} />;
    case "waiting":
      return (
        <Button variant="tinted" tone="amber" size={size} fullWidth={size === "lg"} onClick={() => open()}>
          <Icon name="clock" className="h-4.5 w-4.5" strokeWidth={2} />
          Waiting
        </Button>
      );
    case "viewTiers":
      return (
        <Button variant="tinted" tone="emerald" size={size} fullWidth={size === "lg"} onClick={() => open()}>
          <Icon name="check-badge" className="h-4.5 w-4.5" strokeWidth={2} />
          View tiers
        </Button>
      );
    case "joined":
      return (
        <Button variant="tinted" tone="emerald" size={size} fullWidth={size === "lg"} onClick={() => open()}>
          <Icon name="check" className="h-4.5 w-4.5" strokeWidth={2} />
          Joined
        </Button>
      );
    case "removed":
      return (
        <Button variant="tinted" tone="stone" size={size} fullWidth={size === "lg"} disabled>
          <Icon name="user-minus" className="h-4.5 w-4.5 text-red-400" strokeWidth={2} />
          Removed
        </Button>
      );
    case "joinSheet":
      return (
        <Button size={size} fullWidth={size === "lg"} onClick={() => open()}>
          <Icon name="plus" className="h-4.5 w-4.5" strokeWidth={2.25} />
          Join
        </Button>
      );
    case "joinOneTap":
      return (
        <Button size={size} fullWidth={size === "lg"} loading={joining} loadingLabel="Loading…" onClick={joinFree}>
          <Icon name="plus" className="h-4.5 w-4.5" strokeWidth={2.25} />
          Join
        </Button>
      );
  }
}

/**
 * The second button of iOS's pair (`MainClubView.swift:82,104,173`): "Invite" from inside the club,
 * "Share" from outside it. Both open the same sheet with the same link.
 */
function ShareButton({ member }: { member: boolean }) {
  const { club } = useClubMembership();
  const [sharing, setSharing] = useState(false);
  return (
    <>
      <Button variant="secondary" size="lg" fullWidth onClick={() => setSharing(true)}>
        <Icon name={member ? "user-plus" : "share"} className="h-4.5 w-4.5" strokeWidth={2} />
        {member ? "Invite" : "Share"}
      </Button>
      {sharing && (
        <ShareSheet title="Share club" url={shareUrl("club", club.id)} onClose={() => setSharing(false)} />
      )}
    </>
  );
}

/** Under the club title. */
export function ClubActions() {
  const action = useClubAction();
  const { club, joinError, status } = useClubMembership();
  return (
    <div className="flex flex-col gap-3">
      {/* iOS's two half-width buttons; the skeleton stands alone, so nothing shifts when it lands. */}
      {action.kind === "loading" ? (
        <ActionButton action={action} size="lg" />
      ) : (
        <div className="flex items-stretch gap-3">
          <div className="flex-1">
            <ActionButton action={action} size="lg" />
          </div>
          <div className="flex-1">
            <ShareButton member={status?.currentUserStatus === "PARTICIPATING"} />
          </div>
        </div>
      )}
      {/* iOS writes this as a bare caption under the button; 3.4 made it the shared removed notice,
          which says what happened as well as what to do about it. */}
      {action.kind === "removed" && <RemovedNotice message={CLUB_REMOVED_MESSAGE} />}
      {joinError && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-center text-sm text-red-300">
          {joinError}
        </p>
      )}
      {club.membersCount > 1 && (
        <p className="text-center text-sm text-fg-muted">
          <span className="font-semibold text-fg">{club.membersCount.toLocaleString()}</span> members
        </p>
      )}
    </div>
  );
}

/** The mobile bar pinned to the bottom of the club page. Shown by viewport, not user agent. */
export function ClubStickyBar() {
  const action = useClubMembership();
  const current = useClubAction();
  return (
    <div className="fixed inset-x-0 bottom-(--tab-bar-height) z-40 border-t border-hairline bg-canvas/95 backdrop-blur-md md:hidden">
      <div className="mx-auto flex w-full max-w-300 items-center gap-3 px-6 pt-3 pb-[max(1rem,calc(env(safe-area-inset-bottom)-var(--tab-bar-height)))]">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-fg">{action.club.title}</span>
          <span className="text-xs text-fg-muted">
            <span className="font-semibold text-fg">{action.club.membersCount.toLocaleString()}</span> members
          </span>
        </div>
        <div className="ml-auto shrink-0">
          <ActionButton action={current} size="md" />
        </div>
      </div>
    </div>
  );
}
