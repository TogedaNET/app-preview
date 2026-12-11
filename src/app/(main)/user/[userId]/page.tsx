import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserProfile } from "~/features/profile/components/UserProfile";
import { getSession, requireSession } from "~/lib/auth/session";
import { userPath } from "~/lib/links/urls";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Somebody else's profile (ticket 1.9, iOS `UserProfileView`), and where `/in-app/user?id=` lands.
 *
 * Your own id belongs on `/profile`: iOS draws an Edit-and-Wallet variant of this screen for
 * yourself (`UserProfileView.swift:349-375`), while the web already has that page, so this one
 * redirects rather than growing a second copy of it.
 */
export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireSession(userPath(userId));

  const session = await getSession();
  if (session?.user.username === userId) redirect("/profile");

  return <UserProfile userId={userId} />;
}
