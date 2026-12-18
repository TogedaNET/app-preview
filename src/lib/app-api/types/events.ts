// Our own /api routes, events: the viewer's status, tickets, payment and host actions: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../events.ts returns the same T.
// Types only: safe for client components.
import type { z } from "zod";
import type {
  ArrivalStatus,
  CheckoutHoldRelease,
  EventTicket,
  ParticipantRole,
  ParticipantStatus,
  Post,
  PostFees,
  StripePaymentSheet,
  TicketFeeResponse,
} from "~/lib/api/types";
import type {
  confirmArrivalSchema,
  eventHostSchema,
  ticketCartSchema,
} from "../schemas/events";

// The browser passes the event with the body; the client puts it in the path.
export type ConfirmArrivalRequest = { postId: string } & z.input<typeof confirmArrivalSchema>;

export type TicketCartRequest = { postId: string } & z.input<typeof ticketCartSchema>;

export type EventHostRequest = { postId: string } & z.input<typeof eventHostSchema>;

/**
 * The event as the signed-in viewer sees it: what the join sheet decides with (iOS reloads the
 * PostResponseDto). Dev-only fields (`toPayment`, `bannedForCurrentUser`) are absent on prod.
 */
export type EventViewer = Pick<
  Post,
  | "id"
  | "title"
  | "status"
  | "currentUserStatus"
  | "currentUserArrivalStatus"
  | "askToJoin"
  | "payment"
  | "toPayment"
  | "currency"
  | "maximumPeople"
  | "participantsCount"
  | "allowJoinAfterStart"
  | "needsLocationalConfirmation"
  | "fromDate"
  | "toDate"
  | "bannedForCurrentUser"
  | "clubId"
  | "ownerPaysStripeFee"
  | "description"
> & {
  image: string | null;
  /** "City, Country" (locationCityAndCountry). */
  place: string;
  /**
   * The venue's name and address. Null on an ask-to-join event until the viewer is in, as iOS
   * reveals the exact location only after approval.
   */
  venue: { name: string; address: string | null } | null;
  requiredTierIds: string[];
  /** The viewer owns the event (owner.id is the token's username). */
  isOwner: boolean;
  /** The event's club banned the viewer. Looked up only when the event itself is banned. */
  clubBannedForCurrentUser: boolean;
};

/** "NONE" when the backend leaves currentUserStatus out; it isn't a spec value. */
export type EventStatusResponse = {
  currentUserStatus: ParticipantStatus | "NONE";
  currentUserRole: ParticipantRole;
  currentUserArrivalStatus: ArrivalStatus;
  event: EventViewer;
};

/**
 * Hiding or revealing an event. The backend's own flag is forwarded rather than assumed: iOS acts
 * only when it is true (`EventView.swift:623, 296`).
 */
export type HideEventResponse = { success: boolean };

/** confirmed: the arrival was sent. tooFar: more than 50 m from the event (nothing sent). */
export type ConfirmArrivalResponse = { success: boolean; result: "confirmed" | "tooFar"; meters?: number };

export type PostFeesResponse = PostFees;

export type PaymentSheetResponse = StripePaymentSheet;

export type EventTicketsResponse = EventTicket[];

export type TicketCartFeesResponse = TicketFeeResponse;

export type ReleaseHoldResponse = CheckoutHoldRelease;
