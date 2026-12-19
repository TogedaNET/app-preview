import { NextResponse } from "next/server";
import { toPersonRow } from "~/features/events/logic/participant-row";
import { viewerManagesBans } from "~/features/moderation/server/bans";
import { bansPageSchema } from "~/lib/app-api/schemas/moderation";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { BansResponse } from "~/lib/app-api/types/moderation";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";

/**
 * The people a host removed and banned from this event (iOS `getEventBans`, `BannedUsersView`).
 *
 * Host and co-host only, and a refusal is **not found**, not forbidden: a 403 here would tell a
 * stranger that the event has banned somebody. The rows are cut to the five fields every people row
 * draws, so nothing else of `MiniUser` leaves the server.
 */
export const GET = defineRoute({
  rateLimit: { key: "events:bans", perMinute: 60 },
  auth: "user",
  params: eventIdParams,
  query: bansPageSchema,
  async handler({ api, params, query }) {
    if (!(await viewerManagesBans(api, "event", params.eventId))) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    const answer = await api.posts.getBannedUsers(params.eventId, {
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
