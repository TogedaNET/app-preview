import "server-only";
import { getSession } from "~/lib/auth/session";
import type { VerifiedUser } from "~/lib/auth/verify-jwt";
import type { ApiAuth } from "./auth";
import { createApiClient } from "./client";
import { blockCasesService } from "./services/block-cases";
import { clubsService } from "./services/clubs";
import { cognitoService } from "./services/cognito";
import { emailService } from "./services/email";
import { mainService } from "./services/main";
import { postsService } from "./services/posts";
import { reportsService } from "./services/reports";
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
    main: mainService(client),
    blockCases: blockCasesService(client),
    email: emailService(client),
    reports: reportsService(client),
  };
}

export type TogedaApi = ReturnType<typeof createTogedaApi>;

// Route handlers get the backend acting as the signed-in person from defineRoute (~/lib/http/defineRoute).

/** The read-only service account, for public pages. */
export const serviceApi = () => createTogedaApi({ kind: "service" });

/** No Authorization header, for operations with no security in the spec. */
export const publicApi = () => createTogedaApi({ kind: "none" });

/**
 * For server components: the backend acting as the signed-in person, or as the read-only service
 * account (`user: null`) for a signed-out visitor.
 */
export async function serverApi(): Promise<{ api: TogedaApi; user: VerifiedUser | null }> {
  const session = await getSession();
  if (!session) return { api: serviceApi(), user: null };
  return { api: createTogedaApi({ kind: "user", token: session.accessToken }), user: session.user };
}
