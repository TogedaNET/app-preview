import { describe, expect, it } from "vitest";
import { holdExpired, paymentIntentIdFromSecret } from "./hold";

describe("paymentIntentIdFromSecret", () => {
  it("takes the text before _secret_", () => {
    expect(paymentIntentIdFromSecret("pi_123abc_secret_xyz")).toBe("pi_123abc");
  });
  it("refuses anything that isn't a PaymentIntent", () => {
    expect(paymentIntentIdFromSecret("seti_1_secret_2")).toBeNull();
    expect(paymentIntentIdFromSecret("")).toBeNull();
  });
});

describe("holdExpired", () => {
  const start = 1_000_000;
  it("expires at exactly 5 minutes", () => {
    expect(holdExpired(start, start + 5 * 60_000 - 1)).toBe(false);
    expect(holdExpired(start, start + 5 * 60_000)).toBe(true);
  });
});
