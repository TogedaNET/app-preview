import { NextResponse } from "next/server";
import { toClubMemberRow } from "~/features/clubs/logic/people";
import { readClubGate } from "~/features/clubs/server/member-gate";
import { clubMembersQuerySchema } from "~/lib/app-api/schemas/clubs";
import type { ClubMembersResponse } from "~/lib/app-api/types/clubs";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";

/**
 * The people in one club (iOS `ClubMembersListView`). One route for four operations, because all
 * four answer `ListResponseDtoExtendedMiniUserForClub` and one person on one screen is one
 * rate-limit budget:
 * - `q` set → `searchClubMembers`, which is how iOS's search overlays the tabs;
 * - `tab=mutual` → `getMutualFriendsInClub`;
 * - `tab=no-tier` → `getMembersWithoutActiveSubscription`;
 * - otherwise → `getClubMembers`.
 *
 * **No-Tier is for admins of a club with tiers** (SPEC rule 2), and that is checked here, not only
 * in the tab row: the list says which paying members have lapsed, which is the club's business and
 * not a visitor's. A refusal is not-found, as everywhere else in this ticket.
 *
 * Every row is cut down on the server (SPEC § 5): the `ClubSubscriptionDto` the backend sends with
 * each member carries a credit balance, a period end and a pending tier, and a row draws a tier
 * name.
 */
export const GET = defineRoute({
  rateLimit: { key: "clubs:members", perMinute: 60 },
  auth: "user",
  params: clubIdParams,
  query: clubMembersQuerySchema,
  async handler({ api, params, query, user }) {
    const paging = { pageNumber: query.page, pageSize: query.size };
    if (query.tab === "no-tier" && !query.q) {
      const gate = await readClubGate(api, params.clubId, user.username);
      if (!gate.isAdmin || !gate.hasTiers) {
        return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
      }
    }
    const answer = query.q
      ? await api.clubs.searchClubMembers(params.clubId, { query: query.q, ...paging })
      : query.tab === "mutual"
        ? await api.users.getMutualFriendsInClub(params.clubId, paging)
        : query.tab === "no-tier"
          ? await api.clubs.getMembersWithoutActiveSubscription(params.clubId, paging)
          : await api.clubs.getClubMembers(params.clubId, paging);
    return NextResponse.json<ClubMembersResponse>({
      items: answer.data.map(toClubMemberRow),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the members.", forwardMessage: false },
});
