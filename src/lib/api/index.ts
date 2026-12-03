import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { type VerifiedUser, verifyAccessToken } from "~/lib/auth/verify-jwt";
import type { ApiAuth } from "./auth";
import { createApiClient } from "./client";
import { clubsService } from "./services/clubs";
import { cognitoService } from "./services/cognito";
import { postsService } from "./services/posts";
import { stripeService } from "./services/stripe";
import { usersService } from "./services/users";

/** The typed Togeda backend, acting as `auth`. A new spec tag is a new service file added here. */
export function createTogedaApi(auth: ApiAuth) {
  const client = createApiClient(auth);
  return {
    posts: postsService(client),
    clubs: clubsService(client),
    users: usersService(client),
    cognito: cognitoService(client),
    stripe: stripeService(client),
  };
}

export type TogedaApi = ReturnType<typeof createTogedaApi>;

/** The read-only service account, for public pages. */
export const serviceApi = () => createTogedaApi({ kind: "service" });

/** No Authorization header, for operations with no security in the spec. */
export const publicApi = () => createTogedaApi({ kind: "none" });

/**
 * Runs verifyAuth on the request, then returns `{ api, user }` acting as that person,
 * or `{ error }` with the 401 to return as is.
 */
export async function userApi(
  req: NextRequest,
): Promise<
  | { api: TogedaApi; user: VerifiedUser; error?: never }
  | { error: NextResponse; api?: never; user?: never }
> {
  // Until phase 2 of 0.2 moves the session into cookies.
  const token = /^Bearer\s+(\S+)$/.exec(req.headers.get("Authorization") ?? "")?.[1];
  const verified = token ? await verifyAccessToken(token) : null;
  if (!token || !verified) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  return {
    api: createTogedaApi({ kind: "user", token }),
    user: verified.user,
  };
}
