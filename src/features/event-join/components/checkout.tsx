"use client";

import type { StripeError, loadStripe } from "@stripe/stripe-js";
import { useEffect } from "react";
import type { EventTicket, PostFees, StripePaymentSheet } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types/events";
import { checkoutAmount, currencySymbol } from "~/lib/format/money";
import {
  PROMO_MAX_LENGTH,
  buyerTotal,
  canAddTicket,
  continueTitle,
  estimatedTax,
  hasFullDiscount,
  hasMemberPrice,
  isAdminDiscount,
  isFreeOrder,
  joinNotices,
  lineNote,
  lineOriginalSubtotal,
  memberDiscountPercent,
  memberDiscountTicket,
  memberPriceNote,
  oneTicketMax,
  payTitle,
  promoNote,
  purchaseBlockedLabel,
} from "../logic/rules";
import { LazyStripeCheckout } from "~/features/payments/components/LazyStripeCheckout";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";
import { QuantityStepper } from "~/components/ui/QuantityStepper";
import { RichText } from "~/components/ui/RichText";
import { Spinner } from "~/components/ui/Spinner";
import { Card, Divider, EventSummaryCard, MessageState, NoticeList, PriceRow, SaleEndNotice, TicketRow } from "./parts";
import type { CartLine, TicketCheckout } from "../hooks/useTicketCheckout";

// The paid steps of the event sheet: the ticket list, the cart checkout, the flat-price checkout and
// the card form (iOS EventTicketsPage, EventCheckoutPage, EventTicketCheckout).

function MemberNote({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 text-xs leading-relaxed text-stone-400">
      <Icon name="check-badge" className="mt-px h-4 w-4 shrink-0 text-emerald-300" strokeWidth={2} />
      <span>
        <RichText text={text} />
      </span>
    </p>
  );
}

/** The ticket list of an event with more than one ticket type (iOS EventTicketsPage). */
export function TicketsPage({
  event,
  tickets,
  ticketsError,
  retrying,
  quantities,
  onQuantity,
  onRetry,
  onContinue,
}: {
  event: EventViewer;
  tickets: EventTicket[] | null;
  ticketsError: string | null;
  retrying: boolean;
  quantities: Readonly<Record<string, number>>;
  onQuantity: (ticketId: string, quantity: number) => void;
  onRetry: () => void;
  onContinue: (cart: CartLine[]) => void;
}) {
  const symbol = currencySymbol(event.currency);
  if (ticketsError) {
    return (
      <MessageState
        icon="ticket"
        title="Couldn't load tickets"
        message={ticketsError}
        action={
          <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry}>
            <Icon name="arrow-path" className="h-4 w-4" strokeWidth={2} />
            Try again
          </Button>
        }
      />
    );
  }
  if (!tickets) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-6 w-6" label="Loading tickets" />
      </div>
    );
  }
  if (tickets.length === 0) {
    return <MessageState icon="ticket" title="No tickets available" message="This event isn't selling tickets right now." />;
  }

  const blocked = purchaseBlockedLabel(event, new Date());
  const totalQuantity = tickets.reduce((sum, t) => sum + (quantities[t.id] ?? 0), 0);
  const discounted = memberDiscountTicket(tickets, quantities);

  return (
    <div className="flex flex-col gap-3">
      <div className="pb-1">
        <PageHeader title="Choose your tickets" subtitle="Pick how many of each ticket you want." />
      </div>
      <ul className="flex flex-col gap-3">
        {tickets.map((ticket) => {
          const quantity = quantities[ticket.id] ?? 0;
          const buyable = ticket.onSale && blocked === null;
          const addable = canAddTicket(ticket, quantity, totalQuantity, event);
          return (
            <li key={ticket.id}>
              <TicketRow
                ticket={ticket}
                symbol={symbol}
                selected={quantity > 0}
                showsDiscount={totalQuantity === 0}
                memberDiscountPercent={ticket.id === discounted?.id ? memberDiscountPercent(ticket) : null}
                onPick={buyable && quantity === 0 && addable ? () => onQuantity(ticket.id, 1) : undefined}
                accessory={
                  buyable ? (
                    <QuantityStepper
                      value={quantity}
                      label={ticket.name}
                      canRemove={quantity > 0}
                      canAdd={addable}
                      prominentAdd={quantity === 0 && addable}
                      onChange={(next) => onQuantity(ticket.id, next)}
                    />
                  ) : null
                }
              />
            </li>
          );
        })}
      </ul>
      {totalQuantity === 0 && tickets.some((t) => t.onSale && hasMemberPrice(t)) && (
        <div className="pt-1">
          <MemberNote text="Your member price applies to **1 ticket** per order." />
        </div>
      )}
      <SheetFooter>
        {blocked ? (
          <Button size="lg" fullWidth disabled>
            {blocked}
          </Button>
        ) : (
          <>
            {discounted && <MemberNote text={memberPriceNote(discounted, symbol)} />}
            <Button
              size="lg"
              fullWidth
              disabled={totalQuantity === 0}
              onClick={() =>
                onContinue(
                  tickets
                    .filter((t) => (quantities[t.id] ?? 0) > 0)
                    .map((t) => ({ ticket: t, quantity: quantities[t.id] ?? 0 })),
                )
              }
            >
              {continueTitle(totalQuantity)}
            </Button>
          </>
        )}
      </SheetFooter>
    </div>
  );
}

