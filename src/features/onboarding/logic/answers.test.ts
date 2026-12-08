import { describe, expect, it } from "vitest";
import type { ResolvedPlace } from "~/lib/app-api/types/places";
import {
  canLeaveStep,
  emptyAnswers,
  interestsButtonLabel,
  type OnboardingAnswers,
  stepWarning,
  toProfileRequest,
} from "./answers";
import { SPORT_INTERESTS } from "~/lib/catalog/interests";

const TODAY = new Date("2026-12-08T09:30:00Z");

const SOFIA: ResolvedPlace = {
  name: "Sofia, Bulgaria",
  city: "Sofia",
  state: "Sofia-grad",
  country: "Bulgaria",
  latitude: 42.6977,
  longitude: 23.3219,
};

const complete = (over: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({
  ...emptyAnswers({ firstName: "Anne", lastName: "Petrova" }),
  day: "14",
  month: "03",
  year: "1998",
  gender: "MALE",
  city: SOFIA,
  occupation: "Software Engineer",
  photos: ["https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/WEB_a.jpeg"],
  interests: SPORT_INTERESTS.slice(0, 5),
  ...over,
});

describe("emptyAnswers", () => {
  it("starts with the gender visible, as iOS does", () => {
    expect(emptyAnswers({ firstName: "", lastName: "" }).visibleGender).toBe(true);
  });

  it("takes Apple's name when there is one, and nothing otherwise", () => {
    expect(emptyAnswers({ firstName: "Anne", lastName: "Petrova" })).toMatchObject({
      firstName: "Anne",
      lastName: "Petrova",
    });
    expect(emptyAnswers({ firstName: "", lastName: "" })).toMatchObject({
      firstName: "",
      lastName: "",
    });
  });
});

describe("stepWarning", () => {
  it("step 1: the short field before the letters rule", () => {
    expect(stepWarning("name", complete({ firstName: "Al" }), TODAY)).toBe(
      "Each of the fields has to be at least 3 characters long.",
    );
    expect(stepWarning("name", complete({ lastName: "Lee-Smith" }), TODAY)).toBe(
      "Please use only letters for your name.",
    );
    expect(stepWarning("name", complete(), TODAY)).toBe(null);
  });

  it("step 2: invalid, then under 18, then over 120", () => {
    expect(stepWarning("birthday", complete({ day: "1" }), TODAY)).toBe("Please write a valid date.");
    expect(stepWarning("birthday", complete({ year: "2020" }), TODAY)).toBe(
      "You must be at least 18 years old.",
    );
    expect(stepWarning("birthday", complete({ year: "1800" }), TODAY)).toBe("You can't be that old…");
    expect(stepWarning("birthday", complete(), TODAY)).toBe(null);
  });

  it("step 3: a gender must be chosen", () => {
    expect(stepWarning("gender", complete({ gender: null }), TODAY)).toBe("Please select your gender.");
    expect(stepWarning("gender", complete({ gender: "FEMALE" }), TODAY)).toBe(null);
  });

  it("step 4: a city must be picked, not just typed", () => {
    expect(stepWarning("city", complete({ city: null }), TODAY)).toBe(
      "Please enter a location before you proceed.",
    );
    expect(stepWarning("city", complete(), TODAY)).toBe(null);
  });

  it("step 5: required, trimmed, and 50 characters at most", () => {
    expect(stepWarning("occupation", complete({ occupation: "" }), TODAY)).toBe(
      "Please fill in the field.",
    );
    expect(stepWarning("occupation", complete({ occupation: "   " }), TODAY)).toBe(
      "Please fill in the field.",
    );
    expect(stepWarning("occupation", complete({ occupation: "a".repeat(51) }), TODAY)).toBe(
      "Occupation name cannot exceed 50 characters.",
    );
    expect(stepWarning("occupation", complete({ occupation: "a".repeat(50) }), TODAY)).toBe(null);
    expect(stepWarning("occupation", complete({ occupation: "Dog walker" }), TODAY)).toBe(null);
  });

  it("step 6: at least one photo", () => {
    expect(stepWarning("photos", complete({ photos: [] }), TODAY)).toBe(
      "You have to add at least one profile image.",
    );
    expect(stepWarning("photos", complete(), TODAY)).toBe(null);
  });

  it("step 7: at least five interests, and no message for the cap", () => {
    expect(stepWarning("interests", complete({ interests: [] }), TODAY)).toBe(
      "Select at least 5 interests.",
    );
    expect(stepWarning("interests", complete({ interests: SPORT_INTERESTS.slice(0, 4) }), TODAY)).toBe(
      "Select at least 5 interests.",
    );
    expect(stepWarning("interests", complete({ interests: SPORT_INTERESTS.slice(0, 20) }), TODAY)).toBe(
      null,
    );
  });

  it("step 8: nothing is required", () => {
    expect(stepWarning("referral", complete({ referralCode: "" }), TODAY)).toBe(null);
  });
});

describe("canLeaveStep", () => {
  it("is the same answer as stepWarning, inverted", () => {
    expect(canLeaveStep("name", complete(), TODAY)).toBe(true);
    expect(canLeaveStep("name", complete({ firstName: "" }), TODAY)).toBe(false);
  });
});

describe("interestsButtonLabel", () => {
  it("counts up to 5, then up to 20", () => {
    expect(interestsButtonLabel(0)).toBe("Select at least (5)");
    expect(interestsButtonLabel(3)).toBe("Select at least (3/5)");
    expect(interestsButtonLabel(5)).toBe("Next (5/20)");
    expect(interestsButtonLabel(20)).toBe("Next (20/20)");
  });
});

describe("toProfileRequest", () => {
  it("builds the body iOS builds", () => {
    expect(toProfileRequest(complete())).toEqual({
      firstName: "Anne",
      lastName: "Petrova",
      gender: "MALE",
      birthDate: "1998-03-14T12:00:00Z",
      visibleGender: true,
      occupation: "Software Engineer",
      profilePhotos: ["https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/WEB_a.jpeg"],
      interests: SPORT_INTERESTS.slice(0, 5).map(({ name, icon, category }) => ({
        name,
        icon,
        category,
      })),
      location: {
        name: "Sofia, Bulgaria",
        city: "Sofia",
        state: "Sofia-grad",
        country: "Bulgaria",
        latitude: 42.6977,
        longitude: 23.3219,
      },
    });
  });

  it("trims the names and the occupation", () => {
    const body = toProfileRequest(complete({ firstName: "  Anne ", occupation: " Chef  " }));
    expect(body).toMatchObject({ firstName: "Anne", occupation: "Chef" });
  });

  it("leaves the referral code out when it is empty, and keeps it as typed otherwise", () => {
    expect(toProfileRequest(complete())).not.toHaveProperty("referralCodeUsed");
    expect(toProfileRequest(complete({ referralCode: "   " }))).not.toHaveProperty("referralCodeUsed");
    expect(toProfileRequest(complete({ referralCode: " ab12 " }))).toMatchObject({
      referralCodeUsed: "ab12",
    });
  });

  it("never carries subToEmail, deviceType or phoneNumber", () => {
    const body = toProfileRequest(complete());
    expect(body).not.toHaveProperty("subToEmail");
    expect(body).not.toHaveProperty("deviceType");
    expect(body).not.toHaveProperty("phoneNumber");
  });

  it("sends a city with no address at all", () => {
    expect(toProfileRequest(complete())?.location).not.toHaveProperty("address");
  });

  it("is null while a required answer is missing", () => {
    expect(toProfileRequest(complete({ gender: null }))).toBe(null);
    expect(toProfileRequest(complete({ city: null }))).toBe(null);
    expect(toProfileRequest(complete({ year: "" }))).toBe(null);
  });
});
