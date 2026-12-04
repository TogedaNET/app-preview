"use client";

import { useEffect } from "react";
import type { PostFees } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types/events";
import { checkoutAmount, currencySymbol } from "~/lib/format/money";
import { buyerTotal, estimatedTax, hasFullDiscount, joinNotices, payTitle, purchaseBlockedLabel } from "../../logic/rules";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { SheetFooter } from "~/components/ui/PageHeader";
import { Spinner } from "~/components/ui/Spinner";
import { Card } from "~/components/ui/Card";
import { Divider } from "~/components/ui/Divider";
import { EventSummaryCard, JoinNoticeList, PriceRow } from "../parts";
import { MemberNote } from "./MemberNote";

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
            <Card padding="md" className="flex flex-col gap-3">
              <PriceRow label="Original price" value={checkoutAmount(fees.originalPrice ?? event.payment, symbol)} strikesValue />
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-fg-body">Tier discount</span>
                <span className="text-sm font-semibold text-emerald-300">100%</span>
              </div>
              <Divider />
              <PriceRow label="Total" value="Free" style="emphasized" />
            </Card>
            <MemberNote text="You have a **100% discount** on this event. Join for free." />
          </div>
        ) : (
          <Card padding="md" className="flex flex-col gap-3">
            {fees.discountedAmount !== undefined && fees.discountedAmount > 0 && (
              <PriceRow label="Tier discount" value={checkoutAmount(fees.discountedAmount, symbol)} />
            )}
            <PriceRow label="Subtotal" value={checkoutAmount(fees.postPrice, symbol)} />
            <div className="flex flex-col gap-1">
              <PriceRow label="Estimated tax" value={checkoutAmount(estimatedTax(fees, event.ownerPaysStripeFee), symbol)} style="muted" />
              {event.ownerPaysStripeFee === true && <p className="text-xs text-fg-faint">The tax is covered by the Host</p>}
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
      {fees && <JoinNoticeList notices={joinNotices(event, !fullDiscount, now)} disabled={busy} onLink={onLink} />}
      <SheetFooter>{cta}</SheetFooter>
    </div>
  );
}
