import { notFound, redirect } from "next/navigation";

// The app's universal link togedaapp://club/{id}/tiers/{tierId}/accept-price-change (iOS URLHandler)
// lands here for people without the app: open the club on the price-change step, if one is pending.
export default async function ClubTierPriceChangeLink({
  params,
}: {
  params: Promise<{ clubId: string; tierId: string }>;
}) {
  const { clubId, tierId } = await params;
  if (!clubId || clubId.length > 100 || !tierId || tierId.length > 100) notFound();
  redirect(`/club?id=${encodeURIComponent(clubId)}&priceChange=${encodeURIComponent(tierId)}`);
}
