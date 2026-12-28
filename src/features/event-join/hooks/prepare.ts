"use client";

import type { QueryClient } from "@tanstack/react-query";
import type { EventTicket } from "~/lib/api/types";
import type { ClubMembershipResponse } from "~/lib/app-api/types/clubs";
import type { EventViewer } from "~/lib/app-api/types/events";
import { AppApiError, isAccountBlocked } from "~/lib/app-api/errors";
import { readFresh } from "~/lib/query/client";
import { clubMembershipQuery } from "~/lib/query/clubs";
import { eventStatusQuery, eventTicketsQuery } from "~/lib/query/events";
import { eventKeys } from "~/lib/query/keys";
import { gateClubFromMembership, needsTier } from "~/features/club-membership/logic/gate";
import { isTicketed } from "~/features/tickets/logic/ticketing";
import {
  activeTickets,
  blockedReason,
  hasTierGate,
  sheetEntry,
} from "../logic/rules";
import { ticketsErrorMessage } from "../logic/tickets-error";

// What the event sheet loads before it opens (iOS EventJoinModel.prepare): the fresh event, its
// club for a members-only event, and its tickets as this viewer is priced. Every read goes through
// the query cache, so the page behind shows the same copy.

export type Prepared = {
  event: EventViewer;
  /** The club membership of a members-only event; null when it couldn't be loaded. */
  membership: ClubMembershipResponse | null;
  /** Active tickets in the host's order; null when not loaded (or failed). */
  tickets: EventTicket[] | null;
  ticketsError: string | null;
  /** The account or device is blocked: the user has to be signed out. */
  blocked: boolean;
  /** Back from a tier payment, but the tier doesn't count yet (R81's message on the tiers page). */
  stillActivating?: boolean;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The event as this viewer sees it, silently: null when it couldn't be loaded. */
export async function fetchEvent(client: QueryClient, postId: string): Promise<EventViewer | "blocked" | null> {
  try {
    return (await readFresh(client, eventStatusQuery(postId))).event;
  } catch (err) {
    return err instanceof AppApiError && isAccountBlocked(err) ? "blocked" : null;
  }
}

/** Paid participants are added by Stripe's webhook: wait briefly while the event still says NOT_PARTICIPATING (R42). */
export async function refreshAfterPayment(client: QueryClient, postId: string, fallback: EventViewer): Promise<EventViewer> {
  const read = async () => {
    const fresh = await fetchEvent(client, postId);
    return fresh === "blocked" ? null : fresh;
  };
  let latest = await read();
  for (let retries = 0; latest?.currentUserStatus === "NOT_PARTICIPATING" && retries < 2; retries++) {
    await sleep(1000);
    latest = await read();
  }
  return latest ?? fallback;
}

/** The ticket list (R13, R44): 400/403/404 explain themselves, anything else is the connection. */
export async function loadTickets(client: QueryClient, postId: string): Promise<{ tickets: EventTicket[] | null; error: string | null }> {
  try {
    return { tickets: activeTickets(await readFresh(client, eventTicketsQuery(postId))), error: null };
  } catch (err) {
    return { tickets: null, error: ticketsErrorMessage(err) };
  }
}

async function loadMembership(client: QueryClient, clubId: string): Promise<ClubMembershipResponse | null> {
  try {
    return await readFresh(client, clubMembershipQuery(clubId));
  } catch {
    return null;
  }
}

/**
 * Loads what a join needs. Other pages (host, leave, cancel, …) open from the fresh event alone.
 * `waitForTier`: back from a tier payment, so give the webhook up to 4 tries a second apart.
 *
 * `known` is the copy to fall back on when the fresh read fails. The event page always has one, so
 * it always gets a sheet; a feed card (ticket 2.1) has nothing but an id — its row is deliberately
 * too narrow to build a sheet from — so it passes null and gets null when the read fails, and shows
 * a message instead of a sheet about an event it could not read.
 */
export async function prepareJoin(
  client: QueryClient,
  postId: string,
  known: EventViewer,
  opts?: { waitForTier?: boolean },
): Promise<Prepared>;
export async function prepareJoin(
  client: QueryClient,
  postId: string,
  known: EventViewer | null,
  opts?: { waitForTier?: boolean },
): Promise<Prepared | null>;
export async function prepareJoin(
  client: QueryClient,
  postId: string,
  known: EventViewer | null,
  opts: { waitForTier?: boolean } = {},
): Promise<Prepared | null> {
  // Every sheet prices its own cart: a quote from an earlier sheet may be for other prices.
  client.removeQueries({ queryKey: eventKeys.cartQuotes(postId) });
  const fresh = await fetchEvent(client, postId);
  if (fresh === "blocked") {
    // With no copy to show, there is no sheet to open: `call()` has already raised the block, and
    // BlockGate takes this person to /blocked.
    return known === null ? null : { event: known, membership: null, tickets: null, ticketsError: null, blocked: true };
  }
  const event = fresh ?? known;
  if (event === null) return null;
  const now = new Date();
  if (sheetEntry(event, event.isOwner, event.clubBannedForCurrentUser, now)) {
    return { event, membership: null, tickets: null, ticketsError: null, blocked: false };
  }

  let membership: ClubMembershipResponse | null = null;
  if (hasTierGate(event) && event.clubId) {
    const clubId = event.clubId;
    membership = await loadMembership(client, clubId);
    if (opts.waitForTier) {
      for (let attempt = 1; attempt < 4 && membership && needsTier(event.requiredTierIds, gateClubFromMembership(membership)); attempt++) {
        await sleep(1000);
        membership = (await loadMembership(client, clubId)) ?? membership;
      }
    }
  }

  let tickets: EventTicket[] | null = null;
  let ticketsError: string | null = null;
  if (isTicketed(event) && !blockedReason(event, now)) {
    ({ tickets, error: ticketsError } = await loadTickets(client, postId));
  }
  const stillActivating =
    opts.waitForTier === true && membership !== null && needsTier(event.requiredTierIds, gateClubFromMembership(membership));
  return { event, membership, tickets, ticketsError, blocked: false, stillActivating };
}
