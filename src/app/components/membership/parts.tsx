"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import type { MembershipClub, MembershipTier } from "~/lib/app-api/types";
import {
  formatBigNumbers,
  formatShortDate,
  parseDateTime,
  tierAccent,
  tierPriceLabel,
  truncatedText,
} from "~/lib/club-membership/format";
import type { TierBadge } from "~/lib/club-membership/subscription";
import { Icon, type IconName } from "../ui/Icon";
import { RichText } from "../ui/RichText";
import { Skeleton } from "../ui/Skeleton";

/** The club facts every page can show, signed in or not. */
export type PublicClub = Pick<
  MembershipClub,
  "id" | "title" | "image" | "place" | "askToJoin" | "hasTiers" | "membersCount"
>;

type Tint = "blue" | "amber" | "red" | "emerald" | "stone";

const TINTS: Record<Tint, string> = {
  blue: "bg-blue-500/15 text-blue-300",
  amber: "bg-amber-500/15 text-amber-300",
  red: "bg-red-500/15 text-red-300",
  emerald: "bg-emerald-500/15 text-emerald-300",
  stone: "bg-white/10 text-stone-300",
};

/** iOS PageHeader: a tinted icon disc, a title and a subtitle (with **bold** runs). */
export function PageHeader({
  icon,
  tint = "blue",
  title,
  subtitle,
}: {
  icon?: IconName;
  tint?: Tint;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      {icon && (
        <span className={`mb-1 flex h-13 w-13 items-center justify-center rounded-full ${TINTS[tint]}`}>
          <Icon name={icon} className="h-6 w-6" strokeWidth={1.75} />
        </span>
      )}
      <h3 className="text-xl font-bold text-white">{title}</h3>
      {subtitle && (
        <p className="text-sm leading-relaxed text-stone-400">
          <RichText text={subtitle} />
        </p>
      )}
    </div>
  );
}

/** The action bar pinned to the bottom of the sheet's scrolling body. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky -bottom-5 -mx-5 mt-6 -mb-5 flex flex-col gap-2.5 border-t border-white/10 bg-stone-900 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
      {children}
    </div>
  );
}

/** iOS ClubSummaryCard: the club's first photo, title, members and place. */
export function ClubSummaryCard({ club }: { club: PublicClub }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/5 p-3.5">
      {club.image ? (
        <img
          src={club.image}
          alt=""
          width={60}
          height={60}
          loading="lazy"
          decoding="async"
          className="h-15 w-15 shrink-0 rounded-xl bg-white/10 object-cover"
        />
      ) : (
        <span className="h-15 w-15 shrink-0 rounded-xl bg-white/10" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold text-white">{club.title}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-stone-400">
          <Icon name="users" className="h-3.5 w-3.5" />
          {formatBigNumbers(club.membersCount)} members
        </p>
        {club.place && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-400">
            <Icon name="map-pin" className="h-3.5 w-3.5" />
            {truncatedText(club.place, 28)}
          </p>
        )}
      </div>
    </div>
  );
}

/** An info block tinted with the tier's colour, or amber for a warning (TierCheckoutView.infoBlock). */
export function NoticeBlock({
  icon,
  accent,
  warning = false,
  text,
}: {
  icon: IconName;
  accent: string | null;
  warning?: boolean;
  text: string;
}) {
  const colour = warning ? "#F59E0B" : (accent ?? "#E7E5E4");
  const style: CSSProperties = {
    backgroundColor: `${colour}${accent || warning ? "1A" : "12"}`,
    borderColor: `${colour}${accent || warning ? "59" : "33"}`,
  };
  return (
    <div style={style} className="flex items-start gap-2.5 rounded-2xl border px-3.5 py-3">
      <span style={{ color: colour }} className="mt-0.5 shrink-0">
        <Icon name={icon} className="h-4.5 w-4.5" strokeWidth={2} />
      </span>
      <p className="text-sm leading-snug text-stone-100">
        <RichText text={text} />
      </p>
    </div>
  );
}

function BadgePill({ badge }: { badge: TierBadge }) {
  if (badge.kind === "current") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-current/50 bg-current/15 px-2 py-0.5 text-xs font-semibold">
        Current
      </span>
    );
  }
  const date = parseDateTime(badge.date);
  const day = date ? formatShortDate(date) : "";
  if (badge.kind === "ending") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
        <Icon name="clock" className="h-3 w-3" strokeWidth={2} />
        Ends {day}
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-500/45 bg-blue-500/15 px-2 py-0.5 text-xs font-semibold text-blue-300">
      <Icon name="arrow-right-circle" className="h-3 w-3" strokeWidth={2} />
      Starts {day}
    </span>
  );
}

const COLLAPSED_BENEFITS = 3;

/**
 * A membership tier (iOS ClubTierRowView): name, badge, price or lock, the event discount and its
 * benefits (the first 3, then "+N more"). Clickable when `onSelect` is set; the benefits toggle
 * is its own button so it never selects the row.
 */
