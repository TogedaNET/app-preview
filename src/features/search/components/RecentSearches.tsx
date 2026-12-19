"use client";

import { Avatar } from "~/components/ui/Avatar";
import { EmptyState } from "~/components/ui/EmptyState";
import { Icon } from "~/components/ui/Icon";
import { RoleSeal, sealRole } from "~/components/ui/RoleSeal";
import { Spinner } from "~/components/ui/Spinner";
import type { RecentSnapshot } from "~/lib/app-api/types/search";
import type { RecentSearches as Store } from "../hooks/useRecentSearches";
import { recentsEmptyMessage, type SearchSegment } from "../logic/segments";

/**
 * What the box shows while it is empty (iOS `RecentSearchesView`): the things this person opened
 * from search, newest first, with Clear All and a ✕ on each row.
 *
 * A row is a button rather than a link, because opening one re-reads it first and may find it gone
 * (`useRecentSearches.open`). While that runs the whole list is disabled and that row's ✕ becomes a
 * spinner, as on iOS.
 */
export function RecentSearches({ segment, store }: { segment: SearchSegment; store: Store }) {
  const { items, openingId, open, remove, clear } = store;

  if (items.length === 0) {
    return <EmptyState icon="clock" title="No recent searches" message={recentsEmptyMessage(segment)} />;
  }

  const busy = openingId !== null;

  return (
    <section aria-label="Recent searches">
      <div className="flex items-center justify-between gap-3 pb-1">
        <h2 className="text-sm font-semibold text-fg">Recent</h2>
        <button
          type="button"
          onClick={clear}
          disabled={busy}
          className="rounded-lg px-1 py-0.5 text-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60"
        >
          Clear All
        </button>
      </div>

      <ul className="divide-y divide-hairline">
        {items.map((item) => (
          <li key={item.id} className={`flex items-center gap-2 ${openingId === item.id ? "opacity-60" : ""}`}>
            <RecentRow item={item} segment={segment} disabled={busy} onOpen={() => void open(item)} />
            {openingId === item.id ? (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center" role="status">
                <Spinner className="h-4 w-4" />
                <span className="sr-only">Opening {item.title}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => remove(item.id)}
                disabled={busy}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-glass hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60"
              >
                <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
                <span className="sr-only">Remove {item.title} from recent searches</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The identity half of a row: the photo (square for an event, round for a person or club) and the text. */
function RecentRow({
  item,
  segment,
  disabled,
  onOpen,
}: {
  item: RecentSnapshot;
  segment: SearchSegment;
  disabled: boolean;
  onOpen: () => void;
}) {
  const seal = item.userRole ? sealRole(item.userRole) : null;

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2 pl-1 text-left transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed"
    >
      {segment === "events" ? (
        <EventThumb image={item.image} />
      ) : (
        <Avatar src={item.image} name={item.title} size={50} decorative />
      )}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="line-clamp-2 text-sm font-semibold text-fg">{item.title}</span>
          {seal && <RoleSeal role={seal} size="sm" />}
        </span>
        {item.subtitle && <span className="truncate text-xs font-semibold text-fg-muted">{item.subtitle}</span>}
      </span>
    </button>
  );
}

/** An event's photo: a rounded square, as iOS draws it (a person's and a club's are circles). */
function EventThumb({ image }: { image?: string }) {
  return (
    <span className="relative block h-12.5 w-12.5 shrink-0 overflow-hidden rounded-xl bg-fill-strong">
      {image !== undefined && (
        // eslint-disable-next-line @next/next/no-img-element -- photos come straight from S3; next/image would proxy every one through our server
        <img src={image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
      )}
    </span>
  );
}
