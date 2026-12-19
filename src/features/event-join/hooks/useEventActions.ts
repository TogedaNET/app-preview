"use client";

import { useCallback, useRef } from "react";
import type { EventTicket } from "~/lib/api/types";
import { eventsApi } from "~/lib/app-api/events";
import { failureMessage, isAccountBlocked } from "~/lib/app-api/errors";
import { participationApi } from "~/lib/app-api/participation";
import type { EventViewer } from "~/lib/app-api/types/events";
import { readFresh } from "~/lib/query/client";
import { postFeesQuery } from "~/lib/query/events";
import type { ArrivalResult } from "../logic/arrival";
import {
  type JoinStep,
  assumeJoined,
  assumeLeft,
  assumeRequestCancelled,
  assumeStartedOrEnded,
  blockedReason,
  eventSteps,
} from "../logic/rules";
import { isTicketed } from "~/features/tickets/logic/ticketing";
import { fetchEvent, loadTickets, refreshAfterPayment } from "./prepare";
import type { CartLine } from "./useTicketCheckout";
import type { AnyFailure, EventSheetFlow } from "./useEventSheetFlow";

const MEMBERSHIP_STEPS: ReadonlySet<JoinStep> = new Set(["clubRequest", "tiers", "review"]);

/**
 * The event sheet's actions apart from paying: join, request, waitlist (R21–R23), tickets (R44),
 * a free cart, continuing after a membership (R80, R81), and leave, cancel, check in and the host's
 * start, stop and delete (R29–R35).
 */
