import { describe, expect, it } from "vitest";
import { canSave, fieldIssues, interestsSummary, sameProfile, toPatchBody, trimOnSave, type EditableProfile } from "./edit-form";

/** A profile that passes every rule, so each test can break exactly one thing. */
function valid(): EditableProfile {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    occupation: "Developer",
    gender: "FEMALE",
    visibleGender: true,
    subToEmail: false,
    location: { name: "London", city: "London", state: "England", country: "United Kingdom", latitude: 51.5, longitude: -0.12 },
    interests: ["Hiking", "Coffee", "Chess", "Cinema", "Running"].map((name) => ({ name, icon: "x", category: "c" })),
    profilePhotos: ["https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_1.jpeg"],
    details: {
      bio: null, education: null, personalityType: null, workout: null, relationshipStatus: null,
      instagram: null, tiktok: null, x: null, linkedin: null, height: null,
    },
  };
}

describe("fieldIssues", () => {
  it("finds nothing wrong with a valid profile", () => {
    expect(fieldIssues(valid())).toEqual([]);
  });

  it("refuses a name under 3 characters", () => {
    expect(fieldIssues({ ...valid(), firstName: "Jo" })).toContain("firstNameTooShort");
    expect(fieldIssues({ ...valid(), lastName: "Li" })).toContain("lastNameTooShort");
  });

  it("refuses a name with anything but letters", () => {
    expect(fieldIssues({ ...valid(), firstName: "Ada2" })).toContain("firstNameNotLetters");
    expect(fieldIssues({ ...valid(), lastName: "O'Hara" })).toContain("lastNameNotLetters");
  });

  // A name is checked after trimming, so trailing spaces don't buy length.
  it("measures a name after trimming", () => {
    expect(fieldIssues({ ...valid(), firstName: "Jo  " })).toContain("firstNameTooShort");
  });

  it("refuses an occupation under 3 or over 50 characters", () => {
    expect(fieldIssues({ ...valid(), occupation: "DJ" })).toContain("occupationTooShort");
    expect(fieldIssues({ ...valid(), occupation: "x".repeat(51) })).toContain("occupationTooLong");
    expect(fieldIssues({ ...valid(), occupation: "x".repeat(50) })).not.toContain("occupationTooLong");
  });

  it("refuses fewer than 5 interests", () => {
    const four = valid().interests.slice(0, 4);
    expect(fieldIssues({ ...valid(), interests: four })).toContain("tooFewInterests");
  });

  it("refuses no photos", () => {
    expect(fieldIssues({ ...valid(), profilePhotos: [] })).toContain("noPhotos");
  });

  it("refuses a height outside the range but not an absent one", () => {
    const over = valid();
    over.details.height = 281;
    expect(fieldIssues(over)).toContain("invalidHeight");
    expect(fieldIssues(valid())).not.toContain("invalidHeight");
  });

  /**
   * SPEC D1b. On iOS the "pick at least 5 interests" warning is wired to `occupationError`
   * (EditProfileView.swift:231-232), so it shows for a short job title and never for short
   * interests; `interestsError` is declared at :843 and never read. Here each reports itself.
   */
  it("reports a short interest list as an interests problem, not an occupation one", () => {
    const issues = fieldIssues({ ...valid(), interests: valid().interests.slice(0, 4) });
    expect(issues).toContain("tooFewInterests");
    expect(issues).not.toContain("occupationTooShort");
  });

  it("reports a short occupation as an occupation problem, not an interests one", () => {
    const issues = fieldIssues({ ...valid(), occupation: "DJ" });
    expect(issues).toContain("occupationTooShort");
    expect(issues).not.toContain("tooFewInterests");
  });
});

