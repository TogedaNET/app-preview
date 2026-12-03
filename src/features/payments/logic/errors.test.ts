import { describe, expect, it } from "vitest";
import { friendlyPaymentError } from "./errors";

describe("friendlyPaymentError", () => {
  it("turns a host's unfinished Stripe setup into a contact-the-organizer nudge", () => {
    expect(friendlyPaymentError("No valid payment method types for this Payment Intent")).toBe(
      "This event can't take card payments right now — the organizer's payment setup isn't finished. Please reach out to the organizer before trying again.",
    );
    expect(friendlyPaymentError("invalid payment_method_types")).toContain("organizer's payment setup isn't finished");
    expect(friendlyPaymentError("The connected account isn't ready")).toBe(
      "This event isn't set up to accept payments yet. Please contact the organizer.",
    );
    expect(friendlyPaymentError("No such Stripe account")).toBe("This event isn't set up to accept payments yet. Please contact the organizer.");
  });
  it("passes anything else through", () => {
    expect(friendlyPaymentError("Your card was declined.")).toBe("Your card was declined.");
    expect(friendlyPaymentError(null)).toBeNull();
    expect(friendlyPaymentError("")).toBe("");
  });
});
