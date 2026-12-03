"use client";

import type { StripeError, loadStripe } from "@stripe/stripe-js";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { EventTicket, PostFees, StripePaymentSheet } from "~/lib/api/types";
import { eventsApi } from "~/lib/app-api/events";
import { participationApi } from "~/lib/app-api/participation";
import type { EventViewer } from "~/lib/app-api/types/events";
import { banMessage, isAccountBlocked } from "~/lib/app-api/errors";
import { MEMBERSHIP_STILL_ACTIVATING, gateClubFromMembership } from "~/features/club-membership/logic/gate";
import type { ArrivalResult } from "../logic/arrival";
import { failureMessage } from "~/lib/app-api/errors";
import { friendlyPaymentError } from "~/features/payments/logic/errors";
import { HOLD_EXPIRED_MESSAGE, holdExpired } from "~/features/tickets/logic/hold";
import { paymentIntentIdFromSecret } from "~/features/payments/logic/intent";
import { checkoutAmount, currencySymbol } from "~/lib/format/money";
import {
  type JoinPage,
  type JoinStep,
  assumeJoined,
  assumeLeft,
  assumeRequestCancelled,
  assumeStartedOrEnded,
  blockedReason,
  eventSteps,
  hasTierGate,
  isCompactSheet,
  isRemoved,
  isTicketedEvent,
  joinSteps,
  outcomeAfter,
  pageTitle,
  payTitle,
  progress,
  removedMessage,
  sheetEntry,
} from "../logic/rules";
import { MembershipSheet } from "~/features/club-membership/components/MembershipSheet";
import { BlockedPage, RemovedPage } from "~/features/club-membership/components/SimplePages";
import { stripeFor } from "~/features/payments/components/LazyStripeCheckout";
import { SheetBody, SheetFrame, SheetHeader } from "~/components/ui/Sheet";
import { FlatCheckoutPage, PaymentPage, TicketCheckoutPage, TicketsPage } from "./checkout";
import {
  CancelRequestPage,
  ConfirmArrivalPage,
  DetailsPage,
  HostActionPage,
  HowItWorksPage,
  LeavePage,
  ResultPage,
  StatusPage,
} from "./pages";
import { type Prepared, fetchEvent, loadTickets, refreshAfterPayment } from "../hooks/prepare";
import { type CartLine, useTicketCheckout } from "../hooks/useTicketCheckout";

const MEMBERSHIP_PAGES: ReadonlySet<JoinPage["kind"]> = new Set(["clubRequest", "tiers", "review", "clubUnavailable"]);
const MEMBERSHIP_STEPS: ReadonlySet<JoinStep> = new Set(["clubRequest", "tiers", "review"]);

type Payment = {
  kind: "flat" | "tickets";
  sheet: StripePaymentSheet;
  stripePromise: ReturnType<typeof loadStripe>;
  total: number;
  payLabel: string;
  requestedAt: number;
};

type AnyFailure = { ok: false; status: number; data: { error?: string; code?: string } };

/** The page the sheet opens on and the steps it plans (iOS EventSheetEntry + planJoin). */
function planFrom(p: Prepared, initialPage: JoinPage | null): { stack: JoinPage[]; journey: JoinStep[] } {
  if (p.blocked) return { stack: [{ kind: "blocked" }], journey: [] };
  if (initialPage) return { stack: [initialPage], journey: [] };
  const now = new Date();
  const clubBanned = p.membership?.club.bannedForCurrentUser ?? p.event.clubBannedForCurrentUser;
  const entry = sheetEntry(p.event, p.event.isOwner, clubBanned, now);
  if (entry) return { stack: [entry], journey: [] };
  // Without the club its membership can't be checked; an event that can't be joined anyway still explains why.
  if (hasTierGate(p.event) && !p.membership && !blockedReason(p.event, now)) {
    return { stack: [{ kind: "clubUnavailable" }], journey: [] };
  }
  const gate = p.membership ? gateClubFromMembership(p.membership) : null;
  const journey = joinSteps(p.event, gate, p.tickets?.length ?? null, now);
  return { stack: [{ kind: journey[0] ?? "details" }], journey };
}

/**
 * The one sheet for an event (iOS EventJoinSheet + EventJoinModel): join with any club, membership,
 * ticket and payment steps; request; waitlist; cancel; leave; check in; and the host's start, stop
 * and delete. One frame stays mounted while its pages change.
 */
