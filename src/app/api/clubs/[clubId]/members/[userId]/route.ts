import { NextResponse } from "next/server";
import { mayActOnMember } from "~/features/clubs/logic/people";
import { readClubGate } from "~/features/clubs/server/member-gate";
import { removeMemberQuerySchema } from "~/lib/app-api/schemas/clubs";
import type { ClubMemberWriteResponse } from "~/lib/app-api/types/clubs";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubMemberParams } from "~/lib/validation/params";

/**
 * Remove one member, banning them unless the dialog's "Remove Only" was chosen
 * (`ClubMembersListView.swift:538-570`). A paid tier is refunded by the backend.
 *
 * **Any admin may do this; nobody may do it to the owner.** iOS's menu cannot offer the owner's row
 * (it is an ADMIN row), but a menu is not a gate, and a club whose owner has been removed from it
 * has nobody left who can act. The gate is ours as well as the backend's: see `member-gate.ts`.
 *
 * `ban` is always sent, because the backend's own default is to ban.
 */
export const DELETE = defineRoute({
  rateLimit: { key: "clubs:remove-member", perMinute: 30 },
  auth: "user",
  params: clubMemberParams,
  query: removeMemberQuerySchema,
  async handler({ api, params, query, user }) {
    const gate = await readClubGate(api, params.clubId, user.username);
    if (!mayActOnMember(gate, params.userId, "admin")) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    const result = await api.clubs.removeMember(params.clubId, params.userId, { ban: query.ban });
    return NextResponse.json<ClubMemberWriteResponse>({ success: result.success });
  },
  errors: { fallback: "Couldn't remove them. Please try again.", forwardMessage: false },
});
