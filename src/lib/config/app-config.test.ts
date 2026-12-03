import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OffPlatformLinks } from "~/lib/api/types";
import { createAppConfigStore, getAppConfig } from "./app-config";
import { BUNDLED_OFF_PLATFORM_LINKS } from "./off-platform-links";

const config = vi.hoisted(() => vi.fn());
vi.mock("~/lib/api", () => ({ publicApi: () => ({ main: { config } }) }));

const MINUTE = 60_000;

function clock(start = 1_000_000) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

/** A loader that plays the given answers in turn; an Error is a failed call. */
function backend(...answers: unknown[]) {
  return vi.fn(async () => {
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

const down = () => new Error("backend down");

// OffPlatformLinkStoreTests.serverList
const serverList: OffPlatformLinks = {
  version: 2,
  rules: [{ host: "snapchat.com", category: "CHAT", pathPrefixes: ["/add/"] }],
  schemes: ["tg"],
};

const answer = (
  offPlatformLinks?: OffPlatformLinks,
  deviceBlocking: { enabled?: boolean } = { enabled: true },
) => ({ deviceBlocking, ...(offPlatformLinks ? { offPlatformLinks } : {}) });

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createAppConfigStore: the list (OffPlatformLinkStoreTests)", () => {
  it("uses the bundled list and blocking on before the backend has answered", async () => {
    const store = createAppConfigStore(backend(down()), clock().now);
    expect(await store.get()).toEqual({
      offPlatformLinks: BUNDLED_OFF_PLATFORM_LINKS,
      deviceBlockingEnabled: true,
    });
  });

  it("uses the server's list right away, and keeps it when a later call fails", async () => {
    const c = clock();
    const store = createAppConfigStore(backend(answer(serverList), down()), c.now);
    expect((await store.get()).offPlatformLinks).toEqual(serverList);
    c.advance(5 * MINUTE);
    expect((await store.get()).offPlatformLinks).toEqual(serverList);
  });

  it.each([
    ["an unknown category", { deviceBlocking: { enabled: true }, offPlatformLinks: { ...serverList, rules: [{ host: "x.com", category: "ALLOW", pathPrefixes: [] }] } }],
    ["no deviceBlocking", { offPlatformLinks: serverList }],
    ["a rule without pathPrefixes", { deviceBlocking: {}, offPlatformLinks: { ...serverList, rules: [{ host: "x.com", category: "CHAT" }] } }],
    ["not an object", "not json"],
  ])("ignores an answer with %s, as iOS refuses one it can't decode", async (_, bad) => {
    const load = backend(bad);
    const store = createAppConfigStore(load, clock().now);
    expect(await store.get()).toEqual({
      offPlatformLinks: BUNDLED_OFF_PLATFORM_LINKS,
      deviceBlockingEnabled: true,
    });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("the answer doesn't match the spec"),
    );
  });

  it("keeps the server's rules and schemes exactly, in order", async () => {
    const v3: OffPlatformLinks = {
      version: 3,
      rules: [
        { host: "facebook.com", category: "CHAT", pathPrefixes: ["/groups/"] },
        { host: "facebook.com", category: "TICKETING", pathPrefixes: ["/events/"] },
        { host: "bit.ly", category: "HIDDEN", pathPrefixes: [] },
      ],
      schemes: ["whatsapp", "tg"],
    };
    const store = createAppConfigStore(backend(answer(v3)), clock().now);
    expect((await store.get()).offPlatformLinks).toEqual(v3);
  });

  it("takes the server's list even when its version is older than the bundled one", async () => {
    const v1 = { ...serverList, version: 1 };
    const store = createAppConfigStore(backend(answer(v1)), clock().now);
    expect((await store.get()).offPlatformLinks).toEqual(v1);
  });

  it("drops fields the spec doesn't know, as Swift's decoder does", async () => {
    const extra = { ...answer(serverList), maintenance: true };
    const store = createAppConfigStore(backend(extra), clock().now);
    expect(await store.get()).toEqual({ offPlatformLinks: serverList, deviceBlockingEnabled: true });
  });
});

