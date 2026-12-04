import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { readFresh } from "./client";
import { clubMembershipQuery } from "./clubs";

let answer: (data: unknown) => void = () => undefined;
vi.mock("~/lib/app-api/clubs", () => ({
  clubsApi: {
    getClubMembership: () =>
      new Promise((resolve) => (answer = (data) => resolve({ ok: true, status: 200, data }))),
  },
}));

describe("clubMembershipQuery", () => {
  it("survives its sheet mounting twice while it reads (React's development mode)", async () => {
    const client = new QueryClient();
    const options = clubMembershipQuery("C1");
    // The sheet's reader, then its opening read.
    const reader = new QueryObserver(client, { ...options, enabled: false });
    let stop = reader.subscribe(() => undefined);
    const read = readFresh(client, options);
    // The development-mode unmount and mount again.
    stop();
    stop = reader.subscribe(() => undefined);

    const membership = { tiers: [] };
    answer(membership);
    await expect(read).resolves.toBe(membership);
    expect(reader.getCurrentResult().data).toBe(membership);
    stop();
  });
});
