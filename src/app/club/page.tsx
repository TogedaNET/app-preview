import { notFound } from "next/navigation";
import { locationCityAndCountry } from "~/lib/format/text";
import ImageGallery from "~/components/entity/ImageGallery";
import AppRedirect from "~/components/app-store/AppRedirect";
import LocationMap from "~/components/entity/LocationMap";
import type { PublicClub } from "~/features/club-membership/components/parts";
import { ClubActions, ClubStickyBar } from "~/features/club-membership/components/ClubActions";
import { ClubMembershipProvider, type ClubTrigger } from "~/features/club-membership/components/ClubMembershipProvider";
import { MembershipSection } from "~/features/club-membership/components/MembershipSection";
import { getClubPage } from "~/features/clubs/server/getClubPage";
import { ClubDetailCard } from "~/features/clubs/components/ClubDetailCard";
import { ClubMembersCard } from "~/features/clubs/components/ClubMembersCard";
import { publicTiers } from "~/features/club-membership/logic/public-tiers";

// ── Helpers ───────────────────────────────────────────────────────────────────

function mapSrc(lat: number, lon: number) {
  const delta = 0.006;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lon - delta},${lat - delta},${lon + delta},${lat + delta}&layer=mapnik&marker=${lat},${lon}`;
}

function mapSrcBlurred(lat: number, lon: number) {
  const delta = 0.04;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lon - delta},${lat - delta},${lon + delta},${lat + delta}&layer=mapnik`;
}

/**
 * `?tiers=1` (open the tiers), `?tiers=return` (back from a Stripe redirect, which adds
 * `redirect_status`), `?priceChange=<tierId>`. A failed or cancelled redirect just reopens the tiers.
 */
function triggerFrom(
  tiers: string | undefined,
  priceChange: string | undefined,
  redirectStatus: string | undefined,
): ClubTrigger {
  if (priceChange && priceChange.length <= 100) return { kind: "priceChange", tierId: priceChange };
  if (tiers === "return") {
    return redirectStatus === "succeeded" || redirectStatus === "processing" ? { kind: "return" } : { kind: "tiers" };
  }
  if (tiers === "1") return { kind: "tiers" };
  return null;
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function ClubPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; tiers?: string; priceChange?: string; redirect_status?: string }>;
}) {
  const { id, tiers: tiersParam, priceChange, redirect_status: redirectStatus } = await searchParams;
  if (!id) notFound();

  const { club, members, tierList } = await getClubPage(id);

  const publicClub: PublicClub = {
    id: club.id,
    title: club.title,
    image: club.images[0] ?? null,
    place: locationCityAndCountry(club.location),
    askToJoin: club.askToJoin,
    hasTiers: club.hasTiers ?? false,
    membersCount: club.membersCount,
  };

  const heroImage = club.images[0];
  const loc = club.location;
  const hasMap = loc.latitude !== 0 && loc.longitude !== 0;

  return (
    <ClubMembershipProvider club={publicClub} tiers={publicTiers(tierList)} trigger={triggerFrom(tiersParam, priceChange, redirectStatus)}>
    <div className="relative min-h-dvh text-white">
      <AppRedirect type="club" id={id} />
      {/* Blurred background */}
      {heroImage && (
        <div className="fixed inset-0 -z-10 overflow-hidden">
          <img
            src={heroImage}
            alt=""
            aria-hidden
            className="h-full w-full scale-110 object-cover opacity-35 blur-3xl"
          />
          <div className="absolute inset-0 bg-stone-950/80" />
        </div>
      )}
      {!heroImage && <div className="fixed inset-0 -z-10 bg-stone-950" />}

      {/* Two-column sticky layout */}
      <div className="mx-auto w-full max-w-300">
      <div className="md:grid md:grid-cols-2">

        {/* Left — sticky image panel */}
        <div className="md:sticky md:top-0 md:h-screen md:overflow-hidden flex flex-col justify-start gap-3 p-6 lg:p-10">
          {(club.images.length > 0 || club.memories.length > 0) ? (
            <ImageGallery images={[...club.images, ...club.memories]} alt={club.title} />
          ) : (
            <div className="flex aspect-[9/13] w-full items-center justify-center rounded-2xl bg-stone-800/60">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1} className="h-16 w-16 text-stone-600">
                <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
              </svg>
            </div>
          )}
        </div>

        {/* Right — scrollable content */}
        <div className="flex flex-col gap-5 px-6 pt-2 pb-28 md:py-8 md:pb-28 lg:px-10 lg:py-12 lg:pb-12">

          {/* Title */}
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            {club.title}
          </h1>

          <ClubActions />

          <ClubDetailCard club={club} />
          <MembershipSection />
          <ClubMembersCard members={members} count={club.membersCount} />

          {/* Interests */}
          {club.interests.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {club.interests.map((interest) => (
                <span
                  key={interest.name}
                  className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1 text-xs font-medium text-stone-300"
                >
                  {interest.icon && <span>{interest.icon}</span>}
                  {interest.name}
                </span>
              ))}
            </div>
          )}

          {/* About */}
          <section className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">
              About this club
            </h2>
            <p className="whitespace-pre-line wrap-break-word text-sm leading-relaxed text-stone-200">
              {club.description ?? "No description provided."}
            </p>
          </section>

          {/* Location */}
          <section className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">
              Location
            </h2>
            <p className="mb-1 font-semibold text-white">
              {club.askToJoin ? `${loc.city}, ${loc.country}` : loc.name}
            </p>
            <p className="mb-4 text-sm text-stone-400">
              {club.askToJoin
                ? "Exact location will be revealed upon joining"
                : [loc.address, loc.city, loc.country].filter(Boolean).join(", ")}
            </p>
            {hasMap && (
              <LocationMap
                lat={loc.latitude}
                lon={loc.longitude}
                askToJoin={club.askToJoin}
                id={id}
                type="club"
                apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
              />
            )}
          </section>
        </div>
      </div>
      </div>

      <ClubStickyBar />
    </div>
    </ClubMembershipProvider>
  );
}