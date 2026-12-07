"use client";

import { useEffect } from "react";
import { useHasProfile } from "~/features/auth/hooks/useHasProfile";
import { banMessage } from "~/lib/app-api/errors";
import { participationApi } from "~/lib/app-api/participation";
import { assumeJoined, assumeRequestCancelled, clubSheetEntry } from "../logic/entry";
import { type PendingAction, pageFor, viewerFromMembership, viewerFromStatus } from "../logic/sheet-model";
import { activeSubscription } from "../logic/subscription";
import { useMembershipFinish } from "./useMembershipFinish";
import type { MembershipFlow } from "./useMembershipFlow";
import { useMembershipOpening } from "./useMembershipOpening";

const SOMETHING_WRONG = "Something went wrong. Please try again.";
const COULDNT_JOIN = "Couldn't join the club. Please try again.";

/**
 * Joining from the membership sheet (iOS ClubJoinSheet and the event's membership steps): request,
 * cancel, free join, leave, and what a signed-out visitor pressed once they've signed in. Where the
 * sheet opens and finishing a tier are in their own hooks; this one returns all of it to the pages.
 */
export function useClubJoinActions(flow: MembershipFlow) {
  const { clubId, context, signedIn, nav, onChanged, onClose } = flow;
  const { replaceAll, push } = nav;
  const finish = useMembershipFinish(flow);
  const { subscribeFree, continueAfterApproval } = finish;
  const { retryClubCheck } = useMembershipOpening(flow, finish);

  // ── Sign-in, then resume ────────────────────────────────────────────────────

  const { showAuth, pending, setPending } = flow;
  // A brand-new account finishes its profile first, so the sheet never resumes underneath the
  // About-you step (Rule 33).
  const hasProfile = useHasProfile();
  useEffect(() => {
    if (showAuth || !pending) return;
    if (signedIn && hasProfile !== "yes") return;
    const action = pending;
    setPending(null);
    if (!signedIn) return;
    void resume(action);
    // Runs once the sign-in panel closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAuth, pending, signedIn, hasProfile]);

  async function resume(action: PendingAction) {
    flow.setBusy(true);
    const m = await flow.load();
    flow.setBusy(false);
    onChanged();
    if (!m) {
      flow.setError(SOMETHING_WRONG);
      return;
    }
    const fresh = viewerFromMembership(m);
    // Already a member of a tier club: their place is the tier manager.
    if (fresh.currentUserStatus === "PARTICIPATING" && fresh.hasTiers && !fresh.isOwner) {
      replaceAll({ kind: "manager" }, []);
      flow.primeSelection(m);
      return;
    }
    const entry = clubSheetEntry(fresh, fresh.isOwner);
    const expected = action.kind === "request" ? "request" : action.kind === "join" ? "join" : "tiers";
    if (entry.first !== expected) {
      replaceAll(pageFor(entry.first), entry.journey);
      return;
    }
    if (action.kind === "request") await request(true);
    else if (action.kind === "join") await joinFreeClub(true);
    else {
      const tier = m.tiers.find((t) => t.id === action.tierId);
      if (!tier) return;
      flow.setSelectedTierId(tier.id);
      if (action.kind === "joinFree" && tier.monthlyPrice === 0 && !activeSubscription(m.subscription)) {
        await subscribeFree(tier);
      } else {
        push({ kind: "review", tierId: tier.id });
      }
    }
  }

  // ── Club: request, join, cancel, leave ──────────────────────────────────────

  /** `resumed`: called again after sign-in, so no second sign-in check. */
  async function request(resumed = false) {
    if (!resumed && !flow.requireAuth({ kind: "request" })) return;
    flow.setBusy(true);
    flow.setError(null);
    try {
      const res = await participationApi.join({ type: "club", id: clubId });
      if (!res.ok) {
        if (!flow.handleRefusal(res)) flow.setError(SOMETHING_WRONG);
        return;
      }
      const next = await flow.reloadViewer(assumeJoined);
      onChanged();
      if (context.kind === "event") {
        if (next.currentUserStatus === "PARTICIPATING") await continueAfterApproval();
        else replaceAll({ kind: "clubRequested" }, []);
      } else {
        replaceAll({ kind: next.currentUserStatus === "PARTICIPATING" ? "resultJoined" : "resultRequested" });
      }
    } catch {
      flow.setError(SOMETHING_WRONG);
    } finally {
      flow.setBusy(false);
    }
  }

  /** The request page's own Cancel while the request is pending: it stays open. */
  async function cancelPendingRequest() {
    if (!signedIn) return;
    flow.setBusy(true);
    flow.setError(null);
    try {
      const res = await participationApi.cancelJoin({ type: "club", id: clubId });
      if (!res.ok) {
        flow.setError((context.kind === "event" ? banMessage(res) : null) ?? SOMETHING_WRONG);
        return;
      }
      await flow.reloadViewer(assumeRequestCancelled);
      onChanged();
    } catch {
      flow.setError(SOMETHING_WRONG);
    } finally {
      flow.setBusy(false);
    }
  }

  /** Picks up an approval that came in since the sheet opened. Quiet: no errors. */
  async function recheckApproval() {
    if (!signedIn) return;
    const status = await flow.readStatus();
    if (!status || !flow.mountedRef.current) return;
    const next = viewerFromStatus(status);
    flow.setViewer(next);
    if (next.currentUserStatus !== "PARTICIPATING") return;
    onChanged();
    if (context.kind === "event") await continueAfterApproval();
    else replaceAll({ kind: "resultJoined" });
  }

  // The request page re-checks each time it shows (R72), and once more after a sign-in.
  const requestShown = nav.page.kind === "request";
  useEffect(() => {
    if (requestShown) void recheckApproval();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestShown, signedIn]);

  async function joinFreeClub(resumed = false) {
    if (!resumed && !flow.requireAuth({ kind: "join" })) return;
    flow.setBusy(true);
    flow.setError(null);
    try {
      const res = await participationApi.join({ type: "club", id: clubId });
      if (!res.ok) {
        if (!flow.handleRefusal(res)) flow.setError(COULDNT_JOIN);
        return;
      }
      await flow.reloadViewer(assumeJoined);
      onChanged();
      replaceAll({ kind: "resultJoined" });
    } catch {
      flow.setError(COULDNT_JOIN);
    } finally {
      flow.setBusy(false);
    }
  }

  /** The leave and cancel pages close even when the call fails (R73). */
  async function leaveOrCancel(kind: "leave" | "cancel") {
    if (!signedIn) return;
    flow.setBusy(true);
    try {
      const res =
        kind === "leave"
          ? await participationApi.leave({ type: "club", id: clubId })
          : await participationApi.cancelJoin({ type: "club", id: clubId });
      if (res.ok) onChanged();
    } catch {
      // closes anyway
    } finally {
      flow.setBusy(false);
      onClose();
    }
  }

  return {
    request,
    cancelPendingRequest,
    joinFreeClub,
    leaveOrCancel,
    subscribeFree,
    finishEventMembership: finish.finishEventMembership,
    onCheckoutCompleted: finish.onCheckoutCompleted,
    retryClubCheck,
  };
}

export type ClubJoinActions = ReturnType<typeof useClubJoinActions>;
