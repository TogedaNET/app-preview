// Reading backend data safely. Plain TypeScript with no server imports, because the shapers that
// need it run on the server but are reachable from client components too (`event-join/logic/viewer`).

/**
 * Whether the backend really sent this field. The spec marks `maximumPeople`, `fromDate` and
 * `toDate` optional, but the backend sends an explicit `null` for each of them — four of five
 * events in the test data have `"maximumPeople": null` — and a `null` passed on as if it were a
 * number draws "4/null" where a participant count belongs and 1 Jan 1970 where a date does.
 *
 * `=== undefined` does not catch that, and a type saying `maximumPeople?: number` hides it: use
 * this wherever a shaper copies an optional field out of a backend DTO. Checked against the real
 * answers on 2026-12-18, and again on 2026-12-28 after it reached a fifth screen.
 */
export function given<T>(value: T | null | undefined): value is T {
  return value !== undefined && value !== null;
}
