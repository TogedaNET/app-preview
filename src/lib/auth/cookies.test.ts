import { describe, expect, it, vi } from "vitest";

vi.mock("~/env.js", () => ({ env: { NODE_ENV: "test" } }));

const { createSessionCookies, REFRESH_COOKIE_MAX_AGE } = await import("./cookies");

/** Records what a response would send. */
function jar() {
  const sets: Array<{ name: string; value: string; attributes: Record<string, unknown> }> = [];
  return {
    sets,
    set(name: string, value: string, attributes: Record<string, unknown>) {
      sets.push({ name, value, attributes });
    },
  };
}

const NOW_MS = 1_800_000_000_000;
const tokens = {
  accessToken: "access.jwt",
  accessExpiresAt: NOW_MS / 1000 + 3600,
  refreshToken: "refresh.jwe",
  username: "4f1c-username",
};

describe("createSessionCookies", () => {
  it("uses __Host- names and Secure in production", () => {
    const cookies = createSessionCookies(true);
    expect(cookies.names).toEqual({
      access: "__Host-togeda_at",
      refresh: "__Host-togeda_rt",
      user: "__Host-togeda_uid",
    });
    const j = jar();
    cookies.set(j, tokens, NOW_MS);
    for (const s of j.sets) {
      expect(s.attributes).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    }
  });

  it("uses plain names without Secure in dev (Safari drops Secure cookies on http://localhost)", () => {
    const cookies = createSessionCookies(false);
    expect(cookies.names).toEqual({ access: "togeda_at", refresh: "togeda_rt", user: "togeda_uid" });
    const j = jar();
    cookies.set(j, tokens, NOW_MS);
    for (const s of j.sets) {
      expect(s.attributes).toMatchObject({ httpOnly: true, secure: false, sameSite: "lax", path: "/" });
    }
  });

  it("gives the access cookie the token's remaining life and the refresh pair 400 days", () => {
    const j = jar();
    createSessionCookies(true).set(j, tokens, NOW_MS);
    expect(j.sets.map((s) => [s.name, s.value, s.attributes.maxAge])).toEqual([
      ["__Host-togeda_at", "access.jwt", 3600],
      ["__Host-togeda_rt", "refresh.jwe", REFRESH_COOKIE_MAX_AGE],
      ["__Host-togeda_uid", "4f1c-username", REFRESH_COOKIE_MAX_AGE],
    ]);
    expect(REFRESH_COOKIE_MAX_AGE).toBe(400 * 24 * 60 * 60);
  });

  it("sets only the access cookie when there is no new refresh token", () => {
    const j = jar();
    createSessionCookies(true).set(j, { ...tokens, refreshToken: undefined }, NOW_MS);
    expect(j.sets.map((s) => s.name)).toEqual(["__Host-togeda_at"]);
  });

  it("never gives a negative Max-Age to an already expired token", () => {
    const j = jar();
    createSessionCookies(true).set(j, { ...tokens, accessExpiresAt: NOW_MS / 1000 - 5 }, NOW_MS);
    expect(j.sets[0]?.attributes.maxAge).toBe(0);
  });

  it("clears with the attributes the cookies were set with", () => {
    const j = jar();
    createSessionCookies(true).clear(j);
    expect(j.sets).toEqual(
      ["__Host-togeda_at", "__Host-togeda_rt", "__Host-togeda_uid"].map((name) => ({
        name,
        value: "",
        attributes: { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 },
      })),
    );
  });

  it("deletes the pre-0.2 refresh cookie on the path it was set with", () => {
    const j = jar();
    createSessionCookies(true).clearLegacy(j);
    expect(j.sets).toEqual([
      {
        name: "togeda_refresh",
        value: "",
        attributes: { httpOnly: true, secure: true, sameSite: "lax", path: "/api/auth", maxAge: 0 },
      },
    ]);
  });
});
