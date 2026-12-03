import { NextResponse } from "next/server";
import { isNotFound } from "~/lib/api/errors";
import { defineRoute } from "~/lib/http/defineRoute";
import type { MeNotFoundResponse, MeResponse } from "~/lib/app-api/types/auth";

/** The signed-in person's profile. 404 with `needsProfile` when they haven't made one yet. */
export const GET = defineRoute({
  rateLimit: { key: "users:me", perMinute: 60 },
  auth: "user",
  async handler({ api, user }) {
    try {
      return NextResponse.json<MeResponse>(await api.users.getUserInfo(user.sub));
    } catch (err) {
      if (isNotFound(err)) {
        return NextResponse.json<MeNotFoundResponse>({ error: "Not found", needsProfile: true }, { status: 404 });
      }
      throw err;
    }
  },
  errors: { fallback: "Failed to fetch user", forwardMessage: false },
});