/** The promo code card: the field, or the applied code with its saving (iOS EventTicketOrderControls). */
function PromoCodeCard({ checkout, symbol }: { checkout: TicketCheckout; symbol: string }) {
  const saving = checkout.quote?.order.promoCode?.discountAmount;
  const note = promoNote(checkout.quote);
  if (checkout.appliedPromo) {
    return (
      <Card>
        <div className="flex items-center gap-2 text-sm">
          <Icon name="tag" className="h-4.5 w-4.5 text-emerald-300" strokeWidth={2} />
          <span className="font-semibold text-white">{checkout.appliedPromo}</span>
          <span className="flex-1" />
          {saving !== undefined && saving > 0 && (
            <span className="font-semibold text-emerald-300 tabular-nums">−{checkoutAmount(saving, symbol)}</span>
          )}
          <button
            type="button"
            aria-label="Remove promo code"
            disabled={checkout.isBusy}
            onClick={() => void checkout.removePromo()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-stone-400 hover:bg-white/10 hover:text-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
        {note && <p className="mt-1 text-xs text-stone-400">{note}</p>}
      </Card>
    );
  }
  const trimmed = checkout.promoInput.trim();
  return (
    <Card>
      <form
        className="flex items-center gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void checkout.applyPromo();
        }}
      >
        <label htmlFor="promo-code" className="sr-only">
          Promo code
        </label>
        <input
          id="promo-code"
          value={checkout.promoInput}
          onChange={(e) => checkout.setPromoInput(e.target.value.slice(0, PROMO_MAX_LENGTH))}
          maxLength={PROMO_MAX_LENGTH}
          placeholder="Promo code"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-invalid={checkout.promoError ? true : undefined}
          aria-describedby={checkout.promoError ? "promo-error" : undefined}
          className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/8 px-3 text-sm text-white uppercase placeholder-stone-500 placeholder:normal-case focus:border-white/30 focus:outline-none"
        />
        <Button type="submit" variant="tinted" tone="stone" disabled={trimmed === "" || checkout.isBusy} className="h-10 min-h-10 w-20">
          {checkout.loading && trimmed !== "" ? <Spinner /> : "Apply"}
        </Button>
      </form>
      {checkout.promoError && (
        <p id="promo-error" role="alert" className="mt-1.5 text-xs text-red-300">
          {checkout.promoError}
        </p>
      )}
    </Card>
  );
}

/**
 * Checkout for the tickets in the cart (iOS EventTicketCheckoutPage). A one-ticket event comes
 * straight here (`editsQuantity`): the page then also carries the ticket row and its stepper.
 */
