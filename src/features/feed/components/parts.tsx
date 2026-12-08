import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/Icon";

/**
 * The frame both compact cards share (iOS `EventComponent` and `GroupComponent`): the first photo,
 * a scrim that fades up from the bottom, and the text over it. 2:3, as on iOS, and as wide as the
 * strip or grid cell it sits in.
 */
export function PhotoCardFrame({
  href,
  image,
  label,
  children,
}: {
  href: string;
  image: string | null;
  /** What the link is called, for screen readers: the entity's title. */
  label: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="group relative block aspect-2/3 w-full overflow-hidden rounded-2xl bg-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {image !== null && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center transition-transform motion-safe:group-hover:scale-105"
        />
      )}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 p-3">{children}</div>
    </Link>
  );
}

/** One "icon value" fact under a card's title. `tone` reddens an ended event's date. */
export function CardFact({ icon, children, tone }: { icon: IconName; children: ReactNode; tone?: "red" }) {
  return (
    <span className={`flex items-center gap-1 text-xs font-semibold ${tone === "red" ? "text-red-300" : "text-fg-soft"}`}>
      <Icon name={icon} className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      <span className="truncate">{children}</span>
    </span>
  );
}