describe("createAppConfigStore: when it calls (AuthService.refreshConfig)", () => {
  it("makes one call for reads that arrive while it runs", async () => {
    const load = backend(answer(serverList));
    const store = createAppConfigStore(load, clock().now);
    const [a, b] = await Promise.all([store.get(), store.get()]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  it("makes no call within 5 minutes of a success", async () => {
    const c = clock();
    const load = backend(answer(serverList), answer(serverList));
    const store = createAppConfigStore(load, c.now);
    await store.get();
    c.advance(5 * MINUTE - 1);
    await store.get();
    expect(load).toHaveBeenCalledTimes(1);
    c.advance(1);
    await store.get();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("calls again 1 minute after a failure, and a success then starts the 5 minutes", async () => {
    const c = clock();
    const load = backend(down(), answer(serverList), answer(serverList));
    const store = createAppConfigStore(load, c.now);
    await store.get();
    c.advance(MINUTE - 1);
    expect((await store.get()).offPlatformLinks).toEqual(BUNDLED_OFF_PLATFORM_LINKS);
    expect(load).toHaveBeenCalledTimes(1);
    c.advance(1);
    expect((await store.get()).offPlatformLinks).toEqual(serverList);
    expect(load).toHaveBeenCalledTimes(2);
    c.advance(5 * MINUTE - 1);
    await store.get();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("never throws, whatever the loader does", async () => {
    const store = createAppConfigStore(() => Promise.reject(new TypeError("fetch failed")), clock().now);
    await expect(store.get()).resolves.toMatchObject({ deviceBlockingEnabled: true });
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("TypeError: fetch failed"));
  });
});

describe("createAppConfigStore: missing fields and the switch (AuthService.fetchConfig, DeviceCheckManager)", () => {
  it("keeps the last list when an answer has none", async () => {
    const c = clock();
    const store = createAppConfigStore(backend(answer(serverList), answer(undefined)), c.now);
    await store.get();
    c.advance(5 * MINUTE);
    expect((await store.get()).offPlatformLinks).toEqual(serverList);
  });

  it("keeps the bundled list when the first answer has none", async () => {
    const store = createAppConfigStore(backend(answer(undefined, { enabled: false })), clock().now);
    expect(await store.get()).toEqual({
      offPlatformLinks: BUNDLED_OFF_PLATFORM_LINKS,
      deviceBlockingEnabled: false,
    });
  });

  it("turns blocking off, keeps it off without a value, and on again when told", async () => {
    const c = clock();
    const load = backend(answer(undefined, { enabled: false }), answer(undefined, {}), answer(undefined, { enabled: true }));
    const store = createAppConfigStore(load, c.now);
    expect((await store.get()).deviceBlockingEnabled).toBe(false);
    c.advance(5 * MINUTE);
    expect((await store.get()).deviceBlockingEnabled).toBe(false);
    c.advance(5 * MINUTE);
    expect((await store.get()).deviceBlockingEnabled).toBe(true);
  });
});

describe("BUNDLED_OFF_PLATFORM_LINKS (GeneralData.swift, iOS e656329)", () => {
  const { version, rules, schemes } = BUNDLED_OFF_PLATFORM_LINKS;

  it("is iOS's version 2: 55 rules and three schemes", () => {
    expect(version).toBe(2);
    expect(rules).toHaveLength(55);
    expect(schemes).toEqual(["whatsapp", "tg", "viber"]);
    expect(rules[0]).toEqual({ host: "ig.me", category: "CHAT", pathPrefixes: [] });
    expect(rules.at(-1)).toEqual({ host: "lm.facebook.com", category: "HIDDEN", pathPrefixes: [] });
  });

  it("has version 2's two changes: no goo.gl, and Facebook /share/g/ right after /groups/", () => {
    expect(rules.some((r) => r.host === "goo.gl")).toBe(false);
    const groups = rules.findIndex((r) => r.host === "facebook.com" && r.pathPrefixes.includes("/groups/"));
    expect(rules[groups + 1]).toEqual({ host: "facebook.com", category: "CHAT", pathPrefixes: ["/share/g/"] });
  });

  it("holds only lowercase hosts without a scheme or path", () => {
    expect(rules.filter((r) => !/^[a-z0-9.-]+$/.test(r.host))).toEqual([]);
  });
});

describe("getAppConfig", () => {
  it("asks the public client for the iOS platform's config (B4)", async () => {
    config.mockResolvedValueOnce(answer(serverList));
    expect((await getAppConfig()).offPlatformLinks).toEqual(serverList);
    expect(config).toHaveBeenCalledWith({ platform: "IOS" });
  });
});
