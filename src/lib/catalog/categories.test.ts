// The nine categories, against the Swift source (`Models/Interests.swift:21-33`). The second case
// is the one that matters: `CATEGORY_QUERY_NAMES` is spelled out for `z.enum`, so nothing but a
// test keeps it in step with the names the sheet shows.
import { describe, expect, it } from "vitest";
import { CATEGORIES, CATEGORY_QUERY_NAMES } from "./categories";

describe("the category catalogue", () => {
  it("is iOS's nine, in iOS's order", () => {
    expect(CATEGORIES.map((category) => category.name)).toEqual([
      "Sport",
      "Health",
      "Extreme",
      "Social",
      "Business",
      "Entertainment",
      "Technologies",
      "Education",
      "Hobby",
    ]);
    expect(CATEGORIES.every((category) => category.icon.length > 0)).toBe(true);
  });

  it("has a query name for each, lowercased and in the same order", () => {
    expect([...CATEGORY_QUERY_NAMES]).toEqual(CATEGORIES.map((category) => category.name.toLowerCase()));
  });
});
