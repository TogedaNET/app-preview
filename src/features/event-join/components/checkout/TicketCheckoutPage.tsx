"use client";

import { useEffect } from "react";
import type { EventViewer } from "~/lib/app-api/types/events";
import { checkoutAmount, currencySymbol } from "~/lib/format/money";
import { PROMO_MAX_LENGTH, buyerTotal, estimatedTax, isAdminDiscount, isFreeOrder, joinNotices, lineNote, lineOriginalSubtotal, oneTicketMax, payTitle, promoNote, purchaseBlockedLabel } from "../../logic/rules";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { SheetFooter } from "~/components/ui/PageHeader";
import { QuantityStepper } from "~/components/ui/QuantityStepper";
import { Spinner } from "~/components/ui/Spinner";
import { Card } from "~/components/ui/Card";
import { Divider } from "~/components/ui/Divider";
import { EventSummaryCard, JoinNoticeList, PriceRow, SaleEndNotice, TicketRow } from "../parts";
import type { TicketCheckout } from "../../hooks/useTicketCheckout";

/** The promo code card: the field, or the applied code with its saving (iOS EventTicketOrderControls). */
function PromoCodeCard({ checkout, symbol }: { checkout: TicketCheckout; symbol: string }) {
  const saving = checkout.quote?.order.promoCode?.discountAmount;
  const note = promoNote(checkout.quote);
  if (checkout.appliedPromo) {
    return (
      <Card padding="md">
        <div className="flex items-center gap-2 text-sm">
          <Icon name="tag" className="h-4.5 w-4.5 text-emerald-300" strokeWidth={2} />
          <span className="font-semibold text-fg">{checkout.appliedPromo}</span>
          <span className="flex-1" />
          {saving !== undefined && saving > 0 && (
            <span className="font-semibold text-emerald-300 tabular-nums">−{checkoutAmount(saving, symbol)}</span>
          )}
          <button
            type="button"
            aria-label="Remove promo code"
            disabled={checkout.isBusy}
            onClick={() => void checkout.removePromo()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-fg-muted hover:bg-fill-strong hover:text-fg disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
        {note && <p className="mt-1 text-xs text-fg-muted">{note}</p>}
      </Card>
    );
  }
  const trimmed = checkout.promoInput.trim();
  return (
    <Card padding="md">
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
          className="h-10 min-w-0 flex-1 rounded-xl border border-hairline bg-fill px-3 text-sm text-fg uppercase placeholder-fg-faint placeholder:normal-case focus:border-fg/30 focus:outline-none"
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
            <Card padding="md" className="flex flex-col gap-3">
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
                    {note && <p className="text-xs text-fg-muted">{note}</p>}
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
                    {event.ownerPaysStripeFee === true && <p className="text-xs text-fg-faint">The tax is covered by the Host</p>}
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
      {canBuy && quote && <JoinNoticeList notices={joinNotices(event, !free, now)} disabled={sheetBusy} onLink={onLink} />}

      <SheetFooter>{cta}</SheetFooter>
    </div>
  );
}
