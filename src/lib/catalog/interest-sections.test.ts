import { describe, expect, it } from "vitest";
import { ALL_INTERESTS, SPORT_INTERESTS } from "~/lib/catalog/interests";
import { interestSections, isSelected, toggleInterest } from "./interest-sections";

// The lists are generated and their lengths asserted, so indexing them in a test is safe.
const running = SPORT_INTERESTS[0]!;

describe("interestSections", () => {
  it("is the six sections, in iOS's order, holding all 129 interests", () => {
    const sections = interestSections("");
    expect(sections.map((s) => s.title)).toEqual([
      "Sport & Health",
      "Social & Business",
      "Entertainment",
      "Technology & Education",
      "Hobby",
      "Extreme",
    ]);
    expect(sections.reduce((n, s) => n + s.interests.length, 0)).toBe(ALL_INTERESTS.length);
  });

  it("pairs the nine lists into the four joined sections", () => {
    const sections = interestSections("");
    // Sport (34) + Health (4); Social (20) + Business (6); Technology (5) + Education (10).
    expect(sections[0]?.interests.length).toBe(38);
    expect(sections[1]?.interests.length).toBe(26);
    expect(sections[3]?.interests.length).toBe(15);
  });

  it("filters on the name, ignoring case, and drops the empty sections", () => {
    const sections = interestSections("RUN");
    expect(sections.every((s) => s.interests.every((i) => i.name.toLowerCase().includes("run")))).toBe(
      true,
    );
    expect(sections.every((s) => s.interests.length > 0)).toBe(true);
    expect(sections.length).toBeLessThan(6);
  });

  it("matches anywhere in the name, not just the start", () => {
    const names = interestSections("ball").flatMap((s) => s.interests.map((i) => i.name));
    expect(names).toContain("Basketball");
    expect(names).toContain("Football");
  });

  it("is empty when nothing matches, and whole again when the search is cleared", () => {
    expect(interestSections("zzzzz")).toEqual([]);
    expect(interestSections("  ")).toHaveLength(6);
  });
});

describe("toggleInterest", () => {
  it("adds and removes by name", () => {
    const once = toggleInterest([], running);
    expect(once).toEqual([running]);
    expect(isSelected(once, running)).toBe(true);
    // The same interest from another list object still matches.
    expect(toggleInterest(once, { ...running })).toEqual([]);
  });

  it("ignores a tap past 20 instead of refusing it", () => {
    const twenty = ALL_INTERESTS.slice(0, 20);
    const extra = ALL_INTERESTS[20]!;
    expect(toggleInterest([...twenty], extra)).toEqual(twenty);
    // Deselecting still works at the cap.
    expect(toggleInterest([...twenty], twenty[0]!)).toHaveLength(19);
  });

  it("keeps the order interests were chosen in", () => {
    const a = ALL_INTERESTS[0]!;
    const b = ALL_INTERESTS[50]!;
    expect(toggleInterest(toggleInterest([], b), a)).toEqual([b, a]);
  });
});
