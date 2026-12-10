import "server-only";
import { serverApi } from "~/lib/api";
import type { EditableProfile } from "../logic/edit-form";

/**
 * What the Edit Profile screen starts from, read on the server so every field and every row is
 * right at first paint — the 0.5 rule, and the reason this screen has no loading state.
 *
 * `alreadyEdited` decides whether the Birthday row is available. iOS asks on tap and then shows an
 * alert (`EditProfileView.swift:264-283`); asking here instead means the row is already correct
 * before anyone clicks it, and the one screen that can make a permanent change never has to be
 * clicked to find out that it can't.
 *
 * Only the fields the form owns leave the server, plus the email the Email row displays. The rest of
 * `UserInfoDto` stays here.
 */
export type ProfileEditData = {
  profile: EditableProfile;
  email: string;
  alreadyEdited: boolean;
};

export async function getProfileEditData(): Promise<ProfileEditData | null> {
  const { api, user } = await serverApi();
  if (!user) return null;

  // Independent reads, so they go together rather than one after the other.
  const [me, edited] = await Promise.all([
    api.users.getUserInfo(user.sub),
    // A failed flag must not block the screen, and must not unlock a permanent change either: the
    // backend is the authority on the one-time rule, so "unknown" errs towards locked.
    api.users.hasBirthdayBeenEdited().then(
      (res) => res.success,
      () => true,
    ),
  ]);

  return {
    email: me.email,
    alreadyEdited: edited,
    profile: {
      firstName: me.firstName,
      lastName: me.lastName,
      occupation: me.occupation,
      gender: me.gender === "FEMALE" ? "FEMALE" : "MALE",
      visibleGender: me.visibleGender,
      subToEmail: me.subToEmail,
      location: me.location,
      interests: [...me.interests],
      profilePhotos: [...me.profilePhotos],
      details: {
        // The spec leaves every one of these optional; absent and empty both mean "not set", and the
        // form's own "cleared" value is null (logic/edit-form.ts).
        bio: me.details.bio ?? null,
        education: me.details.education ?? null,
        personalityType: me.details.personalityType ?? null,
        workout: me.details.workout ?? null,
        relationshipStatus: me.details.relationshipStatus ?? null,
        instagram: me.details.instagram ?? null,
        tiktok: me.details.tiktok ?? null,
        x: me.details.x ?? null,
        linkedin: me.details.linkedin ?? null,
        height: me.details.height ?? null,
      },
    },
  };
}
