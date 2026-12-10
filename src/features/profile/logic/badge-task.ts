// Which badge task the profile shows. Ported from iOS `BadgeTask.current(in:)`
// (`Core/ProfileView/ViewModel/ProfileViewModel.swift:325-331`).
import type { BadgeTask } from "~/lib/api/types";

/** A task with no id loses every tie-break, as Swift's `$0.id ?? .min` does. */
const rank = (task: BadgeTask): number => task.id ?? Number.NEGATIVE_INFINITY;

/**
 * The task the profile shows, whatever order the backend sends: the first one still in progress,
 * else the newest (highest id) once every task is finished. A `currentNumber` at or past
 * `completionNumber` counts as finished.
 *
 * The tie-break follows Swift's `max(by:)`, which keeps the earlier element when neither is
 * greater, so two tasks with the same id resolve to the first.
 */
export function badgeTaskToShow(tasks: readonly BadgeTask[]): BadgeTask | null {
  const inProgress = tasks.find((task) => task.currentNumber < task.completionNumber);
  if (inProgress) return inProgress;

  let newest: BadgeTask | null = null;
  for (const task of tasks) {
    if (newest === null || rank(newest) < rank(task)) newest = task;
  }
  return newest;
}

/**
 * How many of this badge the world has left, for the two tasks that have a supply
 * (`Tabs/UserTaskView.swift:113-124`). Any other title has no line.
 */
export function badgesLeft(
  title: string,
  supply: { earlyAdopterBadgesLeft?: number; superUserBadgesLeft?: number },
): number | null {
  if (title === "Early Adopter") return supply.earlyAdopterBadgesLeft ?? 0;
  if (title === "Super User") return supply.superUserBadgesLeft ?? 0;
  return null;
}
