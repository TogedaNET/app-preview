import { describe, expect, it } from "vitest";
import {
  changePasswordRefusal,
  loginRefusal,
  passwordResetRefusal,
  registerRefusal,
  resendRefusal,
  verifyRefusal,
} from "./cognito-errors";
import { PASSWORD_RULES_MESSAGE } from "~/lib/validation/password";

// Cases from SPEC §16. The point of every test here: an unmapped code must never put Cognito's own
// wording in front of a person (web-rules.md § Known pre-existing issues, the row 1.1 fixes).

const WRONG = "Incorrect email or password";
const COGNITO_WRONG_PASSWORD = "Incorrect username or password.";

describe("login (iOS LoginView.swift:157-167)", () => {
  it("sends an unconfirmed account to verify, with iOS's copy", () => {
    expect(loginRefusal("UserNotConfirmedException", "User is not confirmed.")).toEqual({
      code: "UserNotConfirmedException",
      message: "Email is not confirmed.",
      next: "verify",
    });
  });

  it("tells a wrong password from a disabled account by message, the one text test (B7)", () => {
    expect(loginRefusal("NotAuthorizedException", COGNITO_WRONG_PASSWORD)).toEqual({
      code: "NotAuthorizedException",
      message: WRONG,
    });
    expect(loginRefusal("NotAuthorizedException", "User is disabled.")).toEqual({
      code: "UserDisabled",
      message: "This user is blocked: contact us at info@togeda.net",
    });
  });

  it("matches the disabled message case-insensitively, on its prefix, as iOS does", () => {
    for (const message of [
      "User is disabled.",
      "user is disabled",
      "USER IS DISABLED.",
      "  User is disabled and cannot sign in.",
    ]) {
      expect(loginRefusal("NotAuthorizedException", message)?.code).toBe("UserDisabled");
    }
  });

  it("degrades to the wrong-password answer if AWS rewords the disabled message", () => {
    // The documented failure mode: nothing breaks, the blocked explanation is lost until B7.
    expect(loginRefusal("NotAuthorizedException", "This account has been deactivated.")).toEqual({
      code: "NotAuthorizedException",
      message: WRONG,
    });
  });

  it("answers an unknown user exactly as a wrong password, code included", () => {
    // No enumeration oracle: the browser cannot tell the two apart. SPEC §10.
    expect(loginRefusal("UserNotFoundException", "User does not exist.")).toEqual(
      loginRefusal("NotAuthorizedException", COGNITO_WRONG_PASSWORD),
    );
  });

  it("explains a password that an admin reset", () => {
    expect(loginRefusal("PasswordResetRequiredException", "Password reset required")?.code).toBe(
      "PasswordResetRequiredException",
    );
  });

  it("falls back for an unknown code, never Cognito's message", () => {
    expect(loginRefusal("SomeNewException", "Internal detail (Service: Cognito…)")).toBeNull();
  });
});

describe("register (iOS RegistrationView.swift:192-199)", () => {
  it("uses iOS's copy for a taken email and sends the person to login", () => {
    expect(registerRefusal("UsernameExistsException")).toEqual({
      code: "UsernameExistsException",
      message: "User already exists.",
      next: "login",
    });
  });

  it("explains a refused password with iOS's rules sentence", () => {
    expect(registerRefusal("InvalidPasswordException")).toEqual({
      code: "InvalidPasswordException",
      message: PASSWORD_RULES_MESSAGE,
    });
  });

  it("falls back for an unknown code", () => {
    expect(registerRefusal("InvalidParameterException")).toBeNull();
    expect(registerRefusal("SomeNewException")).toBeNull();
  });
});

describe("verify", () => {
  it("names a wrong code and an expired one differently", () => {
    expect(verifyRefusal("CodeMismatchException")?.message).toBe(
      "That code isn't right. Check it and try again.",
    );
    expect(verifyRefusal("ExpiredCodeException")?.message).toBe(
      "That code has expired. Ask for a new one.",
    );
  });

  it("sends an already-confirmed account to login", () => {
    expect(verifyRefusal("NotAuthorizedException")).toEqual({
      code: "AlreadyConfirmed",
      message: "This email is already confirmed. Please log in.",
      next: "login",
    });
  });

  it("falls back for an unknown code", () => {
    expect(verifyRefusal("UserNotFoundException")).toBeNull();
  });
});

