import Link from "next/link";
import { Avatar } from "~/components/ui/Avatar";
import { Icon } from "~/components/ui/Icon";
import type { PersonRowData } from "~/lib/app-api/types/events";
import { entryRowCaption } from "../../logic/join-request";

/**
 * The row above the participants list that leads to the join requests or the waiting list
 * (`UserRequestTab.swift`, `UserWaitingTab.swift`): up to three faces, the title and who is waiting.
 * Nothing is drawn when nobody is.
 */
export function PeopleEntryRow({
  href,
  people,
  wording,
}: {
  href: string;
  people: readonly PersonRowData[];
  wording: { title: string; single: (name: string) => string; others: (name: string) => string };
}) {
  const caption = entryRowCaption(people, wording);
  if (!caption) return null;

  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl border border-hairline bg-fill px-3 py-3 transition-colors hover:bg-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <span className="flex shrink-0 -space-x-3">
        {people.slice(0, 3).map((person) => (
          <Avatar
            key={person.id}
            src={person.photo}
            name={`${person.firstName} ${person.lastName}`}
            size={32}
            decorative
            className="ring-2 ring-canvas"
          />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-fg">{wording.title}</span>
        <span className="block truncate text-xs text-fg-muted">{caption}</span>
      </span>
      <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-fg-faint" />
    </Link>
  );
}
