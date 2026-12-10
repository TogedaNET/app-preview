// The settings routes, driven as Next drives them (ticket 1.10). `api-routes.test.ts` checks that
// each browser call reaches the right route; this checks what each route then does.
//
// The password route matters most: it is the one place in the app that calls **Cognito** instead of
// the backend, because `POST /users/changePassword` takes both passwords as query parameters. The
// first test below is what keeps that honest — the real `cognitoChangePassword` runs, and the
// request it builds is asserted field by field. These paths cannot be exercised against the
// production backend (SPEC §12), so this is their verification.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("~/env.js", () => ({
  env: {
    NODE_ENV: "test",
    COGNITO_USER_POOL_ID: "eu-central-1_TESTPOOL",
    COGNITO_CLIENT_ID: "test-client-id",
    COGNITO_CLIENT_SECRET: "test-client-secret",
  },
}));

// A session whose `username` differs per call, so no test inherits another's per-person rate-limit
// budget (the routes here count per person, as every `auth: "user"` route does). `sub` stays, since
// the saved list resolves "Hosted" from it, and `accessToken` is the cookie's value verbatim.
let sessions = 0;
vi.mock("~/lib/auth/session", () => ({
  readSession: vi.fn(async (token: string | undefined) =>
    token ? { user: { sub: "me-id", username: `me-${++sessions}` }, accessToken: token } : null,
  ),
}));

/** The backend, with every call a route of this ticket makes. Each test sets what it answers. */
const backend = {
  users: {
    getUserInfo: vi.fn(),
    getBlockedUsers: vi.fn(),
    removeBlock: vi.fn(),
    getUserSavedPosts: vi.fn(),
    updatePrivacy: vi.fn(),
    hasPaidPosts: vi.fn(),
    deleteUser: vi.fn(),
  },
  email: { submitAccountDeletionFeedback: vi.fn() },
};

vi.mock("~/lib/api", () => ({
  createTogedaApi: vi.fn(() => backend),
  publicApi: vi.fn(() => backend),
}));

vi.spyOn(console, "warn").mockImplementation(() => undefined);
vi.spyOn(console, "error").mockImplementation(() => undefined);

const { sessionCookies } = await import("~/lib/auth/cookies");
const { POST: changePassword } = await import("~/app/api/users/me/password/route");
const { PATCH: updatePrivacy } = await import("~/app/api/users/me/privacy/route");
const { GET: getBlocked } = await import("~/app/api/users/me/blocked/route");
const { DELETE: removeBlock } = await import("~/app/api/users/me/blocked/[userId]/route");
const { GET: getSaved } = await import("~/app/api/users/me/saved/route");
const { POST: deleteAccount } = await import("~/app/api/users/me/delete/route");

const ACCESS_TOKEN = "access-token-of-the-session";
const GOOD_PASSWORD = "Passw0rd!x";

