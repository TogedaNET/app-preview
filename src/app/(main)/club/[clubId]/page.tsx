import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "~/lib/api";
import { clubStatusQuery } from "~/lib/query/clubs";
import { Prefetched, prefetch } from "~/lib/query/server";
import { locationCityAndCountry } from "~/lib/format/text";
import { entityMetadata } from "~/lib/links/metadata";
import { id as idSchema } from "~/lib/validation/params";
import ImageGallery from "~/components/entity/ImageGallery";
import AppRedirect from "~/components/app-store/AppRedirect";
import { TopBar } from "~/components/layout/TopBar";
import LocationMap from "~/components/entity/LocationMap";
import { Section } from "~/components/ui/Section";
import { Tag } from "~/components/ui/Tag";
import type { PublicClub } from "~/features/club-membership/components/parts";
import { ClubActions, ClubStickyBar } from "~/features/club-membership/components/ClubActions";
import { ClubMembershipProvider, type ClubTrigger } from "~/features/club-membership/components/ClubMembershipProvider";
import { MembershipSection } from "~/features/club-membership/components/MembershipSection";
import { getClub, getClubPage } from "~/features/clubs/server/getClubPage";
import { getClubStatus } from "~/features/club-membership/server/getClubStatus";
import { ClubDetailCard } from "~/features/clubs/components/ClubDetailCard";
import { ClubMembersCard } from "~/features/clubs/components/ClubMembersCard";
import { ShareButton } from "~/features/sharing/components/ShareButton";
import { ClubOptionsMenu } from "~/features/clubs/components/ClubOptionsMenu";
import { publicTiers } from "~/features/club-membership/logic/public-tiers";
import { Icon } from "~/components/ui/Icon";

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

type Params = Promise<{ clubId: string }>;

/** The club's id from the path; anything that can't be an id is not found, with no backend call. */
async function clubIdFrom(params: Params): Promise<string> {
  const { clubId } = await params;
  if (!idSchema.safeParse(clubId).success) notFound();
  return clubId;
}

/** The link preview: title, description, first photo, the canonical path URL; noindex when private. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const club = await getClub(await clubIdFrom(params));
  return entityMetadata({
    kind: "club",
    id: club.id,
    title: club.title,
    description: club.description,
    image: club.images[0],
    place: locationCityAndCountry({ ...club.location, name: "" }),
    isPrivate: club.accessibility === "PRIVATE",
  });
}

/**
 * `/club/<id>`, also rendered at the share link `/in-app/club?id=` and the two tier links
 * (next.config.js rewrites them to `?tiers=1` and `?priceChange=<tierId>`), and reached from the
 * legacy `/club?id=` (redirects).
 */
export default async function ClubPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ tiers?: string; priceChange?: string; redirect_status?: string }>;
}) {
  const [id, { tiers: tiersParam, priceChange, redirect_status: redirectStatus }] = await Promise.all([
    clubIdFrom(params),
    searchParams,
  ]);

  const { api, user } = await serverApi();
  const [{ club, members, tierList }] = await Promise.all([
    getClubPage(id),
    // A signed-in visitor's own standing, so their Join button is right at first paint.
    user && prefetch({ ...clubStatusQuery(id), queryFn: () => getClubStatus(api, user.username, id) }),
  ]);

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
    <Prefetched>
    <ClubMembershipProvider club={publicClub} tiers={publicTiers(tierList)} trigger={triggerFrom(tiersParam, priceChange, redirectStatus)}>
    {/* isolate: the photo layer paints above the shell's canvas, not under it. */}
    <div className="relative isolate min-h-dvh text-fg">
      <AppRedirect />
      {/*
        The blurred photo behind the page: sticky and taking no space, so it stays in view while the
        page scrolls and never covers the shell's own bars. The shell paints the canvas when there's none.
      */}
      {heroImage && (
        <div className="pointer-events-none sticky top-0 -z-10 -mb-[100dvh] h-dvh overflow-hidden">
          <img
            src={heroImage}
            alt=""
            aria-hidden
            className="h-full w-full scale-110 object-cover opacity-35 blur-3xl"
          />
          <div className="absolute inset-0 bg-canvas/80" />
        </div>
      )}
      <TopBar
        back="/"
        actions={
          <>
            <ShareButton kind="club" id={id} />
            <ClubOptionsMenu clubId={id} />
          </>
        }
      />

      {/* Two-column sticky layout */}
      <div className="mx-auto w-full max-w-300">
      <div className="md:grid md:grid-cols-2">

        {/* Left — sticky image panel */}
        <div className="md:sticky md:top-12 md:h-[calc(100dvh-3rem)] md:overflow-hidden flex flex-col justify-start gap-3 p-6 lg:p-10">
          {(club.images.length > 0 || club.memories.length > 0) ? (
            <ImageGallery images={[...club.images, ...club.memories]} alt={club.title} />
          ) : (
            <div className="flex aspect-[9/13] w-full items-center justify-center rounded-2xl bg-elevated/60">
              <Icon name="photo" className="h-16 w-16 text-fg-ghost" strokeWidth={1} />
            </div>
          )}
        </div>

        {/* Right — scrollable content */}
        <div className="flex flex-col gap-5 px-6 pt-2 pb-28 md:py-8 md:pb-28 lg:px-10 lg:py-12 lg:pb-12">

          {/* Title */}
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-fg sm:text-4xl lg:text-5xl">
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
                <Tag key={interest.name}>
                  {interest.icon && <span>{interest.icon}</span>}
                  {interest.name}
                </Tag>
              ))}
            </div>
          )}

          {/* About */}
          <Section title="About this club" padding="xl" blur>
            <p className="whitespace-pre-line wrap-break-word text-sm leading-relaxed text-fg-body">
              {club.description ?? "No description provided."}
            </p>
          </Section>

          {/* Location */}
          <Section title="Location" padding="xl" blur>
            <p className="mb-1 font-semibold text-fg">
              {club.askToJoin ? `${loc.city}, ${loc.country}` : loc.name}
            </p>
            <p className="mb-4 text-sm text-fg-muted">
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
          </Section>
        </div>
      </div>
      </div>

      <ClubStickyBar />
    </div>
    </ClubMembershipProvider>
    </Prefetched>
  );
}