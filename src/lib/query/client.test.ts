import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { AppApiError } from "~/lib/app-api/errors";
import { emptyCache, makeQueryClient, readEmptiedAgain, readFresh, shouldRetry, tabQueryClient } from "./client";

describe("shouldRetry", () => {
  it("retries a network error or a 5xx once", () => {
    expect(shouldRetry(0, new TypeError("Failed to fetch"))).toBe(true);
    expect(shouldRetry(0, new AppApiError(502, {}))).toBe(true);
    expect(shouldRetry(0, new AppApiError(500, {}))).toBe(true);
    expect(shouldRetry(1, new TypeError("Failed to fetch"))).toBe(false);
    expect(shouldRetry(1, new AppApiError(502, {}))).toBe(false);
  });
  it("never retries a 4xx, a blocked account included", () => {
    expect(shouldRetry(0, new AppApiError(404, {}))).toBe(false);
    expect(shouldRetry(0, new AppApiError(400, { error: "Bad" }))).toBe(false);
    expect(shouldRetry(0, new AppApiError(403, { code: "ACCOUNT_BANNED", caseId: "c1" }))).toBe(false);
  });
});

describe("makeQueryClient", () => {
  it("has ARCHITECTURE §5's defaults: 30 s fresh, refresh on focus, writes never retried", () => {
    const { queries, mutations } = makeQueryClient().getDefaultOptions();
    expect(queries?.staleTime).toBe(30_000);
    expect(queries?.refetchOnWindowFocus).toBe(true);
    expect(queries?.retry).toBe(shouldRetry);
    expect(mutations?.retry).toBe(false);
  });
  it("doesn't retry on the server: the browser reads again", () => {
    expect(makeQueryClient({ server: true }).getDefaultOptions().queries?.retry).toBe(false);
  });
});

describe("tabQueryClient", () => {
  it("keeps one client for the tab and empties it when the session changes", () => {
    const first = tabQueryClient("user-1:0");
    expect(tabQueryClient("user-1:0")).toBe(first);
    first.setQueryData(["events", "E1", "status"], { secret: true });

    // Every useQuery keeps the client it started with, so the client itself never changes.
    const next = tabQueryClient(null);
    expect(next).toBe(first);
    expect(next.getQueryData(["events", "E1", "status"])).toBeUndefined();
  });
});

describe("emptyCache", () => {
  it("empties an entry something reads in place, and removes the rest", async () => {
    const client = new QueryClient();
    client.setQueryData(["shown"], "A's status");
    client.setQueryData(["unused"], "A's tickets");
    const observer = new QueryObserver(client, { queryKey: ["shown"], queryFn: () => "B's status", enabled: false });
    const seen: unknown[] = [];
    const unsubscribe = observer.subscribe((result) => seen.push(result.data));
    const before = client.getQueryCache().find({ queryKey: ["shown"] });

    emptyCache(client);

    expect(client.getQueryCache().find({ queryKey: ["unused"] })).toBeUndefined();
    expect(client.getQueryCache().find({ queryKey: ["shown"] })).toBe(before);
    expect(client.getQueryData(["shown"])).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen.at(-1), "what shows it hears that it's gone").toBeUndefined();
    unsubscribe();
  });
});

describe("readEmptiedAgain", () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("reads again what is still shown and enabled after the cache was emptied (signed in again)", async () => {
    const client = new QueryClient();
    let profile = "A's profile";
    const queryFn = vi.fn(() => profile);
    const observer = new QueryObserver(client, { queryKey: ["users", "me"], queryFn });
    const unsubscribe = observer.subscribe(() => undefined);
    await tick();
    expect(client.getQueryData(["users", "me"])).toBe("A's profile");

    profile = "the saved profile";
    emptyCache(client);
    await tick();
    expect(observer.getCurrentResult().status, "nothing reads it again on its own").toBe("pending");
    expect(observer.getCurrentResult().fetchStatus).toBe("idle");

    await readEmptiedAgain(client);
    expect(client.getQueryData(["users", "me"])).toBe("the saved profile");
    expect(queryFn).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("leaves a reader the change turned off, and one already reading, alone", async () => {
    const client = new QueryClient();
    const offFn = vi.fn(() => "status");
    const off = new QueryObserver(client, { queryKey: ["events", "E1", "status"], queryFn: offFn, enabled: false });
    let finish: (value: string) => void = () => undefined;
    const readingFn = vi.fn(() => new Promise<string>((resolve) => (finish = resolve)));
    const reading = new QueryObserver(client, { queryKey: ["clubs", "C1", "status"], queryFn: readingFn });
    const unsubscribeOff = off.subscribe(() => undefined);
    const unsubscribeReading = reading.subscribe(() => undefined);

    await readEmptiedAgain(client);
    finish("member");
    await tick();

    expect(offFn).not.toHaveBeenCalled();
    expect(readingFn).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(["clubs", "C1", "status"])).toBe("member");
    unsubscribeOff();
    unsubscribeReading();
  });
});

describe("readFresh", () => {
  const deferred = <T,>() => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>((r) => (resolve = r));
    return { promise, resolve };
  };

  it("lets a read already on its way land, then asks again", async () => {
    const client = new QueryClient();
    const answers = [deferred<string>(), deferred<string>()];
    let calls = 0;
    const options = { queryKey: ["events", "E1", "status"], queryFn: () => answers[calls++]?.promise ?? Promise.resolve("?") };

    // A refresh started before the change (the tab came back)…
    void client.query({ ...options, staleTime: 0 });
    await Promise.resolve();
    // …then the read after the change.
    const fresh = readFresh(client, options);
    answers[0]?.resolve("before the change");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls).toBe(2);
    answers[1]?.resolve("after the change");
    expect(await fresh).toBe("after the change");
  });

  it("tries once", async () => {
    const client = makeQueryClient();
    let calls = 0;
    const read = readFresh(client, {
      queryKey: ["clubs", "C1", "status"],
      queryFn: () => {
        calls += 1;
        return Promise.reject(new AppApiError(502, {}));
      },
    });
    await expect(read).rejects.toBeInstanceOf(AppApiError);
    expect(calls).toBe(1);
  });
});
