// iOS has no unit test for `AboutTab`; the cases come from `AboutTab.swift:22-152` (the chip order
// and each chip's condition) and from SPEC rule 14.
import { describe, expect, it } from "vitest";
import { aboutChips, type AboutSource } from "./about";

const source = (over: Partial<AboutSource> = {}): AboutSource => ({
  userRole: "NORMAL",
  gender: "FEMALE",
  visibleGender: false,
  details: { referralCode: "REF" },
  ...over,
});

const keys = (over?: Partial<AboutSource>) => aboutChips(source(over)).map((chip) => chip.key);

describe("aboutChips", () => {
  it("has no chip for a profile with nothing filled in and a hidden gender", () => {
    expect(aboutChips(source())).toEqual([]);
  });

  it("keeps iOS's order", () => {
    expect(
      keys({
        userRole: "AMBASSADOR",
        visibleGender: true,
        details: {
          referralCode: "REF",
          education: "Sofia University",
          height: 180,
          relationshipStatus: "Single",
          workout: "Often",
          personalityType: "INTJ",
          instagram: "togeda",
          tiktok: "togeda",
          x: "togeda",
          linkedin: "https://www.linkedin.com/in/john-smith",
        },
      }),
    ).toEqual([
      "role",
      "education",
      "height",
      "gender",
      "relationship",
      "workout",
      "personality",
      "instagram",
      "tiktok",
      "x",
      "linkedin",
    ]);
  });

  it("names the two roles and shows nothing for the others", () => {
    expect(aboutChips(source({ userRole: "AMBASSADOR" }))[0]).toMatchObject({ kind: "role", label: "Ambassador" });
    expect(aboutChips(source({ userRole: "PARTNER" }))[0]).toMatchObject({ kind: "role", label: "Partner" });
    expect(keys({ userRole: "NORMAL" })).toEqual([]);
    expect(keys({ userRole: "ADMINISTRATOR" })).toEqual([]);
  });

  it("shows gender only when it is visible, capitalised", () => {
    expect(keys({ visibleGender: false })).toEqual([]);
    expect(aboutChips(source({ visibleGender: true, gender: "MALE" }))[0]).toMatchObject({ label: "Male" });
    expect(aboutChips(source({ visibleGender: true, gender: "FEMALE" }))[0]).toMatchObject({ label: "Female" });
  });

  it("writes the height in both units", () => {
    expect(aboutChips(source({ details: { referralCode: "R", height: 180 } }))[0]).toMatchObject({
      label: `180 cm (5' 10")`,
    });
  });

  // SPEC rule 14: iOS tests `!= nil` for `isAboutInfo` but `!isEmpty` for the chip, so a blank
  // value gives it a heading with nothing under it. Here a blank value is simply absent.
  it("reads a blank value as nothing to show", () => {
    expect(
      keys({
        details: { referralCode: "R", education: "   ", relationshipStatus: "", workout: "", personalityType: "", instagram: "" },
      }),
    ).toEqual([]);
  });

  it("shows a social handle with no usable address as a chip without a link", () => {
    const [chip] = aboutChips(source({ details: { referralCode: "R", linkedin: "javascript:alert(1)" } }));
    expect(chip).toMatchObject({ kind: "brand", brand: "linkedin", label: "Linkedin", href: null });
  });

  it("labels LinkedIn with the name in its URL", () => {
    const [chip] = aboutChips(
      source({ details: { referralCode: "R", linkedin: "https://www.linkedin.com/in/john-smith-99" } }),
    );
    expect(chip).toMatchObject({ label: "John Smith", href: "https://www.linkedin.com/in/john-smith-99" });
  });
});
