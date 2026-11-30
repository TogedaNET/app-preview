import "server-only";
import type { Middleware } from "openapi-fetch";
import { env } from "~/env.js";
import { type ApiAuth, getServiceToken } from "./auth";

/** Sets `Authorization: Bearer` for user and service calls. The web version of the iOS AuthenticationMiddleware. */
export function authMiddleware(auth: ApiAuth): Middleware {
  return {
    async onRequest({ request }) {
      if (auth.kind === "none") return request;
      const token = auth.kind === "user" ? auth.token : await getServiceToken();
      request.headers.set("Authorization", `Bearer ${token}`);
      return request;
    },
  };
}

const logEveryCall = env.NODE_ENV === "development";

/**
 * A trail of backend calls: method, spec path and status, like the iOS Crashlytics log.
 * Never logs bodies, tokens or query strings (googleSignIn carries the Google id token in its query).
 * `schemaPath` is the spec path, such as /posts/{postId}, so it has no ids in it.
 */
export const loggingMiddleware: Middleware = {
  onResponse({ request, response, schemaPath }) {
    if (response.ok) {
      if (logEveryCall)
        console.info(`API ${request.method} ${schemaPath} ${response.status}`);
    } else {
      console.warn(`API ${request.method} ${schemaPath} ${response.status}`);
    }
  },
  onError({ request, error, schemaPath }) {
    const reason =
      error instanceof Error
        ? `${error.name}: ${error.message}`
        : "unknown error";
    console.error(`API ${request.method} ${schemaPath} failed: ${reason}`);
  },
};
