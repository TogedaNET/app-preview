// Ported from iOS `UnitTests/BadgeTaskSelectionTests.swift`, case for case with the same inputs
// and outputs. `badgesLeft` has no iOS test; its cases come from `Tabs/UserTaskView.swift:113-124`.
import { describe, expect, it } from "vitest";
import type { BadgeTask } from "~/lib/api/types";
import { badgeTaskToShow, badgesLeft } from "./badge-task";

const task = (title: string, current: number, of: number, id?: number): BadgeTask => ({
  ...(id === undefined ? {} : { id }),
  title,
  counterName: "Friends invited",
  completionNumber: of,
  currentNumber: current,
});

const earlyAdopterDone = task("Early Adopter", 5, 5, 24143);

describe("badgeTaskToShow (iOS BadgeTask.current(in:))", () => {
  // The ticket's user at 11 referrals: Super User shows whichever order the backend sends.
  it("prefers the task in progress, in either order", () => {
    const superUser = task("Super User", 11, 20, 24584);

    expect(badgeTaskToShow([superUser, earlyAdopterDone])?.title).toBe("Super User");
    expect(badgeTaskToShow([earlyAdopterDone, superUser])?.title).toBe("Super User");
  });

  it("shows the only task in progress", () => {
    const earlyAdopter = task("Early Adopter", 3, 5, 24143);

    expect(badgeTaskToShow([earlyAdopter])?.currentNumber).toBe(3);
  });

  it("shows the highest id once all are finished", () => {
    const superUserDone = task("Super User", 20, 20, 24584);

    expect(badgeTaskToShow([earlyAdopterDone, superUserDone])?.title).toBe("Super User");
    expect(badgeTaskToShow([superUserDone, earlyAdopterDone])?.title).toBe("Super User");
  });

  it("counts a number past completion as finished", () => {
    const overshot = task("Early Adopter", 6, 5, 24143);
    const superUser = task("Super User", 6, 20, 24584);

    expect(badgeTaskToShow([overshot, superUser])?.title).toBe("Super User");
  });

  it("lets a missing id lose when all are finished", () => {
    const noId = task("Super User", 20, 20);

    expect(badgeTaskToShow([noId, earlyAdopterDone])?.title).toBe("Early Adopter");
  });

  it("shows nothing when there are no tasks", () => {
    expect(badgeTaskToShow([])).toBeNull();
  });
});

describe("badgesLeft", () => {
  const supply = { earlyAdopterBadgesLeft: 12, superUserBadgesLeft: 3 };

  it("reads the count for the two titles that have one", () => {
    expect(badgesLeft("Early Adopter", supply)).toBe(12);
    expect(badgesLeft("Super User", supply)).toBe(3);
  });

  it("reads a missing count as 0", () => {
    expect(badgesLeft("Early Adopter", {})).toBe(0);
    expect(badgesLeft("Super User", {})).toBe(0);
  });

  it("has no count for any other title", () => {
    expect(badgesLeft("Explorer", supply)).toBeNull();
  });
});
