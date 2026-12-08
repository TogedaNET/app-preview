import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { APP_BANNER_COOKIE } from "~/components/app-store/banner";
import { AppShell } from "~/components/layout/AppShell";
import { SignInButton } from "~/features/auth/components/SignInButton";
import { hasBasicInfo } from "~/features/onboarding/server/profile-status";
import { getSession } from "~/lib/auth/session";
import { onboardingPath } from "~/lib/links/returnTo";

/**
 * Every (main) page sits in the app shell. Who is signed in and the banner cookie are read here, so
 * the first paint is right and the frame changes with the page on every refresh.
 *
 * It is also the onboarding gate (ticket 1.5): an account with no basic info yet cannot use the
 * app, so it is sent to `/onboarding` and brought back here afterwards — iOS decides the same thing
 * in `ContentViewModel.validateTokensAndCheckState`. A failed read lets the page through
 * (`hasBasicInfo` fails open, Rule 32). `AccountChecks` covers the one case this cannot see: a
 * sign-in that happens in place, with no navigation.
 */
export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, cookieStore, headerStore] = await Promise.all([getSession(), cookies(), headers()]);
  if (session && !(await hasBasicInfo())) {
    // The middleware passes the path on: a layout is not told what it is rendering.
    redirect(onboardingPath(headerStore.get("x-pathname") ?? "/"));
  }
  return (
    <AppShell
      signedIn={session !== null}
      bannerHidden={cookieStore.has(APP_BANNER_COOKIE)}
      signIn={<SignInButton />}
    >
      {children}
    </AppShell>
  );
}
