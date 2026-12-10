import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { badgeTaskToShow } from "~/features/profile/logic/badge-task";
import type { MeBadgesResponse } from "~/lib/app-api/types/users";

/**
 * The profile's badges: the ones earned (the About card's chips), the one task it shows, and how
 * many of that badge the world has left. One route, because the three are drawn together and the
 * task is chosen from all of them (iOS `ProfileViewModel.fetchAllData`).
 *
 * Only the chosen task crosses the wire: `badgeTaskToShow` is iOS's own rule
 * (`ProfileViewModel.swift:325-331`), so the browser has no use for the others.
 *
 * `Badge` is 4 fields and `BadgeSupplyDto` is 2, all of them about the viewer, so neither is
 * picked down further.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:badges", perMinute: 60 },
  auth: "user",
  async handler({ api, user }) {
    const [badges, tasks, supply] = await Promise.all([
      api.users.getBadges(user.sub),
      api.users.getBadgeTasks(),
      api.users.getBadgeSupply(),
    ]);

    return NextResponse.json<MeBadgesResponse>({ badges, task: badgeTaskToShow(tasks), supply });
  },
  errors: { fallback: "Couldn't load your badges", forwardMessage: false },
});
