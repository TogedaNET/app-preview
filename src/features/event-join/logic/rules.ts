// Every decision the event join sheet makes, as plain functions (iOS EventJoinRules.swift,
// EventTicketCheckout.swift, EventTicketsPage.swift, EventCheckoutPage.swift, EventView.swift).
// Pure: no React and no server imports, so the browser, the routes and the tests share it.
import type { EventTicket, Post, PostFees, TicketFeeResponse, TicketOrderLine } from "~/lib/api/types";
import { type GateClub, membershipSteps } from "~/features/club-membership/logic/gate";
import { HOLD_MINUTES } from "~/features/tickets/logic/hold";
import { isTicketed } from "~/features/tickets/logic/ticketing";
import { checkoutAmount, formatMoney } from "~/lib/format/money";
import { formatShortDate, parseDate } from "~/lib/format/dates";

/** The event facts the rules read. The server's PostResponseDto has them all. */
export type JoinFacts = Pick<
  Post,
  | "status"
  | "currentUserStatus"
  | "currentUserArrivalStatus"
  | "askToJoin"
  | "payment"
  | "toPayment"
  | "maximumPeople"
  | "participantsCount"
  | "allowJoinAfterStart"
  | "needsLocationalConfirmation"
  | "fromDate"
  | "bannedForCurrentUser"
  | "clubId"
> & { requiredTierIds: readonly string[] };

// ── Event facts ───────────────────────────────────────────────────────────────

/** Started on the server, or past its start while the server still says NOT_STARTED. Ended never counts. */
export function isStartedLocally(f: Pick<JoinFacts, "status" | "fromDate">, now: Date): boolean {
  if (f.status === "HAS_STARTED") return true;
  if (f.status !== "NOT_STARTED") return false;
  const from = parseDate(f.fromDate);
  return from !== null && from.getTime() <= now.getTime();
}

/** Started and the host doesn't take late joins. No answer counts as no. */
export function joinClosedAfterStart(f: JoinFacts, now: Date): boolean {
  return isStartedLocally(f, now) && f.allowJoinAfterStart !== true;
}

/** Ticketed events always cost money (tickets are at least 1), flat ones when `payment > 0`. */
export function isPaidEvent(f: Pick<JoinFacts, "payment" | "toPayment">): boolean {
  return f.payment > 0 || f.toPayment != null;
}

/**
 * Whether this viewer sees the venue itself. An ask-to-join event keeps its address — and its exact
 * point on the map — for the people who are in it (iOS `!post.askToJoin || currentUserStatus == .PARTICIPATING`).
 * The owner and the hosts are participants, so iOS's check covers them; `isOwner` is here for the one
 * case the backend's status does not cover, an owner reading their own unpublished event.
 */
export function showsExactVenue(event: {
  askToJoin: boolean;
  currentUserStatus?: Post["currentUserStatus"];
  isOwner?: boolean;
}): boolean {
  return !event.askToJoin || event.isOwner === true || event.currentUserStatus === "PARTICIPATING";
}

export function isFull(f: Pick<JoinFacts, "maximumPeople" | "participantsCount">): boolean {
  return f.maximumPeople != null && f.maximumPeople <= f.participantsCount;
}

export function spotsLeft(f: Pick<JoinFacts, "maximumPeople" | "participantsCount">): number | null {
  return f.maximumPeople == null ? null : Math.max(0, f.maximumPeople - f.participantsCount);
}

/** Only free events can be left; refunds for paid ones go through the organizer. */
export function canLeave(f: Pick<JoinFacts, "payment">): boolean {
  return f.payment <= 0;
}

/** Paid events with participants can't be deleted. */
export function canDelete(f: Pick<JoinFacts, "payment" | "participantsCount">): boolean {
  return f.payment <= 0 || f.participantsCount < 2;
}

/** Open only to members of the event's club on certain tiers. */
export function hasTierGate(f: Pick<JoinFacts, "requiredTierIds" | "clubId">): boolean {
  return f.requiredTierIds.length > 0 && f.clubId != null;
}

