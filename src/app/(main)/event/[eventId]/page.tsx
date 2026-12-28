import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { locationCityAndCountry } from "~/lib/format/text";
import { mapPoint } from "~/lib/geo/coarse";
import { entityMetadata } from "~/lib/links/metadata";
import { userPath } from "~/lib/links/urls";
import { eventStatusQuery } from "~/lib/query/events";
import { Prefetched, prefetch } from "~/lib/query/server";
import { id as idSchema } from "~/lib/validation/params";
import AppRedirect from "~/components/app-store/AppRedirect";
import { ExpandableText } from "~/components/entity/ExpandableText";
import ImageGallery from "~/components/entity/ImageGallery";
import LocationMap from "~/components/entity/LocationMap";
import { TopBar } from "~/components/layout/TopBar";
import { StateScreen } from "~/components/states/StateScreen";
import { Avatar } from "~/components/ui/Avatar";
import { Icon } from "~/components/ui/Icon";
import { Section } from "~/components/ui/Section";
import { Tag } from "~/components/ui/Tag";
import { EventJoinBar, EventJoinButton } from "~/features/event-join/components/EventJoinButton";
import { AddToCalendar } from "~/features/sharing/components/AddToCalendar";
import { toCalendarEvent } from "~/features/sharing/logic/calendar";
import { EventJoinProvider, type EventTrigger } from "~/features/event-join/components/EventJoinProvider";
import { showsExactVenue } from "~/features/event-join/logic/rules";
import { toEventViewer } from "~/features/event-join/logic/viewer";
import { EventInfoRows } from "~/features/events/components/EventInfoRows";
import { EventPageSkeleton } from "~/features/events/components/EventPageSkeleton";
import { EventTopBarActions } from "~/features/events/components/EventTopBarActions";
import { getEvent, getEventPage } from "~/features/events/server/getEventPage";
import { GuardedText } from "~/features/links/components/GuardedText";
import { ReviewEntryLink } from "~/features/reviews/components/ReviewEntryLink";
import { guardedText } from "~/features/links/server/guarded-text";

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
  const { event } = await getEvent(await eventIdFrom(params));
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

  // The event itself is read here, before the skeleton: an unknown id must answer 404, and a page
  // that has already streamed its first bytes can only show the state, not send the status. The
  // read is per-request, so the body below and the link preview reuse this one answer.
  await getEvent(id);

  return (
    <Suspense fallback={<EventPageSkeleton />}>
      <EventBody id={id} join={join} redirectStatus={redirectStatus} paymentIntent={paymentIntent} />
    </Suspense>
  );
}

/** Everything the page's other four reads fill in; the skeleton stands here until they land. */
async function EventBody({
  id,
  join,
  redirectStatus,
  paymentIntent,
}: {
  id: string;
  join: string | undefined;
  redirectStatus: string | undefined;
  paymentIntent: string | undefined;
}) {
  const { event, status, participants, club, mutuals, waiting } = await getEventPage(id);

  // You blocked the owner, they blocked you, or the event was taken down (iOS PageIsNotAvailableView).
  if (event.blockedForCurrentUser) {
    return (
      <>
        <TopBar back="/" />
        <StateScreen
          icon="no-symbol"
          title="This page is not available."
          message="This may occur for the following reasons: You have blocked the owner, the owner has blocked you, or the content has been hidden."
        />
      </>
    );
  }

  // A signed-in visitor's own status, so their Join button and chat are right at first paint.
  if (status) await prefetch({ ...eventStatusQuery(id), queryFn: () => status });

  const owner = event.owner;
  const exactVenue = showsExactVenue({ ...event, isOwner: status?.event.isOwner === true });
  // The page's own view of the event, which the calendar entry is built from: its venue is
  // hidden on an ask-to-join event the viewer is not in (ticket 2.4).
  const viewer = status?.event ?? toEventViewer(event, "", false);
  const heroImage = event.images[0];
  const loc = event.location;
  const hasPoint = loc.latitude !== 0 || loc.longitude !== 0;
  const description = await guardedText(event.description);
  // Ticket 3.6's Review entry. The role comes from the viewer's own status read, so a co-host is one.
  const reviewSubject = status
    ? {
        role: status.currentUserRole,
        status: event.status,
        participating: status.currentUserStatus === "PARTICIPATING",
        participantsCount: event.participantsCount,
      }
    : null;

  return (
    <Prefetched>
    <EventJoinProvider
      event={viewer}
      ownerName={`${owner.firstName} ${owner.lastName}`}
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
              <ReviewEntryLink eventId={id} subject={reviewSubject} />
              <EventTopBarActions
                eventId={id}
                hasChatRoom={event.chatRoomId != null}
                viewerRole={status?.currentUserRole ?? null}
              />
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

              <h1 className="text-3xl font-bold leading-tight tracking-tight break-words text-fg sm:text-4xl lg:text-5xl">
                {event.title}
              </h1>

              {/* The organizer (iOS's row under the title) */}
              <Link
                href={userPath(owner.id)}
                className="-m-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Avatar src={owner.profilePhotos[0]} name={owner.firstName} size={50} decorative />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-fg">
                    {owner.firstName} {owner.lastName}
                  </span>
                  <span className="block truncate text-xs font-bold text-fg-muted">{owner.occupation}</span>
                </span>
                <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" strokeWidth={2} />
              </Link>

              <EventJoinButton />

              <EventInfoRows
                event={event}
                club={club}
                participants={participants}
                participantsCount={event.participantsCount}
                mutuals={mutuals}
                waiting={waiting}
                exactVenue={exactVenue}
                now={new Date()}
              />

              <AddToCalendar event={toCalendarEvent(viewer)} />

              {description.length > 0 && (
                <Section title="Description" padding="xl" blur>
                  <ExpandableText text={event.description ?? ""}>
                    <GuardedText segments={description} />
                  </ExpandableText>
                </Section>
              )}

              <Section title="Location" padding="xl" blur>
                {exactVenue ? (
                  <>
                    <p className="mb-4 text-sm font-semibold wrap-break-word text-fg">{loc.name}</p>
                    {hasPoint && (
                      <LocationMap
                        {...mapPoint(loc, true)}
                        apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
                      />
                    )}
                  </>
                ) : (
                  // iOS shows no map at all until you are in: the venue's own point never travels
                  // with the page.
                  <p className="text-sm font-semibold text-fg-muted">
                    The location will be revealed upon joining.
                  </p>
                )}
              </Section>

              {event.interests.length > 0 && (
                <Section title="Interests" padding="xl" blur>
                  <div className="flex flex-wrap gap-2">
                    {event.interests.map((interest) => (
                      <Tag key={interest.name}>
                        {interest.icon && <span>{interest.icon}</span>}
                        {interest.name}
                      </Tag>
                    ))}
                  </div>
                </Section>
              )}
            </div>
          </div>
        </div>

        <EventJoinBar />
      </div>
    </EventJoinProvider>
    </Prefetched>
  );
}
