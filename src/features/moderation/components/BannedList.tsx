"use client";

import { PeopleList } from "~/components/lists/PeopleList";
import { PersonRow } from "~/components/lists/PersonRow";
import { Button } from "~/components/ui/Button";
import { Toast } from "~/components/ui/Toast";
import { parseDate } from "~/lib/format/dates";
import { userPath } from "~/lib/links/urls";
import type { BanScope } from "~/lib/app-api/moderation";
import { bannedAtLabel, bannedCountLabel } from "../logic/banned-list";
import { useBannedPeople } from "../hooks/useBannedPeople";

/**
 * The banned list of one event or one club (iOS `BannedUsersView`): the count, a row per person with
 * when they were banned, and Unban. Unbanning lets them join again.
 *
 * Only a host, a co-host or a club admin ever gets here — the page and the routes both check, and
 * both answer not-found to anyone else.
 */
export function BannedList({ scope, id }: { scope: BanScope; id: string }) {
  const { list, unbanning, unban, failure, dismissFailure } = useBannedPeople(scope, id);
  const now = new Date();

  return (
    <div className="space-y-4">
      {/* The count is the server's, not the rows loaded so far, and it only exists once a page is in. */}
      {list.hasLoaded && !list.loadFailed && list.items.length > 0 && list.total !== null && (
        <p className="text-sm text-fg-muted">{bannedCountLabel(list.total)}</p>
      )}

      <PeopleList
        list={list}
        emptyIcon="no-symbol"
        emptyTitle="No one is banned right now."
        failedTitle="Couldn't load banned people"
      >
        {list.items.map((person) => {
          const bannedAt = parseDate(person.bannedAt);
          const busy = unbanning.includes(person.id);
          const name = `${person.firstName} ${person.lastName}`.trim();
          return (
            <li key={person.id}>
              <PersonRow
                name={name}
                photo={person.photo}
                userRole={person.userRole}
                href={userPath(person.id)}
                meta={
                  bannedAt && <span className="text-xs text-fg-muted">{bannedAtLabel(bannedAt, now)}</span>
                }
                trailing={
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busy}
                    loadingLabel="Unban"
                    onClick={() => void unban(person.id)}
                  >
                    Unban
                  </Button>
                }
              />
            </li>
          );
        })}
      </PeopleList>

      {failure && <Toast message={failure} tone="error" onDone={dismissFailure} />}
    </div>
  );
}