export function TierRow({
  tier,
  selected = false,
  badge = null,
  hidePricePill = false,
  dimmed = false,
  onSelect,
  selectable = true,
}: {
  tier: Pick<MembershipTier, "name" | "monthlyPrice" | "colour" | "discountPercentage" | "isPickable" | "benefits">;
  selected?: boolean;
  badge?: TierBadge | null;
  hidePricePill?: boolean;
  dimmed?: boolean;
  onSelect?: () => void;
  /** false when a click opens something rather than picking the row (no pressed state). */
  selectable?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const palette = tierAccent(tier.colour);
  // A tier with no colour stays neutral; selected, it turns white (iOS .white in dark mode).
  const accent = palette ?? (selected ? "#FFFFFF" : null);
  const strong = selected;
  const cardStyle: CSSProperties = accent
    ? {
        backgroundImage: `linear-gradient(135deg, ${accent}${strong ? "52" : palette ? "21" : "0F"}, transparent 70%)`,
        borderColor: `${accent}${strong ? "D9" : "73"}`,
      }
    : {};
  const pillStyle: CSSProperties | undefined = accent
    ? { backgroundColor: `${accent}${strong ? "59" : "26"}`, borderColor: `${accent}${strong ? "BF" : "59"}` }
    : undefined;
  const benefits = [...tier.benefits].sort((a, b) => a.sortOrder - b.sortOrder);
  const shown = expanded ? benefits : benefits.slice(0, COLLAPSED_BENEFITS);
  const hasDetails = tier.discountPercentage > 0 || benefits.length > 0;

  const content = (
    <>
      <div className="flex items-start gap-2.5">
        <span className="min-w-0 flex-1 text-base font-semibold text-white">{tier.name}</span>
        {badge && (
          <span style={accent ? { color: accent } : undefined} className={accent ? "" : "text-white"}>
            <BadgePill badge={badge} />
          </span>
        )}
        {!hidePricePill && (
          <span
            style={pillStyle}
            className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold text-white ${accent ? "" : "border-white/15 bg-white/8"}`}
          >
            {tier.isPickable ? (
              tierPriceLabel(tier.monthlyPrice)
            ) : (
              <Icon name="lock-closed" className="h-3.5 w-3.5" strokeWidth={2} label="Admin-only" />
            )}
          </span>
        )}
      </div>
      {hasDetails && (
        <div className="mt-3 flex flex-col gap-1.5">
          {tier.discountPercentage > 0 && (
            <p className="flex items-center gap-2 text-sm text-stone-400">
              <span
                style={accent ? { color: accent, backgroundColor: `${accent}26`, borderColor: `${accent}59` } : undefined}
                className={`rounded-full border px-1.5 py-px text-xs font-bold ${accent ? "" : "border-white/15 bg-white/8 text-white"}`}
              >
                {Math.trunc(tier.discountPercentage)}%
              </span>
              <span className="truncate">off paid event tickets</span>
            </p>
          )}
          {shown.map((b, i) => (
            <p key={`${b.sortOrder}-${i}`} className="flex items-center gap-2 text-sm text-stone-400">
              <span aria-hidden>{b.emoji}</span>
              <span className="truncate">{b.text}</span>
            </p>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div
      style={cardStyle}
      className={`rounded-2xl border bg-white/5 ${accent ? "" : "border-white/10"} ${selected ? "border-[1.5px]" : ""} ${dimmed ? "opacity-55" : ""} motion-safe:transition-colors`}
    >
      {onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selectable ? selected : undefined}
          className="block w-full rounded-2xl px-4 pt-3.5 pb-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {content}
        </button>
      ) : (
        <div className="px-4 pt-3.5 pb-3.5">{content}</div>
      )}
      {benefits.length > COLLAPSED_BENEFITS && (
        <div className="-mt-1.5 px-4 pb-3.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            style={accent ? { color: accent, backgroundColor: `${accent}1F` } : undefined}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${accent ? "" : "bg-white/8 text-stone-300"}`}
          >
            {expanded ? "Show less" : `+${benefits.length - COLLAPSED_BENEFITS} more`}
            <Icon
              name="chevron-down"
              className={`h-3 w-3 motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
              strokeWidth={2.5}
            />
          </button>
        </div>
      )}
    </div>
  );
}

export function TierRowSkeleton() {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5">
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-4 w-32 rounded-full" />
        <span className="flex-1" />
        <Skeleton className="h-5.5 w-16 rounded-full" />
      </div>
      <Skeleton className="mt-3 h-3.5 w-48 rounded-full" />
      <Skeleton className="mt-1.5 h-3.5 w-40 rounded-full" />
    </div>
  );
}

/** A short CSS check that pops in (stands in for iOS's Lottie checkmark). */
export function SuccessCheck() {
  return (
    <span className="mx-auto flex h-18 w-18 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300 motion-safe:transition-transform motion-safe:duration-500 motion-safe:starting:scale-50">
      <Icon name="check" className="h-9 w-9" strokeWidth={2.25} />
    </span>
  );
}

/**
 * A tier as a small capsule: its name on a soft gradient of its colour (iOS tierBadge, the
 * event's "Allowed Tiers:"). A button when `onClick` is set.
 */
export function TierCapsule({
  tier,
  onClick,
}: {
  tier: Pick<MembershipTier, "name" | "colour">;
  onClick?: () => void;
}) {
  const accent = tierAccent(tier.colour) ?? "#8E8E93";
  const style: CSSProperties = {
    backgroundImage: `linear-gradient(135deg, ${accent}33, ${accent}0F)`,
    borderColor: `${accent}73`,
  };
  const className =
    "inline-flex items-center rounded-full border bg-white/5 px-2.5 py-1 text-xs font-semibold text-white";
  if (!onClick) {
    return (
      <span style={style} className={className}>
        {tier.name}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      className={`${className} min-h-8 transition-transform hover:brightness-125 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60`}
    >
      {tier.name}
    </button>
  );
}
