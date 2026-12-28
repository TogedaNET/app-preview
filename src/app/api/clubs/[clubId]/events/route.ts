import { NextResponse } from "next/server";
import { toEventCard } from "~/features/profile/logic/cards";
import { clubEventsPageSchema } from "~/lib/app-api/schemas/clubs";
import type { ClubEventsResponse } from "~/lib/app-api/types/clubs";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";

/**
 * The club's own events, a page at a time (iOS `AllClubEventsView` → `getClubEvents`). The club page
 * reads the first page itself, on the server, for its strip; this is what View All pages through.
 *
 * Read as the viewer, with no gate of its own: the backend decides which clubs it will show, and
 * these are the same rows the club page already draws for whoever can open it. The rows are cut to
 * `EventCardData` here, so the description, the exact coordinates, the payment and every other
 * viewer's status stay on the server (web-rules rule 6).
 */
export const GET = defineRoute({
  rateLimit: { key: "clubs:events", perMinute: 60 },
  auth: "user",
  params: clubIdParams,
  query: clubEventsPageSchema,
  async handler({ api, params, query }) {
    const page = await api.clubs.getClubPosts(params.clubId, {
      pageNumber: query.page,
      pageSize: query.size,
    });
    return NextResponse.json<ClubEventsResponse>({
      items: page.data.map(toEventCard),
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the events.", forwardMessage: false },
});
