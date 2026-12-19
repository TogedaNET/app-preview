"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ICON_BUTTON } from "~/components/layout/BackButton";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Icon } from "~/components/ui/Icon";
import { Toast } from "~/components/ui/Toast";
import { reviewsApi } from "~/lib/app-api/reviews";
import { failureMessage } from "~/lib/app-api/errors";
import { eventPath } from "~/lib/links/urls";
import type { ReviewAccess } from "../logic/entry";
import { likesToSubmit, setLikeComment, toggleLike, type PendingLike } from "../logic/likes";
import { canSubmitRating } from "../logic/stars";
import { RateEventStep } from "./RateEventStep";
import { RateParticipantsStep } from "./RateParticipantsStep";

/** iOS's own words for a host whose event had nobody else (`NotificationView.swift:179`). */
const NOBODY_TO_RATE = "There are no participants for rating...";

/** The second step's address, so Back walks the two steps instead of leaving the flow. */
const PEOPLE_STEP = "?step=people";

/**
 * The rating flow (iOS `EventReviewView` → `RateParticipantsView`).
 *
 * The answers live only in memory, as iOS's `RatingViewModel` does: leaving forgets them
 * (`resetAll`, `RatingViewModel.swift:30-37`). The step is pushed to the address so Back returns to
 * the stars rather than leaving, and a reload lands on step one with nothing filled in — the same
 * bargain `/onboarding` struck in 1.5, and for the same reason: a half-written review is not worth
 * keeping anywhere a reload could find it.
 *
 * Finish's three calls are the route's business, not this component's: their order is a rule, and a
 * rule the browser could reorder is not enforced (`src/app/api/events/[eventId]/review/route.ts`).
 */
export function ReviewFlow({
  eventId,
  viewerId,
  title,
  image,
  access,
}: {
  eventId: string;
  viewerId: string;
  title: string;
  image: string | null;
  /** Which step this person starts on (`features/reviews/logic/entry.ts`). */
  access: Extract<ReviewAccess, "stars" | "participants" | "nobody">;
}) {
  const router = useRouter();
  const [onPeople, setOnPeople] = useState(access !== "stars");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [pressed, setPressed] = useState(false);
  const [likes, setLikes] = useState<PendingLike[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const ratesEvent = access === "stars";

  // Browser Back from the people step returns to the stars, with the rating still typed in. A cold
  // open at `?step=people` is not that step — nothing has been answered yet — so the address is put
  // back to the first one rather than left saying something the screen isn't.
  useEffect(() => {
    if (!ratesEvent) return;
    if (window.location.search.includes("step=people")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    const onPop = () => setOnPeople(window.location.search.includes("step=people"));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [ratesEvent]);

  function next() {
    if (!canSubmitRating(rating)) {
      setPressed(true);
      return;
    }
    window.history.pushState(null, "", PEOPLE_STEP);
    setOnPeople(true);
  }

  function leave() {
    router.replace(eventPath(eventId));
    router.refresh();
  }

  async function finish() {
    setBusy(true);
    setFailed(null);
    try {
      const answer = await reviewsApi.finish(eventId, {
        ...(ratesEvent ? { value: rating, ...(comment.trim() ? { comment: comment.trim() } : {}) } : {}),
        likes: likesToSubmit(likes),
      });
      if (!answer.ok) {
        // The rating did not land, so nothing here pretends it did: the person stays on the step
        // with their likes intact and can press Finish again (SPEC decision D3).
        setFailed(failureMessage(answer, "Couldn't save your review. Please try again."));
        setBusy(false);
        return;
      }
      if (answer.data.likesFailed > 0) {
        // The review is in, so this is not a failure — but it is not a plain success either. The
        // screen holds while the warning is read; leaving at once would flash it on a page that is
        // already being replaced, which is no warning at all. `busy` stays set, so Finish can't run
        // twice.
        setNote(
          answer.data.likesFailed === 1
            ? "Your review is in, but one of your likes couldn't be saved."
            : `Your review is in, but ${answer.data.likesFailed} of your likes couldn't be saved.`,
        );
        return;
      }
      leave();
    } catch {
      setFailed("Couldn't reach Togeda. Check your connection and try again.");
      setBusy(false);
    }
  }

  const problem = (
    <>
      {failed && (
        <div className="mt-4">
          <Banner tone="error">{failed}</Banner>
        </div>
      )}
      <div aria-live="polite">
        {note && <Toast message={note} tone="warning" duration={5000} onDone={leave} />}
      </div>
    </>
  );

  if (access === "nobody") {
    return (
      <>
        <TopBar title="Rating" titleAs="p" close={eventPath(eventId)} />
        <PageContainer className="py-8">
          {/* iOS means to say this and shows "Something went wrong..." instead (SPEC rule 6), and
              never clears the prompt, so the notification comes back forever. */}
          <EmptyState icon="user-group" title={NOBODY_TO_RATE} />
          {problem}
          <Button
            size="lg"
            fullWidth
            className="mt-4"
            loading={busy}
            loadingLabel="Loading…"
            onClick={() => void finish()}
          >
            Finish
          </Button>
        </PageContainer>
      </>
    );
  }

  return (
    <>
      {onPeople ? (
        // A host starts here, so there is no step to go back to: they get the X, like step one.
        ratesEvent ? (
          // Not `back`: `BackButton` counts in-site navigations by path, and the step is a query, so
          // it would push a second entry and leave this step on screen. The entry we pushed is ours
          // to pop, and popping it is what takes the screen back with the rating still in it.
          <TopBar
            title="Participants"
            titleAs="p"
            leading={
              <button
                type="button"
                aria-label="Back"
                onClick={() => window.history.back()}
                className={ICON_BUTTON}
              >
                <Icon name="chevron-left" className="h-6 w-6" strokeWidth={2} />
              </button>
            }
          />
        ) : (
          <TopBar title="Participants" titleAs="p" close={eventPath(eventId)} />
        )
      ) : (
        <TopBar title="Rating" titleAs="p" close={eventPath(eventId)} />
      )}
      <PageContainer className="py-6">
        {onPeople ? (
          <RateParticipantsStep
            eventId={eventId}
            viewerId={viewerId}
            likes={likes}
            busy={busy}
            onToggle={(userId) => setLikes((current) => toggleLike(current, userId, viewerId))}
            onComment={(userId, value) => setLikes((current) => setLikeComment(current, userId, value))}
            onFinish={() => void finish()}
          />
        ) : (
          <RateEventStep
            title={title}
            image={image}
            rating={rating}
            comment={comment}
            pressed={pressed}
            onRating={setRating}
            onComment={setComment}
            onNext={next}
          />
        )}
        {problem}
      </PageContainer>
    </>
  );
}