/** Removed and banned by the host or by the event's club, so joining is refused. */
export function isRemoved(f: JoinFacts, clubBanned: boolean): boolean {
  return (
    f.currentUserStatus === "NOT_PARTICIPATING" &&
    f.status !== "HAS_ENDED" &&
    (f.bannedForCurrentUser === true || clubBanned)
  );
}

export const EVENT_REMOVED_MESSAGE = "You can't join this event again unless the host lets you back in.";
export const EVENT_CLUB_REMOVED_MESSAGE =
  "You were removed from this event's club, so you can't join its events unless a club admin lets you back in.";

/** Same wording as the event page's removed caption. */
export function removedMessage(clubBanned: boolean): string {
  return clubBanned ? EVENT_CLUB_REMOVED_MESSAGE : EVENT_REMOVED_MESSAGE;
}

// What an action did, for when it went through but the event couldn't be re-loaded after it.

/** A request, or a full event's waitlist, queues the user; otherwise they're in. */
export function assumeJoined<F extends JoinFacts>(f: F): F {
  if (f.askToJoin || isFull(f)) return { ...f, currentUserStatus: "IN_QUEUE" };
  return { ...f, currentUserStatus: "PARTICIPATING", participantsCount: f.participantsCount + 1 };
}

export function assumeLeft<F extends JoinFacts>(f: F): F {
  return { ...f, currentUserStatus: "NOT_PARTICIPATING", participantsCount: Math.max(0, f.participantsCount - 1) };
}

export function assumeRequestCancelled<F extends JoinFacts>(f: F): F {
  return { ...f, currentUserStatus: "NOT_PARTICIPATING" };
}

export function assumeStartedOrEnded<F extends JoinFacts>(f: F, action: "START" | "END"): F {
  return { ...f, status: action === "START" ? "HAS_STARTED" : "HAS_ENDED" };
}

// ── Pages ─────────────────────────────────────────────────────────────────────

/** A page that counts toward the progress bar, in the order a join walks through them. */
export type JoinStep = "clubRequest" | "tiers" | "review" | "details" | "tickets" | "checkout";
const JOIN_STEPS: readonly string[] = ["clubRequest", "tiers", "review", "details", "tickets", "checkout"];

export type HostAction = "start" | "stop" | "delete";

/**
 * How a join ended, read from the event's fresh status. iOS has a fifth, `clubRequested`, for a
 * members-only event whose club still has to approve the user; here the club steps belong to
 * `MembershipSheet`, which ends that journey on its own `clubRequested` page, so the event sheet
 * never reaches it.
 */
export type JoinOutcome = "joined" | "requested" | "requestedPaid" | "waitlisted";

export type JoinPage =
  | { kind: JoinStep }
  /** Web-only: the card form, where iOS presents its native PaymentSheet. */
  | { kind: "payment" }
  | { kind: "askToJoinInfo" }
  | { kind: "result"; outcome: JoinOutcome }
  /** A members-only event whose club couldn't be loaded, so the membership can't be checked yet. */
  | { kind: "clubUnavailable" }
  | { kind: "leave" }
  | { kind: "cancelRequest" }
  | { kind: "confirmArrival" }
  | { kind: "host"; action: HostAction }
  | { kind: "status"; status: "ended" | "ongoingJoined" }
  | { kind: "removed"; message: string }
  /** The account or device is blocked: the user was signed out. */
  | { kind: "blocked" };

export function isJoinStep(page: JoinPage): page is { kind: JoinStep } {
  return JOIN_STEPS.includes(page.kind);
}

const TITLES: Partial<Record<JoinPage["kind"], string>> = {
  clubRequest: "Club approval",
  tiers: "Membership",
  review: "Review",
  details: "Join",
  tickets: "Tickets",
  checkout: "Checkout",
  payment: "Checkout",
  askToJoinInfo: "How it works",
};

