"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { participationApi } from "~/lib/app-api/participation";
import { STRIPE_RETURN_PARAMS, withoutParams } from "~/lib/links/urls";
import { clubStatusQuery } from "~/lib/query/clubs";
import type { ClubStatusResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import { banMessage } from "~/lib/app-api/errors";
import { AuthDialog } from "~/features/auth/components/AuthDialog";
import { useHasProfile } from "~/features/auth/hooks/useHasProfile";
import { usePendingJoin } from "~/hooks/usePendingJoin";
import { useSession } from "~/lib/session/SessionProvider";
import { MembershipSheet, type MembershipSheetContext } from "./MembershipSheet";
import type { PublicClub } from "./parts";

/** What the page asked for in its URL: open the tiers, return from Stripe, or review a price change. */
export type ClubTrigger = { kind: "tiers" } | { kind: "return" } | { kind: "priceChange"; tierId: string } | null;

type SheetRequest = Extract<MembershipSheetContext, { kind: "club" }>;

type ClubMembershipValue = {
  club: PublicClub;
  tiers: MembershipTier[];
  /** The viewer's status; null while signed out or loading. A ban seen on join marks it banned. */
  status: ClubStatusResponse | null;
  statusLoading: boolean;
  isAuthenticated: boolean;
  /** One-tap join of a free open club (MainClubView). */
  joining: boolean;
  joinError: string | null;
  joinFree: () => void;
  /** The club sheet, or the tier manager for a member of a tier club. */
  open: (preselectTierId?: string | null) => void;
};

const ClubMembershipContext = createContext<ClubMembershipValue | null>(null);

export function useClubMembership(): ClubMembershipValue {
  const value = useContext(ClubMembershipContext);
  if (!value) throw new Error("useClubMembership must be used inside ClubMembershipProvider");
  return value;
}

/**
 * One owner for the club page's membership state: one status fetch, one sheet. The inline
 * buttons, the sticky bar and the Membership section all read it.
 */
export function ClubMembershipProvider({
  club,
  tiers,
  trigger,
  children,
}: {
  club: PublicClub;
  tiers: MembershipTier[];
  trigger: ClubTrigger;
  children: ReactNode;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { key: sessionKey } = useSession();
  const isAuthenticated = sessionKey !== null;
  // The viewer's standing in the club, once someone is signed in (prefetched by the page when it can).
  // Read again after the viewer's own actions; the sheet's re-reads and polls land here too.
  const statusQuery = useQuery({ ...clubStatusQuery(club.id), enabled: isAuthenticated });
  const status: ClubStatusResponse | null = isAuthenticated ? (statusQuery.data ?? null) : null;
  // Signed in from the server render: the button waits for this viewer's status from the first paint.
  const statusLoading = isAuthenticated && (statusQuery.isPending || statusQuery.isFetching);
  const [sheet, setSheet] = useState<SheetRequest | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [bannedByAction, setBannedByAction] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const hasProfile = useHasProfile();
  /** What a signed-out visitor pressed; it runs once they've signed in. */
  const [pending, setPending] = useState<
    { kind: "join" } | { kind: "open"; preselectTierId: string | null } | { kind: "priceChange"; tierId: string } | null
  >(null);
  /** The same request, written into the address so it survives onboarding (ticket 1.5). */
  const pendingJoin = usePendingJoin();
  const onChanged = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: clubStatusQuery(club.id).queryKey });
    router.refresh();
  }, [queryClient, club.id, router]);

  const isTierMember = status?.currentUserStatus === "PARTICIPATING" && status.hasTiers;
  /** This viewer's status has been asked for (it may have failed: then they count as not a member). */
  const statusReady = isAuthenticated && statusQuery.isFetched && !statusQuery.isFetching;

  const openNow = useCallback(
    (preselectTierId: string | null) => {
      setSheet({ kind: "club", open: isTierMember ? "manager" : "join", preselectTierId });
    },
    [isTierMember],
  );

  /** Signed out, sign-in comes first; the sheet opens once the viewer is known. */
  const open = useCallback(
    (preselectTierId?: string | null) => {
      if (!isAuthenticated) {
        setPending({ kind: "open", preselectTierId: preselectTierId ?? null });
        // A brand-new account leaves this page for /onboarding, where memory does not reach.
        pendingJoin.remember();
        setShowAuth(true);
        return;
      }
      openNow(preselectTierId ?? null);
    },
    [isAuthenticated, openNow, pendingJoin],
  );

  const join = useCallback(
    async () => {
      setJoining(true);
      setJoinError(null);
      try {
        const res = await participationApi.join({ type: "club", id: club.id });
        if (!res.ok) {
          // A ban turns the button into Removed (iOS marks the club banned). Kept locally,
          // so a status refetch that leaves bannedForCurrentUser out can't undo it.
          if (banMessage(res)) setBannedByAction(true);
          else setJoinError("Couldn't join the club. Please try again.");
          return;
        }
        onChanged();
      } catch {
        setJoinError("Couldn't join the club. Please try again.");
      } finally {
        setJoining(false);
      }
    },
    [club.id, onChanged],
  );

  const joinFree = useCallback(() => {
    if (!isAuthenticated) {
      setPending({ kind: "join" });
      setShowAuth(true);
      return;
    }
    void join();
  }, [isAuthenticated, join]);

  // Coming back from onboarding: the page is new, so the request is read from the address. Only
  // "open the sheet" travels that way — never the one-tap free join, which would otherwise complete
  // itself minutes later, on a page the person has not seen since (1.5).
  useEffect(() => {
    if (pendingJoin.wanted) setPending({ kind: "open", preselectTierId: null });
  }, [pendingJoin.wanted]);

  // Signed in: once the sign-in window closes and this viewer's status is known, do what they pressed.
  // Closed without signing in: forget it.
  useEffect(() => {
    if (showAuth || !pending) return;
    if (!isAuthenticated) {
      setPending(null);
      pendingJoin.forget();
      return;
    }
    // A brand-new account is sent to /onboarding first (1.5 Rule 34).
    if (!statusReady || hasProfile !== "yes") return;
    const action = pending;
    setPending(null);
    pendingJoin.forget();
    if (action.kind === "join") void join();
    else if (action.kind === "open") openNow(action.preselectTierId);
    else setSheet({ kind: "club", open: "priceChange", priceChangeTierId: action.tierId });
  }, [showAuth, pending, isAuthenticated, statusReady, hasProfile, join, openNow, pendingJoin]);

  // URL triggers run once: at once when signed out, after the status is known when signed in.
  const handledTrigger = useRef(false);
  useEffect(() => {
    if (!trigger || handledTrigger.current) return;
    if (isAuthenticated && !statusReady) return;
    handledTrigger.current = true;
    // Only the trigger leaves the address: a reload doesn't run it again, and a share link stays
    // one. A tier link's trigger is its path, so it opens the tiers again on reload.
    const here = window.location.pathname + window.location.search;
    const clean = withoutParams(here, ["tiers", "priceChange", ...STRIPE_RETURN_PARAMS]);
    if (clean !== here) router.replace(clean, { scroll: false });
    if (trigger.kind === "return" && isAuthenticated) setSheet({ kind: "club", open: "finish" });
    else if (trigger.kind === "priceChange") {
      if (isAuthenticated) setSheet({ kind: "club", open: "priceChange", priceChangeTierId: trigger.tierId });
      else {
        setPending({ kind: "priceChange", tierId: trigger.tierId });
        setShowAuth(true);
      }
    } else open();
  }, [trigger, isAuthenticated, statusReady, open, router]);

  return (
    <ClubMembershipContext.Provider
      value={{
        club,
        tiers,
        status: status && bannedByAction ? { ...status, bannedForCurrentUser: true } : status,
        statusLoading,
        isAuthenticated,
        joining,
        joinError,
        joinFree,
        open,
      }}
    >
      {children}
      {sheet && (
        <MembershipSheet
          key={`${sheet.open}-${sheet.preselectTierId ?? ""}`}
          clubId={club.id}
          publicClub={club}
          publicTiers={tiers}
          knownStatus={status}
          context={sheet}
          onClose={() => setSheet(null)}
          onChanged={onChanged}
        />
      )}
      {showAuth && (
        <AuthDialog onClose={() => setShowAuth(false)} onSignedIn={() => setShowAuth(false)} />
      )}
    </ClubMembershipContext.Provider>
  );
}
