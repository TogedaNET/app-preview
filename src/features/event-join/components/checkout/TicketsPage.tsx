"use client";

import type { EventTicket } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types/events";
import { currencySymbol } from "~/lib/format/money";
import { canAddTicket, continueTitle, hasMemberPrice, memberDiscountPercent, memberDiscountTicket, memberPriceNote, purchaseBlockedLabel } from "../../logic/rules";
import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { PageHeader, SheetFooter } from "~/components/ui/PageHeader";
import { QuantityStepper } from "~/components/ui/QuantityStepper";
import { Spinner } from "~/components/ui/Spinner";
import { EmptyState } from "~/components/ui/EmptyState";
import { TicketRow } from "../parts";
import type { CartLine } from "../../hooks/useTicketCheckout";
import { MemberNote } from "./MemberNote";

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
      <EmptyState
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
    return <EmptyState icon="ticket" title="No tickets available" message="This event isn't selling tickets right now." />;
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
