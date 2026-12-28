// The club's members strip (iOS `ClubMembersView`): the count and the mutual count, then the first
// ten faces and a "+ N" tile over the eleventh, with View All beside the heading.
import Link from "next/link";
import type { MiniUser } from "~/lib/api/types";
import { Avatar } from "~/components/ui/Avatar";
import { Section } from "~/components/ui/Section";
import { clubPath, userPath } from "~/lib/links/urls";
import { memberStrip, membersHeading } from "../logic/rows";

/** `Avatar` size 60 is 60 px; the "+ N" tile overlays one of the same size. */
const FACE = 60;

function Face({ member }: { member: MiniUser }) {
  const name = `${member.firstName} ${member.lastName}`;
  return (
    <Link
      href={userPath(member.id)}
      title={name}
      aria-label={name}
      className="shrink-0 rounded-full transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Avatar src={member.profilePhotos[0]} name={member.firstName} size={60} decorative />
    </Link>
  );
}

export function ClubMembersSection({
  clubId,
  members,
  membersCount,
  clubMembersCount,
  mutuals,
}: {
  clubId: string;
  members: MiniUser[];
  /** What the members read itself counted — iOS's heading number. */
  membersCount: number;
  /** What the club says, which the "+ N" tile counts from. */
  clubMembersCount: number;
  mutuals: number | null;
}) {
  const { faces, more, moreLabel } = memberStrip(members, clubMembersCount);

  return (
    <Section
      title="Members"
      blur
      className="overflow-hidden"
      aside={
        <span className="flex items-center gap-3">
          <span className="text-sm text-fg-muted">{membersHeading(membersCount, mutuals)}</span>
          <Link
            href={`${clubPath(clubId)}/members`}
            className="rounded-lg text-sm font-semibold text-fg hover:text-fg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            View All
          </Link>
        </span>
      }
    >
      {faces.length === 0 ? (
        <p className="text-sm text-fg-muted">No members yet.</p>
      ) : (
        // A row rather than iOS's marquee: ten faces fit a phone's width when they scroll.
        <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 py-0.5">
          {faces.map((member) => (
            <li key={member.id} className="shrink-0">
              <Face member={member} />
            </li>
          ))}
          {more && (
            <li className="shrink-0">
              <Link
                href={`${clubPath(clubId)}/members`}
                aria-label={`All ${membersCount} members`}
                className="relative block shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                style={{ width: FACE, height: FACE }}
              >
                <Avatar src={more.profilePhotos[0]} name={more.firstName} size={60} decorative />
                <span
                  aria-hidden
                  className="absolute inset-0 flex items-center justify-center rounded-full bg-scrim/60 text-sm font-semibold text-fg"
                >
                  {moreLabel}
                </span>
              </Link>
            </li>
          )}
        </ul>
      )}
    </Section>
  );
}
