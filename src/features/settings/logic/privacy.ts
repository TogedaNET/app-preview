// User Privacy's two choices, ported from iOS `UserPrivacyView.swift`. Pure, so the mapping and the
// "has anything changed?" rule are tested without a form.

/** iOS `VisibilityOption` (`UserPrivacyView.swift:11-22`), with its own labels. */
export type Visibility = "everyone" | "friendsOnly";

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  everyone: "Everyone",
  friendsOnly: "Friends Only",
};

export type PrivacyChoices = { events: Visibility; clubs: Visibility };

/** iOS `onAppear` (`UserPrivacyView.swift:108-118`): a missing or false flag means Everyone. */
export function choicesFrom(flags: { eventsVisibleToFriendsOnly?: boolean; clubsVisibleToFriendsOnly?: boolean }): PrivacyChoices {
  return {
    events: flags.eventsVisibleToFriendsOnly === true ? "friendsOnly" : "everyone",
    clubs: flags.clubsVisibleToFriendsOnly === true ? "friendsOnly" : "everyone",
  };
}

/** What `updatePrivacy` is sent (`UserPrivacyView.swift:173-179`): both flags, always together. */
export function flagsFrom(choices: PrivacyChoices): {
  eventsVisibleToFriendsOnly: boolean;
  clubsVisibleToFriendsOnly: boolean;
} {
  return {
    eventsVisibleToFriendsOnly: choices.events === "friendsOnly",
    clubsVisibleToFriendsOnly: choices.clubs === "friendsOnly",
  };
}

/** iOS `hasChanges` (`UserPrivacyView.swift:32-34`): what Save is enabled by. */
export function hasChanges(current: PrivacyChoices, saved: PrivacyChoices): boolean {
  return current.events !== saved.events || current.clubs !== saved.clubs;
}
