import { notFound } from "next/navigation";
import { serverApi } from "~/lib/api";
import { eventStatusQuery } from "~/lib/query/events";
import { Prefetched, prefetch } from "~/lib/query/server";
import ImageGallery from "~/components/entity/ImageGallery";
import AppRedirect from "~/components/app-store/AppRedirect";
import LocationMap from "~/components/entity/LocationMap";
import { Section } from "~/components/ui/Section";
import { Tag } from "~/components/ui/Tag";
import { EventJoinBar, EventJoinButton } from "~/features/event-join/components/EventJoinButton";
import { EventJoinProvider, type EventTrigger } from "~/features/event-join/components/EventJoinProvider";
import { toEventViewer } from "~/features/event-join/logic/viewer";
import { getEventStatus } from "~/features/event-join/server/getEventStatus";
import { getEventPage } from "~/features/events/server/getEventPage";
import { ClubEventCard } from "~/features/events/components/ClubEventCard";
import { EventDetailCard } from "~/features/events/components/EventDetailCard";
import { EventParticipantsCard } from "~/features/events/components/EventParticipantsCard";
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

export default async function EventPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; join?: string; redirect_status?: string; payment_intent?: string }>;
}) {
  const { id, join, redirect_status: redirectStatus, payment_intent: paymentIntent } = await searchParams;
  if (!id) notFound();

  const { api, user } = await serverApi();
  const [{ event, participants, club }] = await Promise.all([
    getEventPage(id),
    // A signed-in visitor's own status, so their Join button is right at first paint.
    user && prefetch({ ...eventStatusQuery(id), queryFn: () => getEventStatus(api, user.username, id) }),
  ]);

  const heroImage = event.images[0];
  const loc = event.location;
  const hasMap = loc.latitude !== 0 && loc.longitude !== 0;

  return (
    <Prefetched>
    <EventJoinProvider
      event={toEventViewer(event, "", false)}
      ownerName={`${event.owner.firstName} ${event.owner.lastName}`}
      trigger={triggerFrom(join, redirectStatus, paymentIntent)}
    >
      <div className="relative min-h-dvh text-fg">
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
            <div className="absolute inset-0 bg-canvas/80" />
          </div>
        )}
        {!heroImage && <div className="fixed inset-0 -z-10 bg-canvas" />}

        {/* Two-column sticky layout */}
        <div className="mx-auto w-full max-w-300">
          <div className="md:grid md:grid-cols-2">

            {/* Left — sticky image panel */}
            <div className="md:sticky md:top-0 md:h-screen md:overflow-hidden flex flex-col justify-start gap-3 p-6 lg:p-10">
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


              <EventDetailCard event={event} />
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