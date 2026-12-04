// The club page's details card: organizer, place, access and when it was created.
import type { Club } from "~/lib/api/types";
import HostRow from "~/components/entity/HostRow";
import { Section } from "~/components/ui/Section";
import DateFormatter from "~/components/entity/DateFormatter";
import { Icon } from "~/components/ui/Icon";

export function ClubDetailCard({ club }: { club: Club }) {
  const ownerName = `${club.owner.firstName} ${club.owner.lastName}`;
  const ownerPhoto = club.owner.profilePhotos[0];
  const loc = club.location;

  return (
    <Section title="Club details" blur>

      <ul className="space-y-4">
        {/* Owner */}
        <li>
          <HostRow name={ownerName} photo={ownerPhoto} type="club" label="Club organizer" />
        </li>

        {/* Location */}
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
            <Icon name="map-pin" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-medium text-fg">
              {loc.city}, {loc.country}
            </p>
            {loc.address && (
              <p className="text-xs text-fg-muted">
                {club.askToJoin ? "Exact location will be revealed upon joining" : loc.address}
              </p>
            )}
          </div>
        </li>

        {/* Accessibility */}
        <li className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
            <Icon name="user-group" className="h-5 w-5" />
          </span>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${club.accessibility === "PUBLIC"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-amber-500/20 text-amber-300"
                }`}
            >
              {club.accessibility === "PUBLIC" ? "Public" : "Private"}
            </span>
            {club.askToJoin && (
              <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Ask to join
              </span>
            )}
          </div>
        </li>

        {/* Created */}
        {club.createdAt && (
          <li className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
              <Icon name="calendar" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-fg">Founded</p>
              <p className="text-xs text-fg-muted"><DateFormatter iso={club.createdAt} /></p>
            </div>
          </li>
        )}
      </ul>
    </Section>
  );
}
