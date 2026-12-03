import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("~/env.js", () => ({ env: { NODE_ENV: "test" } }));

// The session check: the cookie value names who is signed in ("token-for:<username>").
vi.mock("~/lib/auth/session", () => ({
  readSession: vi.fn(async (token: string | undefined) =>
    token?.startsWith("token-for:")
      ? { user: { sub: "sub", username: token.slice("token-for:".length) }, accessToken: token }
      : null,
  ),
}));

// The backend client: each test checks who the route acts as.
vi.mock("~/lib/api", () => ({
  createTogedaApi: vi.fn((auth: unknown) => ({ auth })),
  publicApi: vi.fn(() => ({ auth: { kind: "none" } })),
}));

vi.spyOn(console, "error").mockImplementation(() => undefined);

const { defineRoute } = await import("./defineRoute");
const { TogedaApiError } = await import("~/lib/api/errors");
const { sessionCookies } = await import("~/lib/auth/cookies");

let ip = 0;
/** A request from its own IP, so each test starts with an empty rate-limit budget. */
function request(
  path: string,
  { method = "GET", user, body, from }: { method?: string; user?: string; body?: string; from?: string } = {},
) {
  const headers = new Headers({ "x-forwarded-for": from ?? `10.0.${Math.floor(++ip / 250)}.${ip % 250}` });
  if (user) headers.set("cookie", `${sessionCookies.names.access}=token-for:${user}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  return new NextRequest(`http://localhost${path}`, { method, headers, body });
}

const segments = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

let key = 0;
/** A route key of its own, so routes in different tests never share a budget. */
const limit = (perMinute = 100) => ({ key: `test:${++key}`, perMinute });

const ok = async () => NextResponse.json({ ok: true });
const errors = { fallback: "Couldn't do it", forwardMessage: true };

const apiError = (status: number, body?: Record<string, string>) =>
  // The body shape is the spec's ApiError or AuthBlockedError; the tests only need some fields.
  new TogedaApiError("op", status, body as ConstructorParameters<typeof TogedaApiError>[2]);

beforeEach(() => vi.clearAllMocks());

describe("defineRoute: rate limit", () => {
  it("refuses the call over the limit with 429, before the handler", async () => {
    const handler = vi.fn(ok);
    const route = defineRoute({ rateLimit: limit(2), auth: "none", handler, errors });
    const from = "192.0.2.1";
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await route(request("/api/x", { from }), segments({}))).status);
    expect(statuses).toEqual([200, 200, 429]);
    expect(handler).toHaveBeenCalledTimes(2);
    const refused = await route(request("/api/x", { from }), segments({}));
    expect(await refused.json()).toEqual({ error: "Too many requests. Please try again later." });
  });

  it("counts per person when signed in, so people sharing an IP don't share a budget", async () => {
    const route = defineRoute({ rateLimit: limit(1), auth: "user", handler: async () => ok(), errors });
    const from = "192.0.2.2";
    expect((await route(request("/api/x", { from, user: "ana" }), segments({}))).status).toBe(200);
    expect((await route(request("/api/x", { from, user: "ana" }), segments({}))).status).toBe(429);
    expect((await route(request("/api/x", { from, user: "ben" }), segments({}))).status).toBe(200);
  });

  it("counts per IP when signed out", async () => {
    const route = defineRoute({ rateLimit: limit(1), auth: "user", handler: async () => ok(), errors });
    expect((await route(request("/api/x", { from: "192.0.2.3" }), segments({}))).status).toBe(401);
    expect((await route(request("/api/x", { from: "192.0.2.3" }), segments({}))).status).toBe(429);
    expect((await route(request("/api/x", { from: "192.0.2.4" }), segments({}))).status).toBe(401);
  });

  it("counts per IP on a route that needs no session, whatever the cookie says", async () => {
    const route = defineRoute({ rateLimit: limit(1), auth: "none", handler: async () => ok(), errors });
    const from = "192.0.2.5";
    expect((await route(request("/api/x", { from, user: "ana" }), segments({}))).status).toBe(200);
    expect((await route(request("/api/x", { from, user: "ben" }), segments({}))).status).toBe(429);
  });
});