export function TicketCheckoutPage({
  event,
  checkout,
  editsQuantity,
  sheetBusy,
  onJoinFree,
  onPay,
  onLink,
}: {
  event: EventViewer;
  checkout: TicketCheckout;
  editsQuantity: boolean;
  sheetBusy: boolean;
  onJoinFree: () => void;
  onPay: (total: number) => void;
  onLink: (link: "askToJoinInfo") => void;
}) {
  const symbol = currencySymbol(event.currency);
  const now = new Date();
  const blocked = purchaseBlockedLabel(event, now);
  const allOnSale = checkout.cart.every((l) => l.ticket.onSale);
  const canBuy = allOnSale && blocked === null;
  const { quote } = checkout;
  const free = quote ? isFreeOrder(quote) : false;
  const total = quote ? buyerTotal(quote.fees, event.ownerPaysStripeFee) : null;
  const admin = quote ? isAdminDiscount(quote) : false;

  // The price loads when the page first shows and the tickets can be bought.
  const { loadFees, loading, error } = checkout;
  useEffect(() => {
    if (canBuy && !quote && !loading && !error) void loadFees();
    // Once per checkout; Try again reloads after a failure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canBuy, checkout.cart]);

  const line = editsQuantity ? checkout.cart[0] : undefined;
  const quantity = checkout.items[0]?.quantity ?? line?.quantity ?? 1;

  let cta;
  if (blocked) {
    cta = (
      <Button size="lg" fullWidth disabled>
        {blocked}
      </Button>
    );
  } else if (!allOnSale) {
    cta = (
      <Button size="lg" fullWidth disabled>
        Unavailable
      </Button>
    );
  } else if (!quote) {
    cta =
      checkout.error && !checkout.loading ? (
        <Button size="lg" fullWidth onClick={() => void checkout.loadFees()}>
          Try again
        </Button>
      ) : (
        <Button size="lg" fullWidth disabled>
          Loading…
        </Button>
      );
  } else if (free) {
    cta = (
      <Button
        size="lg"
        fullWidth
        loading={checkout.submitting}
        loadingLabel="Processing…"
        disabled={checkout.loading || checkout.completed}
        onClick={onJoinFree}
      >
        {event.askToJoin ? "Request to Join" : "Join"}
      </Button>
    );
  } else {
    cta = (
      <Button
        size="lg"
        fullWidth
        loading={checkout.submitting}
        loadingLabel="Processing…"
        disabled={checkout.loading || checkout.completed}
        onClick={() => total !== null && onPay(total)}
      >
        {payTitle(total !== null ? checkoutAmount(total, symbol) : null, event.askToJoin)}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <EventSummaryCard event={event} showsPrice={false} />

      {/* The one-ticket page shows the countdown on its ticket row instead. */}
      {!editsQuantity && canBuy && <SaleEndNotice cart={checkout.cart.map((l) => l.ticket)} />}

      {line && (
        <TicketRow
          ticket={line.ticket}
          symbol={symbol}
          selected
          showsDiscount={false}
          // The discount the server actually applied (none when a promo code beat it), never the ticket's member price.
          memberDiscountPercent={quote?.order.tierDiscount?.discountPercentage ?? null}
          accessory={
            canBuy ? (
              <QuantityStepper
                value={quantity}
                label={line.ticket.name}
                canRemove={quantity > 1 && !checkout.isBusy}
                canAdd={quantity < oneTicketMax(line.ticket, event) && !checkout.isBusy}
                onChange={(next) => void checkout.changeQuantity(line.ticket.id, next)}
              />
            ) : null
          }
        />
      )}

      {canBuy && (
        <>
          <PromoCodeCard checkout={checkout} symbol={symbol} />
          {quote ? (
            <Card className="flex flex-col gap-3">
              {quote.order.lines.map((orderLine, index) => {
                const original = lineOriginalSubtotal(orderLine);
                const note = lineNote(orderLine, quote.order.promoCode?.code, admin, symbol);
                return (
                  <div key={`${orderLine.ticketId}-${index}`} className="flex flex-col gap-0.5">
                    <PriceRow
                      label={`${orderLine.quantity ?? 0} × ${orderLine.ticketName}`}
                      value={checkoutAmount(orderLine.subtotal ?? 0, symbol)}
                      originalValue={original !== null ? checkoutAmount(original, symbol) : null}
                    />
                    {note && <p className="text-xs text-stone-400">{note}</p>}
                  </div>
                );
              })}
              <Divider />
              {free ? (
                <PriceRow label="Total" value="Free" style="emphasized" />
              ) : (
                <>
                  <PriceRow label="Subtotal" value={checkoutAmount(quote.fees.postPrice, symbol)} />
                  <div className="flex flex-col gap-1">
                    <PriceRow
                      label="Estimated tax"
                      value={checkoutAmount(estimatedTax(quote.fees, event.ownerPaysStripeFee), symbol)}
                      style="muted"
                    />
                    {event.ownerPaysStripeFee === true && <p className="text-xs text-stone-500">The tax is covered by the Host</p>}
                  </div>
                  <Divider />
                  <PriceRow label="Total" value={checkoutAmount(total ?? 0, symbol)} style="emphasized" />
                </>
              )}
            </Card>
          ) : (
            !checkout.error && (
              <div className="flex justify-center py-6">
                <Spinner className="h-5 w-5" label="Pricing your order" />
              </div>
            )
          )}
        </>
      )}

      {checkout.error && <Banner tone="error">{checkout.error}</Banner>}

      {/* Waits for the price: until it loads, a free order would show the paid wording. */}
      {canBuy && quote && <NoticeList notices={joinNotices(event, !free, now)} disabled={sheetBusy} onLink={onLink} />}

      <SheetFooter>{cta}</SheetFooter>
    </div>
  );
}

/** Checkout for an event with one flat price (iOS EventFlatCheckoutPage). */
export function FlatCheckoutPage({
  event,
  fees,
  feesFailed,
  busy,
  error,
  onLoadFees,
  onJoinFree,
  onPay,
  onLink,
}: {
  event: EventViewer;
  fees: PostFees | null;
  feesFailed: boolean;
  busy: boolean;
  error: string | null;
  onLoadFees: () => void;
  onJoinFree: () => void;
  onPay: (total: number) => void;
  onLink: (link: "askToJoinInfo") => void;
}) {
  const symbol = currencySymbol(event.currency);
  const now = new Date();
  const blocked = purchaseBlockedLabel(event, now);
  const fullDiscount = fees ? hasFullDiscount(fees, event.payment) : false;
  const total = fees ? buyerTotal(fees, event.ownerPaysStripeFee) : null;

  useEffect(() => {
    if (!fees) onLoadFees();
    // Once, when the page first shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let cta;
  if (blocked) {
    cta = (
      <Button size="lg" fullWidth disabled>
        {blocked}
      </Button>
    );
  } else if (fees) {
    cta = fullDiscount ? (
      <Button size="lg" fullWidth loading={busy} loadingLabel="Processing…" onClick={onJoinFree}>
        {event.askToJoin ? "Request to Join" : "Join"}
      </Button>
    ) : (
      <Button size="lg" fullWidth loading={busy} loadingLabel="Processing…" onClick={() => total !== null && onPay(total)}>
        {payTitle(total !== null ? checkoutAmount(total, symbol) : null, event.askToJoin)}
      </Button>
    );
  } else if (feesFailed) {
    cta = (
      <Button size="lg" fullWidth onClick={onLoadFees}>
        Try again
      </Button>
    );
  } else {
    cta = (
      <Button size="lg" fullWidth disabled>
        Loading…
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <EventSummaryCard event={event} />
      {fees ? (
        fullDiscount ? (
          <div className="flex flex-col gap-3">
            <Card className="flex flex-col gap-3">
              <PriceRow label="Original price" value={checkoutAmount(fees.originalPrice ?? event.payment, symbol)} strikesValue />
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-stone-200">Tier discount</span>
                <span className="text-sm font-semibold text-emerald-300">100%</span>
              </div>
              <Divider />
              <PriceRow label="Total" value="Free" style="emphasized" />
            </Card>
            <MemberNote text="You have a **100% discount** on this event. Join for free." />
          </div>
        ) : (
          <Card className="flex flex-col gap-3">
            {fees.discountedAmount !== undefined && fees.discountedAmount > 0 && (
              <PriceRow label="Tier discount" value={checkoutAmount(fees.discountedAmount, symbol)} />
            )}
            <PriceRow label="Subtotal" value={checkoutAmount(fees.postPrice, symbol)} />
            <div className="flex flex-col gap-1">
              <PriceRow label="Estimated tax" value={checkoutAmount(estimatedTax(fees, event.ownerPaysStripeFee), symbol)} style="muted" />
              {event.ownerPaysStripeFee === true && <p className="text-xs text-stone-500">The tax is covered by the Host</p>}
            </div>
            <Divider />
            <PriceRow label="Total" value={checkoutAmount(total ?? 0, symbol)} style="emphasized" />
          </Card>
        )
      ) : (
        !feesFailed && (
          <div className="flex justify-center py-6">
            <Spinner className="h-5 w-5" label="Loading the price" />
          </div>
        )
      )}
      {error && <Banner tone="error">{error}</Banner>}
      {fees && <NoticeList notices={joinNotices(event, !fullDiscount, now)} disabled={busy} onLink={onLink} />}
      <SheetFooter>{cta}</SheetFooter>
    </div>
  );
}

/** The card form, where iOS presents its native PaymentSheet. */
export function PaymentPage({
  event,
  sheet,
  stripePromise,
  total,
  payLabel,
  returnUrl,
  onSuccess,
  onCancel,
  onConfirmError,
  onProcessingChange,
}: {
  event: EventViewer;
  sheet: StripePaymentSheet;
  stripePromise: ReturnType<typeof loadStripe>;
  total: number;
  payLabel: string;
  returnUrl: string;
  onSuccess: () => void;
  onCancel: () => void;
  onConfirmError: (error: StripeError) => boolean;
  onProcessingChange: (processing: boolean) => void;
}) {
  const symbol = currencySymbol(event.currency);
  return (
    <div className="flex flex-col gap-4">
      <EventSummaryCard event={event} showsPrice={false} />
      <Card>
        <PriceRow label="Total" value={checkoutAmount(total, symbol)} style="emphasized" />
      </Card>
      <LazyStripeCheckout
        stripePromise={stripePromise}
        clientSecret={sheet.clientSecret}
        returnUrl={returnUrl}
        totalAmount={total}
        currencySymbol={symbol}
        payLabel={payLabel}
        cancelLabel="Back"
        onSuccess={onSuccess}
        onCancel={onCancel}
        onConfirmError={onConfirmError}
        onProcessingChange={onProcessingChange}
      />
      <p className="text-center text-xs text-stone-500">
        Secured by <span className="font-semibold text-stone-400">Stripe</span>
      </p>
    </div>
  );
}
