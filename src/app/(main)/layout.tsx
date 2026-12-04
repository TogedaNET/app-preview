import { cookies } from "next/headers";
import { APP_BANNER_COOKIE } from "~/components/app-store/banner";
import { AppShell } from "~/components/layout/AppShell";
import { SignInButton } from "~/features/auth/components/SignInButton";
import { getSession } from "~/lib/auth/session";

/**
 * Every (main) page sits in the app shell. Who is signed in and the banner cookie are read here, so
 * the first paint is right and the frame changes with the page on every refresh.
 */
export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);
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
