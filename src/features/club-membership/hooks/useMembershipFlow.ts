"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClubMembershipResponse, ClubStatusResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import { AppApiError, banMessage, isAccountBlocked } from "~/lib/app-api/errors";
import { readFresh } from "~/lib/query/client";
import { clubMembershipQuery, clubStatusQuery } from "~/lib/query/clubs";
import { useSession } from "~/lib/session/SessionProvider";
import { usePageStack } from "~/hooks/usePageStack";
import type { ClubJoinStep } from "../logic/entry";
import {
  type Data,
  type MembershipSheetContext,
  type Page,
  type PendingAction,
  SIGNED_OUT,
  type Viewer,
  membershipLoadState,
  publicFrom,
  viewerFromMembership,
  viewerFromStatus,
} from "../logic/sheet-model";
import { activeSubscription } from "../logic/subscription";
import type { ManagerBusy } from "../components/ManagerView";
import type { PublicClub } from "../components/parts";
import type { TiersLoadState } from "../components/TiersStep";

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * What every part of the membership sheet shares (iOS ClubJoinModel's state): its pages, the viewer it
 * decides with, the membership read through the cache, busy flags and messages, and the reads and
 * outcomes every action uses.
 */
export function useMembershipFlow({
  clubId,
  publicClub,
  publicTiers,
  knownStatus,
  context,
  onClose,
  onChanged,
}: {
  clubId: string;
  publicClub: PublicClub;
  publicTiers: MembershipTier[];
  knownStatus: ClubStatusResponse | null;
  context: MembershipSheetContext;
  onClose: () => void;
  onChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const { key: sessionKey, signOut } = useSession();
  const signedIn = sessionKey !== null;
  const logout = useCallback(() => void signOut(), [signOut]);

  const [viewer, setViewer] = useState<Viewer>(() => {
    if (context.kind === "event" && context.initial) return viewerFromMembership(context.initial);
    if (knownStatus) return viewerFromStatus(knownStatus);
    return { ...SIGNED_OUT, askToJoin: publicClub.askToJoin, hasTiers: publicClub.hasTiers, membersCount: publicClub.membersCount };
  });
  // The event page only knows the club's id: its title and photo come with the membership.
  const [clubInfo, setClubInfo] = useState<PublicClub>(() =>
    context.kind === "event" && context.initial ? publicFrom(context.initial) : publicClub,
  );
  const [error, setError] = useState<string | null>(null);
  const clearError = useCallback(() => setError(null), []);
  const nav = usePageStack<Page, ClubJoinStep>(() => ({ stack: [{ kind: "loading" }], journey: [] }), clearError);
  const { replaceAll } = nav;
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stepBusy, setStepBusy] = useState(false);
  const [managerBusy, setManagerBusy] = useState<ManagerBusy>(null);
  const [finishing, setFinishing] = useState(false);
  const [message, setMessage] = useState<string | null>(() => (context.kind === "event" ? (context.initialMessage ?? null) : null));
  const [notice, setNotice] = useState<string | null>(null);
  const [adminOnlyAlert, setAdminOnlyAlert] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    // Set on every mount: React's development mode mounts twice.
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // The club, its tiers, the subscription and any price change, as the viewer. Read only when the
  // sheet asks (load below), never in the background.
  const membership = useQuery({ ...clubMembershipQuery(clubId), enabled: false });
  const data: Data | null = membership.data ?? null;
  const loadState: TiersLoadState = membershipLoadState({
    signedIn,
    data,
    fetching: membership.isFetching,
    failed: membership.isError,
  });

  const tiers = data?.tiers ?? (signedIn ? [] : publicTiers);
  const subscription = data?.subscription ?? null;
  const club: PublicClub = { ...clubInfo, membersCount: viewer.membersCount };
  const requiredTierIds = context.kind === "event" ? context.requiredTierIds : null;

  // A success message disappears on its own (iOS toast, 3.5 s).
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  // ── Reads ───────────────────────────────────────────────────────────────────

  /** Reads the membership again; only the newest read updates the viewer (each caller gets its own answer). */
  const loadSeq = useRef(0);
  const load = useCallback(
    async (settleDelay = false): Promise<ClubMembershipResponse | null> => {
      // Pending tier and cancel state can lag a moment behind the mutation's answer.
      if (settleDelay) await sleep(700);
      const seq = ++loadSeq.current;
      try {
        const m = await readFresh(queryClient, clubMembershipQuery(clubId));
        if (!mountedRef.current) return null;
        if (seq !== loadSeq.current) return m;
        setViewer(viewerFromMembership(m));
        setClubInfo(publicFrom(m));
        return m;
      } catch (err) {
        if (!mountedRef.current || seq !== loadSeq.current) return null;
        if (err instanceof AppApiError && isAccountBlocked(err)) {
          logout();
          replaceAll({ kind: "blocked" }, []);
        }
        return null;
      }
    },
    [clubId, queryClient, logout, replaceAll],
  );

  /**
   * Forgets a membership read before this sheet opened, so it never shows one that's out of date.
   * A reset keeps the entry the sheet reads from; nothing refetches, as the sheet reads only on demand.
   */
  const forgetMembership = useCallback(
    () => void queryClient.resetQueries({ queryKey: clubMembershipQuery(clubId).queryKey, exact: true }),
    [queryClient, clubId],
  );

  /** The viewer's status, fresh; the page behind follows. Null when it couldn't be read. */
  const readStatus = useCallback(async (): Promise<ClubStatusResponse | null> => {
    try {
      return await readFresh(queryClient, clubStatusQuery(clubId));
    } catch {
      return null;
    }
  }, [queryClient, clubId]);

  /** The current tier is picked while subscribed (ClubTiersListView.primeSelection). */
  const primeSelection = useCallback((m: ClubMembershipResponse | null) => {
    if (!m) return;
    if (m.club.currentUserRole === "ADMIN") {
      setSelectedTierId(null);
      return;
    }
    const active = activeSubscription(m.subscription);
    if (active) setSelectedTierId(active.tierId);
  }, []);

  /** Polls the club up to 4 times, a second apart (MembershipActions.waitForClub). */
  const pollStatus = useCallback(
    async (isDone: (s: ClubStatusResponse) => boolean): Promise<{ status: ClubStatusResponse | null; done: boolean }> => {
      let latest: ClubStatusResponse | null = null;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (attempt > 0) await sleep(1000);
        if (!mountedRef.current) break;
        const status = await readStatus();
        if (status) {
          latest = status;
          if (isDone(status)) return { status, done: true };
        }
      }
      return { status: latest, done: false };
    },
    [readStatus],
  );

  /** Re-reads the viewer after an action; when that fails, applies what the action did. */
  const reloadViewer = useCallback(
    async (assumed: (v: Viewer) => Viewer): Promise<Viewer> => {
      const status = await readStatus();
      const next = status ? viewerFromStatus(status) : assumed(viewer);
      setViewer(next);
      return next;
    },
    [readStatus, viewer],
  );

  // ── Outcomes ────────────────────────────────────────────────────────────────

  function showRemoved(text: string) {
    setViewer((v) => ({ ...v, bannedForCurrentUser: true }));
    nav.replaceAll({ kind: "removed", message: text }, []);
    onChanged();
  }

  /** A ban or a blocked account answers the same way whatever the action. True when handled. */
  function handleRefusal(res: { ok: false; status: number; data: { error?: string; code?: string; caseId?: string } }): boolean {
    const ban = banMessage(res);
    if (ban) {
      showRemoved(ban);
      return true;
    }
    if (isAccountBlocked(res)) {
      logout();
      nav.replaceAll({ kind: "blocked" }, []);
      return true;
    }
    return false;
  }

  /** Signed out, sign-in comes first; the action resumes once the sign-in window closes. */
  function requireAuth(action: PendingAction): boolean {
    if (signedIn) return true;
    setPending(action);
    setShowAuth(true);
    return false;
  }

  return {
    clubId, context, publicTiers, signedIn, onClose, onChanged, mountedRef,
    viewer, setViewer, club, data, loadState, tiers, subscription,
    allowedTierIds: requiredTierIds ? new Set(requiredTierIds) : null,
    isAdmin: viewer.currentUserRole === "ADMIN",
    nav,
    selectedTierId, setSelectedTierId,
    busy, setBusy,
    stepBusy, setStepBusy,
    managerBusy, setManagerBusy,
    finishing, setFinishing,
    error, setError,
    message, setMessage,
    notice, setNotice,
    adminOnlyAlert, setAdminOnlyAlert,
    confirmLeave, setConfirmLeave,
    showAuth, setShowAuth,
    pending, setPending,
    load, forgetMembership, readStatus, primeSelection, pollStatus, reloadViewer,
    showRemoved, handleRefusal, requireAuth,
  };
}

export type MembershipFlow = ReturnType<typeof useMembershipFlow>;
