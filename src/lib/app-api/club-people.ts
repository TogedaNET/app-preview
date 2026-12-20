// The people in one club: its members, its join requests, and every owner or admin action on them.
// One function per route; safe for client components. The session rides along in the cookie, so
// nothing here takes a token, and the person acted on is always a path segment, never a body field.
import { call, postJson, q } from "./core";
import type {
  ClubMembersResponse,
  ClubMemberWriteResponse,
  ClubRequestsResponse,
  MemberTab,
} from "./types/clubs";

const club = (clubId: string) => `/api/clubs/${q(clubId)}`;
const member = (clubId: string, userId: string) => `${club(clubId)}/members/${q(userId)}`;
const paging = (page: number, size: number) => `page=${page}&size=${size}`;

export const clubPeopleApi = {
  /** All members, the mutual friends among them, those without a tier, or a search across them. */
  members: (
    clubId: string,
    options: { page: number; size: number; tab: MemberTab; query?: string },
    signal?: AbortSignal,
  ) =>
    call<ClubMembersResponse>(
      `${club(clubId)}/members?${paging(options.page, options.size)}&tab=${options.tab}` +
        (options.query ? `&q=${q(options.query)}` : ""),
      { signal },
    ),

  /** The people waiting for an admin's answer. Admins only. */
  requests: (clubId: string, page: number, size: number, signal?: AbortSignal) =>
    call<ClubRequestsResponse>(`${club(clubId)}/requests?${paging(page, size)}`, { signal }),

  /** Confirm or Delete one of them. */
  decideRequest: (clubId: string, userId: string, action: "ACCEPT" | "DENY") =>
    call<ClubMemberWriteResponse>(`${club(clubId)}/requests/${q(userId)}`, postJson({ action })),

  /** Owner only: hand over the admin role. */
  addAdmin: (clubId: string, userId: string) =>
    call<ClubMemberWriteResponse>(`${member(clubId, userId)}/admin`, { method: "POST" }),

  /** Owner only: take it back. */
  removeAdmin: (clubId: string, userId: string) =>
    call<ClubMemberWriteResponse>(`${member(clubId, userId)}/admin`, { method: "DELETE" }),

  /** Owner only, free tiers only. */
  assignTier: (clubId: string, userId: string, tierId: string) =>
    call<ClubMemberWriteResponse>(`${member(clubId, userId)}/tier`, { ...postJson({ tierId }), method: "PUT" }),

  /** Any admin. `ban` is always sent: the backend's own default is to ban. */
  remove: (clubId: string, userId: string, ban: boolean) =>
    call<ClubMemberWriteResponse>(`${member(clubId, userId)}?ban=${ban ? "true" : "false"}`, { method: "DELETE" }),
};
