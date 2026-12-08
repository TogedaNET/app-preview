import { describe, expect, it } from "vitest";
import type { PlaceSuggestion } from "~/lib/app-api/types/places";
import { CACHE_LIMIT, rememberAnswer, searchCacheKey } from "./search-cache";

const rows = (id: string): PlaceSuggestion[] => [{ id, main: id, secondary: "" }];

describe("searchCacheKey", () => {
  it("ignores the typed case and the surrounding spaces", () => {
    expect(searchCacheKey("cities", undefined, "  Sofia ")).toBe(searchCacheKey("cities", undefined, "sofia"));
  });

  it("keeps the modes and the centres apart", () => {
    const centre = { latitude: 42.6977, longitude: 23.3219 };
    expect(searchCacheKey("cities", undefined, "sofia")).not.toBe(searchCacheKey("places", undefined, "sofia"));
    expect(searchCacheKey("cities", undefined, "sofia")).not.toBe(searchCacheKey("cities", centre, "sofia"));
  });
});

describe("rememberAnswer", () => {
  it("answers a repeat from memory", () => {
    const cache = rememberAnswer(new Map(), "cities||sofia", rows("ChIJ1"));
    expect(cache.get("cities||sofia")).toEqual(rows("ChIJ1"));
  });

  it("keeps the newest answers and drops the oldest", () => {
    const cache = new Map<string, PlaceSuggestion[]>();
    for (let i = 0; i <= CACHE_LIMIT; i += 1) rememberAnswer(cache, `q${i}`, rows(`p${i}`));
    expect(cache.size).toBe(CACHE_LIMIT);
    expect(cache.has("q0")).toBe(false);
    expect(cache.has(`q${CACHE_LIMIT}`)).toBe(true);
  });

  it("makes a repeated query the newest, so it isn't the next one dropped", () => {
    const cache = new Map<string, PlaceSuggestion[]>();
    for (let i = 0; i < CACHE_LIMIT; i += 1) rememberAnswer(cache, `q${i}`, rows(`p${i}`));
    rememberAnswer(cache, "q0", rows("p0"));
    rememberAnswer(cache, "new", rows("new"));
    expect(cache.has("q0")).toBe(true);
    expect(cache.has("q1")).toBe(false);
  });
});
