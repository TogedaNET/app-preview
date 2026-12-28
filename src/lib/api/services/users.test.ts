import { describe, expect, it } from "vitest";
import { pageableQuery } from "./users";

// The spec types this operation's paging as one `pageable` object, but the backend is Spring, which
// resolves a Pageable from bare `page` and `size`. The default serializer sends
// `pageable[page]=0&pageable[size]=15`, naming nothing the backend looks for, and the profile's
// events strip and the feed's "Your next events" rail both answered 400 because of it.
describe("pageableQuery", () => {
  it("writes what the backend reads", () => {
    expect(pageableQuery({ page: 0, size: 15 })).toBe("page=0&size=15");
  });

  it("never nests the object", () => {
    expect(pageableQuery({ page: 2, size: 15 })).not.toContain("pageable");
  });

  it("leaves out what was not asked for", () => {
    expect(pageableQuery({ size: 15 })).toBe("size=15");
    expect(pageableQuery({})).toBe("");
  });

  it("carries every sort", () => {
    expect(pageableQuery({ page: 0, size: 5, sort: ["startTime,asc", "id,desc"] })).toBe(
      "page=0&size=5&sort=startTime%2Casc&sort=id%2Cdesc",
    );
  });
});
