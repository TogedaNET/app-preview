import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverApi } from "~/lib/api";
import { locationCityAndCountry } from "~/lib/format/text";
import { entityMetadata } from "~/lib/links/metadata";
import { eventStatusQuery } from "~/lib/query/events";
import { Prefetched, prefetch } from "~/lib/query/server";
import { id as idSchema } from "~/lib/validation/params";
import ImageGallery from "~/components/entity/ImageGallery";
import AppRedirect from "~/components/app-store/AppRedirect";
import { TopBar } from "~/components/layout/TopBar";
import LocationMap from "~/components/entity/LocationMap";
import { Section } from "~/components/ui/Section";
import { Tag } from "~/components/ui/Tag";
import { EventJoinBar, EventJoinButton } from "~/features/event-join/components/EventJoinButton";
import { EventJoinProvider, type EventTrigger } from "~/features/event-join/components/EventJoinProvider";
import { toEventViewer } from "~/features/event-join/logic/viewer";
import { getEventStatus } from "~/features/event-join/server/getEventStatus";
import { getEvent, getEventPage } from "~/features/events/server/getEventPage";
import { ClubEventCard } from "~/features/events/components/ClubEventCard";
import { EventDetailCard } from "~/features/events/components/EventDetailCard";
import { EventOptionsMenu } from "~/features/events/components/EventOptionsMenu";
import { EventParticipantsCard } from "~/features/events/components/EventParticipantsCard";
import { ShareButton } from "~/features/sharing/components/ShareButton";
import { toCalendarEvent } from "~/features/sharing/logic/calendar";
import { Icon } from "~/components/ui/Icon";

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

type Params = Promise<{ eventId: string }>;

/** The event's id from the path; anything that can't be an id is not found, with no backend call. */
async function eventIdFrom(params: Params): Promise<string> {
  const { eventId } = await params;
  if (!idSchema.safeParse(eventId).success) notFound();
  return eventId;
}

/** The link preview: title, description, first photo, the canonical path URL; noindex when private. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const event = await getEvent(await eventIdFrom(params));
  return entityMetadata({
    kind: "event",
    id: event.id,
    title: event.title,
    description: event.description,
    image: event.images[0],
    place: locationCityAndCountry({ ...event.location, name: "" }),
    isPrivate: event.accessibility === "PRIVATE",
  });
}

/**
 * `/event/<id>`, also rendered at the share link `/in-app/event?id=` (next.config.js rewrites) and
 * reached from the legacy `/event?id=` (redirects).
 */
export default async function EventPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ join?: string; redirect_status?: string; payment_intent?: string }>;
}) {
  const [id, { join, redirect_status: redirectStatus, payment_intent: paymentIntent }] = await Promise.all([
    eventIdFrom(params),
    searchParams,
  ]);

  const { api, user } = await serverApi();
  const [{ event, participants, club }] = await Promise.all([
    getEventPage(id),
    // A signed-in visitor's own status, so their Join button is right at first paint.
    user && prefetch({ ...eventStatusQuery(id), queryFn: () => getEventStatus(api, user.username, id) }),
  ]);

  // The page's own view of the event: the join sheet's data, and what a calendar entry is built
  // from (its venue is hidden on an ask-to-join event the viewer isn't in).
  const viewer = toEventViewer(event, "", false);

  const heroImage = event.images[0];
  const loc = event.location;
  const hasMap = loc.latitude !== 0 && loc.longitude !== 0;

  return (
    <Prefetched>
    <EventJoinProvider
      event={viewer}
      ownerName={`${event.owner.firstName} ${event.owner.lastName}`}
      trigger={triggerFrom(join, redirectStatus, paymentIntent)}
    >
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
              <ShareButton kind="event" id={id} />
              <EventOptionsMenu eventId={id} />
            </>
          }
        />

        {/* Two-column sticky layout */}
        <div className="mx-auto w-full max-w-300">
          <div className="md:grid md:grid-cols-2">

            {/* Left — sticky image panel */}
            <div className="md:sticky md:top-12 md:h-[calc(100dvh-3rem)] md:overflow-hidden flex flex-col justify-start gap-3 p-6 lg:p-10">
              {event.images.length > 0 ? (
                <ImageGallery images={event.images} alt={event.title} />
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
                {event.title}
              </h1>

              <EventJoinButton />

              {event.clubId && <ClubEventCard club={club} clubId={event.clubId} requiredTiers={event.requiredTiers} />}


              <EventDetailCard event={event} calendar={toCalendarEvent(viewer)} />
              <EventParticipantsCard participants={participants} count={event.participantsCount} max={event.maximumPeople ?? 0} />

              {/* Interests */}
              {event.interests.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {event.interests.map((interest) => (
                    <Tag key={interest.name}>
                      {interest.icon && <span>{interest.icon}</span>}
                      {interest.name}
                    </Tag>
                  ))}
                </div>
              )}

              {/* About */}
              <Section title="About this event" padding="xl" blur>
                <p className="whitespace-pre-line wrap-break-word text-sm leading-relaxed text-fg-body">
                  {event.description ?? "No description provided."}
                </p>
              </Section>

              {/* Location */}
              <Section title="Location" padding="xl" blur>
                <p className="mb-1 font-semibold text-fg">
                  {event.askToJoin ? `${loc.city}, ${loc.country}` : loc.name}
                </p>
                <p className="mb-4 text-sm text-fg-muted">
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
              </Section>
            </div>
          </div>
        </div>

        <EventJoinBar />
      </div>
    </EventJoinProvider>
    </Prefetched>
  );
}