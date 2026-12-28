import { NextResponse } from "next/server";
import { mayActOnMember } from "~/features/clubs/logic/people";
import { readClubGate } from "~/features/clubs/server/member-gate";
import type { TogedaApi } from "~/lib/api";
import type { ClubMemberWriteResponse } from "~/lib/app-api/types/clubs";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubMemberParams } from "~/lib/validation/params";

/**
 * The club's admin role: POST makes one (`addAdminRole`), DELETE takes it back (`removeAdminRole`)
 * — iOS's "Make an Admin" and "Remove as an Admin" (`ClubMembersListView.swift:299-327`).
 *
 * **Owner only**, as iOS has it: both rows sit inside `if club.owner.id == cuser.id`, so an admin
 * cannot promote anyone. Our own gate adds that **nobody may demote the owner**, which iOS's menu
 * cannot offer but a crafted request could (`member-gate.ts`). A refusal is not-found.
 *
 * Both operations answer `SuccessDto`, so both forward the flag rather than assuming it
 * (QA-FINDINGS 22.1).
 */
async function asOwner(
  api: TogedaApi,
  clubId: string,
  userId: string,
  username: string,
  act: () => Promise<{ success: boolean }>,
): Promise<Response> {
  const gate = await readClubGate(api, clubId, username);
  if (!mayActOnMember(gate, userId, "owner")) {
    return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
  }
  const result = await act();
  return NextResponse.json<ClubMemberWriteResponse>({ success: result.success });
}

export const POST = defineRoute({
  rateLimit: { key: "clubs:admin-role", perMinute: 30 },
  auth: "user",
  params: clubMemberParams,
  handler: ({ api, params, user }) =>
    asOwner(api, params.clubId, params.userId, user.username, () =>
      api.clubs.addAdminRole(params.clubId, params.userId),
    ),
  errors: { fallback: "Couldn't make them an admin. Please try again.", forwardMessage: false },
});

export const DELETE = defineRoute({
  rateLimit: { key: "clubs:admin-role", perMinute: 30 },
  auth: "user",
  params: clubMemberParams,
  handler: ({ api, params, user }) =>
    asOwner(api, params.clubId, params.userId, user.username, () =>
      api.clubs.removeAdminRole(params.clubId, params.userId),
    ),
  errors: { fallback: "Couldn't remove the role. Please try again.", forwardMessage: false },
});