export function pageTitle(page: JoinPage): string {
  return TITLES[page.kind] ?? "";
}

const COMPACT: ReadonlySet<JoinPage["kind"]> = new Set([
  "details",
  "clubRequest",
  "result",
  "clubUnavailable",
  "leave",
  "cancelRequest",
  "confirmArrival",
  "host",
  "status",
  "removed",
  "blocked",
]);

/** One compact page fits the sheet to it; a multi-step join opens full height. */
export function isCompactSheet(current: JoinPage, journey: readonly JoinStep[]): boolean {
  return COMPACT.has(current.kind) && journey.length <= 1;
}

/** The bar: hidden on one-step journeys, and full on a result, which ends the journey. */
export function progress(
  journey: readonly JoinStep[],
  stack: readonly JoinPage[],
): { step: number; count: number } | null {
  if (journey.length <= 1) return null;
  const current = stack[stack.length - 1];
  if (!current) return null;
  if (current.kind === "result") return { step: journey.length, count: journey.length };
  const last = [...stack].reverse().find(isJoinStep);
  if (!last) return null;
  const index = journey.indexOf(last.kind);
  return index < 0 ? null : { step: index + 1, count: journey.length };
}

/** The page the sheet opens on, decided once. Null means the join flow (plan the steps). */
export function sheetEntry(f: JoinFacts, isOwner: boolean, clubBanned: boolean, now: Date): JoinPage | null {
  if (isOwner) {
    if (f.status === "HAS_ENDED") return { kind: "status", status: "ended" };
    // Dated events are deleted rather than started or stopped by hand.
    if (f.fromDate) return { kind: "host", action: "delete" };
    return { kind: "host", action: f.status === "HAS_STARTED" ? "stop" : "start" };
  }
  if (f.status === "HAS_ENDED") return { kind: "status", status: "ended" };
  if (isRemoved(f, clubBanned)) return { kind: "removed", message: removedMessage(clubBanned) };
  switch (f.currentUserStatus) {
    case "IN_QUEUE":
      return { kind: "cancelRequest" };
    case "PARTICIPATING":
      if (!isStartedLocally(f, now)) return { kind: "leave" };
      if (f.needsLocationalConfirmation && f.currentUserArrivalStatus !== "ARRIVED") return { kind: "confirmArrival" };
      return { kind: "status", status: "ongoingJoined" };
    default:
      return null;
  }
}

// ── Join steps ────────────────────────────────────────────────────────────────

export type BlockedReason = "ended" | "closedAfterStart" | "soldOut";

/** Checked before any membership step, so nobody pays for a club they can't use here. */
export function blockedReason(f: JoinFacts, now: Date): BlockedReason | null {
  if (f.status === "HAS_ENDED") return "ended";
  if (joinClosedAfterStart(f, now)) return "closedAfterStart";
  // Paid events have no waitlist.
  if (isPaidEvent(f) && isFull(f)) return "soldOut";
  return null;
}

/** The event's own steps. `ticketCount` is the active ticket types loaded, null when not loaded. */
export function eventSteps(f: JoinFacts, ticketCount: number | null): JoinStep[] {
  if (isTicketed(f)) return ticketCount === 1 ? ["checkout"] : ["tickets", "checkout"];
  if (f.payment > 0) return ["checkout"];
  return ["details"];
}

/** Club approval, then a tier, for a members-only event with its club loaded. */
export function eventMembershipSteps(f: JoinFacts, club: GateClub | null): JoinStep[] {
  if (!hasTierGate(f) || !club) return [];
  return membershipSteps(f.requiredTierIds, club);
}

/** The steps a join takes, in order. A blocked event is just its explanation. */
export function joinSteps(f: JoinFacts, club: GateClub | null, ticketCount: number | null, now: Date): JoinStep[] {
  if (blockedReason(f, now)) return ["details"];
  return [...eventMembershipSteps(f, club), ...eventSteps(f, ticketCount)];
}

