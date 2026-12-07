import type { Metadata } from "next";
import { ForgotPasswordForm } from "~/features/auth/components/ForgotPasswordForm";
import { redirectIfSignedIn } from "~/features/auth/server/signed-in-redirect";

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
};

/** Both steps, no query parameters: the email never enters the URL (SPEC §9). */
export default async function ForgotPasswordPage() {
  await redirectIfSignedIn(undefined);
  return <ForgotPasswordForm />;
}
