import { notFound } from "next/navigation";
import { serviceApi } from "~/lib/api";
import { TogedaApiError } from "~/lib/api/errors";
import type { Club, MiniUser, Post } from "~/lib/api/types";
import { formatPriceRange, isTicketed } from "~/lib/pricing";
import ImageGallery from "../components/ImageGallery";
import ParticipantScroller from "../components/ParticipantScroller";
import HostRow from "../components/HostRow";
import AppRedirect from "../components/AppRedirect";
import LocationMap from "../components/LocationMap";
import EventDateFormatter from "../components/EventDateFormatter";
import { TierCapsule } from "../components/membership/parts";
import { Icon } from "../components/ui/Icon";
import { EventJoinBar, EventJoinButton } from "../components/event-join/EventJoinButton";
import { EventJoinProvider, type EventTrigger } from "../components/event-join/EventJoinProvider";
import { toEventViewer } from "~/lib/event-join/viewer";

// ── Helpers ───────────────────────────────────────────────────────────────────


function formatFullDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  );
}


/** A bad or unknown id: the backend answers 404, 400 or a "could not find post" message. */
function isMissingPost(err: unknown): boolean {
  if (!(err instanceof TogedaApiError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  return [err.backendMessage, err.debugMessage].some((m) => m && /could not find post/i.test(m));
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ParticipantAvatars({ participants, count, max }: { participants: MiniUser[]; count: number; max: number }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-stone-400">
          Participants
        </h2>
        <span className="text-sm text-stone-300">
          <span className="font-semibold text-white">{count}</span>
          {max > 0 && <span className="font-semibold text-white"> / {max}</span>} going
        </span>
      </div>
      <ParticipantScroller participants={participants} count={count} type="event" />
    </section>
  );
}

function EventDetailCard({ event }: { event: Post }) {
  const ownerName = `${event.owner.firstName} ${event.owner.lastName}`;
  const ownerPhoto = event.owner.profilePhotos[0];
  const loc = event.location;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-stone-400">
        Event details
      </h2>

      <ul className="space-y-4">
        {/* Organizer */}
        <li>
          <HostRow name={ownerName} photo={ownerPhoto} type="event" />
        </li>

        {/* Date & time */}
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
            </svg>
          </span>
          <div>
            {event.fromDate && event.toDate ? (
              <>
                <p className="text-sm font-medium text-white">
                  <EventDateFormatter fromDate={event.fromDate} toDate={event.toDate} />
                </p>
                <p className="text-xs text-stone-400">
                  {isToday(event.fromDate) ? "Today · " : ""}
                  {formatFullDate(event.fromDate)}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-white">Any Day</p>
                <p className="text-xs text-stone-400">No fixed Date & Time</p>
              </>
            )}
          </div>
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
            <p className="text-xs text-stone-400">
              {event.askToJoin
                ? "Exact location will be revealed upon joining"
                : (loc.name ?? loc.address ?? "Exact location available after joining")}
            </p>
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
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${event.accessibility === "PUBLIC"
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-amber-500/20 text-amber-300"
                }`}
            >
              {event.accessibility === "PUBLIC" ? "Public" : "Private"}
            </span>
            {event.askToJoin && (
              <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Ask to join
              </span>
            )}
          </div>
        </li>

        {/* Price */}
        <li className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-stone-400">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z" />
            </svg>
          </span>
          <div className="flex items-center gap-2">
            {/* A ticketed event says so; its tickets are picked in the join sheet. */}
            {isTicketed(event) && <span className="text-sm font-semibold text-white">Tickets</span>}
            <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              {formatPriceRange(event.payment, event.toPayment, event.currency?.symbol ?? "")}
            </span>
          </div>
        </li>
      </ul>
    </section>
  );
}

/**
 * The event's club, first in its details (iOS AllEventTabsView): the club as a link, then the tiers
 * a members-only event allows, as capsules.
 */
function ClubEventCard({ club, clubId, requiredTiers }: { club: Club | null; clubId: string; requiredTiers: Post["requiredTiers"] }) {
  const tiers = [...(requiredTiers ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  if (!club && tiers.length === 0) return null;
  const image = club?.images[0];
  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm" aria-label="Club">
      {club && (
        <a
          href={`/club?id=${encodeURIComponent(clubId)}`}
          className="-m-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {image ? (
            <img src={image} alt="" width={40} height={40} loading="lazy" decoding="async" className="h-10 w-10 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="h-10 w-10 shrink-0 rounded-full bg-white/10" aria-hidden />
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm font-semibold text-white">{club.title}</span>
            <span className="block text-xs font-bold text-stone-400">Club Event</span>
          </span>
          <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-stone-500" strokeWidth={2} />
        </a>
      )}
      {tiers.length > 0 && (
        <>
          {club && <div className="my-4 h-px bg-white/10" />}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 flex items-center gap-1.5 text-xs font-bold text-stone-400">
              <Icon name="check-badge" className="h-4 w-4" strokeWidth={2} />
              Allowed Tiers:
            </span>
            {tiers.map((tier) => (
              <TierCapsule key={tier.id} tier={tier} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

/**
 * `?join=return` (back from a Stripe redirect for tickets or a flat price, which adds
 * `redirect_status`) and `?join=tier-return` (back from a tier payment inside the event sheet). A
 * failed or cancelled redirect just shows the page.
 */
function triggerFrom(
  join: string | undefined,
  redirectStatus: string | undefined,
  paymentIntent: string | undefined,
): EventTrigger {
  const paid = redirectStatus === "succeeded" || redirectStatus === "processing";
  if (join === "return" && paid) return { kind: "return" };
  if (join === "tier-return" && paid) return { kind: "tierReturn" };
  // A ticket payment that failed at the bank: give its seats back now rather than in 5 minutes.
  if (join === "return" && redirectStatus === "failed" && paymentIntent && /^pi_[A-Za-z0-9]+$/.test(paymentIntent)) {
    return { kind: "failedReturn", paymentIntentId: paymentIntent };
  }
  return null;
}

export default async function EventPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; join?: string; redirect_status?: string; payment_intent?: string }>;
}) {
  const { id, join, redirect_status: redirectStatus, payment_intent: paymentIntent } = await searchParams;
  if (!id) notFound();

  const api = serviceApi();
  let event: Post;
  try {
    event = await api.posts.getPostById(id);
  } catch (err) {
    if (isMissingPost(err)) notFound();
    throw err;
  }

  // Ticket types are shown only in the join sheet, priced for the viewer (iOS: a price row here).
  const [participants, club] = await Promise.all([
    api.posts
      .getPostParticipants(id, { pageNumber: 0, pageSize: 20 })
      .then((page) => page.data.map((entry) => entry.user))
      .catch((): MiniUser[] => []),
    // The event's club, for its card. Never fatal.
    event.clubId ? api.clubs.getClubById(event.clubId).catch((): Club | null => null) : Promise.resolve(null),
  ]);

  const heroImage = event.images[0];
  const loc = event.location;
  const hasMap = loc.latitude !== 0 && loc.longitude !== 0;

  return (
    <EventJoinProvider
      event={toEventViewer(event, "", false)}
      ownerName={`${event.owner.firstName} ${event.owner.lastName}`}
      trigger={triggerFrom(join, redirectStatus, paymentIntent)}
    >
      <div className="relative min-h-dvh text-white">
        <AppRedirect type="event" id={id} />
        {/* Blurred background from event image */}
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
              {event.images.length > 0 ? (
                <ImageGallery images={event.images} alt={event.title} />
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
                {event.title}
              </h1>

              <EventJoinButton />

              {event.clubId && <ClubEventCard club={club} clubId={event.clubId} requiredTiers={event.requiredTiers} />}


              <EventDetailCard event={event} />
              <ParticipantAvatars participants={participants} count={event.participantsCount} max={event.maximumPeople ?? 0} />

              {/* Interests */}
              {event.interests.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {event.interests.map((interest) => (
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
                  About this event
                </h2>
                <p className="whitespace-pre-line wrap-break-word text-sm leading-relaxed text-stone-200">
                  {event.description ?? "No description provided."}
                </p>
              </section>

              {/* Location */}
              <section className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">
                  Location
                </h2>
                <p className="mb-1 font-semibold text-white">
                  {event.askToJoin ? `${loc.city}, ${loc.country}` : loc.name}
                </p>
                <p className="mb-4 text-sm text-stone-400">
                  {event.askToJoin
                    ? "Exact location will be revealed upon joining"
                    : [loc.address, loc.city, loc.country].filter(Boolean).join(", ")}
                </p>
                {hasMap && (
                  <LocationMap
                    lat={loc.latitude}
                    lon={loc.longitude}
                    askToJoin={event.askToJoin}
                    id={id}
                    type="event"
                    apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
                  />
                )}
              </section>
            </div>
          </div>
        </div>

        <EventJoinBar />
      </div>
    </EventJoinProvider>
  );
}
