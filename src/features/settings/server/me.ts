import "server-only";
import { redirect } from "next/navigation";
import { serverApi } from "~/lib/api";
import { getSession } from "~/lib/auth/session";
import { loginPath } from "~/lib/links/returnTo";
import { choicesFrom, type PrivacyChoices } from "../logic/privacy";

/**
 * Sends a signed-out visitor to sign in and come back. Settings is the first **real** signed-in
 * surface in the `(main)` group — the other destinations there are still "coming to the web" pages,
 * which give nothing away — and the `(main)` layout only swaps the navigation for a slim bar rather
 * than turning anyone away. CLAUDE.md § URLs: signed-out visitors see event and club pages and the
 * welcome page, and everything else needs sign-in. Every settings page calls this first.
 */
export async function requireSettingsSession(path: string): Promise<void> {
  if (!(await getSession())) redirect(loginPath(path));
}

/**
 * What the settings pages need about the signed-in person, read on the server so the privacy radios
 * and the delete-account headline are right at first paint and have no loading state at all (the
 * 0.5 rule: read a signed-in visitor's own state on the server).
 *
 * Only these three fields leave the server. The rest of `UserInfoDto` — email, birth date, gender —
 * is used by `/api/users/me/delete` when it composes the support block, and the browser never sees
 * it.
 */
export type SettingsUser = { firstName: string; privacy: PrivacyChoices };

/** Null for a visitor with no session or no profile yet; `(main)`'s layout keeps both away. */
export async function getSettingsUser(): Promise<SettingsUser | null> {
  const { api, user } = await serverApi();
  if (!user) return null;
  try {
    const me = await api.users.getUserInfo(user.sub);
    return { firstName: me.firstName, privacy: choicesFrom(me) };
  } catch {
    // A failed read is not worth a broken page: the forms fall back to their own loading-free
    // defaults, and the write routes are the authority in any case.
    return null;
  }
}