/** Outcome from the fresh status. A paid order the webhook hasn't added yet counts as done. */
export function outcomeAfter(f: Pick<JoinFacts, "currentUserStatus" | "askToJoin">, paid: boolean): JoinOutcome {
  const requested: JoinOutcome = paid ? "requestedPaid" : "requested";
  switch (f.currentUserStatus) {
    case "PARTICIPATING":
      return "joined";
    case "IN_QUEUE":
      return f.askToJoin ? requested : "waitlisted";
    default:
      return f.askToJoin ? requested : "joined";
  }
}

// ── Good to know ──────────────────────────────────────────────────────────────

export type NoticeTint = "amber" | "blue" | "emerald" | "red" | "stone";

export type JoinNotice = {
  id: "approval" | "waitlist" | "spots" | "started" | "checkin" | "location" | "noLeave" | "hold" | BlockedReason;
  tint: NoticeTint;
  title: string;
  message: string;
  link?: "askToJoinInfo";
};

/**
 * The viewer's browser has blocked this site's access to their location, so they can't check
 * themselves in: the check-in notice tells them to ask the host instead (iOS `locationOff`).
 */
export type CheckInLocation = { locationOff: boolean; hostFirstName: string };

/**
 * What joining involves, in iOS's order. `orderIsPaid` is the priced order on checkout. `checkIn`
 * is only passed by the free details page, as iOS only passes `locationOff` there.
 */
export function joinNotices(f: JoinFacts, orderIsPaid: boolean, now: Date, checkIn?: CheckInLocation): JoinNotice[] {
  const notices: JoinNotice[] = [];

  if (f.askToJoin) {
    notices.push(
      orderIsPaid
        ? {
            id: "approval",
            tint: "amber",
            title: "Needs host approval",
            message:
              "Your payment is held until the host approves you. If they don't, **you get your money back automatically.**",
            link: "askToJoinInfo",
          }
        : {
            id: "approval",
            tint: "amber",
            title: "Needs host approval",
            message: "The host approves every request. We'll notify you when they respond.",
          },
    );
  }

  const left = spotsLeft(f);
  if (isFull(f) && !isPaidEvent(f) && !f.askToJoin) {
    notices.push({
      id: "waitlist",
      tint: "blue",
      title: "The event is full",
      message: "Join the waitlist and you'll be moved in automatically if a spot opens up.",
    });
  } else if (left !== null && left > 0 && left <= 5) {
    notices.push({
      id: "spots",
      tint: "amber",
      title: left === 1 ? "Only 1 spot left" : `Only ${left} spots left`,
      message: "Places are limited for this event.",
    });
  }

  if (isStartedLocally(f, now)) {
    notices.push({
      id: "started",
      tint: "blue",
      title: "Already started",
      message: "This event has already started, but you can still join.",
    });
  }

  if (f.needsLocationalConfirmation) {
    notices.push(
      checkIn?.locationOff
        ? {
            id: "checkin",
            tint: "amber",
            title: "Check-in at the venue",
            message: `Your location is off, so you can't check in yourself. At the event, ask **${checkIn.hostFirstName}** or a co-host to mark you as arrived, or you may be marked as a no-show.`,
          }
        : {
            id: "checkin",
            tint: "emerald",
            title: "Check-in at the venue",
            message:
              "When the event starts, confirm your arrival from the event page within 50 m of the location. This needs location access.",
          },
    );
  }

  if (f.askToJoin) {
    notices.push({
      id: "location",
      tint: "stone",
      title: "Location shared after approval",
      message: "The exact location is revealed once you're approved.",
    });
  }

  if (orderIsPaid) {
    if (!canLeave(f)) {
      notices.push({
        id: "noLeave",
        tint: "stone",
        title: "No leaving after paying",
        message: "Paid events can't be left once you join. For refunds, contact the organizer.",
      });
    }
    if (isTicketed(f)) {
      notices.push({
        id: "hold",
        tint: "stone",
        title: "Your order is held",
        // iOS: "Tapping Pay holds…" (no tapping on the web).
        message: `Selecting Pay holds your tickets for ${HOLD_MINUTES} minutes while you pay.`,
      });
    }
  }

  return notices;
}

