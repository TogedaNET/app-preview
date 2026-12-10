import { NextResponse } from "next/server";
import { isNotFound } from "~/lib/api/errors";
import { recordIdentity } from "~/lib/auth/block-case";
import { defineRoute } from "~/lib/http/defineRoute";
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
