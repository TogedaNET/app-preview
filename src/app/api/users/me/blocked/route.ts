import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { pageSchema } from "~/lib/app-api/schemas/users";
import type { BlockedUsersResponse } from "~/lib/app-api/types/users";

/**
 * The people the signed-in person has blocked, paged 15 at a time (iOS `BlockedUsersView.swift`).
 * Cut to what the row draws: `profilePhotos` is a required array that may still be empty, so the
 * photo is optional and the row falls back to initials.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:blocked", perMinute: 60 },
  auth: "user",
  query: pageSchema,
  async handler({ api, query }) {
    const answer = await api.users.getBlockedUsers({ pageNumber: query.page, pageSize: query.size });
    return NextResponse.json<BlockedUsersResponse>({
      items: answer.data.map((user) => ({
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        photo: user.profilePhotos[0],
      })),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load your blocked users.", forwardMessage: false },
});
