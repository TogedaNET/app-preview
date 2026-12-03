"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { clubsApi } from "~/lib/app-api/clubs";
import { participationApi } from "~/lib/app-api/participation";
import type { ClubStatusResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import { banMessage } from "~/lib/app-api/errors";
import AuthModal from "~/features/auth/components/AuthModal";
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
  const pathname = usePathname();
  const { key: sessionKey } = useSession();
  const isAuthenticated = sessionKey !== null;
  const [status, setStatus] = useState<ClubStatusResponse | null>(null);
  // Signed in from the server render: the button waits for this viewer's status from the first paint.
  const [statusLoading, setStatusLoading] = useState(isAuthenticated);
  const [statusKey, setStatusKey] = useState(0);
  const [sheet, setSheet] = useState<SheetRequest | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [bannedByAction, setBannedByAction] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  /** What a signed-out visitor pressed; it runs once they've signed in. */
  const [pending, setPending] = useState<
    { kind: "join" } | { kind: "open"; preselectTierId: string | null } | { kind: "priceChange"; tierId: string } | null
  >(null);
  /** The session the current status belongs to: set when its fetch finishes, even if it failed. */
  const [statusFor, setStatusFor] = useState<string | null>(null);

  // The viewer's standing in the club, once someone is signed in.
  useEffect(() => {
    if (!sessionKey) {
      setStatus(null);
      return;
    }
    let cancelled = false;
    setStatusLoading(true);
    clubsApi
      .getClubStatus(club.id)
      .then((res) => {
        if (!cancelled) setStatus(res.ok ? res.data : null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (cancelled) return;
        setStatusLoading(false);
        setStatusFor(sessionKey);
      });
    return () => {
      cancelled = true;
    };
  }, [club.id, sessionKey, statusKey]);

  const onChanged = useCallback(() => {
    setStatusKey((k) => k + 1);
    router.refresh();
  }, [router]);

  const isTierMember = status?.currentUserStatus === "PARTICIPATING" && status.hasTiers;
  /** This viewer's status has been asked for (it may have failed: then they count as not a member). */
  const statusReady = isAuthenticated && statusFor === sessionKey && !statusLoading;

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
        setShowAuth(true);
        return;
      }
      openNow(preselectTierId ?? null);
    },
    [isAuthenticated, openNow],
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

  // Signed in: once the sign-in window closes and this viewer's status is known, do what they pressed.
  // Closed without signing in: forget it.
  useEffect(() => {
    if (showAuth || !pending) return;
    if (!isAuthenticated) {
      setPending(null);
      return;
    }
    if (!statusReady) return;
    const action = pending;
    setPending(null);
    if (action.kind === "join") void join();
    else if (action.kind === "open") openNow(action.preselectTierId);
    else setSheet({ kind: "club", open: "priceChange", priceChangeTierId: action.tierId });
  }, [showAuth, pending, isAuthenticated, statusReady, join, openNow]);

  // URL triggers run once: at once when signed out, after the status is known when signed in.
  const handledTrigger = useRef(false);
  useEffect(() => {
    if (!trigger || handledTrigger.current) return;
    if (isAuthenticated && !statusReady) return;
    handledTrigger.current = true;
    router.replace(`${pathname}?id=${encodeURIComponent(club.id)}`, { scroll: false });
    if (trigger.kind === "return" && isAuthenticated) setSheet({ kind: "club", open: "finish" });
    else if (trigger.kind === "priceChange") {
      if (isAuthenticated) setSheet({ kind: "club", open: "priceChange", priceChangeTierId: trigger.tierId });
      else {
        setPending({ kind: "priceChange", tierId: trigger.tierId });
        setShowAuth(true);
      }
    } else open();
  }, [trigger, isAuthenticated, statusReady, open, router, pathname, club.id]);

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
      {showAuth && <AuthModal type="club" id={club.id} onClose={() => setShowAuth(false)} />}
    </ClubMembershipContext.Provider>
  );
}
