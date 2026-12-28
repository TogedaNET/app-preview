import { given } from "~/lib/dto/given";
import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { locationCityAndCountry } from "~/lib/format/text";
import { pageSchema } from "~/lib/app-api/schemas/users";
import type { SavedEventsResponse } from "~/lib/app-api/types/users";

/**
 * The signed-in person's saved events, paged 15 at a time (iOS `BookmarkedEventsView.swift`, whose
 * `PagedListViewModel` takes the default size).
 *
 * Shaped down to what the tile draws, and `ownedByMe` is resolved here, so the browser never needs
 * anyone's id to decide the "Hosted" badge.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:saved", perMinute: 60 },
  auth: "user",
  query: pageSchema,
  async handler({ api, query, user }) {
    const answer = await api.users.getUserSavedPosts({ pageNumber: query.page, pageSize: query.size });
    return NextResponse.json<SavedEventsResponse>({
      items: answer.data.map((post) => ({
        id: post.id,
        title: post.title,
        status: post.status,
        participantsCount: post.participantsCount,
        photo: post.images[0],
        ownerName: `${post.owner.firstName} ${post.owner.lastName}`,
        ownedByMe: post.owner.id === user.sub,
        // `given`, not a straight copy: the backend sends an explicit null for each of these,
        // and the tile then drew "4/null" where a participant count belongs.
        ...(given(post.fromDate) ? { fromDate: post.fromDate } : {}),
        ...(given(post.maximumPeople) ? { maximumPeople: post.maximumPeople } : {}),
        place: locationCityAndCountry(post.location),
      })),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load your saved events.", forwardMessage: false },
});
