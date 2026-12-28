// UnitTests/PagedListViewModelTests.swift, case by case, against a real QueryClient and the observer
// useInfiniteQuery runs on. The paged lists keep pages in order: a refresh swaps in page 0 only when it
// arrives, a reply to a request made before a newer refresh is dropped, rows repeated across pages show
// once and a failed page keeps the list.
//
// One difference in setup: iOS's screens call refresh() for the first load; on the web the list loads
// page 0 when it mounts. `mount()` is that first load.
import { type InfiniteData, InfiniteQueryObserver, QueryClient, type QueryKey } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Page, loadNextPage, pagedListOptions, pagedListState, refreshPagedList } from "./paged-list";

type Row = { id: string };

/** Holds every request until the test answers it, so each test picks the order replies arrive in. */
class FakeServer {
  requests: { page: number; resolve: (page: Page<Row>) => void; reject: (error: Error) => void }[] = [];

  fetch = (page: number) =>
    new Promise<Page<Row>>((resolve, reject) => {
      this.requests.push({ page, resolve, reject });
    });

  async waitForRequests(count: number) {
    for (let tries = 0; this.requests.length < count && tries < 100; tries++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(this.requests.length, `expected ${count} requests`).toBe(count);
  }

  answer(index: number, rows: string[], lastPage: boolean, total?: number) {
    this.requests[index]?.resolve({
      items: rows.map((id) => ({ id })),
      lastPage,
      ...(total === undefined ? {} : { total }),
    });
  }

  fail(index: number) {
    this.requests[index]?.reject(new TypeError("Failed to fetch"));
  }
}

/** Lets the cache finish handling an answer. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let server: FakeServer;
let client: QueryClient;
let observer: InfiniteQueryObserver<Page<Row>, Error, InfiniteData<Page<Row>, number>, QueryKey, number>;
let unsubscribe: () => void;

const config = () => ({ key: ["test", "paged"], fetchPage: (page: number) => server.fetch(page), id: (row: Row) => row.id, size: 2 });
const result = () => observer.getCurrentResult();
const state = () => pagedListState(result(), (row: Row) => row.id);
const ids = () => state().items.map((row) => row.id);
const refresh = () => refreshPagedList(client, config());
const next = () => loadNextPage(result());

/** The list appears: page 0 loads. */
function mount() {
  observer = new InfiniteQueryObserver(client, pagedListOptions(config()));
  unsubscribe = observer.subscribe(() => undefined);
}

async function loadFirstPage(rows: string[], lastPage = false) {
  mount();
  await server.waitForRequests(1);
  server.answer(0, rows, lastPage);
  await settle();
}

beforeEach(() => {
  server = new FakeServer();
  client = new QueryClient();
});

afterEach(() => {
  unsubscribe();
  client.clear();
});

describe("paging", () => {
  it("appends next pages in order until the last page", async () => {
    mount();
    expect(state().hasLoaded).toBe(false);
    await server.waitForRequests(1);
    server.answer(0, ["a", "b"], false);
    await settle();
    expect(ids()).toEqual(["a", "b"]);
    expect(state().hasLoaded).toBe(true);
    expect(state().lastPage).toBe(false);

    const loading = next();
    await server.waitForRequests(2);
    expect(server.requests[1]?.page).toBe(1);
    server.answer(1, ["c"], true);
    await loading;

    expect(ids()).toEqual(["a", "b", "c"]);
    expect(state().lastPage).toBe(true);

    await next();
    await settle();
    expect(server.requests.length, "no request after the last page").toBe(2);
  });

  it("shows rows repeated across pages once", async () => {
    await loadFirstPage(["a", "b"]);

    const loading = next();
    await server.waitForRequests(2);
    server.answer(1, ["b", "c"], true);
    await loading;

    expect(ids()).toEqual(["a", "b", "c"]);
  });
});

describe("refresh", () => {
  it("keeps the rows until page 0 arrives", async () => {
    await loadFirstPage(["a", "b"]);

    const refreshing = refresh();
    await server.waitForRequests(2);
    expect(server.requests[1]?.page).toBe(0);
    expect(ids(), "no empty list while the refresh is loading").toEqual(["a", "b"]);

    server.answer(1, ["x", "y"], true);
    await refreshing;
    expect(ids()).toEqual(["x", "y"]);
    expect(state().lastPage).toBe(true);
  });

  // Web-only: the cache would refetch every loaded page; iOS refreshes page 0 alone.
  it("refreshes page 0 alone when several pages are loaded, then pages on from 1", async () => {
    await loadFirstPage(["a", "b"]);
    const loading = next();
    await server.waitForRequests(2);
    server.answer(1, ["c", "d"], false);
    await loading;
    expect(ids()).toEqual(["a", "b", "c", "d"]);

    const refreshing = refresh();
    await server.waitForRequests(3);
    expect(server.requests[2]?.page).toBe(0);
    server.answer(2, ["x", "y"], false);
    await refreshing;
    await settle();
    expect(server.requests.length, "only page 0").toBe(3);
    expect(ids()).toEqual(["x", "y"]);

    const after = next();
    await server.waitForRequests(4);
    expect(server.requests[3]?.page).toBe(1);
    server.answer(3, ["z"], true);
    await after;
    expect(ids()).toEqual(["x", "y", "z"]);
  });

  // The reported bug: a next page still loading when the user pulled to refresh came back into the
  // fresh list, putting an old page first and moving the page counter past page 1.
  it("drops a next page requested before a refresh", async () => {
    await loadFirstPage(["a", "b"]);

    const stale = next();
    await server.waitForRequests(2);
    const refreshing = refresh();
    await server.waitForRequests(3);

    server.answer(1, ["c", "d"], false);
    await stale;
    server.answer(2, ["a2", "b2"], false);
    await refreshing;

    expect(ids()).toEqual(["a2", "b2"]);
    expect(state().pageLoadFailed).toBe(false);

    const loading = next();
    await server.waitForRequests(4);
    expect(server.requests[3]?.page, "paging starts over after the refresh").toBe(1);
    server.answer(3, ["c2"], true);
    await loading;
    expect(ids()).toEqual(["a2", "b2", "c2"]);
  });

  it("drops a stale page answered after the refresh", async () => {
    await loadFirstPage(["a", "b"]);

    const stale = next();
    await server.waitForRequests(2);
    const refreshing = refresh();
    await server.waitForRequests(3);

    server.answer(2, ["a2", "b2"], false);
    await refreshing;
    server.answer(1, ["c", "d"], false);
    await stale;
    await settle();

    expect(ids()).toEqual(["a2", "b2"]);
  });

  it("lets the latest of two refreshes win even when the earlier answers last", async () => {
    mount();
    await server.waitForRequests(1);
    const first = refresh();
    await server.waitForRequests(2);
    const second = refresh();
    await server.waitForRequests(3);

    server.answer(2, ["new"], true);
    await second;
    server.answer(1, ["old"], false);
    server.answer(0, ["older"], false);
    await first;
    await settle();

    expect(ids()).toEqual(["new"]);
    expect(state().lastPage).toBe(true);
  });
});

// Ticket 3.4: the server's own count, for a screen that prints it ("N banned").
describe("the total", () => {
  it("is null for a list whose pages don't carry one", async () => {
    await loadFirstPage(["a", "b"]);
    expect(state().total).toBeNull();
  });

  it("is the newest page's, so a corrected count wins over an older one", async () => {
    mount();
    await server.waitForRequests(1);
    server.answer(0, ["a", "b"], false, 5);
    await settle();
    expect(state().total).toBe(5);

    const loading = next();
    await server.waitForRequests(2);
    server.answer(1, ["c"], true, 4);
    await loading;
    expect(state().total).toBe(4);
  });

  it("is null before the first page arrives", () => {
    mount();
    expect(state().total).toBeNull();
  });
});

describe("failures", () => {
  it("reports a failed first load as a failure, not as an empty list", async () => {
    mount();
    await server.waitForRequests(1);
    server.fail(0);
    await settle();

    expect(state().items).toEqual([]);
    expect(state().hasLoaded).toBe(true);
    expect(state().loadFailed, "a failure is not 'there are none'").toBe(true);
    expect(server.requests.length, "no automatic retry").toBe(1);
  });

  it("does not call an empty answer a failure", async () => {
    await loadFirstPage([]);

    expect(state().items).toEqual([]);
    expect(state().hasLoaded).toBe(true);
    expect(state().loadFailed).toBe(false);
  });

  it("keeps loadFailed false while rows are on screen and a later page failed", async () => {
    await loadFirstPage(["a", "b"]);
    void next();
    await server.waitForRequests(2);
    server.fail(1);
    await settle();

    expect(state().pageLoadFailed).toBe(true);
    expect(state().loadFailed, "the rows are still there").toBe(false);
  });

  it("keeps the rows after a failed refresh", async () => {
    await loadFirstPage(["a", "b"]);

    const refreshing = refresh();
    await server.waitForRequests(2);
    server.fail(1);
    await refreshing;

    expect(ids()).toEqual(["a", "b"]);
  });

  it("keeps the list after a failed next page and stops load-on-appear", async () => {
    await loadFirstPage(["a", "b"]);

    const loading = next();
    await server.waitForRequests(2);
    server.fail(1);
    await loading;

    expect(ids()).toEqual(["a", "b"]);
    expect(state().pageLoadFailed).toBe(true);
    expect(state().isLoadingPage).toBe(false);

    const retry = next();
    await server.waitForRequests(3);
    expect(server.requests[2]?.page, "the retry asks for the same page").toBe(1);
    server.answer(2, ["c"], true);
    await retry;
    expect(ids()).toEqual(["a", "b", "c"]);
    expect(state().pageLoadFailed).toBe(false);
  });
});

// Ticket 2.1: the events feed sorts by TRENDING, which reorders rows between pages, so a page can
// arrive holding nothing but rows already on screen. Nothing new appears and no end-of-list trigger
// fires, so the feed has to be told and load the next page itself.
describe("a page of rows already on the list", () => {
  it("is reported once it arrives, and not before", async () => {
    await loadFirstPage(["a", "b"]);
    expect(state().duplicatePage, "the first page cannot repeat anything").toBe(false);

    const loading = next();
    await server.waitForRequests(2);
    expect(state().duplicatePage, "nothing is claimed while the page is still loading").toBe(false);
    server.answer(1, ["a", "b"], false);
    await loading;

    expect(ids()).toEqual(["a", "b"]);
    expect(state().duplicatePage).toBe(true);
  });

  it("is not claimed for a page that was simply empty", async () => {
    await loadFirstPage(["a", "b"]);

    const loading = next();
    await server.waitForRequests(2);
    server.answer(1, [], false);
    await loading;

    expect(state().duplicatePage).toBe(false);
  });

  it("is not claimed when the page brought even one new row", async () => {
    await loadFirstPage(["a", "b"]);

    const loading = next();
    await server.waitForRequests(2);
    server.answer(1, ["a", "c"], false);
    await loading;

    expect(ids()).toEqual(["a", "b", "c"]);
    expect(state().duplicatePage).toBe(false);
  });

  it("stops being claimed once the next page brings something new", async () => {
    await loadFirstPage(["a", "b"]);

    const repeated = next();
    await server.waitForRequests(2);
    server.answer(1, ["a", "b"], false);
    await repeated;
    expect(state().duplicatePage).toBe(true);

    const loading = next();
    await server.waitForRequests(3);
    server.answer(2, ["c"], true);
    await loading;

    expect(ids()).toEqual(["a", "b", "c"]);
    expect(state().duplicatePage).toBe(false);
  });

  it("a repeated last page is still the last page, so nothing more is asked for", async () => {
    await loadFirstPage(["a", "b"]);

    const loading = next();
    await server.waitForRequests(2);
    server.answer(1, ["a"], true);
    await loading;

    expect(state().duplicatePage).toBe(true);
    expect(state().lastPage).toBe(true);
    await next();
    expect(server.requests.length, "the last page ends the list whatever it held").toBe(2);
  });
});
