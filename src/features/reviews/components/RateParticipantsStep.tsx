"use client";

import { PeopleList } from "~/components/lists/PeopleList";
import { Button } from "~/components/ui/Button";
import { useEventParticipants } from "~/features/events/hooks/usePeopleLists";
import { isLiked, likeComment, type PendingLike } from "../logic/likes";
import { ParticipantLikeRow } from "./ParticipantLikeRow";

/**
 * Step two (iOS `RateParticipantsView`): everyone who came, each with a thumb and, once liked, a
 * comment. Finish sends the lot.
 *
 * The list is 3.3's — the same route, the same page size of 15 and the same cache key as the
 * participants screen, which is what iOS gets from passing one `EventViewModel` between its
 * screens. The viewer's own row is dropped, as iOS renders an `EmptyView()` for it
 * (`RateParticipantsView.swift:61-63`).
 */
export function RateParticipantsStep({
  eventId,
  viewerId,
  likes,
  busy,
  onToggle,
  onComment,
  onFinish,
}: {
  eventId: string;
  viewerId: string;
  likes: readonly PendingLike[];
  busy: boolean;
  onToggle: (userId: string) => void;
  onComment: (userId: string, comment: string) => void;
  onFinish: () => void;
}) {
  const list = useEventParticipants(eventId, "all", "");
  const others = list.items.filter((row) => row.id !== viewerId);

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-center text-2xl font-bold tracking-tight text-fg">
        What do you think of the people from this event?
      </h1>

      <PeopleList
        list={{ ...list, items: others }}
        emptyIcon="user-group"
        emptyTitle="No participants to rate"
        failedTitle="Couldn't load the participants"
      >
        {others.map((row) => (
          <li key={row.id}>
            <ParticipantLikeRow
              row={row}
              liked={isLiked(likes, row.id)}
              comment={likeComment(likes, row.id)}
              onToggle={() => onToggle(row.id)}
              onComment={(value) => onComment(row.id, value)}
            />
          </li>
        ))}
      </PeopleList>

      <Button size="lg" fullWidth loading={busy} loadingLabel="Loading…" onClick={onFinish}>
        Finish
      </Button>
    </div>
  );
}
