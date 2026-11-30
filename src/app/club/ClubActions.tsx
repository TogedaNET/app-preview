"use client";

import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { Skeleton } from "../components/ui/Skeleton";
import { CLUB_REMOVED_MESSAGE } from "~/lib/club-membership/entry";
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

/** Under the club title. */
export function ClubActions() {
  const action = useClubAction();
  const { club, joinError } = useClubMembership();
  return (
    <div className="flex flex-col gap-3">
      <ActionButton action={action} size="lg" />
      {action.kind === "removed" && <p className="text-center text-sm text-stone-400">{CLUB_REMOVED_MESSAGE}</p>}
      {joinError && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-center text-sm text-red-300">
          {joinError}
        </p>
      )}
      {club.membersCount > 1 && (
        <p className="text-center text-sm text-stone-400">
          <span className="font-semibold text-white">{club.membersCount.toLocaleString()}</span> members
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
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-stone-950/95 backdrop-blur-md md:hidden">
      <div className="mx-auto flex w-full max-w-300 items-center gap-3 px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-white">{action.club.title}</span>
          <span className="text-xs text-stone-400">
            <span className="font-semibold text-white">{action.club.membersCount.toLocaleString()}</span> members
          </span>
        </div>
        <div className="ml-auto shrink-0">
          <ActionButton action={current} size="md" />
        </div>
      </div>
    </div>
  );
}
