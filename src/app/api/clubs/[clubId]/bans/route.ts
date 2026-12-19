import { NextResponse } from "next/server";
import { toPersonRow } from "~/features/events/logic/participant-row";
import { viewerManagesBans } from "~/features/moderation/server/bans";
import { bansPageSchema } from "~/lib/app-api/schemas/moderation";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { BansResponse } from "~/lib/app-api/types/moderation";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";

/**
 * The people an admin removed and banned from this club (iOS `getClubBans`). A club ban keeps them
 * out of the club's events too, which is why `BANNED_FROM_CLUB` refuses an event join as well.
 *
 * Admins only, and a refusal is **not found**, for the reason the event's list gives.
 */
export const GET = defineRoute({
  rateLimit: { key: "clubs:bans", perMinute: 60 },
  auth: "user",
  params: clubIdParams,
  query: bansPageSchema,
  async handler({ api, params, query }) {
    if (!(await viewerManagesBans(api, "club", params.clubId))) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    const answer = await api.clubs.getBannedUsers_1(params.clubId, {
      pageNumber: query.page,
      pageSize: query.size,
    });
    return NextResponse.json<BansResponse>({
      items: answer.data.map((banned) => ({ ...toPersonRow(banned.user), bannedAt: banned.bannedAt })),
      lastPage: answer.lastPage,
      total: answer.listCount,
    });
  },
  errors: { fallback: "Couldn't load the banned people.", forwardMessage: false },
});
