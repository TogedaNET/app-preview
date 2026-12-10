import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EditProfileForm } from "~/features/profile/components/EditProfileForm";
import { getProfileEditData } from "~/features/profile/server/edit";
import { requireSession } from "~/lib/auth/session";
import { onboardingPath } from "~/lib/links/returnTo";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Edit profile (ticket 1.8, iOS `EditProfileView`). The profile's Edit button and the settings
 * menu's Edit Profile row both lead here.
 *
 * Everything is read on the server, so every field, every row's value and the Birthday row's
 * availability are right at first paint — this screen has no loading state. A signed-in account with
 * no profile yet belongs in onboarding, not here; `(main)`'s own gate normally catches that first,
 * and this is the backstop for a direct visit.
 */
export default async function Page() {
  await requireSession("/profile/edit");
  const data = await getProfileEditData();
  if (!data) redirect(onboardingPath("/profile/edit"));

  return (
    <EditProfileForm
      initial={data.profile}
      email={data.email}
      birthdayAlreadyEdited={data.alreadyEdited}
    />
  );
}
