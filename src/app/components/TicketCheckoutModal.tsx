"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadStripe, type StripeError } from "@stripe/stripe-js";
import type {
  Currency,
  EventStatus,
  EventTicket,
  StripePaymentSheet,
  TicketCartItem,
  TicketFeeResponse,
} from "~/lib/api";
import {
  FeeRow,
  ModalSheet,
  PaymentFinePrint,
  Spinner,
  StripeCheckout,
  friendlyPaymentError,
  paymentIntentIdFromSecret,
} from "./payment/StripeCheckout";

// Checkout for an event that sells ticket types (multi-ticketing, backend develop `7def9b0`).
//
//   Step 1 "select": pick quantities per ticket type (+ optional promo code). Every change is
//   re-quoted by POST /posts/{id}/tickets/cart/fees, so the numbers shown are the backend's.
//   Step 2 "pay": POST …/get-payment-sheet/{id}/tickets/cart holds the seats (~5 min) and returns a
//   PaymentIntent on the organizer's connected account; Stripe Elements confirms it.
//
// Leaving step 2 without paying (Back, close, Esc, tab close) releases the hold straight away so the
// seats go back on sale; the backend would otherwise free them only when the hold expires.

const MAX_PER_TYPE = 10; // backend EventTicketService.MAX_UNITS_PER_PURCHASE
const QUOTE_DEBOUNCE_MS = 300;

interface Props {
  postId: string;
  currency: Currency;
  token: string;
  ownerPaysStripeFee?: boolean;
  status?: EventStatus;
  allowJoinAfterStart?: boolean;
  count?: number;
  maximumPeople?: number;
  askToJoin?: boolean;
  onSuccess: () => void;
  onClose: () => void;
}

type ApiErrorBody = { error?: string; errorCode?: string };

class CheckoutError extends Error {
  constructor(message: string, readonly errorCode?: string) {
    super(message);
  }
}

function membershipMessage(errorCode?: string): string | null {
  if (errorCode === "CLUB_MEMBERSHIP_REQUIRED") {
    return "This event is for club members only. Join the club in the Togeda app to get tickets.";
  }
  if (errorCode === "TIER_SUBSCRIPTION_REQUIRED") {
    return "Tickets for this event are for club members with a membership tier. Subscribe in the Togeda app to get tickets.";
  }
  return null;
}

async function postJson<T>(url: string, token: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as T & ApiErrorBody;
  if (!res.ok) {
    throw new CheckoutError(
      membershipMessage(data.errorCode) ?? data.error ?? "Something went wrong. Please try again.",
      data.errorCode,
    );
  }
  return data;
}

function money(symbol: string, amount: number) {
  return `${symbol}${amount.toFixed(2)}`;
}

function formatSaleDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Why a ticket type can't be bought right now, or null when it can. */
export function ticketUnavailableReason(t: EventTicket, now = Date.now()): string | null {
  if (t.soldOut || (t.remaining != null && t.remaining <= 0)) return "Sold out";
  if (t.onSale) return null;
  if (t.salesStartDate && new Date(t.salesStartDate).getTime() > now) {
    return `On sale ${formatSaleDate(t.salesStartDate)}`;
  }
  if (t.salesEndDate && new Date(t.salesEndDate).getTime() <= now) return "Sales ended";
  return "Not on sale";
}

// ── Quantity stepper ──────────────────────────────────────────────────────────

