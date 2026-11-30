import { describe, expect, it } from "vitest";
import {
  cartSaleEnd,
  joinNames,
  saleCountdownText,
  saleDeadline,
  saleEndLabel,
  saleEndNotice,
  saleEndTimeText,
} from "./sale-deadline";

// Local-time constructors, so these pass in any time zone.
const now = new Date(2026, 10, 30, 12, 0, 0);
const plus = (s: number) => new Date(now.getTime() + s * 1000);

describe("saleDeadline", () => {
  it("has the iOS boundaries", () => {
    expect(saleDeadline(plus(0), now)).toBe("passed");
    expect(saleDeadline(plus(-5), now)).toBe("passed");
    expect(saleDeadline(plus(1), now)).toBe("finalHour");
    expect(saleDeadline(plus(3599), now)).toBe("finalHour");
    expect(saleDeadline(plus(3600), now)).toBe("soon");
    expect(saleDeadline(plus(259_200), now)).toBe("soon");
    expect(saleDeadline(plus(259_201), now)).toBe("later");
    expect(saleDeadline(null, now)).toBeNull();
  });
});

describe("saleCountdownText", () => {
  it("formats each range", () => {
    expect(saleCountdownText(plus(2530), now)).toBe("42:10");
    expect(saleCountdownText(plus(5), now)).toBe("0:05");
    expect(saleCountdownText(plus(0), now)).toBe("0:00");
    expect(saleCountdownText(plus(-10), now)).toBe("0:00");
    expect(saleCountdownText(plus(3600), now)).toBe("1h");
    expect(saleCountdownText(plus(18_720), now)).toBe("5h 12m");
    expect(saleCountdownText(plus(86_400), now)).toBe("1d");
    expect(saleCountdownText(plus(187_200), now)).toBe("2d 4h");
    expect(saleCountdownText(plus(172_800), now)).toBe("2d");
  });
});

describe("saleEndLabel", () => {
  it("shows the date while far off, then a countdown, then Sales ended", () => {
    expect(saleEndLabel(new Date(2026, 11, 12, 18, 0), now)).toEqual({ text: "On sale until 12 Dec", deadline: "later" });
    expect(saleEndLabel(plus(187_200), now)).toEqual({ text: "Sales end in 2d 4h", deadline: "soon" });
    expect(saleEndLabel(plus(2530), now)).toEqual({ text: "Sales end in 42:10", deadline: "finalHour" });
    expect(saleEndLabel(plus(-1), now)).toEqual({ text: "Sales ended", deadline: "passed" });
  });
});

describe("names and times", () => {
  it("joins names like ListFormatter", () => {
    expect(joinNames(["VIP"])).toBe("VIP");
    expect(joinNames(["VIP", "Standard"])).toBe("VIP and Standard");
    expect(joinNames(["A", "B", "C"])).toBe("A, B and C");
  });
  it("says today, tomorrow or the weekday", () => {
    expect(saleEndTimeText(new Date(2026, 10, 30, 18, 0), now)).toBe("today at 18:00");
    expect(saleEndTimeText(new Date(2026, 11, 1, 9, 5), now)).toBe("tomorrow at 09:05");
    expect(saleEndTimeText(new Date(2026, 11, 4, 18, 0), now)).toBe("on Fri, 4 Dec at 18:00");
  });
});

describe("saleEndNotice", () => {
  const ends = (s: number) => plus(s).toISOString();
  it("uses the earliest end and only its tickets", () => {
    const cart = [
      { name: "VIP", salesEndDate: ends(7200) },
      { name: "Standard", salesEndDate: ends(7200) },
      { name: "Late", salesEndDate: ends(100_000) },
      { name: "Open" },
    ];
    expect(cartSaleEnd(cart)?.names).toEqual(["VIP", "Standard"]);
    const notice = saleEndNotice(cart, now);
    expect(notice?.countdown).toBe("2h");
    expect(notice?.message).toBe("**VIP and Standard** stop selling **today at 14:00**. Complete your order before then.");
  });
  it("is singular for one ticket and says when it has passed", () => {
    expect(saleEndNotice([{ name: "VIP", salesEndDate: ends(600) }], now)?.message).toContain("**VIP** stops selling");
    expect(saleEndNotice([{ name: "VIP", salesEndDate: ends(-1) }], now)).toMatchObject({
      title: "Sales have ended",
      message: "**VIP** is no longer on sale.",
    });
    expect(saleEndNotice([{ name: "A", salesEndDate: ends(-1) }, { name: "B", salesEndDate: ends(-1) }], now)?.message).toBe(
      "**A and B** are no longer on sale.",
    );
  });
  it("shows nothing when the end is more than 3 days away or there is none", () => {
    expect(saleEndNotice([{ name: "VIP", salesEndDate: ends(300_000) }], now)).toBeNull();
    expect(saleEndNotice([{ name: "VIP" }], now)).toBeNull();
  });
});
