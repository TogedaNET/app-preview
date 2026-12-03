import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { sessionCookies } from "~/lib/auth/cookies";
import { getSession, readSession } from "~/lib/auth/session";
import type { VerifiedUser } from "~/lib/auth/verify-jwt";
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
 * For route handlers: the backend acting as the signed-in person (the session cookie, verified),
 * or `{ error }` with the 401 to return as is.
 */
export async function userApi(
  req: NextRequest,
): Promise<
  | { api: TogedaApi; user: VerifiedUser; error?: never }
  | { error: NextResponse<ErrorResponse>; api?: never; user?: never }
> {
  const session = await readSession(req.cookies.get(sessionCookies.names.access)?.value);
  if (!session) return { error: NextResponse.json<ErrorResponse>({ error: "Unauthorized" }, { status: 401 }) };
  return {
    api: createTogedaApi({ kind: "user", token: session.accessToken }),
    user: session.user,
  };
}

/**
 * For server components: the backend acting as the signed-in person, or as the read-only service
 * account (`user: null`) for a signed-out visitor.
 */
export async function serverApi(): Promise<{ api: TogedaApi; user: VerifiedUser | null }> {
  const session = await getSession();
  if (!session) return { api: serviceApi(), user: null };
  return { api: createTogedaApi({ kind: "user", token: session.accessToken }), user: session.user };
}
