// Our own /api routes, events: the viewer's status, tickets, payment and host actions: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../events.ts returns the same T.
// Types only: safe for client components.
import type { z } from "zod";
import type {
  ArrivalStatus,
  CheckoutHoldRelease,
  EventTicket,
  LocationStatus,
  MiniEventTicket,
  ParticipantRole,
  ParticipantStatus,
  ParticipantType,
  Post,
  PostFees,
  StripePaymentSheet,
  TicketFeeResponse,
  UserRole,
} from "~/lib/api/types";
import type {
  chatPermissionsSchema,
  checkInSchema,
  confirmArrivalSchema,
  eventHostSchema,
  participantsQuerySchema,
  ticketCartSchema,
} from "../schemas/events";

// The browser passes the event with the body; the client puts it in the path.
export type ConfirmArrivalRequest = { postId: string } & z.input<typeof confirmArrivalSchema>;

export type TicketCartRequest = { postId: string } & z.input<typeof ticketCartSchema>;

export type EventHostRequest = { postId: string } & z.input<typeof eventHostSchema>;

/** The ended event's chat permissions: only the fields that changed (ticket 3.5, R9). */
export type ChatPermissionsRequest = { postId: string } & z.input<typeof chatPermissionsSchema>;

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
  /**
   * The host's first name, for the notices that tell a participant to ask them to mark an arrival.
   * Already public: the page's host row shows the full name.
   */
  hostFirstName: string;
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

// ── Event people (ticket 3.3) ─────────────────────────────────────────────────
// Rows are cut down on the server: no birthDate, location, occupation or isDeleted from MiniUser,
// and no price from a ticket, because no row draws them (web-rules rule 6).

/** One ticket type on a participant's row. `arrivedQuantity` is sent only by a backend that tracks it. */
export type ParticipantTicket = Pick<MiniEventTicket, "id" | "name" | "quantity"> & {
  arrivedQuantity?: number;
};

/** The person every people list draws: photo and name, plus the seal their user role earns. */
export type PersonRowData = {
  id: string;
  firstName: string;
  lastName: string;
  photo?: string;
  userRole: UserRole;
};

/**
 * One participant. `tickets` is present only when the viewer may see this person's tickets — a
 * host, a co-host, or the person themselves (`UsersListView.swift:768-770`). Everyone else gets
 * `guests`, the "+N guests" count, and never learns what was bought.
 */
export type ParticipantRow = PersonRowData & {
  type: ParticipantType;
  locationStatus: LocationStatus;
  tickets?: ParticipantTicket[];
  /** Everyone on the hidden tickets except the buyer; 0 when they came alone. */
  guests: number;
};

/** One person who asked to join. The host sees their tickets: they are the host. */
export type JoinRequestRow = PersonRowData & {
  /** Seconds since 1970, as the backend sends it (`UserRequestComponent.swift:178-193`). */
  expiration?: number;
  tickets: ParticipantTicket[];
};

export type EventParticipantsResponse = { items: ParticipantRow[]; lastPage: boolean };
export type EventJoinRequestsResponse = { items: JoinRequestRow[]; lastPage: boolean };
export type EventWaitlistResponse = { items: PersonRowData[]; lastPage: boolean };

/**
 * Hiding or revealing an event. The backend's own flag is forwarded rather than assumed: iOS acts
 * only when it is true (`EventView.swift:623, 296`). `SuccessResponse` cannot carry it — its
 * `success` is the literal `true`.
 */
/** What a check-in answers: that participant's row as the server now has it. */
export type ParticipantRowResponse = ParticipantRow;

export type ParticipantsQuery = z.input<typeof participantsQuerySchema>;
export type CheckInRequest = z.input<typeof checkInSchema>;

/** Re-exported so the browser client and the people components need only this file. */
export type { LocationStatus, ParticipantType };
