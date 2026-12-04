// What the profile says about the account, for the checks every signed-in page runs (AccountChecks).
import type { UserInfo } from "~/lib/api/types";

type Profile = Pick<UserInfo, "email" | "firstName" | "lastName">;

/** A deleted account: the backend keeps the record with these placeholder values. */
export function isDeletedAccount(me: Profile): boolean {
  return me.email === "deletedEmail" && me.firstName === "Deleted" && me.lastName === "user";
}

/** No profile yet (`null`), or one without a first name: the About-you step is still owed. */
export function needsProfile(me: Profile | null): boolean {
  return !me?.firstName;
}
