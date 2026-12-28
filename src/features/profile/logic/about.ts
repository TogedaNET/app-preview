// The About card's chips, in iOS's order (`Core/ProfileView/View/Tabs/AboutTab.swift:22-152`).
// Badge chips are not here: they open the badge sheet, so the card renders them itself, between
// the role chip and these.
import type { BrandName } from "~/components/ui/BrandIcon";
import type { IconName } from "~/components/ui/Icon";
import { heightLabel } from "~/lib/format/numbers";
import { given } from "~/lib/dto/given";
import type { UserInfo } from "~/lib/api/types";
import { instagramUrl, linkedinUrl, linkedinUrlToName, tiktokUrl, xUrl } from "./socials";

export type AboutChip =
  /** Ambassador or Partner: a gradient capsule on iOS, a tinted one here. */
  | { key: string; kind: "role"; label: string; role: "PARTNER" | "AMBASSADOR" }
  | { key: string; kind: "text"; label: string; icon: IconName }
  /** A social handle. `href` is null when the stored value gives no safe web address. */
  | { key: string; kind: "brand"; label: string; brand: BrandName; href: string | null };

/** Everything the chips read. A whole `UserInfo` satisfies it. */
/**
 * `gender` is nullable because somebody else's profile only carries it when they allow it: the
 * server drops the value, not just the chip (ticket 1.9, `features/profile/server/user.ts`). Your
 * own profile always has it.
 */
export type AboutSource = Pick<UserInfo, "userRole" | "visibleGender" | "details"> & {
  gender: UserInfo["gender"] | null;
};

/** iOS reads an empty string as "nothing to show" for some fields; the web does for all of them. */
const filled = (value: string | undefined): string | null => {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
};

/** Swift's `.capitalized` on an enum case: "MALE" → "Male". */
const genderLabel = (gender: NonNullable<AboutSource["gender"]>): string =>
  gender.charAt(0) + gender.slice(1).toLowerCase();

export function aboutChips(user: AboutSource): AboutChip[] {
  const chips: AboutChip[] = [];
  const { details } = user;

  if (user.userRole === "AMBASSADOR") {
    chips.push({ key: "role", kind: "role", label: "Ambassador", role: "AMBASSADOR" });
  } else if (user.userRole === "PARTNER") {
    chips.push({ key: "role", kind: "role", label: "Partner", role: "PARTNER" });
  }

  const education = filled(details.education);
  if (education) chips.push({ key: "education", kind: "text", label: education, icon: "academic-cap" });

  // `given`, not `!== undefined`: the backend sends an explicit null for a height nobody set, and
  // a null through this guard drew "null cm" in About Me. The sixth screen to meet this.
  if (given(details.height)) {
    chips.push({ key: "height", kind: "text", label: heightLabel(details.height), icon: "arrows-up-down" });
  }

  // Both conditions, though the server already makes them agree: the toggle is iOS's rule
  // (`AboutTab.swift:59`), and a missing value cannot be drawn whatever the toggle says.
  if (user.visibleGender && user.gender) {
    chips.push({ key: "gender", kind: "text", label: genderLabel(user.gender), icon: "user" });
  }

  const relationship = filled(details.relationshipStatus);
  if (relationship) chips.push({ key: "relationship", kind: "text", label: relationship, icon: "heart" });

  const workout = filled(details.workout);
  if (workout) chips.push({ key: "workout", kind: "text", label: workout, icon: "bolt" });

  const personality = filled(details.personalityType);
  if (personality) chips.push({ key: "personality", kind: "text", label: personality, icon: "puzzle-piece" });

  const instagram = filled(details.instagram);
  if (instagram) {
    chips.push({ key: "instagram", kind: "brand", label: instagram, brand: "instagram", href: instagramUrl(instagram) });
  }

  const tiktok = filled(details.tiktok);
  if (tiktok) chips.push({ key: "tiktok", kind: "brand", label: tiktok, brand: "tiktok", href: tiktokUrl(tiktok) });

  const x = filled(details.x);
  if (x) chips.push({ key: "x", kind: "brand", label: x, brand: "x", href: xUrl(x) });

  const linkedin = filled(details.linkedin);
  if (linkedin) {
    chips.push({
      key: "linkedin",
      kind: "brand",
      // iOS shows the name read out of the URL, and its own literal "Linkedin" when it can't.
      label: linkedinUrlToName(linkedin) ?? "Linkedin",
      brand: "linkedin",
      href: linkedinUrl(linkedin),
    });
  }

  return chips;
}
