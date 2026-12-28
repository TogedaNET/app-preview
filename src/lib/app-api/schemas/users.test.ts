import { describe, expect, it } from "vitest";
import { birthdaySchema, isHttpUrl, patchProfileSchema } from "./users";
import type { PatchProfileRequest } from "../types/users";

const PHOTO = "https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_1.jpeg";

function body(): PatchProfileRequest {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    occupation: "Developer",
    gender: "FEMALE" as const,
    visibleGender: true,
    subToEmail: false,
    location: { name: "London", city: "London", state: "England", country: "United Kingdom", latitude: 51.5, longitude: -0.12 },
    interests: ["Hiking", "Coffee", "Chess", "Cinema", "Running"].map((name) => ({ name, icon: "x", category: "c" })),
    profilePhotos: [PHOTO],
    details: {
      bio: null, education: null, personalityType: null, workout: null, relationshipStatus: null,
      instagram: null, tiktok: null, x: null, linkedin: null, height: null,
    },
  };
}

describe("patchProfileSchema", () => {
  it("accepts a valid save", () => {
    expect(patchProfileSchema.safeParse(body()).success).toBe(true);
  });

  // The city picker fills only `name` and the point, so a stored location comes back with nulls in
  // the rest. Until this was handled, no such account could save anything on the Edit Profile
  // screen at all — every save answered 400.
  it("accepts a location whose optional parts the backend stored as null", () => {
    const parsed = patchProfileSchema.parse({
      ...body(),
      location: { name: "Sofia, Bulgaria", address: null, city: null, state: null, country: null, latitude: 42.7, longitude: 23.3 },
    });
    expect(parsed.location).toEqual({ name: "Sofia, Bulgaria", latitude: 42.7, longitude: 23.3 });
  });

  it("accepts a location whose optional parts are simply absent", () => {
    expect(patchProfileSchema.safeParse({ ...body(), location: { name: "Sofia", latitude: 42.7, longitude: 23.3 } }).success).toBe(true);
  });

  // Every rule the form checks is re-checked here: a gate only the browser enforces is not a gate.
  it("refuses what the form refuses", () => {
    expect(patchProfileSchema.safeParse({ ...body(), firstName: "Jo" }).success).toBe(false);
    expect(patchProfileSchema.safeParse({ ...body(), firstName: "Ada2" }).success).toBe(false);
    expect(patchProfileSchema.safeParse({ ...body(), occupation: "DJ" }).success).toBe(false);
    expect(patchProfileSchema.safeParse({ ...body(), occupation: "x".repeat(51) }).success).toBe(false);
    expect(patchProfileSchema.safeParse({ ...body(), interests: body().interests.slice(0, 4) }).success).toBe(false);
    expect(patchProfileSchema.safeParse({ ...body(), profilePhotos: [] }).success).toBe(false);
  });

  it("refuses a photo that is not on our own bucket", () => {
    expect(patchProfileSchema.safeParse({ ...body(), profilePhotos: ["https://evil.example/x.jpg"] }).success).toBe(false);
  });

  it("refuses duplicate interests, which the spec marks unique", () => {
    const dupes = [...body().interests.slice(0, 4), { name: "Hiking", icon: "x", category: "c" }];
    expect(patchProfileSchema.safeParse({ ...body(), interests: dupes }).success).toBe(false);
  });

  it("refuses a height outside iOS's range", () => {
    const over = body();
    over.details.height = 281;
    expect(patchProfileSchema.safeParse(over).success).toBe(false);
  });

  // The route composes phoneNumber from the saved profile, so the browser must not be able to send
  // one (web-rules.md rule 3). zod strips unknown keys, so a smuggled value never reaches the body.
  it("drops a phone number the browser tries to send", () => {
    const parsed = patchProfileSchema.parse({ ...body(), phoneNumber: "+447000000000" });
    expect("phoneNumber" in parsed).toBe(false);
  });

  it("drops a birth date the browser tries to send", () => {
    const parsed = patchProfileSchema.parse({ ...body(), birthDate: "1990-03-05" });
    expect("birthDate" in parsed).toBe(false);
  });

  // The row renders the value as an href, so anything but http(s) would be a stored-XSS vector.
  it("refuses a LinkedIn value that is not an http(s) url", () => {
    for (const linkedin of ["javascript:alert(1)", "data:text/html,x", "not a url", "ftp://x.com"]) {
      const draft = body();
      draft.details.linkedin = linkedin;
      expect(patchProfileSchema.safeParse(draft).success).toBe(false);
    }
  });

  it("accepts a real LinkedIn url", () => {
    const draft = body();
    draft.details.linkedin = "https://www.linkedin.com/in/togeda-net";
    expect(patchProfileSchema.safeParse(draft).success).toBe(true);
  });

  // null is how the browser says "clear this"; "" must not stand in for it.
  it("refuses an empty string where null is meant", () => {
    const draft = body();
    draft.details.bio = "";
    expect(patchProfileSchema.safeParse(draft).success).toBe(false);
  });
});

describe("birthdaySchema", () => {
  it("accepts a padded date of someone over 18", () => {
    expect(birthdaySchema.safeParse({ birthDate: "1990-03-05" }).success).toBe(true);
  });

  /**
   * SPEC D1c. iOS builds the string from its raw fields (EditProfileBirthdayView.swift:157), so a
   * single-digit day or month sends `1990-3-5`. The form pads; this refuses the unpadded shape so a
   * crafted request can't get it through either.
   */
  it("refuses an unpadded date", () => {
    expect(birthdaySchema.safeParse({ birthDate: "1990-3-5" }).success).toBe(false);
    expect(birthdaySchema.safeParse({ birthDate: "1990-3-05" }).success).toBe(false);
  });

  it("refuses a date that isn't on the calendar", () => {
    expect(birthdaySchema.safeParse({ birthDate: "2000-02-31" }).success).toBe(false);
    expect(birthdaySchema.safeParse({ birthDate: "2000-13-01" }).success).toBe(false);
  });

  it("refuses someone under 18", () => {
    const tooYoung = new Date();
    tooYoung.setFullYear(tooYoung.getFullYear() - 10);
    const iso = tooYoung.toISOString().slice(0, 10);
    expect(birthdaySchema.safeParse({ birthDate: iso }).success).toBe(false);
  });

  it("refuses an impossible age", () => {
    expect(birthdaySchema.safeParse({ birthDate: "1850-01-01" }).success).toBe(false);
  });

  it("refuses anything that isn't a date at all", () => {
    for (const birthDate of ["", "yesterday", "05/03/1990", "1990-03-05T00:00:00Z"]) {
      expect(birthdaySchema.safeParse({ birthDate }).success).toBe(false);
    }
  });
});

describe("isHttpUrl", () => {
  it("accepts http and https only", () => {
    expect(isHttpUrl("https://x.com")).toBe(true);
    expect(isHttpUrl("http://x.com")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("data:text/html,x")).toBe(false);
    expect(isHttpUrl("nonsense")).toBe(false);
  });
});
