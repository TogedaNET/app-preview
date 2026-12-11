import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { friendshipActionSchema, friendshipRemovalSchema, userIdSchema } from "~/lib/app-api/schemas/users";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/**
 * Asking to be friends, and answering someone who asked (ticket 1.9).
 *
 * One route for the three because the screen's one button cycles through them, and because they
 * are all POSTs on the backend as well.
 */
export const POST = defineRoute({
  rateLimit: { key: "users:friendship:add", perMinute: 20 },
  auth: "user",
  params: userIdSchema,
  body: friendshipActionSchema,
  async handler({ api, params, body }) {
    const { userId } = params;
    if (body.action === "send") await api.users.sendFriendRequest(userId);
    else await api.users.acceptOrDenyFriendRequest(userId, body.action === "accept" ? "ACCEPT" : "DENY");
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // Already friends, or a request already answered, is the state the person wanted.
  errors: { fallback: "Couldn't do that. Please try again.", forwardMessage: false, conflictIsSuccess: true },
});

/**
 * Taking back a request, or ending a friendship (ticket 1.9). Both are DELETEs on the backend too.
 *
 * `what` says which: a request you sent, or the friendship itself. They are separate operations and
 * only one of them is right at any moment, so the browser names the one it means rather than
 * letting the server guess from a status that may have changed in between.
 */
export const DELETE = defineRoute({
  rateLimit: { key: "users:friendship:remove", perMinute: 20 },
  auth: "user",
  params: userIdSchema,
  query: friendshipRemovalSchema,
  async handler({ api, params, query }) {
    const { userId } = params;
    if (query.what === "request") await api.users.cancelFriendRequest(userId);
    else await api.users.removeFriend(userId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // Already gone is the state the person wanted.
  errors: { fallback: "Couldn't do that. Please try again.", forwardMessage: false, conflictIsSuccess: true },
});
