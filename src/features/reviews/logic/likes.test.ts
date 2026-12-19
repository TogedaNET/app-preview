import { describe, expect, it } from "vitest";
import { isLiked, likeComment, likesToSubmit, setLikeComment, toggleLike } from "./likes";

const ME = "me";

describe("toggleLike (RateParticipantsView.swift:302-335)", () => {
  it("adds a like with an empty comment", () => {
    expect(toggleLike([], "a", ME)).toEqual([{ userId: "a", comment: "" }]);
  });

  it("removes the like on a second press", () => {
    const liked = toggleLike([], "a", ME);
    expect(toggleLike(liked, "a", ME)).toEqual([]);
  });

  it("throws away the comment with the like (`:312`)", () => {
    const liked = setLikeComment(toggleLike([], "a", ME), "a", "You were great");
    const unliked = toggleLike(liked, "a", ME);
    const again = toggleLike(unliked, "a", ME);

    expect(likeComment(again, "a")).toBe("");
  });

  it("leaves the other likes alone", () => {
    const two = toggleLike(toggleLike([], "a", ME), "b", ME);
    expect(toggleLike(two, "a", ME)).toEqual([{ userId: "b", comment: "" }]);
  });

  it("never lets a person like themselves (`:61-63`)", () => {
    expect(toggleLike([], ME, ME)).toEqual([]);
  });

  it("does not mutate the list it was given", () => {
    const before = [{ userId: "a", comment: "" }];
    toggleLike(before, "b", ME);
    expect(before).toEqual([{ userId: "a", comment: "" }]);
  });
});

describe("the comment belongs to the like (SPEC rule 8)", () => {
  it("keeps a comment while the person stays liked", () => {
    const likes = setLikeComment(toggleLike([], "a", ME), "a", "Thanks for the lift");
    expect(likeComment(likes, "a")).toBe("Thanks for the lift");
    expect(isLiked(likes, "a")).toBe(true);
  });

  it("goes nowhere for somebody who is not liked (`:241`)", () => {
    expect(setLikeComment([], "a", "hello")).toEqual([]);
    expect(likeComment([], "a")).toBe("");
  });
});

describe("likesToSubmit", () => {
  it("leaves an empty comment out rather than sending \"\"", () => {
    expect(likesToSubmit([{ userId: "a", comment: "   " }])).toEqual([{ userId: "a" }]);
  });

  it("trims a real comment", () => {
    expect(likesToSubmit([{ userId: "a", comment: "  nice  " }])).toEqual([
      { userId: "a", comment: "nice" },
    ]);
  });

  it("keeps the order the likes were given in", () => {
    const likes = [
      { userId: "a", comment: "" },
      { userId: "b", comment: "x" },
    ];
    expect(likesToSubmit(likes).map((like) => like.userId)).toEqual(["a", "b"]);
  });
});
