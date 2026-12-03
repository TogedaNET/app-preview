"use client";

import { useCallback, useRef, useState } from "react";
import type { EventTicket, TicketCartItem, TicketFeeResponse } from "~/lib/api/types";
import { eventsApi } from "~/lib/app-api/events";
import { failureMessage } from "~/lib/app-api/errors";
import { normalizePromo } from "~/lib/event-join/rules";

/** One ticket type the buyer picked on the list, with how many of it. */
export type CartLine = { ticket: EventTicket; quantity: number };

/**
 * The ticket checkout's state (iOS EventTicketCheckoutViewModel). One request at a time: while a
 * price, payment or join call runs the inputs are locked, so Pay and Join always send exactly the
 * cart and code behind the totals on screen. A new cart starts a new checkout.
 */
export function useTicketCheckout(postId: string, token: string | null, initialCart: CartLine[] = []) {
  const [cart, setCart] = useState<CartLine[]>(initialCart);
  const [items, setItemsState] = useState<TicketCartItem[]>(() =>
    initialCart.map((l) => ({ ticketId: l.ticket.id, quantity: l.quantity })),
  );
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromoState] = useState<string | null>(null);
  const [quote, setQuote] = useState<TicketFeeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  /** The order went through; inputs stay locked while the sheet closes. */
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The latest values for async calls, and a number per checkout so an old answer is dropped.
  const itemsRef = useRef<TicketCartItem[]>(initialCart.map((l) => ({ ticketId: l.ticket.id, quantity: l.quantity })));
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

  /** Starts a checkout for this cart, in list order. */
  const begin = useCallback((lines: CartLine[]) => {
    generation.current += 1;
    setCart(lines);
    setItems(lines.map((l) => ({ ticketId: l.ticket.id, quantity: l.quantity })));
    setPromoInput("");
    setPromoError(null);
    setAppliedPromo(null);
    setQuote(null);
    setLoading(false);
    setSubmitting(false);
    setCompleted(false);
    setError(null);
    setBusy(false);
  }, []);

  /** Forgets the checkout (prices were for a non-member). */
  const reset = useCallback(() => {
    generation.current += 1;
    setCart([]);
    setItems([]);
    setQuote(null);
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError(null);
    setError(null);
    setLoading(false);
    setSubmitting(false);
    setCompleted(false);
    setBusy(false);
  }, []);

  async function price(withItems: TicketCartItem[], promoCode: string | null) {
    if (!token) return { ok: false as const, message: null };
    const gen = generation.current;
    setLoading(true);
    setBusy(true);
    try {
      const res = await eventsApi.getTicketCartFees(token, { postId, items: withItems, promoCode: promoCode ?? undefined });
      if (gen !== generation.current) return { ok: false as const, stale: true, message: null };
      return res.ok ? { ok: true as const, quote: res.data } : { ok: false as const, res };
    } catch {
      return { ok: false as const, message: null };
    } finally {
      if (gen === generation.current) {
        setLoading(false);
        setBusy(false);
      }
    }
  }

  async function loadFees() {
    setError(null);
    const result = await price(itemsRef.current, promoRef.current);
    if ("stale" in result && result.stale) return;
    if (result.ok) {
      setQuote(result.quote);
      return;
    }
    setQuote(null);
    setError("res" in result && result.res ? failureMessage(result.res, "Couldn't price your order. Please try again.") : "Couldn't price your order. Please try again.");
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
    if ("stale" in result && result.stale) return;
    if (result.ok) {
      setQuote(result.quote);
      return;
    }
    setItems(previous);
    setError("res" in result && result.res ? failureMessage(result.res, "Couldn't update the quantity. Please try again.") : "Couldn't update the quantity. Please try again.");
  }

  /** The fees call is also the promo validator: only a priced answer makes the code applied. */
  async function applyPromo() {
    if (busyRef.current) return;
    setPromoError(null);
    const code = normalizePromo(promoInput);
    if (!code) return;
    const result = await price(itemsRef.current, code);
    if ("stale" in result && result.stale) return;
    if (result.ok) {
      setQuote(result.quote);
      setAppliedPromo(code);
      setError(null);
      return;
    }
    setPromoError("res" in result && result.res ? failureMessage(result.res, "Couldn't check this code. Please try again.") : "Couldn't check this code. Please try again.");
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
    if (!token || busyRef.current) return { ok: false, res: null };
    setSubmitting(true);
    setBusy(true);
    setError(null);
    let joined = false;
    try {
      const res = await eventsApi.joinWithTicketCart(token, {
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

export type TicketCheckout = ReturnType<typeof useTicketCheckout>;
