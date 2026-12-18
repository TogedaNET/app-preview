"use client";

import { type ReactNode, useState } from "react";
import { ExpandableText } from "~/components/entity/ExpandableText";
import { BrandIcon } from "~/components/ui/BrandIcon";
import { Card } from "~/components/ui/Card";
import { Icon } from "~/components/ui/Icon";
import { Tag, tagClasses } from "~/components/ui/Tag";
import type { Badge, UserInfo } from "~/lib/api/types";
import { type AboutChip, type AboutSource, aboutChips } from "../logic/about";
import { BadgeSheet } from "./BadgeSheet";
import { RoleSeal } from "~/components/ui/RoleSeal";

const INTERACTIVE = "transition-colors hover:bg-fill-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

const ROLE_LOOK = {
  AMBASSADOR: "border-amber-400/40 bg-amber-500/15 text-amber-200",
  PARTNER: "border-hairline-strong bg-fill text-fg-soft",
} as const;

/** The Ambassador / Partner capsule (iOS `AmbassadorTag` / `PartnerTag`): its seal, then its name. */
function RoleChip({ chip }: { chip: Extract<AboutChip, { kind: "role" }> }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${ROLE_LOOK[chip.role]}`}
    >
      <RoleSeal role={chip.role} size="sm" />
      {chip.label}
    </span>
  );
}

/** A social handle: a link when the stored value gives a safe web address, plain text otherwise. */
function BrandChip({ chip }: { chip: Extract<AboutChip, { kind: "brand" }> }) {
  const inside = (
    <>
      <BrandIcon name={chip.brand} className="h-3.5 w-3.5 shrink-0 fill-current" />
      {chip.label}
    </>
  );
  if (chip.href === null) return <Tag>{inside}</Tag>;
  return (
    <a href={chip.href} target="_blank" rel="noopener noreferrer nofollow" className={tagClasses(INTERACTIVE)}>
      {inside}
    </a>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-base font-bold text-fg">{title}</h2>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

/**
 * The About card (iOS `AboutTab` with `isCurrentUser` and `showInstagram` both true): "About Me"
 * with the role, badges and details as chips, then "Interests", then "Bio".
 *
 * A heading appears only when its block has something in it. iOS shows "About Me" whenever any of
 * the fields is non-nil and "Interests" always, so an empty string or an empty interest list leaves
 * it with a heading and nothing under it (SPEC rule 14) — a glitch, not a rule.
 */
/**
 * Everything this card reads. A whole `UserInfo` satisfies it, and so does somebody else's
 * `PublicUser` (ticket 1.9) — which is how the same card serves both profiles.
 */
export type AboutCardSource = AboutSource & Pick<UserInfo, "interests">;

export function AboutCard({ user, badges }: { user: AboutCardSource; badges: readonly Badge[] }) {
  const [openBadge, setOpenBadge] = useState<Badge | null>(null);
  const chips = aboutChips(user);
  const bio = user.details.bio?.trim() ?? "";
  const hasAbout = chips.length > 0 || badges.length > 0;

  if (!hasAbout && user.interests.length === 0 && bio === "") return null;

  return (
    <Card padding="lg" className="mt-4 flex flex-col gap-6">
      {hasAbout && (
        <Block title="About Me">
          <div className="flex flex-wrap gap-2">
            {chips
              .filter((chip) => chip.kind === "role")
              .map((chip) => (
                <RoleChip key={chip.key} chip={chip} />
              ))}

            {badges.map((badge) =>
              badge.description === undefined || badge.description === "" ? (
                <Tag key={badge.id}>{`${badge.image ?? "⭐️"} ${badge.title}`}</Tag>
              ) : (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => setOpenBadge(badge)}
                  className={tagClasses(INTERACTIVE)}
                >
                  {`${badge.image ?? "⭐️"} ${badge.title}`}
                </button>
              ),
            )}

            {chips.map((chip) =>
              chip.kind === "role" ? null : chip.kind === "brand" ? (
                <BrandChip key={chip.key} chip={chip} />
              ) : (
                <Tag key={chip.key}>
                  <Icon name={chip.icon} className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  {chip.label}
                </Tag>
              ),
            )}
          </div>
        </Block>
      )}

      {user.interests.length > 0 && (
        <Block title="Interests">
          <div className="flex flex-wrap gap-2">
            {user.interests.map((interest) => (
              <Tag key={`${interest.category}-${interest.name}`}>{`${interest.icon} ${interest.name}`}</Tag>
            ))}
          </div>
        </Block>
      )}

      {bio !== "" && (
        <Block title="Bio">
          <ExpandableText text={bio} />
        </Block>
      )}

      {openBadge && <BadgeSheet badge={openBadge} onClose={() => setOpenBadge(null)} />}
    </Card>
  );
}
