import type { Metadata } from "next";
import { VerifyForm } from "~/features/auth/components/VerifyForm";
import { redirectIfSignedIn } from "~/features/auth/server/signed-in-redirect";

export const metadata: Metadata = {
  title: "Confirm your email",
  robots: { index: false, follow: false },
};

/** No query parameters: the email and password arrive in memory from the step before (SPEC §9). */
export default async function VerifyPage() {
  await redirectIfSignedIn(undefined);
  return <VerifyForm />;
}
