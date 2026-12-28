"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { EventTicket, PostFees } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types/events";
import { banMessage, isAccountBlocked } from "~/lib/app-api/errors";
import { currencySymbol } from "~/lib/format/money";
import { usePageStack } from "~/hooks/usePageStack";
import { planFrom } from "../logic/plan";
import { isTicketed } from "~/features/tickets/logic/ticketing";
import { type JoinPage, type JoinStep, isRemoved, outcomeAfter, removedMessage } from "../logic/rules";
import { type Prepared, fetchEvent } from "./prepare";
import { type CartLine, useTicketCheckout } from "./useTicketCheckout";

export type AnyFailure = { ok: false; status: number; data: { error?: string; code?: string; caseId?: string } };

/**
 * What every part of the event sheet shares (iOS EventJoinModel's state): its pages, its own copy of
 * the event (decided with when it opened), the ticket checkout, and the outcomes every action ends in.
 */
export function useEventSheetFlow({
  prepared,
  initialPage,
  onChanged,
  onJoined,
  onAccountBlocked,
}: {
  prepared: Prepared;
  initialPage: JoinPage | null;
  onChanged: (event: EventViewer) => void;
  onJoined: (event: EventViewer) => void;
  onAccountBlocked: () => void;
}) {
  const queryClient = useQueryClient();
  const postId = prepared.event.id;
  const [initial] = useState(() => planFrom(prepared, initialPage));
  const [event, setEventState] = useState<EventViewer>(prepared.event);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clearError = useCallback(() => setError(null), []);
  const nav = usePageStack<JoinPage, JoinStep>(() => {
    const [first = { kind: "details" }, ...rest] = initial.stack;
    return { stack: [first, ...rest], journey: initial.journey };
  }, clearError);

  const [tickets, setTickets] = useState<EventTicket[] | null>(prepared.tickets);
  const [ticketsError, setTicketsError] = useState<string | null>(prepared.ticketsError);
  const [retryingTickets, setRetryingTickets] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  // A one-ticket event opens straight on its checkout with that ticket × 1 (R14).
  const [initialCart] = useState<CartLine[]>(() => {
    const only = prepared.tickets?.length === 1 ? prepared.tickets[0] : undefined;
    return initial.stack[0]?.kind === "checkout" && isTicketed(prepared.event) && only ? [{ ticket: only, quantity: 1 }] : [];
  });
  const checkout = useTicketCheckout(postId, initialCart);

  const [flatFees, setFlatFees] = useState<PostFees | null>(null);
  const [flatFeesFailed, setFlatFeesFailed] = useState(false);

  // Refs for what async work must read at the moment it runs.
  const eventRef = useRef(event);
  eventRef.current = event;
  const mountedRef = useRef(true);
  useEffect(() => {
    // Set on every mount: React's development mode mounts twice.
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setEvent = useCallback(
    (next: EventViewer) => {
      eventRef.current = next;
      setEventState(next);
      onChanged(next);
    },
    [onChanged],
  );

  // ── Navigation ──────────────────────────────────────────────────────────────

  /** Sets up what a step needs before it shows: a one-ticket checkout starts with that ticket × 1. */
  const prepareStep = useCallback(
    (next: JoinPage, list: EventTicket[] | null) => {
      if (next.kind === "checkout" && isTicketed(eventRef.current) && list?.length === 1 && list[0]) {
        checkout.begin([{ ticket: list[0], quantity: 1 }]);
      }
    },
    // checkout.begin is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  function push(next: JoinPage) {
    prepareStep(next, tickets);
    nav.push(next);
  }

  /** Starts over on one page; the journey stays. */
  const replaceAll = (next: JoinPage) => nav.replaceAll(next);

  // ── Shared outcomes ─────────────────────────────────────────────────────────

  /** Every finished join, free or paid: the page behind, then the welcome or the result (R24, R25). */
  function completeJoin(fresh: EventViewer, paid: boolean) {
    setEvent(fresh);
    const outcome = outcomeAfter(fresh, paid);
    if (outcome === "joined") onJoined(fresh);
    else replaceAll({ kind: "result", outcome });
  }

  /** The server refused because the user was removed and banned (R27). */
  function showRemoved(message: string) {
    setEvent({ ...eventRef.current, bannedForCurrentUser: true });
    replaceAll({ kind: "removed", message });
  }

  /** A ban gets the removed page, a blocked account signs out. True when handled. */
  function handleRefusal(res: AnyFailure): boolean {
    if (isAccountBlocked(res)) {
      onAccountBlocked();
      replaceAll({ kind: "blocked" });
      return true;
    }
    const ban = banMessage(res);
    if (ban) {
      showRemoved(ban);
      return true;
    }
    return false;
  }

  /** After a refused payment or free cart join: the removed page when the user turns out to be banned (R67). */
  async function showRemovedIfBanned() {
    const fresh = await fetchEvent(queryClient, postId);
    if (!fresh || fresh === "blocked" || !mountedRef.current) return;
    if (isRemoved(fresh, fresh.clubBannedForCurrentUser)) {
      setEvent(fresh);
      replaceAll({ kind: "removed", message: removedMessage(fresh.clubBannedForCurrentUser) });
    }
  }

  /** Re-loads the event after a call that went through; `assumed` stands in when that fails (R22). */
  async function reloadOrAssume(assumed: (e: EventViewer) => EventViewer): Promise<EventViewer> {
    const fresh = await fetchEvent(queryClient, postId);
    const next = fresh && fresh !== "blocked" ? fresh : assumed(eventRef.current);
    setEvent(next);
    return next;
  }

  return {
    queryClient,
    postId,
    event,
    eventRef,
    setEvent,
    symbol: currencySymbol(event.currency),
    busy,
    setBusy,
    error,
    setError,
    nav,
    push,
    replaceAll,
    prepareStep,
    mountedRef,
    tickets,
    setTickets,
    ticketsError,
    setTicketsError,
    retryingTickets,
    setRetryingTickets,
    quantities,
    setQuantities,
    checkout,
    flatFees,
    setFlatFees,
    flatFeesFailed,
    setFlatFeesFailed,
    completeJoin,
    showRemoved,
    handleRefusal,
    showRemovedIfBanned,
    reloadOrAssume,
  };
}

export type EventSheetFlow = ReturnType<typeof useEventSheetFlow>;
