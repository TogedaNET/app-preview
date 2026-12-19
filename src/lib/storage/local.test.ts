import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { clearViewerStorage, readLocal, readLocalJson, removeLocal, writeLocal, writeLocalJson } from "./local";

/** A stand-in for `localStorage`; `vitest` runs in node, where there is none. */
function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
    seen: map,
  };
}

function install(storage: unknown) {
  vi.stubGlobal("localStorage", storage);
}

afterEach(() => vi.unstubAllGlobals());

/** Storage that throws on every call, as Safari's private mode used to. */
const throwing = {
  get length(): number {
    throw new Error("denied");
  },
  key: () => {
    throw new Error("denied");
  },
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
  removeItem: () => {
    throw new Error("denied");
  },
};

describe("readLocal / writeLocal", () => {
  it("round-trips a value", () => {
    const storage = fakeStorage();
    install(storage);
    writeLocal("togeda.x", "1");
    expect(readLocal("togeda.x")).toBe("1");
    removeLocal("togeda.x");
    expect(readLocal("togeda.x")).toBeNull();
  });

  it("reads a missing key as null", () => {
    install(fakeStorage());
    expect(readLocal("togeda.missing")).toBeNull();
  });

  it("swallows a storage that refuses, on read and on write", () => {
    install(throwing);
    expect(readLocal("togeda.x")).toBeNull();
    expect(() => writeLocal("togeda.x", "1")).not.toThrow();
    expect(() => removeLocal("togeda.x")).not.toThrow();
  });
});

describe("readLocalJson", () => {
  const schema = z.object({ n: z.number() });

  it("parses and checks what is stored", () => {
    install(fakeStorage({ "togeda.v": '{"n":2}' }));
    expect(readLocalJson("togeda.v", schema, { n: 0 })).toEqual({ n: 2 });
  });

  it("falls back when the value is not JSON, or does not fit", () => {
    install(fakeStorage({ "togeda.bad": "{oops", "togeda.wrong": '{"n":"two"}' }));
    expect(readLocalJson("togeda.bad", schema, { n: 0 })).toEqual({ n: 0 });
    expect(readLocalJson("togeda.wrong", schema, { n: 0 })).toEqual({ n: 0 });
    expect(readLocalJson("togeda.none", schema, { n: 0 })).toEqual({ n: 0 });
  });

  it("writes JSON back", () => {
    const storage = fakeStorage();
    install(storage);
    writeLocalJson("togeda.v", { n: 3 });
    expect(readLocalJson("togeda.v", schema, { n: 0 })).toEqual({ n: 3 });
  });
});

describe("clearViewerStorage", () => {
  it("removes this app's per-viewer keys and leaves everything else", () => {
    const storage = fakeStorage({
      "togeda.recentSearches.events": "[]",
      "togeda.recentSearches.clubs": "[]",
      "someone-else": "keep me",
    });
    install(storage);
    clearViewerStorage();
    expect([...storage.seen.keys()]).toEqual(["someone-else"]);
  });

  it("does nothing when storage refuses", () => {
    install(throwing);
    expect(() => clearViewerStorage()).not.toThrow();
  });
});
