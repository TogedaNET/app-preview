import { describe, expect, it } from "vitest";
import {
  emailSubscriptionFor,
  parseEmailSubscriptionChoice,
  serializeEmailSubscriptionChoice,
} from "./email-subscription";

// Ported from iOS `UnitTests/EmailSubscriptionChoiceTests.swift` (commit 86c803e), case for case.
// iOS stores a keychain item keyed `emailSubscription.<userId>`; the web stores the same pair in an
// httpOnly cookie. Same inputs, same outputs. The iOS header states the rule these four enforce:
// "The Register screen's email-updates checkbox reaches the new profile only for the account that
// made it. Anything else (no choice, another account's choice, no signed-in user) is unsubscribed,
// because pre-ticked or carried-over consent isn't consent."

const userA = "email-choice-test-a";
const userB = "email-choice-test-b";

/** iOS `EmailSubscriptionChoice.save(_:userId:)` then `load(userId:)`, through the cookie value. */
const saveThenLoad = (subscribed: boolean, savedFor: string, readFor: string | null) =>
  emailSubscriptionFor(
    parseEmailSubscriptionChoice(
      serializeEmailSubscriptionChoice({ userId: savedFor, subscribed }),
    ),
    readFor,
  );

describe("EmailSubscriptionChoiceTests (iOS UnitTests/EmailSubscriptionChoiceTests.swift)", () => {
  it("testNoChoiceIsUnsubscribed", () => {
    // XCTAssertFalse(load(userId: userA)) — nothing was ever saved.
    expect(emailSubscriptionFor(null, userA)).toBe(false);
    // XCTAssertFalse(load(userId: nil)) — no signed-in user.
    expect(emailSubscriptionFor(null, null)).toBe(false);
  });

  it("testTickedChoiceAppliesToItsAccountOnly", () => {
    // save(true, userId: userA)
    const choice = parseEmailSubscriptionChoice(
      serializeEmailSubscriptionChoice({ userId: userA, subscribed: true }),
    );
    // XCTAssertTrue(load(userId: userA))
    expect(emailSubscriptionFor(choice, userA)).toBe(true);
    // XCTAssertFalse(load(userId: userB)) — the rule the whole design exists for.
    expect(emailSubscriptionFor(choice, userB)).toBe(false);
  });

  it("testUntickedChoiceIsUnsubscribed", () => {
    // save(true, userId: userA) then save(false, userId: userA)
    expect(saveThenLoad(true, userA, userA)).toBe(true);
    expect(saveThenLoad(false, userA, userA)).toBe(false);
  });

  it("testClearedChoiceIsUnsubscribed", () => {
    // save(true, userId: userA) then clear(userId: userA) — on the web, the cookie is deleted.
    expect(saveThenLoad(true, userA, userA)).toBe(true);
    expect(emailSubscriptionFor(parseEmailSubscriptionChoice(undefined), userA)).toBe(false);
  });
});

describe("the cookie value (web only: iOS has a keychain)", () => {
  it("round-trips a choice", () => {
    const raw = serializeEmailSubscriptionChoice({ userId: userA, subscribed: true });
    expect(parseEmailSubscriptionChoice(raw)).toEqual({ userId: userA, subscribed: true });
  });

  it("reads anything malformed as no choice, so it can only unsubscribe", () => {
    for (const raw of [
      undefined,
      "",
      "not json",
      "null",
      "[]",
      '"a string"',
      "42",
      "{}",
      '{"userId":"a"}',
      '{"subscribed":true}',
      '{"userId":"","subscribed":true}',
      '{"userId":123,"subscribed":true}',
      // A truthy value that isn't a boolean must not count as consent.
      '{"userId":"email-choice-test-a","subscribed":"true"}',
      '{"userId":"email-choice-test-a","subscribed":1}',
    ]) {
      expect(parseEmailSubscriptionChoice(raw)).toBeNull();
      expect(emailSubscriptionFor(parseEmailSubscriptionChoice(raw), userA)).toBe(false);
    }
  });

  it("ignores extra fields rather than failing", () => {
    const raw = '{"userId":"email-choice-test-a","subscribed":true,"somethingElse":9}';
    expect(emailSubscriptionFor(parseEmailSubscriptionChoice(raw), userA)).toBe(true);
  });

  it("never lets a tampered user id borrow another account's consent", () => {
    const raw = serializeEmailSubscriptionChoice({ userId: userB, subscribed: true });
    expect(emailSubscriptionFor(parseEmailSubscriptionChoice(raw), userA)).toBe(false);
  });
});
