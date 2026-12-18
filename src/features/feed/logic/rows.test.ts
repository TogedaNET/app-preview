// SPEC Adaptation A6: the bookmark answers at once, by flipping the row already on screen.
import { describe, expect, it } from "vitest";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import type { FeedEvent } from "~/lib/app-api/types/feed";
import type { Page } from "~/lib/query/paged-list";
import { applyClubStatus, applyEventChange, toggleSaved } from "./rows";

type Row = { id: string; savedByCurrentUser: boolean };

const pages = (): Page<Row>[] => [
  { items: [{ id: "a", savedByCurrentUser: false }, { id: "b", savedByCurrentUser: true }], lastPage: false },
  { items: [{ id: "c", savedByCurrentUser: false }], lastPage: true },
];

const saved = (list: Page<Row>[]) => list.flatMap((page) => page.items).map((row) => `${row.id}:${row.savedByCurrentUser}`);

describe("flipping one card's bookmark", () => {
  it("changes that row and no other, on whichever page it sits", () => {
    expect(saved(toggleSaved(pages(), "a", true))).toEqual(["a:true", "b:true", "c:false"]);
    expect(saved(toggleSaved(pages(), "c", true))).toEqual(["a:false", "b:true", "c:true"]);
  });

  it("unsaves the same way", () => {
    expect(saved(toggleSaved(pages(), "b", false))).toEqual(["a:false", "b:false", "c:false"]);
  });

  it("leaves a page it did not touch exactly as it was, so only one card re-renders", () => {
    const before = pages();
    const after = toggleSaved(before, "a", true);
    expect(after[1]).toBe(before[1]);
    expect(after[0]?.items[1]).toBe(before[0]?.items[1]);
  });

  it("changes nothing for an id that is no longer in the pages", () => {
    const before = pages();
    const after = toggleSaved(before, "gone", true);
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
  });
});

// SPEC rule 15: the card a sheet was opened from follows what the sheet learned.
describe("telling a card what its sheet learned", () => {
  type EventRow = Pick<FeedEvent, "id" | "currentUserStatus" | "participantsCount" | "status">;

  const eventPages = (): Page<EventRow>[] => [
    {
      items: [
        { id: "a", currentUserStatus: "NOT_PARTICIPATING", participantsCount: 4, status: "NOT_STARTED" },
        { id: "b", currentUserStatus: "NOT_PARTICIPATING", participantsCount: 9, status: "NOT_STARTED" },
      ],
      lastPage: true,
    },
  ];

  it("updates where the viewer stands and how many are going, on that row alone", () => {
    const rows = applyEventChange(eventPages(), {
      id: "a",
      currentUserStatus: "PARTICIPATING",
      participantsCount: 5,
      status: "NOT_STARTED",
    }).flatMap((page) => page.items);

    expect(rows[0]).toMatchObject({ id: "a", currentUserStatus: "PARTICIPATING", participantsCount: 5 });
    expect(rows[1]).toMatchObject({ id: "b", currentUserStatus: "NOT_PARTICIPATING", participantsCount: 9 });
  });

  it("changes nothing for an event that has left the pages", () => {
    const before = eventPages();
    expect(applyEventChange(before, {
      id: "gone",
      currentUserStatus: "PARTICIPATING",
      participantsCount: 1,
      status: "NOT_STARTED",
    })[0]).toBe(before[0]);
  });

  it("puts a club's fresh standing on its card", () => {
    const status: ClubStatusResponse = {
      currentUserStatus: "PARTICIPATING",
      currentUserRole: "MEMBER",
      hasTiers: true,
      askToJoin: false,
      bannedForCurrentUser: false,
      subscriptionTierId: "T1",
      subscriptionTierName: "VIP",
      subscriptionStatus: "ACTIVE",
      isOwner: false,
      membersCount: 121,
    };
    const pages: Page<{ id: string; status: ClubStatusResponse; hasTiers: boolean; membersCount: number }>[] = [
      {
        items: [
          {
            id: "CL1",
            status: { ...status, currentUserStatus: "NOT_PARTICIPATING", hasTiers: false, membersCount: 120 },
            hasTiers: false,
            membersCount: 120,
          },
        ],
        lastPage: true,
      },
    ];

    const row = applyClubStatus(pages, "CL1", status).flatMap((page) => page.items)[0];

    expect(row?.status.currentUserStatus).toBe("PARTICIPATING");
    expect(row?.hasTiers).toBe(true);
    expect(row?.membersCount).toBe(121);
  });
});
