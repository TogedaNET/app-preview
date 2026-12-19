import { NextResponse } from "next/server";
import { toFeedClub } from "~/features/feed/logic/dto";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubsFeedQuery } from "~/lib/app-api/schemas/feed";
import type { ClubsFeedResponse } from "~/lib/app-api/types/feed";

/**
 * The clubs feed, one page at a time (iOS `ClubsViewModel.fetchClubs`): pages of 30, sorted by
 * `CREATED_AT` — iOS's "Newest" for clubs.
 *
 * The filter sheet (2.3) can change the sort, the distance and the categories; it has no Time
 * section here, because `/clubs` takes no date window.
 *
 * Each row carries the viewer's own standing in that club, so the membership sheet opens on the
 * right page without reading the club again; it decides its first page the moment it mounts.
 */
export const GET = defineRoute({
  rateLimit: { key: "clubs:feed", perMinute: 30 },
  auth: "user",
  query: clubsFeedQuery,
  async handler({ api, user, query }) {
    const page = await api.clubs.getAllClubs({
      pageNumber: query.page,
      pageSize: query.size,
      sortBy: query.sortBy,
      latitude: query.latitude,
      longitude: query.longitude,
      distance: query.distance,
      categories: query.categories,
    });

    return NextResponse.json<ClubsFeedResponse>({
      items: page.data.map((club) => toFeedClub(club, user.username)),
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the feed", forwardMessage: false },
});