let ip = 0;
/** A request from its own IP and with a session, so no test inherits another's rate-limit budget. */
function request(path: string, { method = "GET", body }: { method?: string; body?: unknown } = {}) {
  const headers = new Headers({
    "x-forwarded-for": `10.1.${Math.floor(++ip / 250)}.${ip % 250}`,
    cookie: `${sessionCookies.names.access}=${ACCESS_TOKEN}; ${sessionCookies.names.refresh}=refresh-token`,
    "user-agent": "Mozilla/5.0 (QA)",
  });
  if (body !== undefined) headers.set("content-type", "application/json");
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const segments = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

/** The names of the cookies an answer clears, read off its own `Set-Cookie` headers. */
function clearedCookieNames(res: Response): string[] {
  return res.headers
    .getSetCookie()
    .filter((header) => /^[^=]+=(;|$)/.test(header))
    .map((header) => header.slice(0, header.indexOf("=")));
}

/** Cognito's answer: 200 `{}`, or its JSON error body with a `__type`. */
function cognitoAnswers(error?: { type: string; message?: string }) {
  const fetchMock = vi.fn(async () =>
    error
      ? new Response(JSON.stringify({ __type: error.type, message: error.message ?? "" }), { status: 400 })
      : new Response("{}", { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const me = {
  id: "me-id",
  firstName: "Martin",
  lastName: "Stilianov",
  email: "someone@example.com",
  gender: "MALE",
  birthDate: "1995-06-15",
  location: { city: "Sofia", country: "Bulgaria" },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("POST /api/users/me/password", () => {
  it("sends Cognito's own ChangePassword, with neither password in a URL", async () => {
    const fetchMock = cognitoAnswers();

    const res = await changePassword(
      request("/api/users/me/password", {
        method: "POST",
        body: { currentPassword: "the-old-one", newPassword: GOOD_PASSWORD },
      }),
      segments({}),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://cognito-idp.eu-central-1.amazonaws.com/");
    expect(new Headers(init.headers).get("X-Amz-Target")).toBe("AWSCognitoIdentityProviderService.ChangePassword");
    const sentBody = typeof init.body === "string" ? init.body : "";
    expect(JSON.parse(sentBody)).toEqual({
      AccessToken: ACCESS_TOKEN,
      PreviousPassword: "the-old-one",
      ProposedPassword: GOOD_PASSWORD,
    });
    // The action is authorised by the token alone: no client credentials belong in it.
    expect(sentBody).not.toContain("ClientId");
    expect(sentBody).not.toContain("SecretHash");
    // The whole point of the route: nothing of either password reaches a URL.
    expect(url).not.toContain("the-old-one");
    expect(url).not.toContain(GOOD_PASSWORD);
    // And the backend's own endpoint is never called.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("never asks the backend to do it", async () => {
    cognitoAnswers();
    await changePassword(
      request("/api/users/me/password", {
        method: "POST",
        body: { currentPassword: "the-old-one", newPassword: GOOD_PASSWORD },
      }),
      segments({}),
    );
    expect(Object.values(backend.users).every((fn) => fn.mock.calls.length === 0)).toBe(true);
  });

  it("turns a wrong current password into our own copy", async () => {
    cognitoAnswers({ type: "NotAuthorizedException", message: "Incorrect username or password." });
    const res = await changePassword(
      request("/api/users/me/password", {
        method: "POST",
        body: { currentPassword: "wrong", newPassword: GOOD_PASSWORD },
      }),
      segments({}),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Your current password isn't right.",
      code: "NotAuthorizedException",
    });
  });

  it("shows the ported password rules when Cognito refuses the new password", async () => {
    cognitoAnswers({ type: "InvalidPasswordException", message: "Password did not conform with policy" });
    const res = await changePassword(
      request("/api/users/me/password", {
        method: "POST",
        body: { currentPassword: "the-old-one", newPassword: GOOD_PASSWORD },
      }),
      segments({}),
    );
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("at least 8 characters long");
    expect(body.error).not.toContain("conform with policy");
  });

  it("falls back to its own wording for an unmapped code, never Cognito's", async () => {
    cognitoAnswers({ type: "OperationNotEnabledException", message: "Service: AWSCognitoIdentityProvider; detail" });
    const res = await changePassword(
      request("/api/users/me/password", {
        method: "POST",
        body: { currentPassword: "the-old-one", newPassword: GOOD_PASSWORD },
      }),
      segments({}),
    );
    const body = (await res.json()) as { error: string; code: string };
    expect(body.error).toBe("Couldn't change your password. Please try again.");
    expect(body.error).not.toContain("Service:");
    expect(body.code).toBe("OperationNotEnabledException");
  });

  it("refuses the old password as the new one, and a password that fails the rules", async () => {
    const fetchMock = cognitoAnswers();
    const same = await changePassword(
      request("/api/users/me/password", {
        method: "POST",
        body: { currentPassword: GOOD_PASSWORD, newPassword: GOOD_PASSWORD },
      }),
      segments({}),
    );
    expect(same.status).toBe(400);

    const weak = await changePassword(
      request("/api/users/me/password", { method: "POST", body: { currentPassword: "a", newPassword: "password" } }),
      segments({}),
    );
    expect(weak.status).toBe(400);
    expect(fetchMock, "neither reaches Cognito").not.toHaveBeenCalled();
  });

  it("needs a session", async () => {
    const res = await changePassword(
      new NextRequest("http://localhost/api/users/me/password", {
        method: "POST",
        headers: { "x-forwarded-for": "10.9.9.9", "content-type": "application/json" },
        body: JSON.stringify({ currentPassword: "a", newPassword: GOOD_PASSWORD }),
      }),
      segments({}),
    );
    expect(res.status).toBe(401);
  });
});

describe("PATCH /api/users/me/privacy", () => {
  it("sends both flags, as iOS does", async () => {
    backend.users.updatePrivacy.mockResolvedValue({ success: true });
    const res = await updatePrivacy(
      request("/api/users/me/privacy", {
        method: "PATCH",
        body: { eventsVisibleToFriendsOnly: true, clubsVisibleToFriendsOnly: false },
      }),
      segments({}),
    );
    expect(res.status).toBe(200);
    expect(backend.users.updatePrivacy).toHaveBeenCalledWith({
      eventsVisibleToFriendsOnly: true,
      clubsVisibleToFriendsOnly: false,
    });
  });

  it("refuses a half-stated choice", async () => {
    const res = await updatePrivacy(
      request("/api/users/me/privacy", { method: "PATCH", body: { eventsVisibleToFriendsOnly: true } }),
      segments({}),
    );
    expect(res.status).toBe(400);
    expect(backend.users.updatePrivacy).not.toHaveBeenCalled();
  });
});

describe("the blocked users routes", () => {
  it("shapes the list down to the row, with the photo optional", async () => {
    backend.users.getBlockedUsers.mockResolvedValue({
      data: [
        { id: "u1", firstName: "Ana", lastName: "B", profilePhotos: ["https://s3/ana.jpg"], extra: "dropped" },
        { id: "u2", firstName: "Ben", lastName: "C", profilePhotos: [] },
      ],
      lastPage: true,
    });

    const res = await getBlocked(request("/api/users/me/blocked?page=0&size=15"), segments({}));
    expect(backend.users.getBlockedUsers).toHaveBeenCalledWith({ pageNumber: 0, pageSize: 15 });
    expect(await res.json()).toEqual({
      items: [
        { id: "u1", firstName: "Ana", lastName: "B", photo: "https://s3/ana.jpg" },
        { id: "u2", firstName: "Ben", lastName: "C" },
      ],
      lastPage: true,
    });
  });

  it("refuses a page size outside the range", async () => {
    expect((await getBlocked(request("/api/users/me/blocked?page=0&size=500"), segments({}))).status).toBe(400);
    expect((await getBlocked(request("/api/users/me/blocked?page=-1&size=15"), segments({}))).status).toBe(400);
    expect(backend.users.getBlockedUsers).not.toHaveBeenCalled();
  });

  it("unblocks the person in the path", async () => {
    backend.users.removeBlock.mockResolvedValue({ success: true });
    const res = await removeBlock(
      request("/api/users/me/blocked/u1", { method: "DELETE" }),
      segments({ userId: "u1" }),
    );
    expect(res.status).toBe(200);
    expect(backend.users.removeBlock).toHaveBeenCalledWith("u1");
  });
});

describe("GET /api/users/me/saved", () => {
  it("shapes each event and resolves 'Hosted' on the server", async () => {
    backend.users.getUserSavedPosts.mockResolvedValue({
      data: [
        {
          id: "e1",
          title: "Padel",
          status: "NOT_STARTED",
          participantsCount: 3,
          maximumPeople: 8,
          images: ["https://s3/e1.jpg"],
          owner: { id: "me-id", firstName: "Martin", lastName: "S" },
          fromDate: "2026-12-20T10:00:00Z",
          location: { name: "Court", city: "Sofia", state: "Sofia", country: "Bulgaria" },
        },
        {
          id: "e2",
          title: "Run",
          status: "HAS_ENDED",
          participantsCount: 12,
          images: [],
          owner: { id: "someone-else", firstName: "Ana", lastName: "B" },
          location: { name: "Park", city: "", state: "", country: "" },
        },
      ],
      lastPage: false,
    });

    const res = await getSaved(request("/api/users/me/saved?page=1&size=15"), segments({}));
    expect(backend.users.getUserSavedPosts).toHaveBeenCalledWith({ pageNumber: 1, pageSize: 15 });
    expect(await res.json()).toEqual({
      items: [
        {
          id: "e1",
          title: "Padel",
          status: "NOT_STARTED",
          participantsCount: 3,
          photo: "https://s3/e1.jpg",
          ownerName: "Martin S",
          ownedByMe: true,
          fromDate: "2026-12-20T10:00:00Z",
          maximumPeople: 8,
          place: "Sofia, Bulgaria",
        },
        {
          id: "e2",
          title: "Run",
          status: "HAS_ENDED",
          participantsCount: 12,
          ownerName: "Ana B",
          ownedByMe: false,
          place: "Park",
        },
      ],
      lastPage: false,
    });
  });
});

describe("POST /api/users/me/delete", () => {
  const body = (confirmation: string, feedback = "") => ({ confirmation, feedback });

  beforeEach(() => {
    backend.users.getUserInfo.mockResolvedValue(me);
    backend.users.hasPaidPosts.mockResolvedValue({ data: "false" });
    backend.users.deleteUser.mockResolvedValue({ success: true });
    backend.email.submitAccountDeletionFeedback.mockResolvedValue({ success: true });
  });

  it("re-checks the typed phrase on the server and deletes nothing when it's wrong", async () => {
    const res = await deleteAccount(
      request("/api/users/me/delete", { method: "POST", body: body("martin delete") }),
      segments({}),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "That confirmation doesn't match.", code: "ConfirmationMismatch" });
    expect(backend.users.hasPaidPosts).not.toHaveBeenCalled();
    expect(backend.users.deleteUser).not.toHaveBeenCalled();
  });

  it("stops at an active paid event, before deleting anything", async () => {
    backend.users.hasPaidPosts.mockResolvedValue({ data: "true" });
    const res = await deleteAccount(
      request("/api/users/me/delete", { method: "POST", body: body("Martin Delete") }),
      segments({}),
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      error: "You currently have one or more active paid events. Please complete them before proceeding.",
      code: "HasPaidPosts",
    });
    expect(backend.users.deleteUser).not.toHaveBeenCalled();
  });

  it("deletes the account and clears the session cookies in the same answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 200 })),
    );
    const res = await deleteAccount(
      request("/api/users/me/delete", { method: "POST", body: body("Martin Delete") }),
      segments({}),
    );
    expect(res.status).toBe(200);
    expect(backend.users.deleteUser).toHaveBeenCalledTimes(1);
    const cleared = clearedCookieNames(res);
    expect(cleared).toContain(sessionCookies.names.access);
    expect(cleared).toContain(sessionCookies.names.refresh);
  });

  it("sends no feedback when the note is empty or only spaces", async () => {
    await deleteAccount(request("/api/users/me/delete", { method: "POST", body: body("Martin Delete", "   ") }), segments({}));
    expect(backend.email.submitAccountDeletionFeedback).not.toHaveBeenCalled();
    expect(backend.users.deleteUser).toHaveBeenCalledTimes(1);
  });

  it("sends the composed support block, inside the spec's 2,000 characters", async () => {
    await deleteAccount(
      request("/api/users/me/delete", { method: "POST", body: body("Martin Delete", "x".repeat(1_500)) }),
      segments({}),
    );
    const [[sent]] = backend.email.submitAccountDeletionFeedback.mock.calls as [[{ feedback: string }]];
    expect(sent.feedback).toContain("User ID: me-id");
    expect(sent.feedback).toContain("Email: someone@example.com");
    expect(sent.feedback).toContain("City: Sofia");
    expect(sent.feedback).toContain("Device: Mozilla/5.0 (QA)");
    expect(sent.feedback.length).toBeLessThanOrEqual(2_000);
  });

  it("still deletes when the optional feedback fails to send (iOS loses the deletion here)", async () => {
    backend.email.submitAccountDeletionFeedback.mockRejectedValue(new Error("email service down"));
    const res = await deleteAccount(
      request("/api/users/me/delete", { method: "POST", body: body("Martin Delete", "a reason") }),
      segments({}),
    );
    expect(res.status).toBe(200);
    expect(backend.users.deleteUser).toHaveBeenCalledTimes(1);
  });

  it("keeps the session when the deletion itself fails", async () => {
    backend.users.deleteUser.mockRejectedValue(new Error("backend down"));
    const res = await deleteAccount(
      request("/api/users/me/delete", { method: "POST", body: body("Martin Delete") }),
      segments({}),
    );
    expect(res.status).toBe(500);
    expect(clearedCookieNames(res)).toEqual([]);
  });
});
