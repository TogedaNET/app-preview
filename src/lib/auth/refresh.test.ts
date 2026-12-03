import { describe, expect, it, vi } from "vitest";

vi.mock("~/env.js", () => ({
  env: {
    COGNITO_USER_POOL_ID: "eu-central-1_TestPool",
    COGNITO_CLIENT_ID: "web-client",
    COGNITO_CLIENT_SECRET: "test-secret",
  },
}));

// The refresher logs each refusal or failure (a code only); keep the test output quiet.
vi.spyOn(console, "warn").mockImplementation(() => undefined);

const { createRefresher, looksLikeSession, needsRefresh } = await import("./refresh");
const { CognitoError } = await import("./cognito");

const RT = "eyJjdHkiOiJKV1QiLCJlbmMiOiJBMjU2R0NNIn0.part-two.part-three.part-four.part-five";
const USER = "4f1c-username";
const verified = (username: string, expiresAt = 2_000_000_000) => ({ user: { sub: "sub", username }, expiresAt });

const describeErr = (err: unknown) =>
  err instanceof CognitoError
    ? { refused: err.code === "NotAuthorizedException", code: err.code }
    : { refused: false, code: "network" };

describe("needsRefresh", () => {
  it("refreshes a missing or invalid access token", () => {
    expect(needsRefresh(null, 1000, 120)).toBe(true);
  });

  it("refreshes a token that expires within the window", () => {
    expect(needsRefresh(verified(USER, 1100), 1000, 120)).toBe(true);
    expect(needsRefresh(verified(USER, 1120), 1000, 120)).toBe(true);
  });

  it("leaves a fresh token alone", () => {
    expect(needsRefresh(verified(USER, 1121), 1000, 120)).toBe(false);
  });
});

describe("looksLikeSession", () => {
  it("accepts a Cognito-shaped refresh token and a username", () => {
    expect(looksLikeSession(RT, USER)).toBe(true);
    expect(looksLikeSession(RT, "Google_1234567890")).toBe(true);
    expect(looksLikeSession(RT, "someone+tag@example.com")).toBe(true);
  });

  it("refuses junk without asking Cognito", () => {
    expect(looksLikeSession("short", USER)).toBe(false);
    expect(looksLikeSession(`${RT}<script>`, USER)).toBe(false);
    expect(looksLikeSession("a".repeat(4097), USER)).toBe(false);
    expect(looksLikeSession(RT, "")).toBe(false);
    expect(looksLikeSession(RT, "two words")).toBe(false);
    expect(looksLikeSession(RT, "u".repeat(129))).toBe(false);
  });
});

describe("createRefresher", () => {
  it("returns the new access token, and a rotated refresh token when Cognito sends one", async () => {
    const refresh = createRefresher({
      refresh: async () => ({ accessToken: "new-at", refreshToken: "new-rt" }),
      verify: async () => verified(USER, 1234),
      describe: describeErr,
    });
    expect(await refresh(RT, USER)).toEqual({
      kind: "refreshed",
      accessToken: "new-at",
      accessExpiresAt: 1234,
      refreshToken: "new-rt",
      username: USER,
    });
  });

  it("shares one Cognito call between concurrent requests with the same refresh token", async () => {
    const cognito = vi.fn(async () => ({ accessToken: "new-at" }));
    const refresh = createRefresher({ refresh: cognito, verify: async () => verified(USER), describe: describeErr });
    const outcomes = await Promise.all([refresh(RT, USER), refresh(RT, USER), refresh(RT, USER)]);
    expect(cognito).toHaveBeenCalledTimes(1);
    expect(new Set(outcomes.map((o) => o.kind))).toEqual(new Set(["refreshed"]));
  });

  it("asks again once the shared answer is 10 s old", async () => {
    let t = 0;
    const cognito = vi.fn(async () => ({ accessToken: "new-at" }));
    const refresh = createRefresher({
      refresh: cognito,
      verify: async () => verified(USER),
      describe: describeErr,
      now: () => t,
    });
    await refresh(RT, USER);
    t = 9_999;
    await refresh(RT, USER);
    expect(cognito).toHaveBeenCalledTimes(1);
    t = 10_000;
    await refresh(RT, USER);
    expect(cognito).toHaveBeenCalledTimes(2);
  });

  it("is refused when Cognito refuses the refresh token", async () => {
    const refresh = createRefresher({
      refresh: async () => {
        throw new CognitoError("Refresh Token has expired", "NotAuthorizedException");
      },
      verify: async () => verified(USER),
      describe: describeErr,
    });
    expect(await refresh(RT, USER)).toEqual({ kind: "refused" });
  });

  it("fails, keeping the session, when Cognito can't be reached", async () => {
    const refresh = createRefresher({
      refresh: async () => {
        throw new TypeError("fetch failed");
      },
      verify: async () => verified(USER),
      describe: describeErr,
    });
    expect(await refresh(RT, USER)).toEqual({ kind: "failed" });
  });

  it("is refused when the new token belongs to someone else", async () => {
    const refresh = createRefresher({
      refresh: async () => ({ accessToken: "new-at" }),
      verify: async () => verified("someone-else"),
      describe: describeErr,
    });
    expect(await refresh(RT, USER)).toEqual({ kind: "refused" });
  });

  it("is refused when the new token doesn't verify", async () => {
    const refresh = createRefresher({
      refresh: async () => ({ accessToken: "new-at" }),
      verify: async () => null,
      describe: describeErr,
    });
    expect(await refresh(RT, USER)).toEqual({ kind: "refused" });
  });
});
