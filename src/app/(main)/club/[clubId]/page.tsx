import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { clubStatusQuery } from "~/lib/query/clubs";
import { Prefetched, prefetch } from "~/lib/query/server";
import { locationCityAndCountry } from "~/lib/format/text";
import { mapPoint } from "~/lib/geo/coarse";
import { entityMetadata } from "~/lib/links/metadata";
import { userPath } from "~/lib/links/urls";
import { id as idSchema } from "~/lib/validation/params";
import ImageGallery from "~/components/entity/ImageGallery";
import AppRedirect from "~/components/app-store/AppRedirect";
import { ExpandableText } from "~/components/entity/ExpandableText";
import { TopBar } from "~/components/layout/TopBar";
import LocationMap from "~/components/entity/LocationMap";
import { Avatar } from "~/components/ui/Avatar";
import { Icon } from "~/components/ui/Icon";
import { Section } from "~/components/ui/Section";
import { Tag } from "~/components/ui/Tag";
import type { PublicClub } from "~/features/club-membership/components/parts";
import { ClubActions, ClubStickyBar } from "~/features/club-membership/components/ClubActions";
import { ClubMembershipProvider, type ClubTrigger } from "~/features/club-membership/components/ClubMembershipProvider";
import { MembershipSection } from "~/features/club-membership/components/MembershipSection";
import { getClub, getClubPage } from "~/features/clubs/server/getClubPage";
import { ClubEventsSection } from "~/features/clubs/components/ClubEventsSection";
import { ClubInfoRows } from "~/features/clubs/components/ClubInfoRows";
import { ClubMembersSection } from "~/features/clubs/components/ClubMembersSection";
import { ClubPageSkeleton } from "~/features/clubs/components/ClubPageSkeleton";
import { ClubTopBarActions } from "~/features/clubs/components/ClubTopBarActions";
import { showsExactVenue } from "~/features/clubs/logic/rows";
import { publicTiers } from "~/features/club-membership/logic/public-tiers";
import { GuardedText } from "~/features/links/components/GuardedText";
import { guardedText } from "~/features/links/server/guarded-text";

// ── Helpers ───────────────────────────────────────────────────────────────────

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
type Search = Promise<{ tiers?: string; priceChange?: string; redirect_status?: string }>;

/** The club's id from the path; anything that can't be an id is not found, with no backend call. */
async function clubIdFrom(params: Params): Promise<string> {
  const { clubId } = await params;
  if (!idSchema.safeParse(clubId).success) notFound();
  return clubId;
}

/** The link preview: title, description, first photo, the canonical path URL; noindex when private. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { club } = await getClub(await clubIdFrom(params));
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
export default async function ClubPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const id = await clubIdFrom(params);

  // The club itself is read here, before the skeleton: an unknown id must answer 404, and a page
  // that has already streamed its first bytes can only show the state, not send the status. The
  // read is per-request, so the body below and the link preview reuse this one answer.
  await getClub(id);

  return (
    <Suspense fallback={<ClubPageSkeleton />}>
      <ClubBody id={id} searchParams={searchParams} />
    </Suspense>
  );
}

/** Everything the page's other four reads fill in; the skeleton stands here until they land. */
async function ClubBody({ id, searchParams }: { id: string; searchParams: Search }) {
  const [
    { club, status, members, membersCount, mutuals, events, eventsCount, tierList },
    { tiers: tiersParam, priceChange, redirect_status: redirectStatus },
  ] = await Promise.all([getClubPage(id), searchParams]);

  // A signed-in visitor's own standing, so their Join button is right at first paint.
  if (status) await prefetch({ ...clubStatusQuery(id), queryFn: () => status });

  const publicClub: PublicClub = {
    id: club.id,
    title: club.title,
    image: club.images[0] ?? null,
    place: locationCityAndCountry(club.location),
    askToJoin: club.askToJoin,
    hasTiers: club.hasTiers ?? false,
    membersCount: club.membersCount,
  };

  const owner = club.owner;
  const exactVenue = showsExactVenue(club.askToJoin, status);
  const heroImage = club.images[0];
  const loc = club.location;
  const hasPoint = loc.latitude !== 0 || loc.longitude !== 0;
  const description = await guardedText(club.description);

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
          <ClubTopBarActions
            clubId={id}
            permissions={club.permissions}
            hasChatRoom={club.chatRoomId != null}
          />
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
          <h1 className="text-3xl font-bold leading-tight tracking-tight break-words text-fg sm:text-4xl lg:text-5xl">
            {club.title}
          </h1>

          {/* The organizer. iOS's club page shows no owner at all; the web keeps the row it has had
              since before the port and makes it the link the event page's organizer row is. */}
          <Link
            href={userPath(owner.id)}
            className="-m-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Avatar src={owner.profilePhotos[0]} name={owner.firstName} size={50} decorative />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-semibold text-fg">
                {owner.firstName} {owner.lastName}
              </span>
              <span className="block truncate text-xs font-bold text-fg-muted">Club organizer</span>
            </span>
            <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" strokeWidth={2} />
          </Link>

          <ClubActions />

          <ClubInfoRows club={club} exactVenue={exactVenue} />

          <MembershipSection />

          <ClubMembersSection
            clubId={id}
            members={members}
            membersCount={membersCount}
            clubMembersCount={club.membersCount}
            mutuals={mutuals}
          />

          {/* About */}
          {description.length > 0 && (
            <Section title="Description" padding="xl" blur>
              <ExpandableText text={club.description ?? ""}>
                <GuardedText segments={description} />
              </ExpandableText>
            </Section>
          )}

          {club.interests.length > 0 && (
            <Section title="Interests" padding="xl" blur>
              <div className="flex flex-wrap gap-2">
                {club.interests.map((interest) => (
                  <Tag key={interest.name}>
                    {interest.icon && <span>{interest.icon}</span>}
                    {interest.name}
                  </Tag>
                ))}
              </div>
            </Section>
          )}

          <ClubEventsSection clubId={id} events={events} count={eventsCount} />

          {/* Location */}
          <Section title="Location" padding="xl" blur>
            {exactVenue ? (
              <>
                <p className="mb-1 font-semibold wrap-break-word text-fg">{loc.name}</p>
                <p className="mb-4 text-sm text-fg-muted">
                  {[loc.address, loc.city, loc.country].filter(Boolean).join(", ")}
                </p>
                {hasPoint && (
                  <LocationMap {...mapPoint(loc, true)} apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY} />
                )}
              </>
            ) : (
              <>
                <p className="mb-1 font-semibold text-fg">{locationCityAndCountry(loc)}</p>
                <p className="mb-4 text-sm text-fg-muted">The exact location will be revealed upon joining.</p>
                {/* iOS shows the venue to everyone; the web sends a point rounded to 2 dp (~1.1 km)
                    instead, so the club's address never travels to someone who is not in it. */}
                {hasPoint && (
                  <LocationMap {...mapPoint(loc, false)} apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY} />
                )}
              </>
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