describe("the password reset", () => {
  it("names a wrong code, an expired one and a refused password", () => {
    expect(passwordResetRefusal("CodeMismatchException")?.code).toBe("CodeMismatchException");
    expect(passwordResetRefusal("ExpiredCodeException")?.code).toBe("ExpiredCodeException");
    expect(passwordResetRefusal("InvalidPasswordException")?.message).toBe(PASSWORD_RULES_MESSAGE);
  });

  it("falls back for an unknown code", () => {
    expect(passwordResetRefusal("SomeNewException")).toBeNull();
  });
});

describe("Cognito's own throttling, on every route", () => {
  const limited = ["LimitExceededException", "TooManyRequestsException"];

  it.each(limited)("maps %s to one message everywhere", (code) => {
    const expected = { code: "RateLimited", message: "Too many attempts. Please wait a moment and try again." };
    expect(loginRefusal(code, "")).toEqual(expected);
    expect(registerRefusal(code)).toEqual(expected);
    expect(verifyRefusal(code)).toEqual(expected);
    expect(resendRefusal(code)).toEqual(expected);
    expect(passwordResetRefusal(code)).toEqual(expected);
  });

  it("is all the resend route maps", () => {
    expect(resendRefusal("InvalidParameterException")).toBeNull();
    expect(resendRefusal("UserNotFoundException")).toBeNull();
  });
});

describe("no Cognito wording escapes, for any route", () => {
  // The regression test for the pre-existing issue: feed each route a code it does not know, with a
  // message full of Cognito's internals, and check nothing comes back to show the person.
  const cognitoMessage = "1 validation error detected: value failed (Service: AWSCognitoIdentityProvider)";
  const routes = [
    ["login", () => loginRefusal("WhollyNewException", cognitoMessage)],
    ["register", () => registerRefusal("WhollyNewException")],
    ["verify", () => verifyRefusal("WhollyNewException")],
    ["resend", () => resendRefusal("WhollyNewException")],
    ["reset", () => passwordResetRefusal("WhollyNewException")],
    ["change password", () => changePasswordRefusal("WhollyNewException")],
  ] as const;

  it.each(routes)("%s returns null so the route uses its own fallback", (_name, run) => {
    expect(run()).toBeNull();
  });

  it("never returns a message containing Cognito's service detail", () => {
    const every = [
      loginRefusal("NotAuthorizedException", cognitoMessage),
      loginRefusal("UserNotConfirmedException", cognitoMessage),
      registerRefusal("UsernameExistsException"),
      verifyRefusal("CodeMismatchException"),
      passwordResetRefusal("ExpiredCodeException"),
    ];
    for (const refusal of every) {
      expect(refusal?.message).not.toContain("Service:");
      expect(refusal?.message).not.toContain("validation error");
    }
  });
});

// Ticket 1.10: the change-password route calls Cognito's own ChangePassword, so it sees codes none
// of the other five produce.
describe("changePasswordRefusal", () => {
  it("tells the person their current password is wrong", () => {
    expect(changePasswordRefusal("NotAuthorizedException")).toEqual({
      code: "NotAuthorizedException",
      message: "Your current password isn't right.",
    });
  });

  it("shows the ported password rules when Cognito refuses the new one", () => {
    expect(changePasswordRefusal("InvalidPasswordException")?.message).toBe(PASSWORD_RULES_MESSAGE);
  });

  it("explains a reused password", () => {
    expect(changePasswordRefusal("PasswordHistoryPolicyViolationException")?.message).toBe(
      "You've used that password before. Please choose a different one.",
    );
  });

  it("reuses login's own reset-required copy, with iOS's button name", () => {
    expect(changePasswordRefusal("PasswordResetRequiredException")?.message).toBe(
      "This password needs resetting. Use Forget Password? to set a new one.",
    );
  });

  it("uses the shared rate-limit copy for Cognito's own throttling", () => {
    expect(changePasswordRefusal("LimitExceededException")?.code).toBe("RateLimited");
    expect(changePasswordRefusal("TooManyRequestsException")?.code).toBe("RateLimited");
  });

  it.each([
    "ForbiddenException",
    "InternalErrorException",
    "InvalidParameterException",
    "OperationNotEnabledException",
    "ResourceNotFoundException",
    "UserNotConfirmedException",
    "UserNotFoundException",
  ])("leaves %s to the route's own fallback", (code) => {
    expect(changePasswordRefusal(code)).toBeNull();
  });
});
