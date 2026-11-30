import { env } from "~/env.js";
import { getServiceToken } from "./auth";

// ── Enums ────────────────────────────────────────────────────────────────────

export type Accessibility = "PUBLIC" | "PRIVATE";
export type ParticipantStatus = "NOT_PARTICIPATING" | "IN_QUEUE" | "PARTICIPATING";
export type ParticipantRole = "HOST" | "CO_HOST" | "NORMAL";
export type ArrivalStatus = "ARRIVED" | "NOT_SHOWN" | "NONE";
export type EventStatus = "NOT_STARTED" | "HAS_STARTED" | "HAS_ENDED";
export type UserRole = "NORMAL" | "ADMINISTRATOR" | "PARTNER" | "AMBASSADOR";
export type ClubMemberRole = "ADMIN" | "MEMBER";
export type ClubPermissions = "ALL" | "ADMINS_ONLY";

// ── Shared models ────────────────────────────────────────────────────────────

export interface Location {
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface Interest {
  name: string;
  icon: string;
  category: string;
}

export interface Currency {
  name: string;
  symbol: string;
  code: string;
}

export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  profilePhotos: string[];
  occupation: string;
  location: Location;
  birthDate: string;
  isDeleted: boolean;
  userRole: UserRole;
  email?: string;
}

// ── Event (Post) ──────────────────────────────────────────────────────────────

export interface Event {
  id: string;
  title: string;
  images: string[];
  description: string;
  maximumPeople: number;
  location: Location;
  toDate: string;
  fromDate: string;
  createdAt: string;
  interests: Interest[];
  owner: UserProfile;
  // For an event with ticket types: `payment` is the cheapest active ticket and `toPayment` the most
  // expensive. `toPayment` is null/absent for a flat-price (or free) event — that is how the web tells
  // the two checkout flows apart (older backends don't send it at all).
  payment: number;
  toPayment?: number | null;
  currency: Currency;
  currentUserStatus: ParticipantStatus;
  currentUserRole: ParticipantRole;
  currentUserArrivalStatus: ArrivalStatus;
  accessibility: Accessibility;
  askToJoin: boolean;
  needsLocationalConfirmation: boolean;
  rating: number;
  hasTickets: boolean;
  clubId: string | null;
  participantsCount: number;
  status: EventStatus;
  savedByCurrentUser: boolean;
  chatRoomId: string | null;
  blockedForCurrentUser: boolean;
  chatRoomIsRestricted: boolean;
  allowJoinAfterStart: boolean;
  ownerPaysStripeFee?: boolean;
}

// ── Ticket types & checkout ──────────────────────────────────────────────────

export interface EventTicket {
  id: string;
  name: string;
  description?: string | null;
  /** List price. */
  price: number;
  /** Price for the caller after their club-tier discount (equals `price` when there is none). */
  discountedPrice: number;
  currencyCode?: string | null;
  capacity?: number | null;
  soldCount: number;
  /** Seats left; null means unlimited. */
  remaining?: number | null;
  salesStartDate?: string | null;
  salesEndDate?: string | null;
  sortOrder: number;
  isActive: boolean;
  soldOut: boolean;
  onSale: boolean;
}

export interface TicketCartItem {
  ticketId: string;
  quantity: number;
}

export interface TicketCart {
  items: TicketCartItem[];
  promoCode?: string;
}

export interface TicketOrderLine {
  ticketId: string;
  ticketName: string;
  quantity: number;
  originalUnitPrice: number;
  unitPrice: number;
  discountPercentage: number;
  /** The club-tier discount priced this line. */
  discounted: boolean;
  /** The promo code priced this line. */
  promoted: boolean;
  subtotal: number;
}

export interface TicketOrder {
  quantity: number;
  total: number;
  free: boolean;
  lines: TicketOrderLine[];
  promoCode?: { id: string; code: string; discountPercentage: number; discountAmount: number } | null;
  tierDiscount?: {
    tierId?: string | null;
    tierName?: string | null;
    discountPercentage: number;
    discountAmount: number;
  } | null;
}

export interface PostFees {
  stripeFee: number;
  togedaFee: number;
  postPrice: number;
  totalPrice: number;
  currency?: Currency;
  // Present when a discount applies: the pre-discount price and the amount off.
  originalPrice?: number;
  discountedAmount?: number;
}

export interface TicketFeeResponse {
  order: TicketOrder;
  fees: PostFees;
}

export interface StripePaymentSheet {
  clientSecret: string;
  publishableKey: string;
  ownerStripeAccountId: string;
}

// ── Club ──────────────────────────────────────────────────────────────────────

export interface Club {
  id: string;
  owner: UserProfile;
  title: string;
  images: string[];
  description: string;
  location: Location;
  accessibility: Accessibility;
  askToJoin: boolean;
  currentUserStatus: ParticipantStatus;
  currentUserRole: ClubMemberRole | null;
  interests: Interest[];
  memories: string[];
  membersCount: number;
  previewMembers: UserProfile[];
  permissions: ClubPermissions;
  chatRoomId: string | null;
  blockedForCurrentUser: boolean;
  createdAt: string;
  chatRoomIsRestricted: boolean;
}

// ── Fetch helpers ─────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string): Promise<T> {
  const token = await getServiceToken();
  const response = await fetch(`${env.BACKEND_URL}${path}`, {
    headers: {
      accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    const err = new Error(`API ${path} failed: ${response.status} ${body}`);
    (err as NodeJS.ErrnoException).code = String(response.status);
    throw err;
  }

  return response.json() as Promise<T>;
}

export function fetchEvent(id: string): Promise<Event> {
  return apiFetch<Event>(`/posts/${id}`);
}

export function fetchEventTickets(id: string): Promise<EventTicket[]> {
  return apiFetch<EventTicket[]>(`/posts/${id}/tickets`);
}

export async function fetchEventParticipants(id: string, pageSize = 20): Promise<UserProfile[]> {
  const res = await apiFetch<{ data: { user: UserProfile }[] }>(
    `/posts/${id}/participants?pageNumber=0&pageSize=${pageSize}`
  );
  return (res.data ?? []).map((entry) => entry.user);
}

export function fetchClub(id: string): Promise<Club> {
  return apiFetch<Club>(`/clubs/${id}`);
}

export async function fetchClubMembers(id: string, pageSize = 20): Promise<UserProfile[]> {
  const res = await apiFetch<{ data: { user: UserProfile }[] }>(
    `/clubs/${id}/members?pageNumber=0&pageSize=${pageSize}`
  );
  return (res.data ?? []).map((entry) => entry.user);
}
