import { describe, expect, it } from "vitest";
import { OCCUPATIONS } from "~/lib/catalog/occupations";
import { filteredOccupations, isExactOccupation, showsOccupationList } from "./occupation-filter";

describe("filteredOccupations", () => {
  it("offers the whole list for an empty field", () => {
    expect(filteredOccupations("")).toHaveLength(OCCUPATIONS.length);
  });

  it("matches a substring anywhere, ignoring case", () => {
    expect(filteredOccupations("engineer")).toContain("Software Engineer");
    expect(filteredOccupations("ENGINEER")).toContain("Software Engineer");
    expect(filteredOccupations("ware eng")).toContain("Software Engineer");
  });

  it("is empty when nothing matches", () => {
    expect(filteredOccupations("zzzzz")).toEqual([]);
  });
});

describe("isExactOccupation", () => {
  it("is true only for an exact suggestion", () => {
    expect(isExactOccupation("Software Engineer")).toBe(true);
    expect(isExactOccupation("software engineer")).toBe(false);
    expect(isExactOccupation("Software Enginee")).toBe(false);
    expect(isExactOccupation("")).toBe(false);
  });
});

describe("showsOccupationList", () => {
  it("hides the list once the text is exactly one suggestion", () => {
    expect(showsOccupationList("Software Engineer")).toBe(false);
  });

  it("shows it while there is something left to suggest", () => {
    expect(showsOccupationList("")).toBe(true);
    expect(showsOccupationList("Soft")).toBe(true);
  });

  it("hides it when nothing matches free text", () => {
    expect(showsOccupationList("Dog whisperer")).toBe(false);
  });
});
