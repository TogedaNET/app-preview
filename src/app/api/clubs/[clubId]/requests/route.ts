import { NextResponse } from "next/server";
import { toClubRequestRow } from "~/features/clubs/logic/people";
import { readClubGate } from "~/features/clubs/server/member-gate";
import { clubPeoplePageSchema } from "~/lib/app-api/schemas/clubs";
import type { ClubRequestsResponse } from "~/lib/app-api/types/clubs";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";

/**
 * The people who asked to join one club (`getJoinRequestParticipants_1`, iOS
 * `ClubJoinRequestsView`). **Admins only**, checked here and not only on the page: every row is
 * somebody's name and photo, and a stranger should not learn that a club has requests at all. A
 * refusal is not-found, as 3.4's ban lists are.
 *
 * `ClubJoinRequestDto.user` is optional in the spec and iOS skips a request without one
 * (`ClubJoinRequestsView.swift:44`), so such a row is dropped here rather than drawn nameless.
 */
export const GET = defineRoute({
  rateLimit: { key: "clubs:requests", perMinute: 60 },
  auth: "user",
  params: clubIdParams,
  query: clubPeoplePageSchema,
  async handler({ api, params, query, user }) {
    const gate = await readClubGate(api, params.clubId, user.username);
    if (!gate.isAdmin) return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });

    const answer = await api.clubs.getJoinRequestParticipants_1(params.clubId, {
      pageNumber: query.page,
      pageSize: query.size,
    });
    return NextResponse.json<ClubRequestsResponse>({
      items: answer.data.flatMap((request) => (request.user ? [toClubRequestRow(request.user, request)] : [])),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the join requests.", forwardMessage: false },
});
