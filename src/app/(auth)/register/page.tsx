import type { Metadata } from "next";
import { RegisterForm } from "~/features/auth/components/RegisterForm";
import { redirectIfSignedIn } from "~/features/auth/server/signed-in-redirect";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false, follow: false },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  await redirectIfSignedIn((await searchParams).returnTo);
  return <RegisterForm />;
}
