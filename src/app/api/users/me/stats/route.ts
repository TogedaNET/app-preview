import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import type { MeStatsResponse } from "~/lib/app-api/types/users";

/**
 * The three numbers the profile's stats row can't get from `/api/users/me`: friends, likes and
 * no-shows (iOS `ProfileViewModel.fetchAllData`). One route rather than three, because the row
 * draws them together, and concurrent here as in iOS's task group.
 *
 * Friends is read even though `/api/users/me` carries `friendsCount`, for iOS's own reason
 * (`ProfileView.swift:196-200`) — that record is cached, and on the web `userKeys.me()` is shared
 * with the app shell and 30 s stale, so it can be a reading taken on another page.
 *
 * A failure is answered, not swallowed. iOS keeps each task's initial value and shows 0
 * (`ProfileViewModel.swift:239-285`); a 0 where the person has 50 friends is wrong information,
 * and swallowing would also hide a blocked account from `defineRoute`. The stats row's own failed
 * state keeps `me.friendsCount` and leaves the rest out (SPEC rules 1, 29).
 *
 * The person comes from the session: no user id is accepted, so this cannot be pointed at anyone else.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:stats", perMinute: 60 },
  auth: "user",
  async handler({ api, user }) {
    const [friends, likes, noShows] = await Promise.all([
      api.users.getFriends(user.sub, { pageNumber: 0, pageSize: 1 }),
      api.users.receivedRatingsForParticipatedEvents(user.sub, { pageNumber: 0, pageSize: 1 }),
      api.users.getUserNoShows(user.sub),
    ]);

    return NextResponse.json<MeStatsResponse>({
      friends: friends.listCount,
      likes: likes.listCount,
      noShows: noShows.data,
    });
  },
  // Profile numbers: the backend's wording isn't written for this person.
  errors: { fallback: "Couldn't load your stats", forwardMessage: false },
});
