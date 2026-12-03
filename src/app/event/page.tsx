import { notFound } from "next/navigation";
import ImageGallery from "~/components/entity/ImageGallery";
import AppRedirect from "~/components/app-store/AppRedirect";
import LocationMap from "~/components/entity/LocationMap";
import { EventJoinBar, EventJoinButton } from "~/features/event-join/components/EventJoinButton";
import { EventJoinProvider, type EventTrigger } from "~/features/event-join/components/EventJoinProvider";
import { toEventViewer } from "~/features/event-join/logic/viewer";
import { getEventPage } from "~/features/events/server/getEventPage";
import { ClubEventCard } from "~/features/events/components/ClubEventCard";
import { EventDetailCard } from "~/features/events/components/EventDetailCard";
import { EventParticipantsCard } from "~/features/events/components/EventParticipantsCard";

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

  const { event, participants, club } = await getEventPage(id);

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
              <EventParticipantsCard participants={participants} count={event.participantsCount} max={event.maximumPeople ?? 0} />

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