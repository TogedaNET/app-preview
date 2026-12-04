import { describe, expect, it } from "vitest";
import { type PageMove, type PageStack, pageStackReducer } from "./usePageStack";

type P = { kind: string };
const pages = (...kinds: string[]): [P, ...P[]] => {
  const [first = "start", ...rest] = kinds;
  return [{ kind: first }, ...rest.map((kind) => ({ kind }))];
};
const state = (kinds: string[], journey: string[] = []): PageStack<P, string> => ({ stack: pages(...kinds), journey });
const run = (s: PageStack<P, string>, move: PageMove<P, string>) => pageStackReducer(s, move);
const kinds = (s: PageStack<P, string>) => s.stack.map((p) => p.kind);

describe("pageStackReducer", () => {
  it("pushes a page on top", () => {
    expect(kinds(run(state(["tiers"]), { type: "push", page: { kind: "review" } }))).toEqual(["tiers", "review"]);
  });

  it("goes back one page and never past the first", () => {
    expect(kinds(run(state(["tiers", "review"]), { type: "back" }))).toEqual(["tiers"]);
    const single = state(["tiers"]);
    expect(run(single, { type: "back" })).toBe(single);
  });

  it("starts over, with a new journey only when given", () => {
    const s = state(["tiers", "review"], ["tiers", "review"]);
    const kept = run(s, { type: "replaceAll", page: { kind: "result" } });
    expect(kinds(kept)).toEqual(["result"]);
    expect(kept.journey).toEqual(["tiers", "review"]);
    expect(run(s, { type: "replaceAll", page: { kind: "request" }, journey: ["request"] }).journey).toEqual(["request"]);
  });

  it("pops back to the first page of a kind, or to that page alone", () => {
    expect(kinds(run(state(["manager", "managerCheckout", "updateCard"]), { type: "popTo", page: { kind: "manager" } }))).toEqual(["manager"]);
    expect(kinds(run(state(["a", "manager", "b"]), { type: "popTo", page: { kind: "manager" } }))).toEqual(["a", "manager"]);
    expect(kinds(run(state(["managerCheckout"]), { type: "popTo", page: { kind: "manager" } }))).toEqual(["manager"]);
  });

  it("drops the top page only when it is of the kind", () => {
    expect(kinds(run(state(["checkout", "payment"]), { type: "popIf", kind: "payment" }))).toEqual(["checkout"]);
    const s = state(["checkout"]);
    expect(run(s, { type: "popIf", kind: "payment" })).toBe(s);
    expect(run(state(["payment"]), { type: "popIf", kind: "payment" }).stack).toHaveLength(1);
  });

  it("updates the journey from the current one", () => {
    const s = state(["tickets"], ["tiers", "review", "tickets"]);
    expect(run(s, { type: "journey", journey: (j) => [...j.slice(0, 2), "checkout"] }).journey).toEqual(["tiers", "review", "checkout"]);
  });
});
