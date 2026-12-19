"use client";

import { eventPath } from "~/lib/links/urls";
import { BlockedPage, RemovedPage } from "~/features/club-membership/components/SimplePages";
import { isTicketed } from "~/features/tickets/logic/ticketing";
import type { EventActions } from "../hooks/useEventActions";
import type { EventPayment } from "../hooks/useEventPayment";
import type { EventSheetFlow } from "../hooks/useEventSheetFlow";
import { FlatCheckoutPage } from "./checkout/FlatCheckoutPage";
import { PaymentPage } from "./checkout/PaymentPage";
import { TicketCheckoutPage } from "./checkout/TicketCheckoutPage";
import { TicketsPage } from "./checkout/TicketsPage";
import { DetailsPage, HowItWorksPage, ResultPage } from "./pages/JoinPages";
import { CancelRequestPage, ConfirmArrivalPage, HostActionPage, LeavePage, StatusPage } from "./pages/ManagePages";

/** The event sheet's current page (every page but the embedded membership steps). */
export function EventSheetPage({
  flow,
  pay,
  actions,
  sheetBusy,
  onBack,
  onClose,
  onContactOrganizer,
}: {
  flow: EventSheetFlow;
  pay: EventPayment;
  actions: EventActions;
  /** The whole sheet is busy: the ticket checkout locks with it. */
  sheetBusy: boolean;
  onBack: () => void;
  onClose: () => void;
  onContactOrganizer: () => void;
}) {
  const { event, busy, error, tickets, checkout, postId } = flow;
  const page = flow.nav.page;
  const showLink = () => flow.push({ kind: "askToJoinInfo" });

  const ticketsPage = (
    <TicketsPage
      event={event}
      tickets={tickets}
      ticketsError={flow.ticketsError}
      retrying={flow.retryingTickets}
      quantities={flow.quantities}
      onQuantity={(id, quantity) => flow.setQuantities((q) => ({ ...q, [id]: quantity }))}
      onRetry={() => void actions.retryTickets()}
      onContinue={actions.continueToCheckout}
    />
  );

  switch (page.kind) {
    case "details":
      return <DetailsPage event={event} busy={busy} error={error} onJoin={() => void actions.join()} onLink={showLink} />;
    case "tickets":
      return ticketsPage;
    case "checkout":
      if (isTicketed(event)) {
        // No cart yet: back to picking tickets. Ticketed events never use the flat payment sheet (R41).
        if (checkout.cart.length === 0) return ticketsPage;
        return (
          <TicketCheckoutPage
            event={event}
            checkout={checkout}
            editsQuantity={tickets?.length === 1}
            sheetBusy={sheetBusy}
            onJoinFree={() => void actions.joinTicketsForFree()}
            onPay={(total) => void pay.payForTickets(total)}
            onLink={showLink}
          />
        );
      }
      return (
        <FlatCheckoutPage
          event={event}
          fees={flow.flatFees}
          feesFailed={flow.flatFeesFailed}
          busy={busy}
          error={error}
          onLoadFees={() => void actions.loadFlatFees()}
          onJoinFree={() => void actions.join()}
          onPay={(total) => void pay.payFlatPrice(total)}
          onLink={showLink}
        />
      );
    case "payment":
      return pay.payment ? (
        <PaymentPage
          event={event}
          sheet={pay.payment.sheet}
          stripePromise={pay.payment.stripePromise}
          total={pay.payment.total}
          payLabel={pay.payment.payLabel}
          returnUrl={`${window.location.origin}${eventPath(postId)}?join=return`}
          onSuccess={() => void pay.onPaid()}
          onCancel={pay.leavePayment}
          onConfirmError={pay.onPaymentError}
          onProcessingChange={pay.onProcessingChange}
        />
      ) : null;
    case "askToJoinInfo":
      return <HowItWorksPage onDone={onBack} />;
    case "result":
      return <ResultPage event={event} outcome={page.outcome} onDone={onClose} />;
    case "leave":
      return (
        <LeavePage event={event} busy={busy} error={error} onLeave={() => void actions.leave()} onContactOrganizer={onContactOrganizer} />
      );
    case "cancelRequest":
      return <CancelRequestPage event={event} busy={busy} error={error} onCancel={() => void actions.cancelRequest()} />;
    case "confirmArrival":
      return <ConfirmArrivalPage event={event} onConfirm={actions.confirmArrival} onDone={onClose} setBusy={flow.setBusy} />;
    case "host":
      return (
        <HostActionPage
          event={event}
          action={page.action}
          busy={busy}
          error={error}
          onConfirm={() => {
            if (page.action === "delete") void actions.deleteEvent();
            else void actions.startOrStop(page.action === "start" ? "START" : "END");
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