function Stepper({
  value,
  max,
  onChange,
  label,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
}) {
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-lg leading-none text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30";
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={btn} aria-label={`Remove one ${label}`} disabled={value <= 0} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className="w-5 text-center text-sm font-semibold tabular-nums text-white" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} aria-label={`Add one ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────

export default function TicketCheckoutModal({
  postId,
  currency,
  token,
  ownerPaysStripeFee,
  status,
  allowJoinAfterStart,
  count,
  maximumPeople,
  askToJoin,
  onSuccess,
  onClose,
}: Props) {
  const symbol = currency?.symbol ?? "";
  const hostAbsorbsFees = ownerPaysStripeFee === true;

  const [step, setStep] = useState<"select" | "pay">("select");
  const [blockedReason, setBlockedReason] = useState<"policy" | "full" | "ended" | null>(() => {
    if (status === "HAS_ENDED") return "ended";
    if (status === "HAS_STARTED" && allowJoinAfterStart === false) return "policy";
    if (!!maximumPeople && maximumPeople > 0 && (count ?? 0) >= maximumPeople) return "full";
    return null;
  });

  const [tickets, setTickets] = useState<EventTicket[] | null>(null);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [quote, setQuote] = useState<TicketFeeResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{
    clientSecret: string;
    paymentIntentId: string | null;
    stripePromise: ReturnType<typeof loadStripe>;
  } | null>(null);

  // ── Hold release ────────────────────────────────────────────────────────────
  // The currently held checkout (cleared once paid or released) — read by unmount/pagehide handlers.
  const heldRef = useRef<string | null | undefined>(undefined); // undefined = nothing held
  // Read through a ref: the auth context refreshes the token while the sheet is open, and that must
  // not re-run the unmount cleanup below (which would release the seats mid-payment).
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const releaseHold = useCallback(() => {
    const held = heldRef.current;
    if (held === undefined) return;
    heldRef.current = undefined;
    const qs = new URLSearchParams({ postId });
    if (held) qs.set("paymentIntentId", held);
    // keepalive lets the request finish even if the tab is closing. Fire-and-forget: the backend
    // also cancels expired holds by itself, and releasing twice is harmless.
    void fetch(`/api/payment-sheet/hold?${qs.toString()}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${tokenRef.current}` },
      keepalive: true,
    }).catch(() => undefined);
  }, [postId]);

  useEffect(() => {
    const onPageHide = () => releaseHold();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      releaseHold(); // modal unmounted mid-checkout
    };
  }, [releaseHold]);

  const close = useCallback(() => {
    releaseHold();
    onClose();
  }, [releaseHold, onClose]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [close]);

  // ── Load: fresh event state, then the ticket types (priced for this user) ───
  const loadTickets = useCallback(async () => {
    try {
      const res = await fetch(`/api/event-tickets?postId=${encodeURIComponent(postId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => null)) as EventTicket[] | ApiErrorBody | null;
      if (!res.ok || !Array.isArray(data)) {
        throw new Error((data as ApiErrorBody | null)?.error ?? "Couldn't load tickets.");
      }
      const list = data.filter((t) => t.isActive !== false).sort((a, b) => a.sortOrder - b.sortOrder);
      setTickets(list);
      setTicketsError(null);
      // Drop quantities that no longer fit what's left.
      setQty((prev) => {
        const next: Record<string, number> = {};
        for (const t of list) {
          const q = prev[t.id] ?? 0;
          if (q > 0 && !ticketUnavailableReason(t)) next[t.id] = Math.min(q, t.remaining ?? MAX_PER_TYPE, MAX_PER_TYPE);
        }
        return next;
      });
    } catch (err) {
      setTicketsError(err instanceof Error ? err.message : "Couldn't load tickets.");
    }
  }, [postId, token]);

  useEffect(() => {
    if (blockedReason) return;
    let cancelled = false;
    void (async () => {
      const eventRes = await fetch(`/api/event-details?postId=${encodeURIComponent(postId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (eventRes?.ok) {
        const fresh = (await eventRes.json()) as {
          status: string;
          allowJoinAfterStart: boolean;
          participantsCount: number;
          maximumPeople: number;
        };
        if (cancelled) return;
        if (fresh.status === "HAS_ENDED") return setBlockedReason("ended");
        if (fresh.status === "HAS_STARTED" && fresh.allowJoinAfterStart === false) return setBlockedReason("policy");
        if (fresh.maximumPeople > 0 && fresh.participantsCount >= fresh.maximumPeople) return setBlockedReason("full");
      }
      if (!cancelled) await loadTickets();
    })();
    return () => { cancelled = true; };
    // Only on open — blockedReason changing to non-null is what this effect itself does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, token, loadTickets]);

  // ── Cart & live quote ───────────────────────────────────────────────────────
  const items: TicketCartItem[] = useMemo(
    () =>
      (tickets ?? [])
        .filter((t) => (qty[t.id] ?? 0) > 0)
        .map((t) => ({ ticketId: t.id, quantity: qty[t.id]! })),
    [tickets, qty],
  );
  const cartKey = items.map((i) => `${i.ticketId}:${i.quantity}`).join(",");
  const unitCount = items.reduce((n, i) => n + i.quantity, 0);

  const quoteSeq = useRef(0);
  useEffect(() => {
    const seq = ++quoteSeq.current;
    setQuoteError(null);
    if (items.length === 0) {
      setQuote(null);
      setQuoteLoading(false);
      return;
    }
    setQuoteLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      postJson<TicketFeeResponse>(
        "/api/ticket-cart/fees",
        token,
        { postId, items, ...(appliedPromo ? { promoCode: appliedPromo } : {}) },
        controller.signal,
      )
        .then((q) => {
          if (seq !== quoteSeq.current) return;
          setQuote(q);
          setQuoteLoading(false);
        })
        .catch((err: unknown) => {
          if (seq !== quoteSeq.current || controller.signal.aborted) return;
          const message = err instanceof Error ? err.message : "Couldn't price these tickets.";
          if (appliedPromo && /promo|code/i.test(message)) {
            // The code doesn't fit this cart (invalid, expired, or covers none of these tickets):
            // drop it and re-quote without it — the effect re-runs on appliedPromo.
            setPromoError(message);
            setAppliedPromo(null);
            return;
          }
          setQuote(null);
          setQuoteError(message);
          setQuoteLoading(false);
        });
    }, QUOTE_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `items` is captured through cartKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, appliedPromo, postId, token]);

  function setQuantity(ticketId: string, next: number) {
    setNotice(null);
    setSubmitError(null);
    setQty((prev) => ({ ...prev, [ticketId]: Math.max(0, next) }));
  }

  function applyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    if (items.length === 0) {
      setPromoError("Add a ticket first, then apply your code.");
      return;
    }
    setPromoError(null);
    setAppliedPromo(code);
  }

  function removePromo() {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError(null);
  }

  const fees = quote?.fees;
  const order = quote?.order;
  const total = fees ? (hostAbsorbsFees ? fees.postPrice : fees.totalPrice) : 0;
  const promoAccepted = !!appliedPromo && !!order?.promoCode;
  const quoteReady = !!quote && !quoteLoading && !quoteError && items.length > 0;

  // ── Continue: free join, or hold seats + open the Stripe form ───────────────
  async function handleContinue() {
    if (!quoteReady || !order || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    setNotice(null);
    const cart = { postId, items, ...(appliedPromo ? { promoCode: appliedPromo } : {}) };
    try {
      if (order.free) {
        await postJson<{ success?: boolean }>("/api/ticket-cart/join", token, cart);
        onSuccess();
        return;
      }
      const s = await postJson<StripePaymentSheet>("/api/payment-sheet/event/cart", token, cart);
      const paymentIntentId = paymentIntentIdFromSecret(s.clientSecret);
      heldRef.current = paymentIntentId;
      setSheet({
        clientSecret: s.clientSecret,
        paymentIntentId,
        stripePromise: loadStripe(s.publishableKey, { stripeAccount: s.ownerStripeAccountId }),
      });
      setStep("pay");
    } catch (err) {
      setSubmitError(friendlyPaymentError(err instanceof Error ? err.message : "Something went wrong."));
      // Stock may have moved under us — refresh what's left.
      void loadTickets();
    } finally {
      setSubmitting(false);
    }
  }

  function backToSelect(message?: string) {
    releaseHold();
    setSheet(null);
    setStep("select");
    if (message) setNotice(message);
    void loadTickets();
  }

  function handlePaid() {
    heldRef.current = undefined; // paid — the webhook turns the hold into a purchase
    onSuccess();
  }

  function handleConfirmError(error: StripeError): boolean {
    const intentStatus = error.payment_intent?.status;
    if (error.code === "payment_intent_unexpected_state" && intentStatus !== "succeeded" && intentStatus !== "processing") {
      // The hold ran out and the backend cancelled this PaymentIntent.
      backToSelect("Your seats were released because the checkout timed out. Please confirm your tickets again.");
      return true;
    }
    return false;
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  if (blockedReason) {
    const [title, message] =
      blockedReason === "policy"
        ? ["Event Ongoing", "This event has already started and is no longer accepting new participants."]
        : blockedReason === "ended"
        ? ["Event Ended", "This event has ended and ticket sales are closed."]
        : ["Sold Out", "All tickets have been sold. Check back in case someone cancels."];
    return (
      <ModalSheet title={title} subtitle="Tickets unavailable" onClose={close}>
        <div className="flex flex-col gap-6 pb-4">
          <div className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{message}</div>
          <button
            onClick={close}
            className="w-full rounded-2xl border border-white/15 py-3.5 text-sm font-semibold text-stone-300 transition-colors hover:bg-white/5"
          >
            Close
          </button>
        </div>
      </ModalSheet>
    );
  }

  const orderSummary = order && fees && (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">Order summary</p>
      <div className="space-y-2">
        {order.lines.map((line) => {
          const gross = line.originalUnitPrice * line.quantity;
          const reduced = line.subtotal < gross - 0.004;
          return (
            <div key={line.ticketId} className="flex items-start justify-between gap-3 text-stone-300">
              <span className="min-w-0 text-sm">
                {line.ticketName} <span className="text-stone-500">× {line.quantity}</span>
                {(line.promoted || line.discounted) && (
                  <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    {line.promoted ? "Promo" : "Member"} −{Math.round(line.discountPercentage)}%
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right text-sm">
                {reduced && <span className="mr-1.5 text-stone-500 line-through">{money(symbol, gross)}</span>}
                {money(symbol, line.subtotal)}
              </span>
            </div>
          );
        })}
        {order.tierDiscount && order.tierDiscount.discountAmount > 0 && (
          <p className="text-xs text-emerald-300">
            {order.tierDiscount.tierName ? `${order.tierDiscount.tierName} member` : "Member"} discount on one ticket: −
            {money(symbol, order.tierDiscount.discountAmount)}
          </p>
        )}
        {order.promoCode && order.promoCode.discountAmount > 0 && (
          <p className="text-xs text-emerald-300">
            Promo {order.promoCode.code}: −{money(symbol, order.promoCode.discountAmount)}
          </p>
        )}
        <FeeRow label="Service fee" amount={hostAbsorbsFees ? 0 : fees.stripeFee + fees.togedaFee} symbol={symbol} />
        {hostAbsorbsFees && <p className="text-xs text-stone-500">Service fee covered by the host</p>}
        <div className="mt-2 border-t border-white/10 pt-2">
          <FeeRow label="Total" amount={total} symbol={symbol} bold />
        </div>
      </div>
    </div>
  );

  // Step 2 — pay
  if (step === "pay" && sheet && order) {
    return (
      <ModalSheet
        title="Complete your payment"
        subtitle={`${unitCount} ticket${unitCount === 1 ? "" : "s"} · seats held for a few minutes`}
        onClose={close}
      >
        <div className="mb-5">{orderSummary}</div>
        {askToJoin && (
          <div className="mb-4 rounded-xl bg-white/5 px-4 py-3 text-sm text-stone-400">
            The organizer approves requests for this event. Your payment is authorised now and only taken if they accept.
          </div>
        )}
        <StripeCheckout
          stripePromise={sheet.stripePromise}
          clientSecret={sheet.clientSecret}
          totalAmount={total}
          currencySymbol={symbol}
          payLabel={askToJoin ? `Request · ${money(symbol, total)}` : `Pay ${money(symbol, total)}`}
          cancelLabel="Back"
          onSuccess={handlePaid}
          onCancel={() => backToSelect()}
          onConfirmError={handleConfirmError}
        />
        <PaymentFinePrint />
      </ModalSheet>
    );
  }

  // Step 1 — select
  const continueLabel = !order
    ? "Select tickets"
    : order.free
    ? askToJoin ? "Request to join · Free" : "Get tickets · Free"
    : `Continue · ${money(symbol, total)}`;

  return (
    <ModalSheet
      title="Choose tickets"
      subtitle={askToJoin ? "The organizer approves each request" : "Pick a ticket type and how many"}
      onClose={close}
      footer={
        <>
          {submitError && (
            <div className="mb-3 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{submitError}</div>
          )}
          <button
            type="button"
            onClick={() => void handleContinue()}
            disabled={!quoteReady || submitting}
            className="w-full rounded-2xl bg-white py-3.5 text-sm font-bold text-stone-900 transition-all hover:bg-stone-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting || (quoteLoading && items.length > 0) ? (
              <span className="flex items-center justify-center gap-2">
                <Spinner />
                {submitting ? "Holding your seats…" : "Updating price…"}
              </span>
            ) : (
              continueLabel
            )}
          </button>
        </>
      }
    >
      {notice && (
        <div className="mb-4 rounded-xl bg-amber-500/15 px-4 py-3 text-sm text-amber-300">{notice}</div>
      )}
      {status === "HAS_STARTED" && (
        <div className="mb-4 rounded-xl bg-amber-500/15 px-4 py-3 text-sm text-amber-300">
          This event has already started, but you&apos;re still welcome to join.
        </div>
      )}

      {/* Ticket types */}
      {!tickets && !ticketsError && (
        <div className="flex items-center justify-center py-10 text-stone-400">
          <Spinner className="h-8 w-8" />
        </div>
      )}
      {ticketsError && (
        <div className="mb-4 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{ticketsError}</div>
      )}
      {tickets?.length === 0 && (
        <div className="mb-4 rounded-xl bg-white/5 px-4 py-3 text-sm text-stone-400">
          No tickets are on sale for this event right now.
        </div>
      )}
      {tickets && tickets.length > 0 && (
        <ul className="mb-5 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
          {tickets.map((t) => {
            const unavailable = ticketUnavailableReason(t);
            const max = Math.min(MAX_PER_TYPE, t.remaining ?? MAX_PER_TYPE);
            const memberPrice = t.discountedPrice < t.price - 0.004;
            const lowStock = !unavailable && t.remaining != null && t.remaining <= 10;
            return (
              <li key={t.id} className={`flex items-center gap-3 px-4 py-3.5 ${unavailable ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">{t.name}</p>
                  {t.description && <p className="mt-0.5 text-xs text-stone-400">{t.description}</p>}
                  <p className="mt-1 text-sm text-stone-200">
                    {memberPrice ? (
                      <>
                        <span className="mr-1.5 text-stone-500 line-through">{money(symbol, t.price)}</span>
                        {money(symbol, t.discountedPrice)}
                        <span className="ml-1.5 text-xs text-emerald-300">member price</span>
                      </>
                    ) : (
                      money(symbol, t.price)
                    )}
                  </p>
                  {(unavailable ?? lowStock) && (
                    <p className={`mt-0.5 text-xs ${unavailable ? "text-stone-400" : "text-amber-300"}`}>
                      {unavailable ?? `Only ${t.remaining} left`}
                    </p>
                  )}
                </div>
                {unavailable ? null : (
                  <Stepper
                    label={t.name}
                    value={qty[t.id] ?? 0}
                    max={max}
                    onChange={(n) => setQuantity(t.id, Math.min(n, max))}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Promo code */}
      {tickets && tickets.length > 0 && (
        <div className="mb-5">
          {appliedPromo ? (
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                promoAccepted ? "border-emerald-500/30 bg-emerald-500/10" : "border-white/10 bg-white/5"
              }`}
            >
              <span className={`truncate text-sm font-semibold ${promoAccepted ? "text-emerald-300" : "text-stone-300"}`}>
                {promoAccepted ? `${appliedPromo} applied` : `Checking ${appliedPromo}…`}
              </span>
              <button
                type="button"
                onClick={removePromo}
                className="shrink-0 text-xs font-medium text-stone-400 transition-colors hover:text-stone-200"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                value={promoInput}
                onChange={(e) => { setPromoInput(e.target.value); if (promoError) setPromoError(null); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(); } }}
                placeholder="Promo code"
                aria-label="Promo code"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={32}
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-stone-800 px-4 py-3 text-sm uppercase text-white placeholder:normal-case placeholder:text-stone-500 focus:border-white/30 focus:outline-none"
              />
              <button
                type="button"
                onClick={applyPromo}
                disabled={!promoInput.trim()}
                className="shrink-0 rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-stone-200 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Apply
              </button>
            </div>
          )}
          {promoError && <p className="mt-2 text-xs text-red-300">{promoError}</p>}
        </div>
      )}

      {quoteError && (
        <div className="mb-4 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{quoteError}</div>
      )}
      {orderSummary}
      {askToJoin && (
        <p className="mt-4 text-xs text-stone-500">
          This event needs the organizer&apos;s approval. Your card is authorised when you request and only charged if
          they accept.
        </p>
      )}
      <PaymentFinePrint />
    </ModalSheet>
  );
}
