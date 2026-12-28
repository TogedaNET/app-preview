import { NextResponse } from "next/server";
import { readClubGate } from "~/features/clubs/server/member-gate";
import { clubRequestDecisionSchema } from "~/lib/app-api/schemas/clubs";
import type { ClubMemberWriteResponse } from "~/lib/app-api/types/clubs";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubMemberParams } from "~/lib/validation/params";

/**
 * Confirm or Delete one club join request (`joinRequest`, iOS `ClubJoinRequestsView.swift:45-72`).
 * Admins only, and `SuccessDto`'s flag is forwarded rather than assumed (QA-FINDINGS 22.1): iOS acts
 * only on a true answer too.
 */
export const POST = defineRoute({
  rateLimit: { key: "clubs:request-decision", perMinute: 30 },
  auth: "user",
  params: clubMemberParams,
  body: clubRequestDecisionSchema,
  async handler({ api, params, body, user }) {
    const gate = await readClubGate(api, params.clubId, user.username);
    if (!gate.isAdmin) return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });

    const result = await api.clubs.joinRequest(params.clubId, params.userId, { action: body.action });
    return NextResponse.json<ClubMemberWriteResponse>({ success: result.success });
  },
  errors: { fallback: "Couldn't answer that request.", forwardMessage: true },
});
