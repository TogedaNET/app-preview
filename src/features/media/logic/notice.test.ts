import { describe, expect, it } from "vitest";
import { pickNotice } from "./notice";

const none = { tooLarge: 0, unusable: 0, usable: 0, dropped: 0, room: 0 };

describe("pickNotice", () => {
  it("says nothing when every file went through", () => {
    expect(pickNotice({ ...none, usable: 3 })).toBeNull();
  });

  it("reports a file over the size limit before anything else", () => {
    expect(pickNotice({ ...none, tooLarge: 1, usable: 2, dropped: 1, room: 1 })).toEqual({
      tone: "error",
      text: "That photo is over 10 MB. Please pick a smaller one.",
    });
  });

  it("stays quiet about an unreadable file when others survived", () => {
    expect(pickNotice({ ...none, unusable: 1, usable: 2 })).toBeNull();
  });

  it("reports an unreadable file when nothing survived", () => {
    expect(pickNotice({ ...none, unusable: 1, usable: 0 })).toEqual({
      tone: "error",
      text: "That file isn't an image we can use.",
    });
  });

  it("says how much room was left when files were dropped", () => {
    expect(pickNotice({ ...none, usable: 2, dropped: 3, room: 2 })).toEqual({
      tone: "info",
      text: "Only 2 more photos fit.",
    });
    expect(pickNotice({ ...none, usable: 1, dropped: 1, room: 1 })?.text).toBe("Only 1 more photo fits.");
  });
});
