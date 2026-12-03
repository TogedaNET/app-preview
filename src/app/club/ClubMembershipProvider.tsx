"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { clubsApi } from "~/lib/app-api/clubs";
import { participationApi } from "~/lib/app-api/participation";
import type { ClubStatusResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import { banMessage } from "~/lib/app-api/errors";
import AuthModal from "../components/AuthModal";
import { useAuth } from "~/lib/session/AuthContext";
import { MembershipSheet, type MembershipSheetContext } from "../components/membership/MembershipSheet";
import type { PublicClub } from "../components/membership/parts";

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

/** A sign-in saved in this browser that AuthProvider is about to restore. */
function hasSavedToken(): boolean {
  try {
    return Boolean(localStorage.getItem("togeda_token"));
  } catch {
    return false;
  }
}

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
  const { token, isAuthenticated } = useAuth();
  const [status, setStatus] = useState<ClubStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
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
  /** The token the current status belongs to: set when its fetch finishes, even if it failed. */
  const [statusFor, setStatusFor] = useState<string | null>(null);

  // The viewer's standing in the club, after the token is known.
  useEffect(() => {
    if (!isAuthenticated || !token) {
      setStatus(null);
      return;
    }
    let cancelled = false;
    setStatusLoading(true);
    clubsApi
      .getClubStatus(token, club.id)
      .then((res) => {
        if (!cancelled) setStatus(res.ok ? res.data : null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (cancelled) return;
        setStatusLoading(false);
        setStatusFor(token);
      });
    return () => {
      cancelled = true;
    };
  }, [club.id, isAuthenticated, token, statusKey]);

  const onChanged = useCallback(() => {
    setStatusKey((k) => k + 1);
    router.refresh();
  }, [router]);

  const isTierMember = status?.currentUserStatus === "PARTICIPATING" && status.hasTiers;
  /** This viewer's status has been asked for (it may have failed: then they count as not a member). */
  const statusReady = isAuthenticated && token !== null && statusFor === token && !statusLoading;

  const openNow = useCallback(
    (preselectTierId: string | null) => {
      setSheet({ kind: "club", open: isTierMember ? "manager" : "join", preselectTierId });
    },
    [isTierMember],
  );

  /** Signed out, sign-in comes first; the sheet opens once the viewer is known. */
  const open = useCallback(
    (preselectTierId?: string | null) => {
      if (!token) {
        setPending({ kind: "open", preselectTierId: preselectTierId ?? null });
        setShowAuth(true);
        return;
      }
      openNow(preselectTierId ?? null);
    },
    [token, openNow],
  );

  const join = useCallback(
    async (withToken: string) => {
      setJoining(true);
      setJoinError(null);
      try {
        const res = await participationApi.join(withToken, { type: "club", id: club.id });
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
    if (!token) {
      setPending({ kind: "join" });
      setShowAuth(true);
      return;
    }
    void join(token);
  }, [token, join]);

  // Signed in: once the sign-in window closes and this viewer's status is known, do what they pressed.
  // Closed without signing in: forget it.
  useEffect(() => {
    if (showAuth || !pending) return;
    if (!isAuthenticated || !token) {
      setPending(null);
      return;
    }
    if (!statusReady) return;
    const action = pending;
    setPending(null);
    if (action.kind === "join") void join(token);
    else if (action.kind === "open") openNow(action.preselectTierId);
    else setSheet({ kind: "club", open: "priceChange", priceChangeTierId: action.tierId });
  }, [showAuth, pending, isAuthenticated, token, statusReady, join, openNow]);

  // The saved sign-in is restored after the first render. Give it a moment before treating the
  // visitor as signed out (an expired token that can't be refreshed never signs in).
  const [authSettled, setAuthSettled] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAuthSettled(true), 1500);
    return () => clearTimeout(id);
  }, []);

  // URL triggers run once, after the status is known (signed in) or once sign-in has settled (signed out).
  const handledTrigger = useRef(false);
  useEffect(() => {
    if (!trigger || handledTrigger.current) return;
    if (!isAuthenticated && !authSettled && hasSavedToken()) return;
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
  }, [trigger, isAuthenticated, authSettled, statusReady, open, router, pathname, club.id]);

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
