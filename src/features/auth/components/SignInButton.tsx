"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { buttonClasses } from "~/components/ui/Button";
import { loginPath } from "~/lib/links/returnTo";

/**
 * "Log in" for signed-out visitors in the shell. A link, not a dialog: there is nothing in flight
 * to lose here, and a real page can be opened in a new tab, bookmarked and reloaded. `returnTo`
 * brings the person back to the page they were reading, through `safeReturnTo`. The in-place dialog
 * (`AuthDialog`) is for the join flows, where leaving the page would drop the pending action.
 */
export function SignInButton() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  return (
    <Link href={loginPath(`${pathname}${query ? `?${query}` : ""}`)} className={buttonClasses()}>
      Log in
    </Link>
  );
}
