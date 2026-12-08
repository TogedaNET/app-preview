import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appleNameFor } from "~/features/auth/logic/apple-name";
import { APPLE_NAME_COOKIE, readAppleNameCookie } from "~/features/auth/server/apple-name";
import { OnboardingFlow } from "~/features/onboarding/components/OnboardingFlow";
import { hasBasicInfo } from "~/features/onboarding/server/profile-status";
import { getSession } from "~/lib/auth/session";
import { safeReturnTo } from "~/lib/links/returnTo";

/** Never indexed: it is one person's half-made account. */
export const metadata: Metadata = {
  title: "Set up your profile",
  robots: { index: false, follow: false },
};

/**
 * The eight onboarding steps (iOS's registration stack, from `RegistrationFullNameView` to
 * `RegistrationRefferalCodeView`). A `(focus)` route: no navigation, nowhere to wander off to until
 * the profile exists.
 *
 * Signed out, the middleware sends you to `/login?returnTo=/onboarding` — `/onboarding` is in
 * `SIGNED_IN_PATHS`. Already finished, you are sent on to `returnTo` (Rule 34), the same shape the
 * four sign-in pages use.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ returnTo }, session] = await Promise.all([searchParams, getSession()]);
  const target = safeReturnTo(typeof returnTo === "string" ? returnTo : undefined);
  if (await hasBasicInfo()) redirect(target);

  // Apple hands over a name on a first sign-in and never again, so `/api/auth/apple` leaves it in
  // an httpOnly cookie (ticket 1.2) and this is the one screen that can still use it. Read on the
  // server: the names go to the browser as the step's initial values, the cookie never does. It
  // counts only for the account it names, and only if it could pass step 1 (Rules 35-37).
  const cookieStore = await cookies();
  const prefill = appleNameFor(
    readAppleNameCookie(cookieStore.get(APPLE_NAME_COOKIE)?.value),
    session?.user.username,
  );

  return <OnboardingFlow prefill={prefill} returnTo={target} />;
}
