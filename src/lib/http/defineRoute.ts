import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import type { ZodType, ZodTypeDef } from "zod";
import { createTogedaApi, publicApi, type TogedaApi } from "~/lib/api";
import { isConflict, TogedaApiError } from "~/lib/api/errors";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";
import { sessionCookies } from "~/lib/auth/cookies";
import { readSession } from "~/lib/auth/session";
import type { VerifiedUser } from "~/lib/auth/verify-jwt";
import { clientIp, hit } from "./rate-limit";
import { badRequest, type BlockedBy, routeError, validate } from "./route-helpers";

type Schema<T> = ZodType<T, ZodTypeDef, unknown>;

/** An input part the route has no schema for. */
const ABSENT = { data: undefined, error: undefined };

type Input<P, Q, B> = { req: NextRequest; params: P; query: Q; body: B };

type Context<U, P, Q, B> = Input<P, Q, B> & {
  /** The backend acting as the signed-in person (`auth: "user"`), or anonymously (`"none"`: `publicApi()`). */
  api: TogedaApi;
  user: U;
};

/** `auth: "user"` also hands over the verified session's access token, for the few routes that need
 * it themselves rather than through `api`: Cognito's own actions (`/api/users/me/password`) and,
 * from 7.1, the realtime token. It is the same token `api` is built from, read once here so no
 * handler has to reach back into `lib/auth/cookies` for it. */
type UserContext<P, Q, B> = Context<VerifiedUser, P, Q, B> & { accessToken: string };

type Common<P, Q, B> = {
  /** Hits per minute, counted per person when signed in (`auth: "user"`), otherwise per IP. */
  rateLimit: { key: string; perMinute: number };
  /** The dynamic path segments. */
  params?: Schema<P>;
  /** The search params, each its last value. */
  query?: Schema<Q>;
  /** The JSON body. */
  body?: Schema<B>;
  errors: {
    /** What the person reads when the call fails and the backend's message isn't forwarded. */
    fallback: string;
    /** Forward the backend's message only when it is written for this person (web-rules §4). */
    forwardMessage: boolean;
    /** A 409 means it's already done (join, profile): answer 200 `{ success: true }`. */
    conflictIsSuccess?: boolean;
  };
};

/** How a route is built: each security step is configured here, so none can be forgotten. */
export type RouteDefinition<P = undefined, Q = undefined, B = undefined> =
  | (Common<P, Q, B> & {
      /** The session cookie must verify, else 401. */
      auth: "user";
      handler: (ctx: UserContext<P, Q, B>) => Promise<Response>;
    })
  | (Common<P, Q, B> & {
      /** No session needed (signing in and out). Always rate-limited per IP. */
      auth: "none";
      handler: (ctx: Context<null, P, Q, B>) => Promise<Response>;
    });

const tooMany = () =>
  NextResponse.json<ErrorResponse>({ error: "Too many requests. Please try again later." }, { status: 429 });

/** Next's second argument, `{ params: Promise<…> }`. Typed unknown so every route's own shape fits. */
async function segments(context: unknown): Promise<unknown> {
  if (typeof context === "object" && context !== null && "params" in context) return await context.params;
  return {};
}

/** The path segments, query and JSON body, each checked against its schema; or the 400 to answer. */
async function readInput<P, Q, B>(
  def: Common<P, Q, B>,
  req: NextRequest,
  context: unknown,
): Promise<Input<P, Q, B> | Response> {
  const params = def.params ? validate(def.params, await segments(context)) : ABSENT;
  if (params.error) return params.error;
  const query = def.query ? validate(def.query, Object.fromEntries(req.nextUrl.searchParams)) : ABSENT;
  if (query.error) return query.error;
  let body: ReturnType<typeof validate<B>> | typeof ABSENT = ABSENT;
  if (def.body) {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return badRequest("Invalid JSON");
    }
    body = validate(def.body, raw);
  }
  if (body.error) return body.error;
  // A part without a schema is undefined, and its type parameter then defaults to undefined.
  return { req, params: params.data as P, query: query.data as Q, body: body.data as B };
}

/** Runs the handler; a thrown error becomes its answer. */
async function answer(
  key: string,
  errors: Common<unknown, unknown, unknown>["errors"],
  blockedBy: BlockedBy,
  call: () => Promise<Response>,
): Promise<Response> {
  try {
    return await call();
  } catch (err) {
    if (errors.conflictIsSuccess && isConflict(err)) return NextResponse.json<SuccessResponse>({ success: true });
    // The backend client logs its own failures; anything else would vanish without a trace.
    if (!(err instanceof TogedaApiError)) {
      console.error(`[api] ${key} failed: ${err instanceof Error ? `${err.name}: ${err.message}` : "unknown error"}`);
    }
    return routeError(err, errors.fallback, { forwardMessage: errors.forwardMessage, blockedBy });
  }
}

async function respond<P, Q, B>(def: RouteDefinition<P, Q, B>, req: NextRequest, context: unknown): Promise<Response> {
  if (def.auth === "none") {
    if (!(await hit(`${def.rateLimit.key}:ip:${clientIp(req)}`, def.rateLimit.perMinute))) return tooMany();
    const input = await readInput(def, req, context);
    if (input instanceof Response) return input;
    const handler = def.handler;
    // No session to name, so a block recorded here carries the case alone (Google sign-in's 403).
    return answer(def.rateLimit.key, def.errors, { cookies: req.cookies }, () =>
      handler({ ...input, api: publicApi(), user: null }),
    );
  }

  // Verified locally (cached keys), so the limit can count per person before any backend call.
  const session = await readSession(req.cookies.get(sessionCookies.names.access)?.value);
  const who = session ? `u:${session.user.username}` : `ip:${clientIp(req)}`;
  if (!(await hit(`${def.rateLimit.key}:${who}`, def.rateLimit.perMinute))) return tooMany();
  if (!session) return NextResponse.json<ErrorResponse>({ error: "Unauthorized" }, { status: 401 });
  const input = await readInput(def, req, context);
  if (input instanceof Response) return input;
  const handler = def.handler;
  const api = createTogedaApi({ kind: "user", token: session.accessToken });
  return answer(def.rateLimit.key, def.errors, { cookies: req.cookies, userId: session.user.username }, () =>
    handler({ ...input, api, user: session.user, accessToken: session.accessToken }),
  );
}

/**
 * Builds a route handler (ARCHITECTURE §6). In order:
 * 1. the session cookie, verified locally (`auth: "user"` only), so the limit can count per person;
 * 2. the rate limit: per person when signed in, else per IP. `auth: "none"` routes always count per
 *    IP, so a session can't buy a fresh sign-in budget;
 * 3. 401 when the route needs a session and there is none;
 * 4. zod on the path segments, the query and the JSON body (400);
 * 5. the handler;
 * 6. a thrown error becomes its answer through `routeError` (bans, blocks, 409, 5xx); a block also
 *    records the case in its own cookie and clears the session there (ticket 1.6);
 * 7. `Cache-Control: private, no-store` on every answer: all of them are per person or about sign-in.
 */
export function defineRoute<P = undefined, Q = undefined, B = undefined>(def: RouteDefinition<P, Q, B>) {
  return async function handle(req: NextRequest, context: unknown): Promise<Response> {
    const res = await respond(def, req, context);
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  };
}
