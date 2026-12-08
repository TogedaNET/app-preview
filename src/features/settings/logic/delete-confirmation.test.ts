import { describe, expect, it } from "vitest";
import { blocksDeletion, deletePhrase, isDeleteConfirmed } from "./delete-confirmation";

// iOS has no UnitTests for this screen; the cases come from the spec and the Swift source.
describe("the delete phrase", () => {
  it("is the first name and Delete", () => {
    expect(deletePhrase("Martin")).toBe("Martin Delete");
  });

  it("accepts the exact phrase", () => {
    expect(isDeleteConfirmed("Martin Delete", "Martin")).toBe(true);
  });

  it("is case-sensitive, as iOS's comparison is", () => {
    expect(isDeleteConfirmed("martin delete", "Martin")).toBe(false);
    expect(isDeleteConfirmed("Martin delete", "Martin")).toBe(false);
    expect(isDeleteConfirmed("MARTIN DELETE", "Martin")).toBe(false);
  });

  it("does not trim, as iOS doesn't", () => {
    expect(isDeleteConfirmed("Martin Delete ", "Martin")).toBe(false);
    expect(isDeleteConfirmed(" Martin Delete", "Martin")).toBe(false);
  });

  it("refuses an empty box, the name alone and the word alone", () => {
    expect(isDeleteConfirmed("", "Martin")).toBe(false);
    expect(isDeleteConfirmed("Martin", "Martin")).toBe(false);
    expect(isDeleteConfirmed("Delete", "Martin")).toBe(false);
  });

  it("works for a first name that has a space in it", () => {
    expect(deletePhrase("Mary Jane")).toBe("Mary Jane Delete");
    expect(isDeleteConfirmed("Mary Jane Delete", "Mary Jane")).toBe(true);
    expect(isDeleteConfirmed("Mary Delete", "Mary Jane")).toBe(false);
  });
});

describe("hasPaidPosts", () => {
  it("blocks only on the exact lowercase true, as Swift's Bool(_:) does", () => {
    expect(blocksDeletion("true")).toBe(true);
    expect(blocksDeletion("false")).toBe(false);
    expect(blocksDeletion("TRUE")).toBe(false);
    expect(blocksDeletion("True")).toBe(false);
    expect(blocksDeletion("")).toBe(false);
    expect(blocksDeletion("1")).toBe(false);
    expect(blocksDeletion("yes")).toBe(false);
  });
});
