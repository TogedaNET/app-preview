import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "~/components/ui/Icon";
import { BackButton, ICON_BUTTON } from "./BackButton";

/**
 * The bar at the top of a page's column, sticky at every width (ARCHITECTURE §8).
 * - Home: `leading` and `actions` (see HomeTopBar).
 * - A pushed page: `title` and `back` (the page to go to when there's no in-site history).
 * - A tab's root: `title` alone.
 * - A focus route: `title` and `close`.
 * The title is centred on phones (the iOS inline title) and follows the back button from 768 px.
 * It's the page's h1 unless the page has its own (`titleAs="p"`).
 */
export function TopBar({
  title,
  titleAs: Title = "h1",
  back,
  close,
  leading,
  actions,
}: {
  title?: string;
  titleAs?: "h1" | "p";
  back?: string;
  close?: string;
  leading?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="relative flex h-12 items-center gap-1 px-1.5 md:px-3">
        {back && <BackButton fallbackHref={back} />}
        {close && <BackButton fallbackHref={close} variant="close" />}
        {leading}
        {title && (
          <Title className="pointer-events-none absolute inset-x-24 truncate text-center text-base font-semibold text-fg md:pointer-events-auto md:static md:inset-auto md:px-1 md:text-left">
            {title}
          </Title>
        )}
        {actions && <div className="ml-auto flex items-center gap-0.5">{actions}</div>}
      </div>
    </header>
  );
}

/** A round icon link in a top bar. `children` (a badge) sits on the icon. */
export function TopBarLink({
  href,
  label,
  icon,
  className = "",
  children,
}: {
  href: string;
  label: string;
  icon: IconName;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Link href={href} aria-label={label} className={`${ICON_BUTTON} ${className}`}>
      <span className="relative">
        <Icon name={icon} className="h-6 w-6" />
        {children}
      </span>
    </Link>
  );
}
