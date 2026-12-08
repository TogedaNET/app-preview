// The rules the account-deletion screen enforces, ported from iOS `UserSettingsView.swift:156-266`.
// Pure: the form checks them to enable its button, and the route checks them again, because a gate
// only the browser enforces is not a gate.

/** The phrase someone has to type, iOS's `"\(user.firstName) Delete"` (`:197`, `:203`). */
export function deletePhrase(firstName: string): string {
  return `${firstName} Delete`;
}

/**
 * iOS's `deleteAccText != "\(user.firstName) Delete"` (`:264`): an exact comparison, case-sensitive
 * and **not** trimmed. Ported as it is, so the web asks for neither more nor less than the app.
 */
export function isDeleteConfirmed(typed: string, firstName: string): boolean {
  return typed === deletePhrase(firstName);
}

/**
 * `hasPaidPosts` answers a `StripeResponseDto` whose `data` is a string. iOS reads it with
 * `Bool(response.data)` and blocks only when that is `true` (`:208-210`); Swift's `Bool(_:)` returns
 * nil for everything except the exact lowercase `"true"` and `"false"`, and a nil blocks nothing.
 * So `"TRUE"`, `""` and anything unexpected let the deletion through, as on iOS.
 */
export function blocksDeletion(data: string): boolean {
  return data === "true";
}
