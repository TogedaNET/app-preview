"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { clubPeopleApi } from "~/lib/app-api/club-people";
import { unwrap } from "~/lib/app-api/errors";
import { CLUB_PEOPLE_PAGE_SIZE } from "~/lib/app-api/schemas/clubs";
import type { ClubMemberRow, ClubRequestRow, MemberTab } from "~/lib/app-api/types/clubs";
import { clubKeys } from "~/lib/query/keys";

/**
 * The club's members, page by page, at iOS's size of 30 (`ClubViewModel.swift:24, 30, 36, 108`).
 *
 * All, Mutual, No-Tier and each search text are separate keys, so switching tabs or clearing the
 * search does not throw away what was already loaded — which is what iOS gets from keeping four
 * arrays in one view model. An overtaken search is cancelled by the cache, so the newest answer wins.
 */
export function useClubMembers(clubId: string, tab: MemberTab, query: string) {
  return usePagedList<ClubMemberRow>({
    key: query ? clubKeys.membersSearch(clubId, query) : clubKeys.membersTab(clubId, tab),
    id: (member) => member.id,
    size: CLUB_PEOPLE_PAGE_SIZE,
    fetchPage: async (page, size, signal) =>
      unwrap(await clubPeopleApi.members(clubId, { page, size, tab, ...(query ? { query } : {}) }, signal)),
  });
}

/** The people who asked to join. Admins only; the route refuses anyone else with a 404. */
export function useClubRequests(clubId: string) {
  return usePagedList<ClubRequestRow>({
    key: clubKeys.requests(clubId),
    id: (request) => request.id,
    size: CLUB_PEOPLE_PAGE_SIZE,
    fetchPage: async (page, size, signal) => unwrap(await clubPeopleApi.requests(clubId, page, size, signal)),
  });
}
