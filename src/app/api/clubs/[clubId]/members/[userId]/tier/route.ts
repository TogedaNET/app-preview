import { NextResponse } from "next/server";
import { tierAssignmentRefusal } from "~/features/clubs/logic/people";
import { readClubGate } from "~/features/clubs/server/member-gate";
import { assignTierSchema } from "~/lib/app-api/schemas/clubs";
import type { ClubMemberWriteResponse } from "~/lib/app-api/types/clubs";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubMemberParams } from "~/lib/validation/params";

/**
 * Move a member to another tier (`assignFreeTierToMember`, iOS `ChangeMemberTierSheet`).
 *
 * **Owner only, and only a free tier of this club.** iOS states the rule twice — the sheet dims a
 * paid row and flashes "Owner can't assign" — but a dimmed button is not a gate, so the rule is
 * enforced here from the club's own tier list: an unknown tier is a 404 (it is not this club's), a
 * paid one a 400 with the words the sheet already shows.
 *
 * What this cannot check is whether the **member** is already on a paid tier (SPEC rule 17): the
 * backend has no "read one member" operation, only paged lists, so that half stays the sheet's rule
 * plus whatever the backend itself refuses. Written down rather than assumed.
 */
export const PUT = defineRoute({
  rateLimit: { key: "clubs:assign-tier", perMinute: 30 },
  auth: "user",
  params: clubMemberParams,
  body: assignTierSchema,
  async handler({ api, params, body, user }) {
    const gate = await readClubGate(api, params.clubId, user.username);
    const refusal = tierAssignmentRefusal(gate, body.tierId);
    if (refusal === "paidTier") {
      return NextResponse.json<ErrorResponse>({ error: "Owners can only assign free tiers." }, { status: 400 });
    }
    if (refusal) return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });

    const result = await api.clubs.assignFreeTierToMember(params.clubId, params.userId, body.tierId);
    return NextResponse.json<ClubMemberWriteResponse>({ success: result.success });
  },
  errors: { fallback: "Couldn't assign the tier. Please try again.", forwardMessage: false },
});
