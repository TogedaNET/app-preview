// Safe localStorage. The cases come from the rule (web-rules § localStorage), not from iOS, which
// uses UserDefaults and cannot fail the way a browser store can.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { clearStored, readStored, removeStored, STORAGE_KEYS, writeStored } from "./local";

const KEY = STORAGE_KEYS.feedLocation;
const schema = z.object({ city: z.string() });

/** A store that behaves like the browser's, so a test can also take it away. */
function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", fakeStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readStored", () => {
  it("gives back what was written", () => {
    writeStored(KEY, { city: "Sofia" });
    expect(readStored(KEY, schema)).toEqual({ city: "Sofia" });
  });

  it("is null when nothing is stored", () => {
    expect(readStored(KEY, schema)).toBeNull();
  });

  it("drops a value that is not JSON", () => {
    localStorage.setItem(KEY, "not json");
    expect(readStored(KEY, schema)).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("drops a value the schema refuses, so it cannot fail again on the next load", () => {
    localStorage.setItem(KEY, JSON.stringify({ city: 42 }));
    expect(readStored(KEY, schema)).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("is null, not a throw, when the store itself is unavailable", () => {
    vi.stubGlobal("localStorage", {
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
      clear: () => {
        throw new Error("denied");
      },
    } satisfies Storage);
    expect(readStored(KEY, schema)).toBeNull();
    expect(() => writeStored(KEY, { city: "Sofia" })).not.toThrow();
    expect(() => removeStored(KEY)).not.toThrow();
    expect(() => clearStored()).not.toThrow();
  });
});

describe("clearStored", () => {
  it("forgets every key of ours and leaves everybody else's alone", () => {
    writeStored(STORAGE_KEYS.feedLocation, { city: "Sofia" });
    writeStored(STORAGE_KEYS.feedRecents, [{ city: "Plovdiv" }]);
    localStorage.setItem("someone-else", "keep me");

    clearStored();

    expect(localStorage.getItem(STORAGE_KEYS.feedLocation)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.feedRecents)).toBeNull();
    expect(localStorage.getItem("someone-else")).toBe("keep me");
  });
});