export function EventJoinSheet({
  token,
  prepared,
  initialPage = null,
  onClose,
  onChanged,
  onJoined,
  onDeleted,
  onAccountBlocked,
  checkArrival,
  onContactOrganizer,
  suspended = false,
}: {
  token: string;
  prepared: Prepared;
  /** Opens on this page instead of planning (back from a Stripe redirect: the result). */
  initialPage?: JoinPage | null;
  onClose: () => void;
  /** A fresh copy of the event for the page behind (iOS publish). */
  onChanged: (event: EventViewer) => void;
  /** The user is in: the sheet closes and the welcome opens. */
  onJoined: (event: EventViewer) => void;
  onDeleted: () => void;
  onAccountBlocked: () => void;
  checkArrival: () => Promise<ArrivalResult>;
  onContactOrganizer: () => void;
  /** A dialog is open on top (contact the organizer): this sheet ignores keys until it closes. */
  suspended?: boolean;
}) {
  const titleId = useId();
  const [initial] = useState(() => planFrom(prepared, initialPage));
  const [event, setEventState] = useState<EventViewer>(prepared.event);
  const [stack, setStack] = useState<JoinPage[]>(initial.stack);
  const [journey, setJourney] = useState<JoinStep[]>(initial.journey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tickets, setTickets] = useState<EventTicket[] | null>(prepared.tickets);
  const [ticketsError, setTicketsError] = useState<string | null>(prepared.ticketsError);
  const [retryingTickets, setRetryingTickets] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  // A one-ticket event opens straight on its checkout with that ticket × 1 (R14).
  const [initialCart] = useState<CartLine[]>(() => {
    const only = prepared.tickets?.length === 1 ? prepared.tickets[0] : undefined;
    return initial.stack[0]?.kind === "checkout" && isTicketedEvent(prepared.event) && only ? [{ ticket: only, quantity: 1 }] : [];
  });
  const checkout = useTicketCheckout(prepared.event.id, token, initialCart);

  const [flatFees, setFlatFees] = useState<PostFees | null>(null);
  const [flatFeesFailed, setFlatFeesFailed] = useState(false);

  const [payment, setPayment] = useState<Payment | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [membershipFrame, setMembershipFrame] = useState({ busy: false, dismissible: true, suspended: false });

  const postId = prepared.event.id;
  const page = stack[stack.length - 1] ?? { kind: "details" };
  const symbol = currencySymbol(event.currency);

  // Refs for what async work and the unload handler must read at the moment they run.
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const eventRef = useRef(event);
  eventRef.current = event;
  const holdRef = useRef<{ paymentIntentId: string; requestedAt: number } | null>(null);
  const confirmingRef = useRef(false);
  const mountedRef = useRef(true);

  const setEvent = useCallback(
    (next: EventViewer) => {
      eventRef.current = next;
      setEventState(next);
      onChanged(next);
    },
    [onChanged],
  );

  // ── The seat hold (R65, R66) ────────────────────────────────────────────────

  /** Gives the held seats back now, once, unless a payment is being confirmed. Fire and forget. */
  const releaseHold = useCallback(() => {
    const hold = holdRef.current;
    if (!hold || confirmingRef.current) return;
    holdRef.current = null;
    void eventsApi.releaseCheckoutHold(tokenRef.current, postId, hold.paymentIntentId).catch(() => undefined);
  }, [postId]);

  useEffect(() => {
    mountedRef.current = true;
    window.addEventListener("pagehide", releaseHold);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("pagehide", releaseHold);
      releaseHold();
    };
  }, [releaseHold]);

  // Restored from the back-forward cache after leaving: its seats were given back on the way out.
  const paymentRef = useRef<Payment | null>(null);
  paymentRef.current = payment;
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      const current = paymentRef.current;
      if (!e.persisted || current?.kind !== "tickets" || holdRef.current) return;
      setPayment(null);
      setStack((s) => (s[s.length - 1]?.kind === "payment" ? s.slice(0, -1) : s));
      checkout.setError(HOLD_EXPIRED_MESSAGE);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
    // checkout.setError is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Navigation ──────────────────────────────────────────────────────────────

  /** Sets up what a step needs before it shows: a one-ticket checkout starts with that ticket × 1. */
  const prepareStep = useCallback(
    (next: JoinPage, list: EventTicket[] | null) => {
      if (next.kind === "checkout" && isTicketedEvent(eventRef.current) && list?.length === 1 && list[0]) {
        checkout.begin([{ ticket: list[0], quantity: 1 }]);
      }
    },
    // checkout.begin is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  function push(next: JoinPage) {
    setError(null);
    prepareStep(next, tickets);
    setStack((s) => [...s, next]);
  }

  function replaceAll(next: JoinPage) {
    setError(null);
    setStack([next]);
  }

  function back() {
    if (page.kind === "payment") {
      leavePayment();
      return;
    }
    setError(null);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }

  function close() {
    releaseHold();
    onClose();
  }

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
    const fresh = await fetchEvent(tokenRef.current, postId);
    if (!fresh || fresh === "blocked" || !mountedRef.current) return;
    if (isRemoved(fresh, fresh.clubBannedForCurrentUser)) {
      setEvent(fresh);
      replaceAll({ kind: "removed", message: removedMessage(fresh.clubBannedForCurrentUser) });
    }
  }

  /** Re-loads the event after a call that went through; `assumed` stands in when that fails (R22). */
  async function reloadOrAssume(assumed: (e: EventViewer) => EventViewer): Promise<EventViewer> {
    const fresh = await fetchEvent(tokenRef.current, postId);
    const next = fresh && fresh !== "blocked" ? fresh : assumed(eventRef.current);
    setEvent(next);
    return next;
  }

  // ── Free join, request, waitlist (R21–R23) ──────────────────────────────────

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const res = await participationApi.join(token, { type: "event", id: postId });
      if (!res.ok) {
        if (!handleRefusal(res)) setError(failureMessage(res, "Couldn't join the event. Please try again."));
        return;
      }
      const fresh = await reloadOrAssume(assumeJoined);
      completeJoin(fresh, false);
    } catch {
      setError("Couldn't join the event. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // ── Tickets ─────────────────────────────────────────────────────────────────

  function continueToCheckout(cart: CartLine[]) {
    checkout.begin(cart);
    if (page.kind !== "checkout") push({ kind: "checkout" });
  }

  /** Retries a failed ticket load. A single ticket type then skips the list (R44). */
  async function retryTickets() {
    setRetryingTickets(true);
    setTicketsError(null);
    const result = await loadTickets(token, postId);
    setRetryingTickets(false);
    setTickets(result.tickets);
    setTicketsError(result.error);
    if (result.tickets?.length === 1) {
      const before = journey.slice(0, journey.indexOf("tickets"));
      setJourney([...before, "checkout"]);
      prepareStep({ kind: "checkout" }, result.tickets);
      replaceAll({ kind: "checkout" });
    }
  }

  async function joinTicketsForFree() {
    setBusy(true);
    try {
      const result = await checkout.joinFree();
      if (!result.ok) {
        if (result.res && isAccountBlocked(result.res)) {
          onAccountBlocked();
          replaceAll({ kind: "blocked" });
          return;
        }
        await showRemovedIfBanned();
        return;
      }
      const fresh = await refreshAfterPayment(tokenRef.current, postId, eventRef.current);
      completeJoin(fresh, false);
    } finally {
      setBusy(false);
    }
  }

  // ── Paying (R40, R65) ───────────────────────────────────────────────────────

  async function payForTickets(total: number) {
    setBusy(true);
    checkout.setSubmitting(true);
    checkout.setError(null);
    const requestedAt = Date.now();
    const cart = checkout.current();
    try {
      const res = await eventsApi.getTicketCartPaymentSheet(token, { postId, items: cart.items, promoCode: cart.promoCode ?? undefined });
      if (!res.ok) {
        if (isAccountBlocked(res)) {
          onAccountBlocked();
          replaceAll({ kind: "blocked" });
          return;
        }
        checkout.setError(friendlyPaymentError(failureMessage(res, "Couldn't start the payment. Please try again.")));
        await showRemovedIfBanned();
        return;
      }
      const sheet = res.data;
      const paymentIntentId = paymentIntentIdFromSecret(sheet.clientSecret);
      // The buyer left while it loaded: give the seats back and don't show the form.
      if (!mountedRef.current) {
        if (paymentIntentId) void eventsApi.releaseCheckoutHold(tokenRef.current, postId, paymentIntentId).catch(() => undefined);
        return;
      }
      holdRef.current = paymentIntentId ? { paymentIntentId, requestedAt } : null;
      const stripePromise = stripeFor(sheet);
      watchStripe(stripePromise, "tickets");
      setPayment({
        kind: "tickets",
        sheet,
        stripePromise,
        total,
        payLabel: payTitle(checkoutAmount(total, symbol), eventRef.current.askToJoin),
        requestedAt,
      });
      push({ kind: "payment" });
    } catch {
      checkout.setError("Couldn't start the payment. Please try again.");
    } finally {
      checkout.setSubmitting(false);
      setBusy(false);
    }
  }

  async function loadFlatFees() {
    setFlatFeesFailed(false);
    try {
      const res = await eventsApi.getPostFees(token, postId);
      if (res.ok) setFlatFees(res.data);
      else setFlatFeesFailed(true);
    } catch {
      setFlatFeesFailed(true);
    }
  }

  async function payFlatPrice(total: number) {
    setBusy(true);
    setError(null);
    try {
      // Fetched only now, never before (R40).
      const res = await eventsApi.getPaymentSheet(token, postId);
      if (!res.ok) {
        if (!handleRefusal(res)) setError(friendlyPaymentError(failureMessage(res, "Couldn't start the payment. Please try again.")));
        return;
      }
      if (!mountedRef.current) return;
      const stripePromise = stripeFor(res.data);
      watchStripe(stripePromise, "flat");
      setPayment({
        kind: "flat",
        sheet: res.data,
        stripePromise,
        total,
        payLabel: payTitle(checkoutAmount(total, symbol), eventRef.current.askToJoin),
        requestedAt: Date.now(),
      });
      push({ kind: "payment" });
    } catch {
      setError("Couldn't start the payment. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /** Back from the card form without paying: the seats go back; past the hold, say it expired. */
  function leavePayment() {
    const expired = payment?.kind === "tickets" && holdExpired(payment.requestedAt, Date.now());
    // Leaving the form ends any confirm (a failed one calls back while it still counts as running).
    confirmingRef.current = false;
    setConfirming(false);
    releaseHold();
    setPayment(null);
    setStack((s) => (s[s.length - 1]?.kind === "payment" ? s.slice(0, -1) : s));
    setError(null);
    if (expired) checkout.setError(HOLD_EXPIRED_MESSAGE);
  }

  function onPaymentError(stripeError: StripeError): boolean {
    // Paying in a form kept open past the hold fails; show why on the checkout instead.
    if (payment?.kind === "tickets" && holdExpired(payment.requestedAt, Date.now())) {
      leavePayment();
      return true;
    }
    void stripeError;
    return false;
  }

  /** Stripe.js couldn't load (offline, blocked): back to the checkout instead of a form that never comes. */
  function watchStripe(promise: ReturnType<typeof loadStripe>, kind: Payment["kind"]) {
    void promise
      .then((stripe) => {
        if (!stripe) throw new Error("Stripe unavailable");
      })
      .catch(() => {
        if (!mountedRef.current) return;
        leavePayment();
        if (kind === "tickets") checkout.setError("Couldn't start the payment. Please try again.");
        else setError("Couldn't start the payment. Please try again.");
      });
  }

  function onProcessingChange(processing: boolean) {
    confirmingRef.current = processing;
    setConfirming(processing);
  }

  async function onPaid() {
    const kind = payment?.kind;
    holdRef.current = null;
    // Everything stays locked while the webhook adds the participant (R59).
    confirmingRef.current = true;
    setConfirming(true);
    setBusy(true);
    if (kind === "tickets") checkout.setCompleted(true);
    const fresh = await refreshAfterPayment(tokenRef.current, postId, eventRef.current);
    confirmingRef.current = false;
    setConfirming(false);
    setBusy(false);
    setPayment(null);
    completeJoin(fresh, true);
  }

  // ── Members-only (R80, R81) ─────────────────────────────────────────────────

  /** The tier counts now: reload the event (its prices changed) and continue with its own steps. */
  const continueAfterMembership = useCallback(async () => {
    setBusy(true);
    const fresh = await fetchEvent(tokenRef.current, postId);
    const next = fresh && fresh !== "blocked" ? fresh : eventRef.current;
    setEvent(next);
    checkout.reset();
    setQuantities({});
    setFlatFees(null);
    setFlatFeesFailed(false);
    let list: EventTicket[] | null = null;
    if (isTicketedEvent(next)) {
      const result = await loadTickets(tokenRef.current, postId);
      list = result.tickets;
      setTickets(result.tickets);
      setTicketsError(result.error);
    }
    setBusy(false);
    const now = new Date();
    const remaining: JoinStep[] = blockedReason(next, now) ? ["details"] : eventSteps(next, list?.length ?? null);
    const first = remaining[0] ?? "details";
    setJourney((j) => [...j.filter((s) => MEMBERSHIP_STEPS.has(s)), ...remaining]);
    setError(null);
    prepareStep({ kind: first }, list);
    // Finished steps aren't revisited, e.g. a membership that's already paid for.
    setStack([{ kind: first }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, setEvent]);

  const readyRef = useRef(continueAfterMembership);
  readyRef.current = continueAfterMembership;
  const onMembershipReady = useCallback(() => void readyRef.current(), []);
  const onMembershipChanged = useCallback(() => onChanged(eventRef.current), [onChanged]);

  // ── Leave, cancel, check in, host (R29–R35) ─────────────────────────────────

  async function runAndClose(call: () => Promise<{ ok: boolean } & ({ ok: true } | AnyFailure)>, assumed: (e: EventViewer) => EventViewer, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await call();
      if (!res.ok) {
        if (!handleRefusal(res)) setError(failureMessage(res, fallback));
        return;
      }
      await reloadOrAssume(assumed);
      onClose();
    } catch {
      setError(fallback);
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent() {
    setBusy(true);
    setError(null);
    try {
      const res = await eventsApi.deleteEvent(token, postId);
      if (!res.ok) {
        setError(failureMessage(res, "Couldn't delete the event. Please try again."));
        return;
      }
      onDeleted();
    } catch {
      setError("Couldn't delete the event");
    } finally {
      setBusy(false);
    }
  }

  async function confirmArrival(): Promise<ArrivalResult> {
    const result = await checkArrival();
    if (result.kind === "confirmed") setEvent({ ...eventRef.current, currentUserArrivalStatus: "ARRIVED" });
    return result;
  }

  // ── Rendering ───────────────────────────────────────────────────────────────

  const inMembership = MEMBERSHIP_PAGES.has(page.kind);
  const editsQuantity = tickets?.length === 1;
  const anyBusy = inMembership
    ? membershipFrame.busy || busy
    : busy || confirming || (page.kind === "checkout" && checkout.isBusy);
  const showLink = () => push({ kind: "askToJoinInfo" });

  function renderPage() {
    switch (page.kind) {
      case "details":
        return <DetailsPage event={event} busy={busy} error={error} onJoin={() => void join()} onLink={showLink} />;
      case "tickets":
        return (
          <TicketsPage
            event={event}
            tickets={tickets}
            ticketsError={ticketsError}
            retrying={retryingTickets}
            quantities={quantities}
            onQuantity={(id, quantity) => setQuantities((q) => ({ ...q, [id]: quantity }))}
            onRetry={() => void retryTickets()}
            onContinue={continueToCheckout}
          />
        );
      case "checkout":
        if (isTicketedEvent(event)) {
          // No cart yet: back to picking tickets. Ticketed events never use the flat payment sheet (R41).
          if (checkout.cart.length === 0) {
            return (
              <TicketsPage
                event={event}
                tickets={tickets}
                ticketsError={ticketsError}
                retrying={retryingTickets}
                quantities={quantities}
                onQuantity={(id, quantity) => setQuantities((q) => ({ ...q, [id]: quantity }))}
                onRetry={() => void retryTickets()}
                onContinue={continueToCheckout}
              />
            );
          }
          return (
            <TicketCheckoutPage
              event={event}
              checkout={checkout}
              editsQuantity={editsQuantity}
              sheetBusy={anyBusy}
              onJoinFree={() => void joinTicketsForFree()}
              onPay={(total) => void payForTickets(total)}
              onLink={showLink}
            />
          );
        }
        return (
          <FlatCheckoutPage
            event={event}
            fees={flatFees}
            feesFailed={flatFeesFailed}
            busy={busy}
            error={error}
            onLoadFees={() => void loadFlatFees()}
            onJoinFree={() => void join()}
            onPay={(total) => void payFlatPrice(total)}
            onLink={showLink}
          />
        );
      case "payment":
        return payment ? (
          <PaymentPage
            event={event}
            sheet={payment.sheet}
            stripePromise={payment.stripePromise}
            total={payment.total}
            payLabel={payment.payLabel}
            returnUrl={`${window.location.origin}/event?id=${encodeURIComponent(postId)}&join=return`}
            onSuccess={() => void onPaid()}
            onCancel={leavePayment}
            onConfirmError={onPaymentError}
            onProcessingChange={onProcessingChange}
          />
        ) : null;
      case "askToJoinInfo":
        return <HowItWorksPage onDone={back} />;
      case "result":
        return <ResultPage event={event} outcome={page.outcome} onDone={onClose} />;
      case "leave":
        return (
          <LeavePage
            event={event}
            busy={busy}
            error={error}
            onLeave={() => void runAndClose(() => participationApi.leave(token, { type: "event", id: postId }), assumeLeft, "Couldn't leave the event. Please try again.")}
            onContactOrganizer={onContactOrganizer}
          />
        );
      case "cancelRequest":
        return (
          <CancelRequestPage
            event={event}
            busy={busy}
            error={error}
            onCancel={() =>
              void runAndClose(
                () => participationApi.cancelJoin(token, { type: "event", id: postId }),
                assumeRequestCancelled,
                "Couldn't cancel your request. Please try again.",
              )
            }
          />
        );
      case "confirmArrival":
        return <ConfirmArrivalPage event={event} onConfirm={confirmArrival} onDone={onClose} setBusy={setBusy} />;
      case "host":
        return (
          <HostActionPage
            event={event}
            action={page.action}
            busy={busy}
            error={error}
            onConfirm={() => {
              if (page.action === "delete") void deleteEvent();
              else {
                const action = page.action === "start" ? "START" : "END";
                void runAndClose(
                  () => eventsApi.startOrEndEvent(token, { postId, action }),
                  (e) => assumeStartedOrEnded(e, action),
                  page.action === "start" ? "Couldn't start the event. Please try again." : "Couldn't stop the event. Please try again.",
                );
              }
            }}
          />
        );
      case "status":
        return <StatusPage event={event} status={page.status} onClose={onClose} />;
      case "removed":
        return <RemovedPage message={page.message} onClose={onClose} />;
      case "blocked":
        return <BlockedPage onClose={onClose} />;
      default:
        return null;
    }
  }

  const compact = isCompactSheet(page, journey);
  const extraSteps = eventSteps(event, tickets?.length ?? null).length;
  // The club for the membership steps when it couldn't be loaded (they show "Couldn't check your membership").
  const placeholderClub = {
    id: event.clubId ?? "",
    title: "",
    image: null,
    place: "",
    askToJoin: false,
    hasTiers: true,
    membersCount: 0,
  };

  return (
    <SheetFrame
      labelledBy={titleId}
      onClose={close}
      busy={anyBusy}
      dismissible={inMembership ? membershipFrame.dismissible : true}
      suspended={suspended || (inMembership && membershipFrame.suspended)}
    >
      {inMembership && event.clubId ? (
        // Inert while the event sheet moves on from a finished membership (R79: it stays locked).
        <div className="flex min-h-0 flex-1 flex-col" inert={busy || undefined}>
        <MembershipSheet
          clubId={event.clubId}
          publicClub={placeholderClub}
          publicTiers={[]}
          knownStatus={null}
          context={{
            kind: "event",
            eventTitle: event.title,
            requiredTierIds: event.requiredTierIds,
            initial: prepared.membership,
            onReady: onMembershipReady,
            initialMessage: prepared.stillActivating ? MEMBERSHIP_STILL_ACTIVATING : null,
            returnUrl: `/event?id=${encodeURIComponent(postId)}&join=tier-return`,
          }}
          onClose={close}
          onChanged={onMembershipChanged}
          embedded={{ titleId, extraSteps, onFrame: setMembershipFrame }}
        />
        </div>
      ) : (
        <>
          <SheetHeader
            titleId={titleId}
            title={pageTitle(page) || event.title}
            hideTitle={compact || pageTitle(page) === ""}
            onClose={close}
            onBack={stack.length > 1 ? back : null}
            progress={progress(journey, stack)}
            busy={anyBusy}
          />
          {/* Keyed by the page, so each page starts scrolled to the top. */}
          <SheetBody key={`${stack.length}-${page.kind}`}>{renderPage()}</SheetBody>
        </>
      )}
    </SheetFrame>
  );
}
