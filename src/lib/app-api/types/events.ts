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
  ticketCartRequestSchema,
} from "../schemas/events";

export type ConfirmArrivalRequest = z.input<typeof confirmArrivalSchema>;

export type TicketCartRequest = z.input<typeof ticketCartRequestSchema>;

export type EventHostRequest = z.input<typeof eventHostSchema>;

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

/** confirmed: the arrival was sent. tooFar: more than 50 m from the event (nothing sent). */
export type ConfirmArrivalResponse = { success: boolean; result: "confirmed" | "tooFar"; meters?: number };

export type PostFeesResponse = PostFees;

export type PaymentSheetResponse = StripePaymentSheet;

export type EventTicketsResponse = EventTicket[];

export type TicketCartFeesResponse = TicketFeeResponse;

export type ReleaseHoldResponse = CheckoutHoldRelease;
