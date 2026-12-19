import { NextResponse } from "next/server";
import { toFeedEvent } from "~/features/feed/logic/dto";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventsFeedQuery } from "~/lib/app-api/schemas/feed";
import type { EventsFeedResponse } from "~/lib/app-api/types/feed";

/**
 * The events feed, one page at a time (iOS `PostsViewModel.fetchPosts`). The browser says where to
 * look, how far, how to sort and which page; who is asking always comes from the session.
 *
 * Every row is cut down to what a card draws (`toFeedEvent`), which is also where an ask-to-join
 * event's coordinates are withheld from someone who has not joined it.
 *
 * The window and the categories come from the filter sheet (2.3); the names are checked against
 * the nine before they go anywhere, so the backend never sees a string the sheet cannot produce.
 *
 * `userCurrentLocationLat/Long` are not sent: iOS fills them from GPS, and the web asks for a
 * position only after a user action (2.2 builds the control that asks).
 */
export const GET = defineRoute({
  rateLimit: { key: "events:feed", perMinute: 30 },
  auth: "user",
  query: eventsFeedQuery,
  async handler({ api, user, query }) {
    const page = await api.posts.getAllPosts({
      pageNumber: query.page,
      pageSize: query.size,
      sortBy: query.sortBy,
      latitude: query.latitude,
      longitude: query.longitude,
      distance: query.distance,
      fromDate: query.fromDate,
      toDate: query.toDate,
      categories: query.categories,
    });

    return NextResponse.json<EventsFeedResponse>({
      items: page.data.map((post) => toFeedEvent(post, user.username)),
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the feed", forwardMessage: false },
});
