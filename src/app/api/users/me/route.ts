import { NextResponse } from "next/server";
import { isNotFound } from "~/lib/api/errors";
import { recordIdentity } from "~/lib/auth/block-case";
import { defineRoute } from "~/lib/http/defineRoute";
import { patchProfileSchema } from "~/lib/app-api/schemas/users";
import { toPatchBody } from "~/features/profile/logic/edit-form";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import type { MeNotFoundResponse, MeResponse } from "~/lib/app-api/types/auth";

/**
 * The signed-in person's profile. 404 with `needsProfile` when they haven't made one yet.
 *
 * This is also where the block case's identity is captured (ticket 1.6), at the point iOS captures
 * it (`Managers/UserViewModel.swift:18`, on every `currentUser` load): a banned account is refused
 * by every authenticated endpoint, so after the ban nothing can tell us who they were, and their
 * appeal would reach support with no name to go on. Written only when it adds something, and taken
 * from the backend's own answer rather than from anything the browser said.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me", perMinute: 60 },
  auth: "user",
  async handler({ api, req, user }) {
    try {
      const me = await api.users.getUserInfo(user.sub);
      const res = NextResponse.json<MeResponse>(me);
      recordIdentity(req.cookies, res.cookies, {
        userId: me.id,
        fullName: `${me.firstName} ${me.lastName}`.trim(),
        email: me.email,
      });
      return res;
    } catch (err) {
      if (isNotFound(err)) {
        return NextResponse.json<MeNotFoundResponse>({ error: "Not found", needsProfile: true }, { status: 404 });
      }
      throw err;
    }
  },
  errors: { fallback: "Failed to fetch user", forwardMessage: false },
});

/**
 * The one save from the Edit Profile screen (ticket 1.8).
 *
 * `phoneNumber` is read from the person's own saved profile, not from the body. iOS sends the value
 * back untouched (`EditProfileViewModel.swift:222`) and the web has no screen that edits it — phone
 * verification is dead in iOS — so accepting it here would let this route rewrite a field nothing is
 * allowed to change (web-rules.md rule 3). That read is also why the patch carries a complete
 * object, exactly as iOS sends one: this operation replaces the fields it is given, and a body
 * assembled only from what the form knows about would quietly clear the rest.
 *
 * `birthDate` is absent from the body and from the patch, as it is on iOS: it has its own route
 * because it can only ever be set once.
 */
export const PATCH = defineRoute({
  rateLimit: { key: "users:me:patch", perMinute: 10 },
  auth: "user",
  body: patchProfileSchema,
  async handler({ api, body, user }) {
    const me = await api.users.getUserInfo(user.sub);
    await api.users.patchUser({ ...toPatchBody(body), phoneNumber: me.phoneNumber });
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // Not written for this person: it is about our own request shape.
  errors: { fallback: "Couldn't save your profile. Please try again.", forwardMessage: false },
});
