import type { Metadata } from "next";
import { LoginForm } from "~/features/auth/components/LoginForm";
import { redirectIfSignedIn } from "~/features/auth/server/signed-in-redirect";

/** Not public content: `sitemap.ts` lists only `/`, and nothing here should be indexed or followed. */
export const metadata: Metadata = {
  title: "Log in",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  await redirectIfSignedIn((await searchParams).returnTo);
  return <LoginForm />;
}
