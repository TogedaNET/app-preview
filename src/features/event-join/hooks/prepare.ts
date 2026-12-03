"use client";

import type { EventTicket } from "~/lib/api/types";
import { clubsApi } from "~/lib/app-api/clubs";
import { eventsApi } from "~/lib/app-api/events";
import type { ClubMembershipResponse } from "~/lib/app-api/types/clubs";
import type { EventViewer } from "~/lib/app-api/types/events";
import { isAccountBlocked } from "~/lib/app-api/errors";
import { gateClubFromMembership, needsTier } from "~/features/club-membership/logic/gate";
import {
  activeTickets,
  blockedReason,
  hasTierGate,
  isTicketedEvent,
  sheetEntry,
} from "../logic/rules";

// What the event sheet loads before it opens (iOS EventJoinModel.prepare): the fresh event, its
// club for a members-only event, and its tickets as this viewer is priced.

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
export async function fetchEvent(token: string, postId: string): Promise<EventViewer | "blocked" | null> {
  try {
    const res = await eventsApi.getEventStatus(token, postId);
    if (res.ok) return res.data.event;
    return isAccountBlocked(res) ? "blocked" : null;
  } catch {
    return null;
  }
}

/** Paid participants are added by Stripe's webhook: wait briefly while the event still says NOT_PARTICIPATING (R42). */
export async function refreshAfterPayment(token: string, postId: string, fallback: EventViewer): Promise<EventViewer> {
  const read = async () => {
    const fresh = await fetchEvent(token, postId);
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
export async function loadTickets(token: string, postId: string): Promise<{ tickets: EventTicket[] | null; error: string | null }> {
  const connection = "Check your connection and try again.";
  try {
    const res = await eventsApi.getEventTickets(token, postId);
    if (res.ok) return { tickets: activeTickets(res.data), error: null };
    if (res.status === 400 || res.status === 403 || res.status === 404) return { tickets: null, error: res.data.error ?? connection };
    return { tickets: null, error: connection };
  } catch {
    return { tickets: null, error: connection };
  }
}

async function loadMembership(token: string, clubId: string): Promise<ClubMembershipResponse | null> {
  try {
    const res = await clubsApi.getClubMembership(token, clubId);
    return res.ok ? res.data : null;
  } catch {
    return null;
  }
}

/**
 * Loads what a join needs. Other pages (host, leave, cancel, …) open from the fresh event alone.
 * `waitForTier`: back from a tier payment, so give the webhook up to 4 tries a second apart.
 */
export async function prepareJoin(
  token: string,
  postId: string,
  known: EventViewer,
  opts: { waitForTier?: boolean } = {},
): Promise<Prepared> {
  const fresh = await fetchEvent(token, postId);
  if (fresh === "blocked") return { event: known, membership: null, tickets: null, ticketsError: null, blocked: true };
  const event = fresh ?? known;
  const now = new Date();
  if (sheetEntry(event, event.isOwner, event.clubBannedForCurrentUser, now)) {
    return { event, membership: null, tickets: null, ticketsError: null, blocked: false };
  }

  let membership: ClubMembershipResponse | null = null;
  if (hasTierGate(event) && event.clubId) {
    const clubId = event.clubId;
    membership = await loadMembership(token, clubId);
    if (opts.waitForTier) {
      for (let attempt = 1; attempt < 4 && membership && needsTier(event.requiredTierIds, gateClubFromMembership(membership)); attempt++) {
        await sleep(1000);
        membership = (await loadMembership(token, clubId)) ?? membership;
      }
    }
  }

  let tickets: EventTicket[] | null = null;
  let ticketsError: string | null = null;
  if (isTicketedEvent(event) && !blockedReason(event, now)) {
    ({ tickets, error: ticketsError } = await loadTickets(token, postId));
  }
  const stillActivating =
    opts.waitForTier === true && membership !== null && needsTier(event.requiredTierIds, gateClubFromMembership(membership));
  return { event, membership, tickets, ticketsError, blocked: false, stillActivating };
}