describe("defineRoute: session", () => {
  it("answers 401 without a valid session, and never runs the handler", async () => {
    const handler = vi.fn(ok);
    const route = defineRoute({ rateLimit: limit(), auth: "user", handler, errors });
    const res = await route(request("/api/x"), segments({}));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("hands the handler the person and the backend acting as them", async () => {
    const handler = vi.fn(async ({ user, api }: { user: { username: string }; api: unknown }) =>
      NextResponse.json({ user: user.username, api }),
    );
    const route = defineRoute({ rateLimit: limit(), auth: "user", handler, errors });
    const res = await route(request("/api/x", { user: "ana" }), segments({}));
    expect(await res.json()).toEqual({ user: "ana", api: { auth: { kind: "user", token: "token-for:ana" } } });
  });

  it("gives a route with no session the anonymous backend", async () => {
    const route = defineRoute({
      rateLimit: limit(),
      auth: "none",
      handler: async ({ user, api }) => NextResponse.json({ user, api }),
      errors,
    });
    const res = await route(request("/api/x", { user: "ana" }), segments({}));
    expect(await res.json()).toEqual({ user: null, api: { auth: { kind: "none" } } });
  });
});

describe("defineRoute: validation", () => {
  const route = defineRoute({
    rateLimit: limit(),
    auth: "user",
    params: z.object({ eventId: z.string().max(5, "Bad event") }),
    query: z.object({ page: z.coerce.number().int().min(0, "Bad page") }),
    body: z.object({ note: z.string().min(1, "Note is required") }),
    handler: async ({ params, query, body }) => NextResponse.json({ params, query, body }),
    errors,
  });
  const post = (path: string, body: string) => request(path, { method: "POST", user: "ana", body });

  it("hands over the parsed path segments, query and body", async () => {
    const res = await route(post("/api/events/e1?page=2", '{"note":"hi"}'), segments({ eventId: "e1" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ params: { eventId: "e1" }, query: { page: 2 }, body: { note: "hi" } });
  });

  it.each([
    ["a bad path segment", "/api/events/e123456?page=2", { eventId: "e123456" }, '{"note":"hi"}', "Bad event"],
    ["a bad query", "/api/events/e1?page=-1", { eventId: "e1" }, '{"note":"hi"}', "Bad page"],
    ["a bad body", "/api/events/e1?page=2", { eventId: "e1" }, '{"note":""}', "Note is required"],
    ["a body that isn't JSON", "/api/events/e1?page=2", { eventId: "e1" }, "{nope", "Invalid JSON"],
  ])("answers 400 for %s", async (_, path, params, body, message) => {
    const res = await route(post(path, body), segments(params));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: message });
  });

  it("checks the session before the input", async () => {
    const res = await route(request("/api/events/e123456", { method: "POST", body: "{nope" }), segments({ eventId: "e123456" }));
    expect(res.status).toBe(401);
  });
});

describe("defineRoute: errors", () => {
  const failing = (err: unknown, policy: { fallback: string; forwardMessage: boolean; conflictIsSuccess?: boolean } = errors) =>
    defineRoute({
      rateLimit: limit(),
      auth: "user",
      handler: async () => {
        throw err;
      },
      errors: policy,
    })(request("/api/x", { method: "POST", user: "ana" }), segments({}));

  it("forwards the backend's message when the route says so", async () => {
    const res = await failing(apiError(400, { message: "Promo code expired" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Promo code expired" });
  });

  it("keeps the backend's message back otherwise, but still passes the code", async () => {
    const res = await failing(apiError(403, { message: "internal detail", errorCode: "CLUB_MEMBERSHIP_REQUIRED" }), {
      fallback: "Couldn't load the club",
      forwardMessage: false,
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Couldn't load the club", code: "CLUB_MEMBERSHIP_REQUIRED" });
  });

  it("turns a backend 5xx into 502", async () => {
    const res = await failing(apiError(503));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "Couldn't do it" });
  });

  it("passes a ban's own message on even when the route forwards none (iOS banMessage)", async () => {
    const res = await failing(apiError(403, { message: "You were removed from this club.", errorCode: "BANNED_FROM_CLUB" }), {
      fallback: "Couldn't load the price",
      forwardMessage: false,
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "You were removed from this club.", code: "BANNED_FROM_CLUB" });
  });

  it("uses iOS's words for a ban that comes without a message", async () => {
    const res = await failing(apiError(403, { errorCode: "BANNED_FROM_EVENT" }));
    expect(await res.json()).toEqual({ error: "You were removed and can't join again.", code: "BANNED_FROM_EVENT" });
  });

  it("passes on the case of a blocked account or device, whatever its code", async () => {
    for (const errorCode of ["ACCOUNT_BANNED", "DEVICE_BLOCKED", "SOME_FUTURE_BLOCK"]) {
      const res = await failing(apiError(403, { errorCode, caseId: "case-1", message: "internal" }), {
        fallback: "Couldn't join",
        forwardMessage: true,
      });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Couldn't join", code: errorCode, caseId: "case-1" });
    }
  });

  it("answers 200 for a 409 when the route treats it as done", async () => {
    const res = await failing(apiError(409), { ...errors, conflictIsSuccess: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
  });

  it("passes a 409 on otherwise", async () => {
    const res = await failing(apiError(409, { message: "Already a member" }));
    expect(res.status).toBe(409);
  });

  it("answers 500 with the fallback for a network failure, and logs it", async () => {
    const res = await failing(new TypeError("fetch failed"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Couldn't do it" });
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("failed: TypeError: fetch failed"));
  });
});

describe("defineRoute: caching", () => {
  it("marks every answer private and not to be stored", async () => {
    const route = defineRoute({
      rateLimit: limit(1),
      auth: "user",
      body: z.object({ n: z.number() }),
      handler: async () => ok(),
      errors,
    });
    const from = "192.0.2.9";
    const answers = [
      await route(request("/api/x", { method: "POST", user: "ana", body: '{"n":1}', from }), segments({})), // 200
      await route(request("/api/x", { method: "POST", user: "ana", body: '{"n":1}', from }), segments({})), // 429
      await route(request("/api/x", { method: "POST", body: '{"n":1}', from }), segments({})), // 401
      await route(request("/api/x", { method: "POST", user: "ben", body: '{"n":"x"}', from }), segments({})), // 400
    ];
    expect(answers.map((r) => r.status)).toEqual([200, 429, 401, 400]);
    for (const res of answers) expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
