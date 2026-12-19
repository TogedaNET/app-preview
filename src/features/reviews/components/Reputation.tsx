"use client";

import Link from "next/link";
import { useState } from "react";
import { PeopleList } from "~/components/lists/PeopleList";
import { Avatar } from "~/components/ui/Avatar";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { Icon } from "~/components/ui/Icon";
import { Skeleton } from "~/components/ui/Skeleton";
import { formatBigNumbers } from "~/lib/format/numbers";
import { eventPath, userPath } from "~/lib/links/urls";
import type { LikeComment, RatingComment } from "~/lib/app-api/types/reviews";
import { hasComment, showsNoComments } from "../logic/received";
import { useReceivedLikes, useReceivedRatings, useReputation } from "../hooks/useReputation";
import { Stars } from "./Stars";

const TAB =
  "flex flex-1 flex-col items-center gap-2 rounded-xl border px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** 💭 "No comments yet" (`ReviewProfileView.swift:120-123`); the web's icon stands in for the emoji. */
const NO_COMMENTS = { icon: "chat-bubble-oval-left" as const, title: "No comments yet" };

/** The bubble both kinds of comment sit in: the person, then what they wrote. */
function CommentRow({
  from,
  badge,
  comment,
  children,
}: {
  from: LikeComment["from"];
  badge: React.ReactNode;
  comment: string;
  children?: React.ReactNode;
}) {
  const name = `${from.firstName} ${from.lastName}`.trim();
  return (
    <div className="flex items-start gap-3 py-2">
      <Link
        href={userPath(from.id)}
        className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        aria-label={name}
      >
        <Avatar src={from.photo} name={name} size={40} decorative />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="rounded-2xl bg-fill px-3 py-2">
          <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-fg">
            {name}
            {badge}
          </p>
          <p className="mt-0.5 text-sm wrap-break-word text-fg-body">{comment}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

/** The event a rating was left on, as iOS's capsule (`ReviewProfileView.swift:337-356`). */
function EventTag({ event }: { event: RatingComment["event"] }) {
  return (
    <Link
      href={eventPath(event.id)}
      className="inline-flex max-w-full items-center gap-2 self-start rounded-full bg-fill/60 px-2.5 py-1.5 transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Avatar src={event.image} name={event.title} size={28} decorative className="h-5 w-5" />
      <span className="truncate text-xs font-medium text-fg-soft">{event.title}</span>
    </Link>
  );
}

/** The number over its caption, in the no-shows card and nowhere else. */
function NoShows({ value }: { value: number | null }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl bg-fill px-4 py-4">
      {value === null ? (
        <Skeleton className="h-8 w-12" />
      ) : (
        <span className="text-3xl font-bold tabular-nums text-fg">{formatBigNumbers(value)}</span>
      )}
      <span className="text-xs font-semibold text-fg-muted">No-Shows (in the last 15 days)</span>
    </div>
  );
}

/**
 * One tab's comments. Each tab is its own component, so each hook is called once with one concrete
 * row type — and so the Ratings list is first read when its tab is first opened, which is iOS's own
 * lazy load (`ReviewProfileView.swift:290-313`); `pagedListOptions` does not refetch on a later
 * mount, so switching back keeps the pages.
 *
 * The children are only the rows that carry a comment (`:137`, `:194`). The rest keep their place in
 * the loaded page — the list pages at 15 rows, not 15 comments — so Load more goes on working, and
 * the 💭 state waits for the last page before claiming nobody has said anything (`:115-118`).
 */
function LikesList({ userId }: { userId: string }) {
  const list = useReceivedLikes(userId);
  const commented = list.items.filter(hasComment);
  return (
    <>
      <PeopleList
        list={list}
        skeleton="comment"
        emptyIcon={NO_COMMENTS.icon}
        emptyTitle={NO_COMMENTS.title}
        failedTitle="Couldn't load their likes"
      >
        {commented.map((row) => (
          <li key={row.id}>
            <CommentRow
              from={row.from}
              badge={
                <Icon name="hand-thumb-up" className="h-3.5 w-3.5 text-emerald-300" strokeWidth={2} label="Liked" />
              }
              comment={row.comment}
            />
          </li>
        ))}
      </PeopleList>
      {list.items.length > 0 && showsNoComments(list.items, list.lastPage) && (
        <EmptyState icon={NO_COMMENTS.icon} title={NO_COMMENTS.title} />
      )}
    </>
  );
}

function RatingsList({ userId }: { userId: string }) {
  const list = useReceivedRatings(userId);
  const commented = list.items.filter(hasComment);
  return (
    <>
      <PeopleList
        list={list}
        skeleton="comment-tag"
        emptyIcon={NO_COMMENTS.icon}
        emptyTitle={NO_COMMENTS.title}
        failedTitle="Couldn't load their ratings"
      >
        {commented.map((row) => (
          <li key={row.id}>
            <CommentRow from={row.from} badge={<Stars value={row.value} className="h-3 w-3" />} comment={row.comment}>
              <EventTag event={row.event} />
            </CommentRow>
          </li>
        ))}
      </PeopleList>
      {list.items.length > 0 && showsNoComments(list.items, list.lastPage) && (
        <EmptyState icon={NO_COMMENTS.icon} title={NO_COMMENTS.title} />
      )}
    </>
  );
}

/**
 * Somebody's reputation (iOS `ReviewProfileView`): the no-shows of the last 15 days, a Likes and a
 * Ratings selector, and the comments behind whichever is chosen.
 *
 * Rows with no comment reach the browser as an id and nothing else — there is no name or photo to
 * leak for a row nobody sees.
 *
 * The three numbers at the top are one read. iOS swallows each of its three independently and shows
 * 0 no-shows and no stars when they fail; this says so instead, because a 0 where there were three
 * no-shows is wrong information rather than missing information (SPEC decision D4).
 */
export function Reputation({ userId }: { userId: string }) {
  const [tab, setTab] = useState<"likes" | "ratings">("likes");
  const reputation = useReputation(userId);
  const numbers = reputation.data ?? null;

  return (
    <div className="flex flex-col gap-4">
      {reputation.isError ? (
        <div className="rounded-2xl bg-fill px-4 py-4">
          <EmptyState
            icon="exclamation-circle"
            title="Couldn't load their reputation"
            message="Check your connection and try again."
            action={
              <Button variant="secondary" onClick={() => void reputation.refetch()}>
                Try again
              </Button>
            }
          />
        </div>
      ) : (
        <NoShows value={numbers?.noShows ?? null} />
      )}

      <div className="flex gap-3" role="tablist" aria-label="Which reviews to show">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "likes"}
          onClick={() => setTab("likes")}
          className={`${TAB} ${
            tab === "likes"
              ? "border-transparent bg-primary text-on-primary"
              : "border-hairline bg-fill text-fg-soft hover:bg-fill-hover"
          }`}
        >
          <span className="text-base font-bold tabular-nums">{numbers ? formatBigNumbers(numbers.likes) : "\u2014"}</span>
          <span className="text-xs font-bold">Likes</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "ratings"}
          onClick={() => setTab("ratings")}
          className={`${TAB} ${
            tab === "ratings"
              ? "border-transparent bg-primary text-on-primary"
              : "border-hairline bg-fill text-fg-soft hover:bg-fill-hover"
          }`}
        >
          <Stars value={numbers?.average ?? null} label="Average rating" className="h-4 w-4" />
          <span className="text-xs font-bold">Ratings</span>
        </button>
      </div>

      <h2 className="pt-2 text-xs font-semibold text-fg-muted">Comments:</h2>

      {tab === "likes" ? <LikesList userId={userId} /> : <RatingsList userId={userId} />}
    </div>
  );
}
