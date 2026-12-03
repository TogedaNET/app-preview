import { describe, expect, it } from "vitest";
import { paymentIntentIdFromSecret } from "./intent";

describe("paymentIntentIdFromSecret", () => {
  it("takes the text before _secret_", () => {
    expect(paymentIntentIdFromSecret("pi_123abc_secret_xyz")).toBe("pi_123abc");
  });
  it("refuses anything that isn't a PaymentIntent", () => {
    expect(paymentIntentIdFromSecret("seti_1_secret_2")).toBeNull();
    expect(paymentIntentIdFromSecret("")).toBeNull();
  });
});