/** Why the event can't be joined, as the details page's header. */
export function blockedNotice(reason: BlockedReason): JoinNotice {
  switch (reason) {
    case "ended":
      return { id: "ended", tint: "stone", title: "This event has ended", message: "It's no longer taking participants." };
    case "closedAfterStart":
      return {
        id: "closedAfterStart",
        tint: "stone",
        title: "Joining is closed",
        message:
          "This event is underway and isn't taking new participants. Follow the host to hear about their next events.",
      };
    case "soldOut":
      return {
        id: "soldOut",
        tint: "red",
        title: "Sold out",
        message: "There are no places left. If someone cancels, a spot opens up again, so check back later.",
      };
  }
}

export function blockedTitle(reason: BlockedReason): string {
  return { ended: "Ended", closedAfterStart: "Joining Closed", soldOut: "Sold Out" }[reason];
}

/** The details page for a free join, request or waitlist. */
export function detailsCopy(f: JoinFacts): { title: string; subtitle: string; action: string; processing: string } {
  if (f.askToJoin) {
    return {
      title: "Request to join",
      subtitle: "The host reviews every request before you're in.",
      action: "Request to Join",
      processing: "Sending…",
    };
  }
  if (isFull(f)) {
    return { title: "Join the waitlist", subtitle: "This event is full right now.", action: "Join Waitlist", processing: "Joining…" };
  }
  return { title: "Join this event", subtitle: "It's free, and you're in right away.", action: "Join", processing: "Joining…" };
}

// ── Tickets ───────────────────────────────────────────────────────────────────

export const MAX_QUANTITY_PER_PURCHASE = 10;

/** Why this user can't buy now (null = they can). Same gates as the flat checkout. */
export function purchaseBlockedLabel(f: JoinFacts, now: Date): string | null {
  if (f.currentUserStatus === "PARTICIPATING") return "Joined";
  if (f.currentUserStatus === "IN_QUEUE") return "Requested";
  if (f.status === "HAS_ENDED") return "Payment Locked";
  const from = parseDate(f.fromDate);
  const started = f.status === "HAS_STARTED" || (from !== null && from.getTime() <= now.getTime());
  if (started && f.allowJoinAfterStart === false) return "Ongoing";
  if (f.maximumPeople != null && f.maximumPeople <= f.participantsCount) return "Payment Locked";
  return null;
}

