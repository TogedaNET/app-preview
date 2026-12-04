// The event reads, as query options: a key from ./keys and the /api call that fills it. Here rather
// than in a feature because shared components read them too (LocationMap).
import { queryOptions } from "@tanstack/react-query";
import type { TicketCartItem } from "~/lib/api/types";
import { eventsApi } from "~/lib/app-api/events";
import { unwrap } from "~/lib/app-api/errors";
import { FLOW_READ } from "./client";
import { eventKeys } from "./keys";

/** The event as the viewer sees it. Read again when the tab is shown, at most every 10 s (as before 0.5). */
export const eventStatusQuery = (eventId: string) =>
  queryOptions({
    queryKey: eventKeys.status(eventId),
    queryFn: async ({ signal }) => unwrap(await eventsApi.getEventStatus(eventId, signal)),
    staleTime: 10_000,
  });

/** The ticket types as this viewer is priced; the join sheet reads them before it opens. */
export const eventTicketsQuery = (eventId: string) =>
  queryOptions({
    queryKey: eventKeys.tickets(eventId),
    queryFn: async ({ signal }) => unwrap(await eventsApi.getEventTickets(eventId, signal)),
    ...FLOW_READ,
  });

/** A flat-price event's fees, loaded when its checkout first shows. */
export const postFeesQuery = (eventId: string) =>
  queryOptions({
    queryKey: eventKeys.fees(eventId),
    queryFn: async ({ signal }) => unwrap(await eventsApi.getPostFees(eventId, signal)),
    ...FLOW_READ,
  });

/**
 * The backend's quote for one cart and code. Asked for by the checkout only (never in the background),
 * and kept for the checkout's life: a new checkout clears them.
 *
 * No abort signal, as `clubMembershipQuery`: the checkout watches the first quote with a disabled
 * reader, and a development-mode double mount must not cancel the read it starts.
 */
export const cartQuoteQuery = (eventId: string, items: readonly TicketCartItem[], promoCode: string | null) =>
  queryOptions({
    queryKey: eventKeys.cartQuote(eventId, items, promoCode),
    queryFn: async () =>
      unwrap(await eventsApi.getTicketCartFees({ postId: eventId, items: [...items], promoCode: promoCode ?? undefined })),
    staleTime: Infinity,
    retry: false,
    ...FLOW_READ,
  });
