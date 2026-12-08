// The /api/places routes take their coordinates from a query string, where everything is a string.
import { describe, expect, it } from "vitest";
import { placeReverseQuerySchema, placeSuggestQuerySchema } from "./places";

describe("placeReverseQuerySchema", () => {
  it("reads the coordinates a URL carries as text", () => {
    expect(placeReverseQuerySchema.parse({ lat: "42.6977", lon: "23.3219" })).toEqual({
      lat: 42.6977,
      lon: 23.3219,
    });
  });

  it("refuses an empty coordinate rather than reading it as 0", () => {
    expect(placeReverseQuerySchema.safeParse({ lat: "", lon: "" }).success).toBe(false);
    expect(placeReverseQuerySchema.safeParse({ lat: "abc", lon: "0" }).success).toBe(false);
  });

  it("refuses a point off the globe", () => {
    expect(placeReverseQuerySchema.safeParse({ lat: "91", lon: "0" }).success).toBe(false);
    expect(placeReverseQuerySchema.safeParse({ lat: "0", lon: "181" }).success).toBe(false);
  });
});

describe("placeSuggestQuerySchema", () => {
  it("takes a query with no bias", () => {
    expect(placeSuggestQuerySchema.parse({ q: " sofia ", mode: "cities" })).toEqual({
      q: "sofia",
      mode: "cities",
    });
  });

  it("wants both halves of a bias or neither", () => {
    expect(placeSuggestQuerySchema.safeParse({ q: "sof", mode: "cities", lat: "42.7" }).success).toBe(false);
  });

  it("refuses an empty bias instead of ranking around 0, 0", () => {
    // Our own client leaves lat and lon out when there is no bias, so an empty one is malformed.
    expect(placeSuggestQuerySchema.safeParse({ q: "sof", mode: "cities", lat: "", lon: "" }).success).toBe(false);
  });

  it("refuses a mode it doesn't have and a query of spaces", () => {
    expect(placeSuggestQuerySchema.safeParse({ q: "sof", mode: "venues" }).success).toBe(false);
    expect(placeSuggestQuerySchema.safeParse({ q: "   ", mode: "places" }).success).toBe(false);
  });
});
