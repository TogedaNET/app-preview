"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import type { EventTicket, TicketCartItem } from "~/lib/api/types";
import { eventsApi } from "~/lib/app-api/events";
import { AppApiError, failureMessage } from "~/lib/app-api/errors";
import { readFresh } from "~/lib/query/client";
import { cartQuoteQuery } from "~/lib/query/events";
import { eventKeys } from "~/lib/query/keys";
import { normalizePromo } from "../logic/rules";

/** One ticket type the buyer picked on the list, with how many of it. */
export type CartLine = { ticket: EventTicket; quantity: number };

type Priced = { ok: true } | { ok: false; stale: true } | { ok: false; stale?: false; res: AppApiError | null };

/**
 * The ticket checkout's state (iOS EventTicketCheckoutViewModel). One request at a time: while a
 * price, payment or join call runs the inputs are locked, so Pay and Join always send exactly the
 * cart and code behind the totals on screen. A new cart starts a new checkout.
 *
 * Quotes live in the query cache under the cart and code they price. The totals on screen are the
 * quote of the last cart and code that priced; a change keeps its value only once it prices too.
 */
export function useTicketCheckout(postId: string, initialCart: CartLine[] = []) {
  const queryClient = useQueryClient();
  const [cart, setCart] = useState<CartLine[]>(initialCart);
  const [items, setItemsState] = useState<TicketCartItem[]>(() => toItems(initialCart));
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromoState] = useState<string | null>(null);
  /** The cart and code whose quote is on screen. */
  const [quoted, setQuoted] = useState<{ items: TicketCartItem[]; promoCode: string | null }>(() => ({
    items: toItems(initialCart),
    promoCode: null,
  }));
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  /** The order went through; inputs stay locked while the sheet closes. */
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Read from the cache only: the checkout asks for every quote itself, never in the background.
  const quote = useQuery({ ...cartQuoteQuery(postId, quoted.items, quoted.promoCode), enabled: false }).data ?? null;

  // The latest values for async calls, and a number per checkout so an old answer is dropped.
  const itemsRef = useRef<TicketCartItem[]>(toItems(initialCart));
  const promoRef = useRef<string | null>(null);
  const generation = useRef(0);
  const busyRef = useRef(false);

  const setItems = (next: TicketCartItem[]) => {
    itemsRef.current = next;
    setItemsState(next);
  };
  const setAppliedPromo = (next: string | null) => {
    promoRef.current = next;
    setAppliedPromoState(next);
  };
  const setBusy = (next: boolean) => {
    busyRef.current = next;
  };

  /** Starts over with this cart: any quote still loading is cancelled and every quote forgotten. */
  const restart = useCallback(
    (lines: CartLine[]) => {
      generation.current += 1;
      // Removing a query ends its read at once and drops its answer, so the new checkout's first quote is safe.
      queryClient.removeQueries({ queryKey: eventKeys.cartQuotes(postId) });
      setCart(lines);
      setItems(toItems(lines));
      setQuoted({ items: toItems(lines), promoCode: null });
      setPromoInput("");
      setPromoError(null);
      setAppliedPromo(null);
      setLoading(false);
      setSubmitting(false);
      setCompleted(false);
      setError(null);
      setBusy(false);
    },
    [queryClient, postId],
  );

  /** Starts a checkout for this cart, in list order. */
  const begin = restart;

  /** Forgets the checkout (prices were for a non-member). */
  const reset = useCallback(() => restart([]), [restart]);

  /** Asks for the quote of this cart and code; on success it is in the cache. */
  async function price(withItems: TicketCartItem[], promoCode: string | null): Promise<Priced> {
    const gen = generation.current;
    setLoading(true);
    setBusy(true);
    try {
      await readFresh(queryClient, cartQuoteQuery(postId, withItems, promoCode));
      return gen === generation.current ? { ok: true } : { ok: false, stale: true };
    } catch (err) {
      if (gen !== generation.current) return { ok: false, stale: true };
      return { ok: false, res: err instanceof AppApiError ? err : null };
    } finally {
      if (gen === generation.current) {
        setLoading(false);
        setBusy(false);
      }
    }
  }

  const message = (result: Priced, fallback: string) =>
    "res" in result && result.res ? failureMessage(result.res, fallback) : fallback;

  async function loadFees() {
    setError(null);
    const withItems = itemsRef.current;
    const promoCode = promoRef.current;
    const result = await price(withItems, promoCode);
    if (!result.ok && result.stale) return;
    setQuoted({ items: withItems, promoCode });
    if (result.ok) return;
    // No totals for a cart that didn't price, even if an older quote of it is cached.
    queryClient.removeQueries({ queryKey: cartQuoteQuery(postId, withItems, promoCode).queryKey, exact: true });
    setError(message(result, "Couldn't price your order. Please try again."));
  }

  /** Keeps the new quantity only if it prices; otherwise snaps back and shows why. */
  async function changeQuantity(ticketId: string, quantity: number) {
    const previous = itemsRef.current;
    const index = previous.findIndex((i) => i.ticketId === ticketId);
    if (busyRef.current || index < 0 || previous[index]?.quantity === quantity) return;
    const next = previous.map((i) => (i.ticketId === ticketId ? { ...i, quantity } : i));
    setItems(next);
    setError(null);
    const result = await price(next, promoRef.current);
    if (!result.ok && result.stale) return;
    if (result.ok) {
      setQuoted({ items: next, promoCode: promoRef.current });
      return;
    }
    setItems(previous);
    setError(message(result, "Couldn't update the quantity. Please try again."));
  }

  /** The fees call is also the promo validator: only a priced answer makes the code applied. */
  async function applyPromo() {
    if (busyRef.current) return;
    setPromoError(null);
    const code = normalizePromo(promoInput);
    if (!code) return;
    const result = await price(itemsRef.current, code);
    if (!result.ok && result.stale) return;
    if (result.ok) {
      setQuoted({ items: itemsRef.current, promoCode: code });
      setAppliedPromo(code);
      setError(null);
      return;
    }
    setPromoError(message(result, "Couldn't check this code. Please try again."));
  }

  async function removePromo() {
    if (busyRef.current) return;
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError(null);
    await loadFees();
  }

  /** A zero-total order joins with the cart directly. */
  async function joinFree(): Promise<{ ok: true } | { ok: false; res: { ok: false; status: number; data: { error?: string; code?: string } } | null }> {
    if (busyRef.current) return { ok: false, res: null };
    setSubmitting(true);
    setBusy(true);
    setError(null);
    let joined = false;
    try {
      const res = await eventsApi.joinWithTicketCart({
        postId,
        items: itemsRef.current,
        promoCode: promoRef.current ?? undefined,
      });
      if (res.ok) {
        joined = true;
        setCompleted(true);
        return { ok: true };
      }
      setError(failureMessage(res, "Couldn't join the event. Please try again."));
      return { ok: false, res };
    } catch {
      setError("Couldn't join the event. Please try again.");
      return { ok: false, res: null };
    } finally {
      setSubmitting(false);
      // A finished order keeps everything locked while the sheet closes.
      setBusy(joined);
    }
  }

  return {
    cart,
    items,
    promoInput,
    setPromoInput,
    promoError,
    appliedPromo,
    quote,
    loading,
    submitting,
    completed,
    error,
    isBusy: loading || submitting || completed,
    totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
    begin,
    reset,
    loadFees,
    changeQuantity,
    applyPromo,
    removePromo,
    joinFree,
    /** The paying sheet marks the order done, or shows a payment error here. */
    setSubmitting: (value: boolean) => {
      setSubmitting(value);
      setBusy(value);
    },
    setCompleted: (value: boolean) => {
      setCompleted(value);
      setBusy(value);
    },
    setError,
    /** The cart and code as they stand now (for the payment sheet). */
    current: () => ({ items: itemsRef.current, promoCode: promoRef.current }),
  };
}

const toItems = (lines: CartLine[]): TicketCartItem[] => lines.map((l) => ({ ticketId: l.ticket.id, quantity: l.quantity }));

export type TicketCheckout = ReturnType<typeof useTicketCheckout>;
