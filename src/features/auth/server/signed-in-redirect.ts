import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "~/lib/auth/session";
import { safeReturnTo } from "~/lib/links/returnTo";

/**
 * Rule 3: a signed-in visitor has no business on a sign-in page, so each of the four sends them to
 * `returnTo` instead (default `/`). Web-only — iOS cannot reach these screens while signed in.
 *
 * `returnTo` is validated as a same-origin relative path before it is ever used as a destination
 * (`safeReturnTo`), so a crafted link cannot turn a sign-in page into an open redirect.
 */
export async function redirectIfSignedIn(returnTo: string | string[] | undefined): Promise<void> {
  if (!(await getSession())) return;
  redirect(safeReturnTo(typeof returnTo === "string" ? returnTo : undefined));
}
