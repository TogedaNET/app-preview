"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { eventsApi } from "~/lib/app-api/events";

type Hold = { paymentIntentId: string; requestedAt: number };

/**
 * The seats a ticket checkout holds while its card form is open (R65, R66). They go back once, on
 * back, close, Escape, unmount or the tab closing (`pagehide`, with keepalive), but never while a
 * payment is being confirmed.
 */
export function useSeatHold(postId: string) {
  const holdRef = useRef<Hold | null>(null);
  const confirmingRef = useRef(false);

  /** Gives the held seats back now, once, unless a payment is being confirmed. Fire and forget. */
  const release = useCallback(() => {
    const hold = holdRef.current;
    if (!hold || confirmingRef.current) return;
    holdRef.current = null;
    void eventsApi.releaseCheckoutHold(postId, hold.paymentIntentId).catch(() => undefined);
  }, [postId]);

  useEffect(() => {
    window.addEventListener("pagehide", release);
    return () => {
      window.removeEventListener("pagehide", release);
      release();
    };
  }, [release]);

  return useMemo(
    () => ({
      release,
      /** The checkout's PaymentIntent holds the seats from now (null: nothing to give back). */
      set: (hold: Hold | null) => {
        holdRef.current = hold;
      },
      isHeld: () => holdRef.current !== null,
      /** While Stripe confirms the payment, the seats are kept. */
      confirming: () => confirmingRef.current,
      setConfirming: (value: boolean) => {
        confirmingRef.current = value;
      },
    }),
    [release],
  );
}

export type SeatHold = ReturnType<typeof useSeatHold>;