/** The ticket list: active tickets in the host's order. */
export function activeTickets(tickets: readonly EventTicket[]): EventTicket[] {
  return tickets.filter((t) => t.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** + on the list: 10 per type, its stock, and places left at the event. Only hints; the server decides. */
export function canAddTicket(ticket: EventTicket, quantity: number, totalQuantity: number, f: JoinFacts): boolean {
  const cap = Math.min(MAX_QUANTITY_PER_PURCHASE, ticket.remaining ?? MAX_QUANTITY_PER_PURCHASE);
  const placesLeft = f.maximumPeople == null ? null : f.maximumPeople - f.participantsCount;
  return quantity < cap && (placesLeft === null || totalQuantity < placesLeft);
}

/** The one-ticket checkout's stepper maximum. */
export function oneTicketMax(ticket: EventTicket, f: JoinFacts): number {
  const cap = MAX_QUANTITY_PER_PURCHASE;
  const placesLeft = f.maximumPeople == null ? cap : f.maximumPeople - f.participantsCount;
  return Math.max(1, Math.min(cap, ticket.remaining ?? cap, placesLeft));
}

export function hasMemberPrice(ticket: EventTicket): boolean {
  return ticket.discountedPrice < ticket.price;
}

/**
 * The picked ticket the server gives the member price to: the one it saves the most on, ties to the
 * dearer ticket, then list order.
 */
export function memberDiscountTicket(
  tickets: readonly EventTicket[],
  quantities: Readonly<Record<string, number>>,
): EventTicket | null {
  let best: EventTicket | null = null;
  for (const t of tickets) {
    if ((quantities[t.id] ?? 0) <= 0 || !hasMemberPrice(t)) continue;
    if (!best) {
      best = t;
      continue;
    }
    const saving = t.price - t.discountedPrice;
    const bestSaving = best.price - best.discountedPrice;
    if (saving !== bestSaving ? saving > bestSaving : t.price !== best.price ? t.price > best.price : t.sortOrder < best.sortOrder) {
      best = t;
    }
  }
  return best;
}

export function memberDiscountPercent(ticket: EventTicket): number {
  return (1 - ticket.discountedPrice / ticket.price) * 100;
}

/** "−20% on 1", or "1 free" at 100 % (club admins). */
export function memberDiscountTag(percent: number): string {
  const rounded = Math.round(percent);
  return rounded >= 100 ? "1 free" : `−${rounded}% on 1`;
}

export function memberDiscountLabel(percent: number): string {
  const rounded = Math.round(percent);
  return rounded >= 100 ? "Member discount: one ticket free" : `Member discount: ${rounded}% off one ticket`;
}

/** "Member price on **1 VIP** · −€5". */
export function memberPriceNote(ticket: EventTicket, symbol: string): string {
  const saving = Math.round((ticket.price - ticket.discountedPrice) * 100) / 100;
  return `Member price on **1 ${ticket.name}** · −${formatMoney(saving, symbol)}`;
}

export function continueTitle(totalQuantity: number): string {
  if (totalQuantity === 0) return "Continue";
  if (totalQuantity === 1) return "Continue · 1 ticket";
  return `Continue · ${totalQuantity} tickets`;
}

export type TicketStatus = { text: string; tone: "red" | "amber" | "muted" };

/** The buyer's status line: sold out, not on sale yet, ended, not on sale, or stock left. */
export function buyerStatus(ticket: EventTicket, now: Date): TicketStatus | null {
  if (ticket.soldOut) return { text: "Sold out", tone: "red" };
  if (!ticket.onSale) {
    const start = parseDate(ticket.salesStartDate);
    if (start && start.getTime() > now.getTime()) return { text: `On sale from ${formatShortDate(start)}`, tone: "amber" };
    const end = parseDate(ticket.salesEndDate);
    if (end && end.getTime() < now.getTime()) return { text: "Sales ended", tone: "muted" };
    return { text: "Not on sale", tone: "muted" };
  }
  if (ticket.remaining != null) return { text: `${ticket.remaining} left`, tone: "muted" };
  return null;
}

/** When an on-sale ticket stops selling, so the buyer sees how long they have. */
export function activeSaleEnd(ticket: EventTicket): Date | null {
  return ticket.onSale && !ticket.soldOut ? parseDate(ticket.salesEndDate) : null;
}

// ── Checkout ──────────────────────────────────────────────────────────────────

/** Zero-total orders go through joinWithTicketCart. */
export function isFreeOrder(quote: TicketFeeResponse): boolean {
  return quote.order.free === true || quote.fees.postPrice === 0;
}

/** Club admins get their free ticket without a tier, so the backend sends no tier name. */
export function isAdminDiscount(quote: TicketFeeResponse): boolean {
  const tier = quote.order.tierDiscount;
  return tier != null && !tier.tierName;
}

/** What the buyer pays: the subtotal when the host covers the fees, otherwise the total. */
export function buyerTotal(fees: PostFees, ownerPaysStripeFee: boolean | undefined): number {
  return ownerPaysStripeFee === true ? fees.postPrice : fees.totalPrice;
}

export function estimatedTax(fees: PostFees, ownerPaysStripeFee: boolean | undefined): number {
  return ownerPaysStripeFee === true ? 0 : fees.stripeFee + fees.togedaFee;
}

/** A member discount covers the whole flat price, so it's joined without paying. */
export function hasFullDiscount(fees: PostFees, payment: number): boolean {
  return payment > 0 && fees.postPrice === 0;
}

/** A discounted line's full price, from its own `originalUnitPrice`. Null when not discounted. */
export function lineOriginalSubtotal(line: TicketOrderLine): number | null {
  const original = line.originalUnitPrice;
  const unit = line.unitPrice;
  if (original == null || unit == null || original <= unit) return null;
  return original * (line.quantity ?? 0);
}

/** "€ 45.00 each · Tier discount · SUMMER10": explains a line instead of price × quantity. */
export function lineNote(
  line: TicketOrderLine,
  promoCode: string | null | undefined,
  adminDiscount: boolean,
  symbol: string,
): string | null {
  const parts: string[] = [];
  if ((line.quantity ?? 0) > 1 && line.unitPrice != null) parts.push(`${checkoutAmount(line.unitPrice, symbol)} each`);
  if (line.discounted === true) parts.push(adminDiscount ? "Admin discount" : "Tier discount");
  if (line.promoted === true && promoCode) parts.push(promoCode);
  return parts.length ? parts.join(" · ") : null;
}

/** "Pay € 95.00" or "Pay € 95.00 and Request". */
export function payTitle(total: string | null, askToJoin: boolean): string {
  const amount = total ? ` ${total}` : "";
  return askToJoin ? `Pay${amount} and Request` : `Pay${amount}`;
}

/** "This code doesn't beat your tier discount." when the code saved nothing over the tier. */
export function promoNote(quote: TicketFeeResponse | null): string | null {
  const promo = quote?.order.promoCode;
  if (promo?.discountAmount !== 0 || !quote?.order.tierDiscount) return null;
  return isAdminDiscount(quote)
    ? "This code doesn't beat your admin discount."
    : "This code doesn't beat your tier discount.";
}

/** Promo input: 32 characters at most; applied trimmed and upper-cased. */
export const PROMO_MAX_LENGTH = 32;
export function normalizePromo(input: string): string {
  return input.trim().toUpperCase();
}

// ── Event page button ─────────────────────────────────────────────────────────

export type EventPageButton =
  | {
      kind: "sheet";
      label: "Join" | "Leave" | "Waiting" | "Ongoing" | "Start the Event" | "Stop the Event" | "Delete the Event";
    }
  | { kind: "confirmArrival" }
  | { kind: "ended" }
  | { kind: "removed" };

/**
 * The event page's main button (EventView.bottomBar). Removed reads only the event's own ban. Like
 * the iOS page, an event past its start time counts as started even while the server says it hasn't.
 */
export function eventPageButton(f: JoinFacts, isOwner: boolean, now: Date): EventPageButton {
  if (isOwner) {
    if (f.status === "HAS_ENDED") return { kind: "ended" };
    if (f.fromDate) return { kind: "sheet", label: "Delete the Event" };
    return { kind: "sheet", label: f.status === "HAS_STARTED" ? "Stop the Event" : "Start the Event" };
  }
  if (f.bannedForCurrentUser === true && f.currentUserStatus === "NOT_PARTICIPATING" && f.status !== "HAS_ENDED") {
    return { kind: "removed" };
  }
  if (f.status === "HAS_ENDED") return { kind: "ended" };
  if (isStartedLocally(f, now)) {
    if (
      f.currentUserStatus === "PARTICIPATING" &&
      f.needsLocationalConfirmation &&
      f.currentUserArrivalStatus !== "ARRIVED"
    ) {
      return { kind: "confirmArrival" };
    }
    return { kind: "sheet", label: "Ongoing" };
  }
  if (f.currentUserStatus === "PARTICIPATING") return { kind: "sheet", label: "Leave" };
  if (f.currentUserStatus === "IN_QUEUE") return { kind: "sheet", label: "Waiting" };
  return { kind: "sheet", label: "Join" };
}
