import { describe, expect, it } from "vitest";
import { createMemoryStore } from "./rate-limit";

const MINUTE = 60_000;

function clock(start = 1_000_000) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe("createMemoryStore", () => {
  it("counts up to the limit, then refuses", async () => {
    const store = createMemoryStore(clock().now);
    const answers = [];
    for (let i = 0; i < 4; i++) answers.push(await store.hit("k", 3, MINUTE));
    expect(answers).toEqual([true, true, true, false]);
  });

  it("keeps keys apart", async () => {
    const store = createMemoryStore(clock().now);
    expect(await store.hit("a", 1, MINUTE)).toBe(true);
    expect(await store.hit("a", 1, MINUTE)).toBe(false);
    expect(await store.hit("b", 1, MINUTE)).toBe(true);
  });

  it("frees a slot once the oldest hit leaves the window", async () => {
    const c = clock();
    const store = createMemoryStore(c.now);
    expect(await store.hit("k", 2, MINUTE)).toBe(true);
    c.advance(30_000);
    expect(await store.hit("k", 2, MINUTE)).toBe(true);
    expect(await store.hit("k", 2, MINUTE)).toBe(false);
    c.advance(30_001); // the first hit is now older than a minute
    expect(await store.hit("k", 2, MINUTE)).toBe(true);
    expect(await store.hit("k", 2, MINUTE)).toBe(false);
  });

  it("doesn't count a refused hit", async () => {
    const c = clock();
    const store = createMemoryStore(c.now);
    expect(await store.hit("k", 1, MINUTE)).toBe(true);
    c.advance(59_000);
    expect(await store.hit("k", 1, MINUTE)).toBe(false); // refused, so it doesn't extend the window
    c.advance(1_001);
    expect(await store.hit("k", 1, MINUTE)).toBe(true);
  });

  it("forgets idle keys on its sweep and starts them fresh", async () => {
    const c = clock();
    const store = createMemoryStore(c.now);
    expect(await store.hit("old", 1, MINUTE)).toBe(true);
    c.advance(6 * MINUTE);
    expect(await store.hit("other", 1, MINUTE)).toBe(true); // runs the sweep
    expect(await store.hit("old", 1, MINUTE)).toBe(true);
  });
});