export function useEventActions(
  flow: EventSheetFlow,
  {
    onClose,
    onDeleted,
    onChanged,
    checkArrival,
  }: {
    onClose: () => void;
    onDeleted: () => void;
    onChanged: (event: EventViewer) => void;
    checkArrival: () => Promise<ArrivalResult>;
  },
) {
  const { queryClient, postId, eventRef, checkout, nav } = flow;

  async function join() {
    flow.setBusy(true);
    flow.setError(null);
    try {
      const res = await participationApi.join({ type: "event", id: postId });
      if (!res.ok) {
        if (!flow.handleRefusal(res)) flow.setError(failureMessage(res, "Couldn't join the event. Please try again."));
        return;
      }
      const fresh = await flow.reloadOrAssume(assumeJoined);
      flow.completeJoin(fresh, false);
    } catch {
      flow.setError("Couldn't join the event. Please try again.");
    } finally {
      flow.setBusy(false);
    }
  }

  // ── Tickets ─────────────────────────────────────────────────────────────────

  function continueToCheckout(cart: CartLine[]) {
    checkout.begin(cart);
    if (nav.page.kind !== "checkout") flow.push({ kind: "checkout" });
  }

  /** Retries a failed ticket load. A single ticket type then skips the list (R44). */
  async function retryTickets() {
    flow.setRetryingTickets(true);
    flow.setTicketsError(null);
    const result = await loadTickets(queryClient, postId);
    flow.setRetryingTickets(false);
    flow.setTickets(result.tickets);
    flow.setTicketsError(result.error);
    if (result.tickets?.length === 1) {
      nav.setJourney((journey) => [...journey.slice(0, journey.indexOf("tickets")), "checkout"]);
      flow.prepareStep({ kind: "checkout" }, result.tickets);
      flow.replaceAll({ kind: "checkout" });
    }
  }

  async function joinTicketsForFree() {
    flow.setBusy(true);
    try {
      const result = await checkout.joinFree();
      if (!result.ok) {
        if (result.res && isAccountBlocked(result.res)) {
          flow.handleRefusal(result.res);
          return;
        }
        await flow.showRemovedIfBanned();
        return;
      }
      const fresh = await refreshAfterPayment(queryClient, postId, eventRef.current);
      flow.completeJoin(fresh, false);
    } finally {
      flow.setBusy(false);
    }
  }

  async function loadFlatFees() {
    flow.setFlatFeesFailed(false);
    try {
      flow.setFlatFees(await readFresh(queryClient, postFeesQuery(postId)));
    } catch {
      flow.setFlatFeesFailed(true);
    }
  }

  // ── Members-only (R80, R81) ─────────────────────────────────────────────────

  /** The tier counts now: reload the event (its prices changed) and continue with its own steps. */
  async function continueAfterMembership() {
    flow.setBusy(true);
    const fresh = await fetchEvent(queryClient, postId);
    const next = fresh && fresh !== "blocked" ? fresh : eventRef.current;
    flow.setEvent(next);
    checkout.reset();
    flow.setQuantities({});
    flow.setFlatFees(null);
    flow.setFlatFeesFailed(false);
    let list: EventTicket[] | null = null;
    if (isTicketed(next)) {
      const result = await loadTickets(queryClient, postId);
      list = result.tickets;
      flow.setTickets(result.tickets);
      flow.setTicketsError(result.error);
    }
    flow.setBusy(false);
    const remaining: JoinStep[] = blockedReason(next, new Date()) ? ["details"] : eventSteps(next, list?.length ?? null);
    const first = remaining[0] ?? "details";
    nav.setJourney((journey) => [...journey.filter((s) => MEMBERSHIP_STEPS.has(s)), ...remaining]);
    flow.prepareStep({ kind: first }, list);
    // Finished steps aren't revisited, e.g. a membership that's already paid for.
    flow.replaceAll({ kind: first });
  }

  // The embedded membership steps keep these two for their whole life.
  const readyRef = useRef(continueAfterMembership);
  readyRef.current = continueAfterMembership;
  const onMembershipReady = useCallback(() => void readyRef.current(), []);
  const onMembershipChanged = useCallback(() => onChanged(eventRef.current), [onChanged, eventRef]);

  // ── Leave, cancel, check in, host (R29–R35) ─────────────────────────────────

  async function runAndClose(call: () => Promise<{ ok: true } | AnyFailure>, assumed: (e: EventViewer) => EventViewer, fallback: string) {
    flow.setBusy(true);
    flow.setError(null);
    try {
      const res = await call();
      if (!res.ok) {
        if (!flow.handleRefusal(res)) flow.setError(failureMessage(res, fallback));
        return;
      }
      await flow.reloadOrAssume(assumed);
      onClose();
    } catch {
      flow.setError(fallback);
    } finally {
      flow.setBusy(false);
    }
  }

  const leave = () =>
    runAndClose(() => participationApi.leave({ type: "event", id: postId }), assumeLeft, "Couldn't leave the event. Please try again.");

  const cancelRequest = () =>
    runAndClose(
      () => participationApi.cancelJoin({ type: "event", id: postId }),
      assumeRequestCancelled,
      "Couldn't cancel your request. Please try again.",
    );

  const startOrStop = (action: "START" | "END") =>
    runAndClose(
      () => eventsApi.startOrEndEvent({ postId, action }),
      (e) => assumeStartedOrEnded(e, action),
      action === "START" ? "Couldn't start the event. Please try again." : "Couldn't stop the event. Please try again.",
    );

  async function deleteEvent() {
    flow.setBusy(true);
    flow.setError(null);
    try {
      const res = await eventsApi.deleteEvent(postId);
      if (!res.ok) {
        flow.setError(failureMessage(res, "Couldn't delete the event. Please try again."));
        return;
      }
      onDeleted();
    } catch {
      flow.setError("Couldn't delete the event");
    } finally {
      flow.setBusy(false);
    }
  }

  async function confirmArrival(): Promise<ArrivalResult> {
    const result = await checkArrival();
    if (result.kind === "confirmed") flow.setEvent({ ...eventRef.current, currentUserArrivalStatus: "ARRIVED" });
    return result;
  }

  return {
    join,
    continueToCheckout,
    retryTickets,
    joinTicketsForFree,
    loadFlatFees,
    onMembershipReady,
    onMembershipChanged,
    leave,
    cancelRequest,
    startOrStop,
    deleteEvent,
    confirmArrival,
  };
}

export type EventActions = ReturnType<typeof useEventActions>;
