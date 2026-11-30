import { notFound, redirect } from "next/navigation";

// The app's universal link togedaapp://club/{id}/tiers/{tierId}/subscribe (iOS URLHandler) lands
// here for people without the app: open the club with its tiers (members get the tier manager).
export default async function ClubTierSubscribeLink({
  params,
}: {
  params: Promise<{ clubId: string; tierId: string }>;
}) {
  const { clubId } = await params;
  if (!clubId || clubId.length > 100) notFound();
  redirect(`/club?id=${encodeURIComponent(clubId)}&tiers=1`);
}