describe("sameProfile and canSave", () => {
  it("offers nothing to save when nothing changed", () => {
    const initial = valid();
    expect(sameProfile(valid(), initial)).toBe(true);
    expect(canSave(valid(), initial)).toBe(false);
  });

  it("offers a save once a field changes", () => {
    const initial = valid();
    const draft = { ...valid(), details: { ...valid().details, bio: "Hello" } };
    expect(sameProfile(draft, initial)).toBe(false);
    expect(canSave(draft, initial)).toBe(true);
  });

  it("does not offer a save when the change is invalid", () => {
    expect(canSave({ ...valid(), firstName: "Jo" }, valid())).toBe(false);
  });

  // The order photos are in is what gets sent, so reordering is a change.
  it("counts a photo reorder as a change", () => {
    const initial = { ...valid(), profilePhotos: ["https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_1.jpeg", "https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_2.jpeg"] };
    const draft = { ...initial, profilePhotos: [...initial.profilePhotos].reverse() };
    expect(sameProfile(draft, initial)).toBe(false);
  });

  // The order interests come back in is the backend's, not the person's.
  it("does not count a reshuffled interest list as a change", () => {
    const initial = valid();
    const draft = { ...valid(), interests: [...valid().interests].reverse() };
    expect(sameProfile(draft, initial)).toBe(true);
  });
});

describe("trimOnSave", () => {
  it("trims the three fields iOS trims", () => {
    const trimmed = trimOnSave({ ...valid(), firstName: "  Ada  ", lastName: " Lovelace ", occupation: "  Senior   Developer  " });
    expect(trimmed.firstName).toBe("Ada");
    expect(trimmed.lastName).toBe("Lovelace");
    expect(trimmed.occupation).toBe("Senior Developer");
  });

  it("trims the bio and clears one that was only spaces", () => {
    const withBio = valid();
    withBio.details.bio = "  Hello  ";
    expect(trimOnSave(withBio).details.bio).toBe("Hello");

    const blank = valid();
    blank.details.bio = "   ";
    expect(trimOnSave(blank).details.bio).toBeNull();
  });
});

describe("toPatchBody", () => {
  /**
   * SPEC D1a / the wire shape. A cleared field leaves as an absent key, not as `null`: iOS's encoder
   * omits a Swift nil, and the spec types every one of these as a plain string.
   */
  it("leaves cleared fields out of the body entirely", () => {
    const body = toPatchBody(valid());
    const wire = JSON.parse(JSON.stringify(body)) as { details: Record<string, unknown> };
    expect(wire.details).toEqual({});
    expect("bio" in wire.details).toBe(false);
  });

  it("keeps the fields that are set", () => {
    const draft = valid();
    draft.details.bio = "Hello";
    draft.details.height = 170;
    draft.details.instagram = "@ada";
    const wire = JSON.parse(JSON.stringify(toPatchBody(draft))) as { details: Record<string, unknown> };
    expect(wire.details).toEqual({ bio: "Hello", height: 170, instagram: "@ada" });
  });

  /**
   * SPEC D1a. On iOS the height observer tests `!instagram.isEmpty`
   * (EditProfileViewModel.swift:96), so a height typed by someone with no Instagram handle is
   * silently dropped. Here the height stands on its own.
   */
  it("keeps a height when every social field is empty", () => {
    const draft = valid();
    draft.details.height = 180;
    const wire = JSON.parse(JSON.stringify(toPatchBody(draft))) as { details: Record<string, unknown> };
    expect(wire.details.height).toBe(180);
    expect("instagram" in wire.details).toBe(false);
  });

  /** iOS leaves it out of the same body, commented, because the birthday has its own endpoint. */
  it("never sends a birth date", () => {
    expect(JSON.stringify(toPatchBody(valid()))).not.toContain("birthDate");
  });

  it("sends the trimmed values, not the typed ones", () => {
    const body = toPatchBody({ ...valid(), firstName: "  Ada  " });
    expect(body.firstName).toBe("Ada");
  });
});

describe("interestsSummary", () => {
  it("shows the first three, icon and name", () => {
    const list = [
      { name: "Hiking", icon: "🥾" },
      { name: "Coffee", icon: "☕" },
      { name: "Chess", icon: "♟" },
      { name: "Cinema", icon: "🎬" },
    ];
    expect(interestsSummary(list)).toBe("🥾 Hiking ☕ Coffee ♟ Chess");
  });

  it("shows fewer than three when that is all there is", () => {
    expect(interestsSummary([{ name: "Hiking", icon: "🥾" }])).toBe("🥾 Hiking");
  });

  // Null is what tells the row to show "Interests" with "Select" instead.
  it("is null when nothing is chosen", () => {
    expect(interestsSummary([])).toBeNull();
  });
});
