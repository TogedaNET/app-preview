import { notFound } from "next/navigation";
import { serviceApi } from "~/lib/api";
import { TogedaApiError } from "~/lib/api/errors";
import type { Club, ClubTier, MiniUser } from "~/lib/api/types";
import type { MembershipTier } from "~/lib/app-api/types/clubs";
import { locationCityAndCountry } from "~/lib/format/text";
import ImageGallery from "~/components/entity/ImageGallery";
import ParticipantScroller from "~/components/entity/ParticipantScroller";
import HostRow from "~/components/entity/HostRow";
import AppRedirect from "~/components/app-store/AppRedirect";
import LocationMap from "~/components/entity/LocationMap";
import DateFormatter from "~/components/entity/DateFormatter";
import type { PublicClub } from "../components/membership/parts";
import { ClubActions, ClubStickyBar } from "./ClubActions";
import { ClubMembershipProvider, type ClubTrigger } from "./ClubMembershipProvider";
import { MembershipSection } from "./MembershipSection";

// ── Helpers ───────────────────────────────────────────────────────────────────

function mapSrc(lat: number, lon: number) {
  const delta = 0.006;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lon - delta},${lat - delta},${lon + delta},${lat + delta}&layer=mapnik&marker=${lat},${lon}`;
}

function mapSrcBlurred(lat: number, lon: number) {
  const delta = 0.04;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lon - delta},${lat - delta},${lon + delta},${lat + delta}&layer=mapnik`;
}

/** A bad or unknown id: the backend answers 404, 400 or a "could not find club" message. */
function isMissingClub(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find club/i.test(m));
}

/** Public tiers in the club's order, without the subscriber count. */
function publicTiers(tiers: ClubTier[]): MembershipTier[] {
  return [...tiers]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ subscriberCount: _count, ...tier }) => tier);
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

// ── Sub-components ────────────────────────────────────────────────────────────

function MemberAvatars({ members, count }: { members: MiniUser[]; count: number }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-stone-400">
          Members
        </h2>
        <span className="text-sm text-stone-300">
          <span className="font-semibold text-white">{count}</span> members
        </span>
      </div>
      <ParticipantScroller participants={members} count={count} type="club" />
    </section>
  );
}

function ClubDetailCard({ club }: { club: Club }) {
  const ownerName = `${club.owner.firstName} ${club.owner.lastName}`;
  const ownerPhoto = club.owner.profilePhotos[0];
  const loc = club.location;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-stone-400">
        Club details
      </h2>

      <ul className="space-y-4">
        {/* Owner */}
        <li>
          <HostRow name={ownerName} photo={ownerPhoto} type="club" label="Club organizer" />
        </li>

        {/* Location */}
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
            </svg>
          </span>
          <div>
            <p className="text-sm font-medium text-white">
              {loc.city}, {loc.country}
            </p>
            {loc.address && (
              <p className="text-xs text-stone-400">
                {club.askToJoin ? "Exact location will be revealed upon joining" : loc.address}
              </p>
            )}
          </div>
        </li>

        {/* Accessibility */}
        <li className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
            </svg>
          </span>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${club.accessibility === "PUBLIC"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-amber-500/20 text-amber-300"
                }`}
            >
              {club.accessibility === "PUBLIC" ? "Public" : "Private"}
            </span>
            {club.askToJoin && (
              <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Ask to join
              </span>
            )}
          </div>
        </li>

        {/* Created */}
        {club.createdAt && (
          <li className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-medium text-white">Founded</p>
              <p className="text-xs text-stone-400"><DateFormatter iso={club.createdAt} /></p>
            </div>
          </li>
        )}
      </ul>
    </section>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function ClubPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; tiers?: string; priceChange?: string; redirect_status?: string }>;
}) {
  const { id, tiers: tiersParam, priceChange, redirect_status: redirectStatus } = await searchParams;
  if (!id) notFound();

  const api = serviceApi();
  let club: Club;
  try {
    club = await api.clubs.getClubById(id);
  } catch (err) {
    if (isMissingClub(err)) notFound();
    throw err;
  }

  // The club usually carries its tiers; ask for them separately only when it doesn't.
  const [members, tierList] = await Promise.all([
    api.clubs
      .getClubMembers(id, { pageNumber: 0, pageSize: 20 })
      .then((page) => page.data.map((entry) => entry.user))
      .catch(() => club.previewMembers),
    club.hasTiers
      ? club.tiers
        ? Promise.resolve(club.tiers)
        : api.clubs.getClubTiers(id).catch((): ClubTier[] => [])
      : Promise.resolve<ClubTier[]>([]),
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
          <MemberAvatars members={members} count={club.membersCount} />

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
