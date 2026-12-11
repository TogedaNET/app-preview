import "server-only";
import type { TogedaApi } from "~/lib/api";
import { calculateAge } from "~/lib/format/dates";
import type { PublicUser, UserProfileResponse } from "~/lib/app-api/types/users";
import type { UserInfo } from "~/lib/api/types";

/**
 * Someone else's profile, narrowed to what the browser may see (ticket 1.9).
 *
 * Which screen is shown follows iOS's own order — blocked either way, then deleted, then banned
 * from Togeda (`UserProfileView.swift:98-103`). iOS shows a banned person's profile to an
 * administrator (`:102`); the web has no admin surface, so it covers them for everyone.
 *
 * The covered answer carries nothing but the reason. That is the point of the union: a placeholder
 * drawn over a payload that still holds the person's name and photos would be a privacy bug one
 * component away, which is what iOS does with the DTO it keeps in memory.
 *
 * Takes the backend it should act as, so the page (`serverApi`) and the routes (`defineRoute`'s
 * `api`) go through this one function and the rules have a single home.
 *
 * `viewerId` is who is asking, which only matters when they are asking about themselves: iOS treats
 * the owner like a friend for both the friends-only lists and the social handles
 * (`UserProfileView.swift:91-93`, `:398`, `:389`, all `|| isCurrentUser`). `/user/<own id>`
 * redirects to `/profile`, so this is reachable only by typing a route address — which is reason
 * enough, since that is exactly what the gates here are for.
 */
export async function getPublicProfile(
  api: TogedaApi,
  userId: string,
  viewerId?: string,
): Promise<UserProfileResponse> {
  const user = await api.users.getUserInfo(userId);

  const status = user.currentFriendshipStatus;
  if (status === "BLOCKED_BY_YOU") return { state: "covered", reason: "blockedByYou" };
  if (status === "BLOCKED_YOU") return { state: "covered", reason: "blockedYou" };
  if (user.isDeleted) return { state: "covered", reason: "deleted" };
  if (user.userRole === "BLOCKED") return { state: "covered", reason: "bannedFromTogeda" };

  // The owner counts as a friend of their own profile, as on iOS.
  const isFriend = status === "FRIENDS" || (viewerId !== undefined && viewerId === user.id);
  return {
    state: "visible",
    user: toPublicUser(user, isFriend),
    eventsLocked: user.eventsVisibleToFriendsOnly && !isFriend,
    clubsLocked: user.clubsVisibleToFriendsOnly && !isFriend,
  };
}

/**
 * The allowlist. Spelled out field by field rather than deleted from the DTO, so a field the
 * backend adds later is absent until someone decides it may be seen.
 *
 * **All four social handles** are for the owner's friends only. iOS passes one flag,
 * `showInstagram: isCurrentUser || isFriend` (`UserProfileView.swift:389`), and `AboutTab.swift`
 * gates Instagram, TikTok, X *and* LinkedIn on it (`:72`, `:94`, `:116`, `:138`), rendering each as
 * `.blur(radius: 3)` and not a button when it is false — the handle is obscured and the link dead.
 * They are dropped here rather than hidden in the card, because a value the component declines to
 * draw is still in the payload.
 *
 * `gender` follows `visibleGender`, which is the owner's own privacy toggle: iOS draws the chip only
 * when it is true (`AboutTab.swift:59`). The one exception is an incoming friend request, where the
 * respond sheet picks its emoji from the pair of genders and ignores the toggle to do it
 * (`AcceptDenySheet.swift:17-41`) — so the value is sent exactly when something is entitled to use
 * it, and `visibleGender` still travels so the card knows whether to draw the chip.
 */
function toPublicUser(user: UserInfo, isFriend: boolean): PublicUser {
  const { instagram, tiktok, x, linkedin, ...rest } = user.details;
  const socials = isFriend ? { instagram, tiktok, x, linkedin } : {};
  const showGender = user.visibleGender || user.currentFriendshipStatus === "RECEIVED_FRIEND_REQUEST";
  return {
    id: user.id,
    gender: showGender ? user.gender : null,
    firstName: user.firstName,
    lastName: user.lastName,
    visibleGender: user.visibleGender,
    userRole: user.userRole,
    occupation: user.occupation,
    profilePhotos: user.profilePhotos,
    interests: user.interests,
    details: { ...rest, ...socials },
    // Only the name: the coordinates are where this person lives.
    location: { name: user.location.name },
    // The age, never the date.
    age: calculateAge(user.birthDate),
    participatedPostsCount: user.participatedPostsCount,
    friendsCount: user.friendsCount,
    currentFriendshipStatus: user.currentFriendshipStatus,
  };
}
